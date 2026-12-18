import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSample } from '../src/fab/sample.js';
import { watchChange, watchChanges, traceLot, lookupDefect } from '../src/engine/watch.js';
import { analyzeNcr } from '../src/engine/summary.js';
import { trendsForAgent, traceForAgent } from '../src/engine/agent.js';

const TODAY = '2026-12-18';
function data() {
  const s = buildSample(new Date(`${TODAY}T12:00:00Z`));
  const all = s.records.map((r, i) => ({ key: `FAB-${i + 2}`, kind: r.kind, labels: [], ...r.data }));
  all.push({ key: 'FAB-1', kind: 'ncr', labels: [], ...s.current.data });
  return {
    current: all.find((r) => r.key === 'FAB-1'),
    lots: all.filter((r) => r.kind === 'lot'),
    ncrs: all.filter((r) => r.kind === 'ncr'),
    changes: all.filter((r) => r.kind === 'change'),
  };
}

test('change watch: Etcher 2 setpoint change shows a yield drop against its own history', () => {
  const { lots, ncrs, changes } = data();
  const w = watchChange(changes.find((c) => c.equipment === 'Etcher 2'), { lots, ncrs, today: TODAY });
  assert.equal(w.status, 'drop');
  assert.equal(w.after.lots.length, 4);
  assert.equal(w.baseline.lots.length, 2);
  assert.ok(w.baseline.yield - w.after.yield > 0.15);
  assert.match(w.baselineLabel, /before the change/);
  assert.match(w.headline, /^Yield dropped after this change: 78\.0% vs 98\.8%/);
  assert.equal(w.failures[0].count, 4);
});

test('change watch: new core lot shows failures downstream in Drilling, not in its own department', () => {
  const { lots, ncrs, changes } = data();
  const w = watchChange(changes.find((c) => c.materialLot === 'C-5521'), { lots, ncrs, today: TODAY });
  assert.equal(w.status, 'failures');
  assert.equal(w.downstream, true);
  assert.match(w.headline, /all downstream in Drilling/);
});

test('change watch: old maintenance with normal yield reads as no effect', () => {
  const { lots, ncrs, changes } = data();
  const w = watchChange(changes.find((c) => c.equipment === 'Drill 4'), { lots, ncrs, today: TODAY });
  assert.equal(w.status, 'ok');
});

test('change watch: too few pieces after the change is still watching', () => {
  const lots = [{ lot: 'L1', steps: [{ department: 'Etching', equipment: 'E9', date: '2026-12-10', in: 12, pass: 12 }] }];
  const w = watchChange({ department: 'Etching', equipment: 'E9', date: '2026-12-09' }, { lots, ncrs: [], today: TODAY });
  assert.equal(w.status, 'watching');
});

test('watchChanges ranks drops first and the agent lists changes to review', () => {
  const { lots, ncrs, changes } = data();
  const list = watchChanges(changes, { lots, ncrs }, TODAY);
  assert.equal(list[0].status, 'drop');
  const t = trendsForAgent('FAB', { ncrs, changes, lots }, TODAY);
  assert.equal(t.answer.changesToReview.length, 3);
  assert.match(t.answer.changesToReview[0], /Etcher 2/);
});

test('NCR evidence carries the yield since the suspected change', () => {
  const { current, lots, ncrs, changes } = data();
  const { summary } = analyzeNcr(current, { ncrs, changes, lots, today: TODAY });
  assert.equal(summary.changeWatch.status, 'drop');
  assert.match(summary.evidence.sinceChange, /78\.0%.*vs 98\.8% before the change/);
});

test('escape trace: over-etch on L24-1197 finds the lots that ran Etcher 2 since its change', () => {
  const { lots, ncrs, changes } = data();
  const tr = traceLot(lots.find((l) => l.lot === 'L24-1197'), { lots, ncrs, changes, defect: 'over-etch' });
  assert.deepEqual(tr.sisters.map((s) => s.lot).sort(), ['L24-1180', 'L24-1186', 'L24-1203']);
  assert.ok(!tr.sisters.some((s) => ['L24-1158', 'L24-1165'].includes(s.lot)), 'lots before the change are not exposed');
  assert.match(tr.checked[0], /since the change on/);
  const a = traceForAgent(tr);
  assert.equal(a.answer.lotsToCheck.length, 3);
});

test('escape trace without a defect starts from the steps that failed and puts finished lots first', () => {
  const { lots, ncrs, changes } = data();
  const tr = traceLot(lots.find((l) => l.lot === 'L24-1178'), { lots, ncrs, changes });
  assert.ok(tr.sisters.length > 0);
  assert.equal(tr.sisters[0].finished, true);
  assert.match(tr.line, /may have shipped/);
});

test('lookupDefect understands loose words', () => {
  assert.equal(lookupDefect('over etch').id, lookupDefect('Over-etch (trace width below spec)').id);
  assert.match(lookupDefect('via cap').defect, /Via cap off/);
  assert.equal(lookupDefect('nothing like this'), null);
});
