import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSample } from '../src/fab/sample.js';
import { pareto } from '../src/engine/analyze.js';
import { analyzeNcr } from '../src/engine/summary.js';
import { forAgent, trendsForAgent } from '../src/engine/agent.js';
import { lotStatus } from '../src/engine/lot.js';

const TODAY = '2026-12-17';
const sample = buildSample(new Date(`${TODAY}T12:00:00Z`));
let n = 0;
const all = sample.records.map((r) => ({ ...r.data, kind: r.kind, key: `FAB-${++n}`, status: r.closed ? 'done' : 'open' }));
const current = { ...sample.current.data, kind: 'ncr', key: 'FAB-99', status: 'open' };
const ncrs = [...all.filter((r) => r.kind === 'ncr'), current];
const changes = all.filter((r) => r.kind === 'change');
const lots = all.filter((r) => r.kind === 'lot');

test('pareto: ranks by pieces and accumulates percent', () => {
  const p = pareto(ncrs, TODAY);
  assert.equal(p[0].defect, 'Over-etch (trace width below spec)');
  assert.equal(p[0].piecesAffected, 38);
  assert.equal(p[p.length - 1].cumulativePercent, 100);
  for (let i = 1; i < p.length; i += 1) assert.ok(p[i - 1].piecesAffected >= p[i].piecesAffected);
});

test('pareto: ties break by failures then name', () => {
  const p = pareto([
    { key: 'A', defect: 'B defect', date: TODAY, qtyAffected: 5 },
    { key: 'B', defect: 'A defect', date: TODAY, qtyAffected: 5 },
    { key: 'C', defect: 'C defect', date: TODAY, qtyAffected: 2 },
    { key: 'D', defect: 'C defect', date: TODAY, qtyAffected: 3 },
  ], TODAY);
  assert.deepEqual(p.map((x) => x.defect), ['C defect', 'A defect', 'B defect']);
});

test('rovo: old fields kept, answer added', () => {
  const { analysis, summary } = analyzeNcr(current, { ncrs, changes, lots, today: TODAY });
  const out = forAgent({ record: current, analysis, summary, lot: lotStatus(lots.find((l) => l.lot === 'L24-1203')) });
  for (const k of ['verdict', 'headline', 'sameDefectLast30Days', 'suspectedCause', 'processChangesBeforeFirstFailure', 'usualCausesToRuleOut', 'sameDefectFixedBefore', 'openNcrsToContain', 'lotsAffected', 'thisLot', 'yieldDrops', 'missingData', 'recordedRootCause']) {
    assert.ok(k in out, k);
  }
  assert.equal(out.answer.template, 'ncr');
  assert.match(out.answer.verdictLine, /^Likely common cause: Etcher 2/);
  assert.match(out.answer.doNext[0], /^Contain: Quarantine lots L24-/);
  assert.ok(out.lotsToContain.every((l) => /^L24-/.test(l)));
});

test('rovo: trends answer has the Pareto, lots at risk sorted short first, and do next', () => {
  const t = trendsForAgent('FAB', { ncrs, changes, lots }, TODAY);
  assert.equal(t.answer.pareto.length, 3);
  assert.match(t.answer.pareto[0], /^Over-etch \(trace width below spec\): 5 failures, 38 pieces/);
  assert.match(t.answer.lotsAtRisk[0], /L24-1197.*short/);
  assert.equal(t.answer.topDefect, 'Over-etch (trace width below spec)');
  assert.ok(t.answer.doNext.length >= 3);
  assert.ok('defects' in t && 'lotsAtRisk' in t && 'yieldDrops' in t);
});

test('rovo: no em or en dashes in answers', () => {
  const { analysis, summary } = analyzeNcr(current, { ncrs, changes, lots, today: TODAY });
  const text = JSON.stringify([forAgent({ record: current, analysis, summary, lot: null }).answer, trendsForAgent('FAB', { ncrs, changes, lots }, TODAY).answer]);
  assert.ok(!/[–—]/.test(text));
});
