import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSample } from '../src/fab/sample.js';
import { analyze } from '../src/engine/analyze.js';
import { lotImpactFor, yieldDrops, exposureFor } from '../src/engine/lot.js';
import { summarize, clockFor, escapeFor, mrbFor, orderRiskFor, doNextFor, addWorkingDays } from '../src/engine/summary.js';
import { guidanceFor, normalizeDetection, sixM } from '../src/engine/catalog.js';

const TODAY = '2026-12-17';
const sample = buildSample(new Date(`${TODAY}T12:00:00Z`));
let n = 0;
const all = sample.records.map((r) => ({ ...r.data, kind: r.kind, key: `FAB-${++n}`, status: r.closed ? 'done' : 'open' }));
const ncrs = all.filter((r) => r.kind === 'ncr');
const changes = all.filter((r) => r.kind === 'change');
const lots = all.filter((r) => r.kind === 'lot');
const current = { ...sample.current.data, kind: 'ncr', key: 'FAB-99', status: 'open' };
const run = (rec, list = ncrs, today = TODAY) => {
  const a = analyze(rec, list, changes);
  a.lotImpact = lotImpactFor(a, lots);
  a.yieldDrops = yieldDrops(lots, today).drops;
  return summarize(rec, a, { lots, today });
};
const latest = (prefix) => ncrs.filter((x) => x.defect.startsWith(prefix)).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
const over = run(current, [...ncrs, current]);

// ---------- verdict and order risk ----------

