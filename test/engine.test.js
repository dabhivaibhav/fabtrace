import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, findCluster, daysBetween } from '../src/engine/analyze.js';
import { render8D } from '../src/engine/eightd.js';

const ncr = (key, o) => ({ key, status: 'open', defect: 'Plating void', processStep: 'Electroplating', equipment: 'Plating Line 2', shift: 'A', materialLot: 'ML-1', qtyAffected: 10, qtyLot: 60, ...o });

const history = [
  ncr('FAB-1', { date: '2026-12-08', equipment: 'Plating Line 2', shift: 'B', materialLot: 'ML-7' }),
  ncr('FAB-2', { date: '2026-12-10', equipment: 'Plating Line 2', shift: 'A', materialLot: 'ML-8' }),
  ncr('FAB-3', { date: '2026-12-11', equipment: 'Plating Line 1', shift: 'C', materialLot: 'ML-9' }),
  ncr('FAB-4', { date: '2026-12-12', equipment: 'Plating Line 2', shift: 'C', materialLot: 'ML-7' }),
  ncr('FAB-5', { date: '2026-12-09', defect: 'Etch short', processStep: 'Outer layer etch', equipment: 'Etcher 1', shift: 'A' }),
  ncr('FAB-6', { date: '2026-12-10', defect: 'Etch short', processStep: 'Outer layer etch', equipment: 'Etcher 1', shift: 'B' }),
  ncr('FAB-90', { date: '2026-03-02', status: 'done', equipment: 'Plating Line 2', rootCause: 'Brightener out of range', correctiveAction: 'Hull cell check every shift' }),
];
const changes = [
  { key: 'FAB-20', equipment: 'Plating Line 2', processStep: 'Electroplating', date: '2026-12-06', change: 'Tank 3 brightener replenished, new supplier lot' },
  { key: 'FAB-21', equipment: 'Etcher 1', processStep: 'Outer layer etch', date: '2026-12-05', change: 'Spray nozzles replaced' },
  { key: 'FAB-22', equipment: 'Plating Line 2', processStep: 'Electroplating', date: '2026-10-01', change: 'Anodes replaced' },
];
const current = ncr('FAB-7', { date: '2026-12-13', equipment: 'Plating Line 2', shift: 'B', materialLot: 'ML-8' });

test('daysBetween counts calendar days', () => {
  assert.equal(daysBetween('2026-12-06', '2026-12-08'), 2);
});

test('cluster only includes the same defect within the window', () => {
  const c = findCluster(current, [...history, current]);
  assert.deepEqual(c.map((n) => n.key), ['FAB-1', 'FAB-2', 'FAB-3', 'FAB-4', 'FAB-7']);
});

test('finds the shared equipment as the likely common cause', () => {
  const a = analyze(current, [...history, current], changes);
  assert.equal(a.verdict, 'common-cause');
  assert.equal(a.suspects[0].field, 'equipment');
  assert.equal(a.suspects[0].value, 'Plating Line 2');
  assert.equal(a.suspects[0].count, 4);
  assert.match(a.headline, /4 of 5 "Plating void" failures share equipment Plating Line 2/);
});

test('links the process change made just before the first failure, not old ones', () => {
  const a = analyze(current, [...history, current], changes);
  assert.deepEqual(a.changes.map((c) => c.key), ['FAB-20']);
  assert.equal(a.changes[0].daysBeforeFirst, 2);
});

test('remembers how the same defect on the same line was fixed before', () => {
  const a = analyze(current, [...history, current], changes);
  assert.deepEqual(a.pastFixes.map((n) => n.key), ['FAB-90']);
});

test('a shift that is spread evenly is not a suspect', () => {
  const a = analyze(current, [...history, current], changes);
  assert.ok(!a.suspects.some((s) => s.field === 'shift'));
});

test('a single failure is isolated', () => {
  const lone = ncr('FAB-8', { date: '2026-12-13', defect: 'Solder mask peel', processStep: 'Solder mask', equipment: 'Coater 1' });
  const a = analyze(lone, [...history, lone], changes);
  assert.equal(a.verdict, 'isolated');
  assert.equal(a.suspects.length, 0);
});

test('two failures with nothing in common are only a possible pattern', () => {
  const a = analyze(history[5], history, changes);
  assert.equal(a.verdict, 'possible-pattern');
});

test('reports missing process data', () => {
  const a = analyze({ key: 'FAB-9', defect: 'Plating void', date: '2026-12-13' }, history, changes);
  assert.deepEqual(a.missing, ['equipment', 'processStep']);
});

test('8D report has all eight disciplines, the suspect, the change and the past fix', () => {
  const a = analyze(current, [...history, current], changes);
  const html = render8D(current, a, { siteUrl: 'https://x.atlassian.net', generatedAt: '2026-12-17T10:00:00Z' });
  for (const d of ['D1.', 'D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D7.', 'D8.']) assert.ok(html.includes(d), d);
  assert.match(html, /Suspected common cause:<\/strong> Equipment Plating Line 2/);
  assert.match(html, /Tank 3 brightener replenished/);
  assert.match(html, /Hull cell check every shift/);
  assert.match(html, /href="https:\/\/x\.atlassian\.net\/browse\/FAB-7"/);
});

test('8D escapes text from Jira', () => {
  const bad = { ...current, containment: '<script>x</script>' };
  const html = render8D(bad, analyze(bad, [...history, bad], changes), {});
  assert.ok(!html.includes('<script>'));
});

test('trends rank the defect with a common cause first', async () => {
  const { trends } = await import('../src/engine/analyze.js');
  const t = trends([...history, current], changes, '2026-12-13');
  assert.equal(t[0].defect, 'Plating void');
  assert.equal(t[0].verdict, 'common-cause');
  assert.equal(t[0].count, 5);
  assert.equal(t[1].defect, 'Etch short');
});
