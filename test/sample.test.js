// Runs the real engines on the sample data, so the demo tells the stories it is meant to tell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSample } from '../src/fab/sample.js';
import { analyze, trends } from '../src/engine/analyze.js';
import { lotStatus, yieldDrops } from '../src/engine/lot.js';

const TODAY = new Date('2026-12-17T12:00:00Z');
const sample = buildSample(TODAY);
let n = 0;
const withKeys = sample.records.map((r) => ({ ...r.data, kind: r.kind, key: `FAB-${++n}`, status: r.closed ? 'done' : 'open' }));
const ncrs = withKeys.filter((r) => r.kind === 'ncr');
const changes = withKeys.filter((r) => r.kind === 'change');
const lots = withKeys.filter((r) => r.kind === 'lot');
const current = { ...sample.current.data, kind: 'ncr', key: 'FAB-99', status: 'open' };
const lotOf = (no) => lotStatus(lots.find((l) => l.lot === no));

test('story 1: over-etch points at Etcher 2 and its temperature change, and remembers last year\'s fix', () => {
  const a = analyze(current, [...ncrs, current], changes);
  assert.equal(a.verdict, 'common-cause');
  assert.equal(a.suspects[0].value, 'Etcher 2');
  assert.match(a.changes[0].change, /temperature setpoint raised/);
  assert.equal(a.changes[0].daysBeforeFirst, 2);
  assert.match(a.headline, /share equipment Etcher 2\. Process change on .*, 2 day\(s\) before the first failure/);
  assert.match(a.pastFixes[0].correctiveAction, /tachometer/);
  assert.equal(a.guidance.department, 'Etching');
  assert.ok(a.guidance.causes[0].matchesSuspect);
});

test('story 2: via cap off points at the plugging ink lot, not the via fill line', () => {
  const latest = ncrs.filter((x) => x.defect.startsWith('Via cap off')).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const a = analyze(latest, ncrs, changes);
  assert.equal(a.suspects[0].field, 'materialLot');
  assert.equal(a.suspects[0].value, 'PI-2290');
  assert.ok(!a.suspects.some((s) => s.field === 'equipment'));
  assert.match(a.changes[0].change, /plugging ink lot PI-2290/);
});

test('story 3: drill target off points at the new core lot from Multilayer', () => {
  const latest = ncrs.filter((x) => x.defect.startsWith('Drill target off')).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const a = analyze(latest, ncrs, changes);
  assert.equal(a.suspects[0].field, 'materialLot');
  assert.equal(a.suspects[0].value, 'C-5521');
  assert.match(a.changes[0].change, /alternate laminate supplier/);
  assert.equal(a.guidance.causes[0].factor, 'materialLot');
});

test('noise stays noise: delamination is isolated, skip plating is only a possible pattern', () => {
  const t = trends([...ncrs, current], changes, '2026-12-17');
  const by = Object.fromEntries(t.map((x) => [x.defect, x.verdict]));
  assert.equal(by['Delamination / blistering'], 'isolated');
  assert.equal(by['Skip plating (missing nickel/gold on pads)'], 'possible-pattern');
  assert.equal(t.filter((x) => x.verdict === 'common-cause').length, 3);
});

test('lot L24-1203 is at risk and L24-1197 is short and needs a remake', () => {
  assert.equal(lotOf('L24-1203').risk, 'at-risk');
  const s = lotOf('L24-1197');
  assert.equal(s.risk, 'short');
  assert.ok(s.remakePanels >= 1);
});

test('yield shows Etcher 2 below the other etcher', () => {
  const r = yieldDrops(lots, '2026-12-17');
  assert.ok(r.drops.some((d) => d.equipment === 'Etcher 2' && d.department === 'Etching'), JSON.stringify(r.drops.map((d) => d.message)));
});

test('every defect named in the sample is in the defect library', async () => {
  const { findDefect } = await import('../src/engine/catalog.js');
  for (const r of [...ncrs, current]) assert.ok(findDefect(r.defect), r.defect);
});

test('a busy customer is not a suspect just because most work is for them', () => {
  const a = analyze(current, [...ncrs, current], changes);
  assert.ok(!a.suspects.some((s) => s.field === 'customer'), JSON.stringify(a.suspects.map((s) => [s.field, s.lift])));
});