test('summary: verdict line per verdict', () => {
  assert.match(over.verdictLine, /^Likely common cause: Etcher 2\. 4 of 5 .* ran on Etcher 2 \(3\.2x .*\)\. Suspect, not confirmed\.$/);
  const via = run(latest('Via cap off'));
  assert.match(via.verdictLine, /^Likely common cause: material lot PI-2290\./);
  const lone = run({ key: 'X-1', defect: 'Black pad (ENIG nickel corrosion)', date: TODAY, equipment: 'ENIG line', processStep: 'ENIG', lot: 'L9' }, ncrs);
  assert.match(lone.verdictLine, /^Isolated failure: no other "Black pad/);
});

test('summary: confirmed root cause replaces suspect wording', () => {
  const s = run({ ...current, rootCause: 'Setpoint left at 53 C' }, [...ncrs, current]);
  assert.equal(s.verdictLine, 'Confirmed root cause: Setpoint left at 53 C');
  assert.equal(s.verdictLabel, 'Root cause confirmed');
});

test('summary: order risk lists short lots first', () => {
  assert.equal(over.orderRisk.status, 'short');
  assert.match(over.orderRisk.line, /^Lot L24-1197 SHORT by 2: start 1 panel now\. Lot L24-1180 at risk: 2 spare\./);
});

test('summary: no lots gives null order risk line', () => {
  assert.deepEqual(orderRiskFor([]), { status: 'unknown', line: null, lots: [] });
});

// ---------- clock ----------

test('clock: containment due next day', () => {
  const c = clockFor({ date: '2026-12-17' }, '2026-12-17');
  assert.equal(c.containment.due, '2026-12-18');
  assert.equal(c.containment.state, 'due-soon');
  assert.equal(c.close.due, '2027-01-16');
});

test('clock: root cause skips weekends', () => {
  assert.equal(addWorkingDays('2026-12-18', 1), '2026-12-21'); // Friday to Monday
  assert.equal(clockFor({ date: '2026-12-17' }, '2026-12-17').rootCause.due, '2026-12-31');
});

test('clock: filled containment is done even when late', () => {
  assert.equal(clockFor({ date: '2026-12-01', containment: 'Held 3 lots' }, '2026-12-17').containment.state, 'done');
});

test('clock: overdue state', () => {
  const c = clockFor({ date: '2026-12-01' }, '2026-12-17');
  assert.equal(c.containment.state, 'overdue');
  assert.equal(c.containment.daysLeft, -15);
});

test('clock: no date and no created gives null', () => {
  assert.equal(clockFor({}, '2026-12-17'), null);
  assert.equal(clockFor({ created: '2026-12-10T08:00:00.000+0000' }, '2026-12-17').opened, '2026-12-10');
});

// ---------- do next ----------

test('doNext: contain names lot numbers and NCR keys separately', () => {
  const contain = over.doNext.find((d) => d.step === 'contain');
  assert.ok(contain.lots.every((l) => /^L24-/.test(l)));
  assert.ok(contain.keys.every((k) => /^FAB-/.test(k)));
  assert.match(contain.text, /^Quarantine lots L24-1180, L24-1186, L24-1197, L24-1203 \(open NCRs FAB-/);
});

test('doNext: correct prefers the linked change over the past fix', () => {
  const correct = over.doNext.find((d) => d.step === 'correct');
  assert.match(correct.text, /^If verified, reverse change FAB-\d+: Etchant temperature setpoint raised/);
  assert.match(over.evidence.seenBefore, /tachometer/);
});

test('doNext: isolated failure has no remake row', () => {
  const lone = run({ key: 'X-1', defect: 'Black pad (ENIG nickel corrosion)', date: TODAY, equipment: 'ENIG line', processStep: 'ENIG', lot: 'L9' }, ncrs);
  assert.ok(!lone.doNext.some((d) => d.step === 'remake'));
  assert.deepEqual(lone.doNext.map((d) => d.step), ['contain', 'verify', 'correct']);
});

test('doNext: never more than 4 rows, always in order', () => {
  for (const rec of [current, latest('Via cap off'), latest('Drill target off')]) {
    const steps = run(rec, [...ncrs, current]).doNext.map((d) => d.step);
    assert.ok(steps.length <= 4);
    const order = ['contain', 'verify', 'correct', 'remake'];
    assert.deepEqual(steps, order.filter((s) => steps.includes(s)));
  }
  assert.ok(doNextFor({ defect: 'x' }, { openRelated: [], changes: [], pastFixes: [], guidance: null }, {}).length === 0);
});

// ---------- escape, exposure, MRB, 6M ----------

const g = (defect) => guidanceFor(defect);

test('escape: first-article check is caught at origin', () => {
  const e = escapeFor({ detectedAt: 'Etching first-article width check' }, g('Over-etch (trace width below spec)'));
  assert.equal(e.status, 'caught-as-planned');
  assert.equal(e.line, 'Caught in Etching, where it was made.');
});

test('escape: drill found at Electrical test escaped X-ray', () => {
  const e = escapeFor({ detectedAt: 'Electrical test' }, g('Drill target off / breakout'));
  assert.equal(e.status, 'escaped');
  assert.deepEqual(e.escaped, ['X-ray']);
  assert.equal(e.line, 'Made in Drilling, caught at Electrical test, passed X-ray.');
});

test('escape: over-etch found at Electrical test escaped AOI', () => {
  const e = escapeFor({ detectedAt: 'Electrical test' }, g('Over-etch (trace width below spec)'));
  assert.deepEqual(e.escaped, ['AOI']);
  assert.equal(e.short, 'Escaped AOI, caught at Electrical test');
});

test('escape: via cap off at Lab coupon is planned', () => {
  assert.equal(escapeFor({ detectedAt: 'Lab thermal stress coupon' }, g('Via cap off (cap plating separation)')).status, 'caught-as-planned');
});

test('escape: free text is not guessed', () => {
  assert.equal(normalizeDetection('Bob noticed it', 'Etching'), null);
  const e = escapeFor({ detectedAt: 'Bob noticed it' }, g('Over-etch (trace width below spec)'));
  assert.equal(e.status, 'unknown');
  assert.equal(e.line, null);
});

test('exposure: only lots run on the suspect after the change', () => {
  const e = over.exposure;
  assert.deepEqual(e.wip.map((x) => x.lot), ['L24-1180', 'L24-1186', 'L24-1197', 'L24-1203']);
  assert.ok(!e.wip.some((x) => x.lot === 'L24-1191')); // ran on Etcher 1
});

test('exposure: finished lots split from WIP', () => {
  const e = run(latest('Via cap off')).exposure;
  assert.deepEqual(e.finished.map((x) => x.lot).sort(), ['L24-1172', 'L24-1178']);
  assert.match(e.line, /may have shipped/);
});

test('exposure: shift suspect gives none', () => {
  assert.equal(exposureFor({ field: 'shift', value: 'B' }, null, lots, '2026-11-17'), null);
});

test('mrb: use as is warns, scrap does not', () => {
  assert.equal(mrbFor({ disposition: 'Use as is (concession)' }).level, 'warning');
  assert.equal(mrbFor({ disposition: 'Scrap' }), null);
});

test('sixM: over-etch causes map to Machine, Method and Material', () => {
  const ms = g('Over-etch (trace width below spec)').causes.map(sixM);
  assert.deepEqual(ms, ['Machine', 'Machine', 'Machine', 'Machine', 'Method', 'Material']);
});

test('sample: one over-etch escaped AOI and was found at Electrical test', () => {
  assert.match(over.evidence.escape, /^1 of 5 failures got past an inspection step\. FAB-\d+ \(lot L24-1197\): escaped AOI, caught at Electrical test\.$/);
  const l1197 = ncrs.find((x) => x.lot === 'L24-1197' && x.defect.startsWith('Over-etch'));
  assert.equal(run(l1197, [...ncrs, current]).escape.short, 'Escaped AOI, caught at Electrical test');
});

test('spec: measured below the lower limit', async () => {
  const { specCheck } = await import('../src/engine/summary.js');
  const r = specCheck({ specCharacteristic: 'Trace width', specUnit: '\u00b5m', specNominal: 100, specTolerance: 20, specMeasured: 72 });
  assert.equal(r.status, 'below');
  assert.equal(r.short, '8 \u00b5m below spec');
  assert.equal(r.line, 'Trace width measured 72 \u00b5m vs spec 100 \u00b1 20 \u00b5m (80 to 120): 8 \u00b5m below the lower limit.');
});

test('spec: above, within, no spec and nothing measured', async () => {
  const { specCheck } = await import('../src/engine/summary.js');
  assert.equal(specCheck({ specNominal: 10, specTolerance: 1, specMeasured: 11.5 }).status, 'above');
  assert.equal(specCheck({ specNominal: 10, specTolerance: 1, specMeasured: 10.4 }).status, 'within');
  assert.match(specCheck({ specCharacteristic: 'Spacing', specMeasured: 60 }).line, /^Spacing measured 60\. Spec not entered\.$/);
  assert.equal(specCheck({ specNominal: 10, specTolerance: 1 }), null);
});

test('sample: PCB-1 style NCR shows the spec line first in evidence', () => {
  assert.match(over.evidence.spec, /^Trace width measured 72 .m vs spec 100 . 20 .m \(80 to 120\): 8 .m below the lower limit\.$/);
  assert.equal(over.spec.short, '8 \u00b5m below spec');
});
