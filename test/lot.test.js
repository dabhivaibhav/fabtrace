import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lotStatus, stepYield, yieldDrops, piecesPerPanel } from '../src/engine/lot.js';

// 2 arrays x 6 pieces = 12 pieces per panel, as on the shop floor.
const lot = (o) => ({ lot: 'L24-1203', orderQty: 24, panelsStarted: 3, arraysPerPanel: 2, piecesPerArray: 6, steps: [], ...o });
const step = (department, equipment, inn, rework, scrap, date = '2026-12-10') => ({ department, equipment, in: inn, rework, scrap, date });

test('pieces per panel is arrays times pieces per array', () => {
  assert.equal(piecesPerPanel(lot()), 12);
});

test('step yield counts rework and scrap as first-pass failures', () => {
  assert.equal(stepYield({ in: 36, rework: 2, scrap: 1 }), 33 / 36);
  assert.equal(stepYield({ in: 36, pass: 30 }), 30 / 36);
  assert.equal(stepYield({ in: 0 }), null);
});

test('a lot with plenty of spare pieces is ok', () => {
  const s = lotStatus(lot({ steps: [step('Etching', 'Etcher 1', 36, 0, 2)] }));
  assert.equal(s.started, 36);
  assert.equal(s.goodLeft, 34);
  assert.equal(s.spare, 10);
  assert.equal(s.risk, 'ok');
});

test('less than one array spare is at risk', () => {
  const s = lotStatus(lot({ steps: [step('Etching', 'Etcher 2', 36, 0, 7)] }));
  assert.equal(s.spare, 5);
  assert.equal(s.risk, 'at-risk');
  assert.match(s.message, /Only 5 spare/);
});

test('a short lot asks for a remake and says how many panels', () => {
  const s = lotStatus(lot({ steps: [step('Etching', 'Etcher 2', 36, 0, 8), step('Drilling', 'Drill 4', 28, 0, 6)] }));
  assert.equal(s.goodLeft, 22);
  assert.equal(s.spare, -2);
  assert.equal(s.risk, 'short');
  assert.equal(s.remakePanels, 1);
  assert.match(s.message, /2 short\. Start a remake of 1 panel/);
});

test('missing lot sizes are reported, not guessed', () => {
  assert.equal(lotStatus({ lot: 'X' }).risk, 'unknown');
});

test('steps are shown in process order', () => {
  const s = lotStatus(lot({ steps: [step('Drilling', 'Drill 1', 36, 0, 0), step('Imaging', 'LDI 1', 36, 0, 0)] }));
  assert.deepEqual(s.steps.map((x) => x.department), ['Imaging', 'Drilling']);
});

test('flags the machine whose yield is clearly below the rest of its department', () => {
  const lots = [
    lot({ key: 'A', lot: 'A', steps: [step('Etching', 'Etcher 1', 120, 1, 1), step('Drilling', 'Drill 1', 120, 0, 1)] }),
    lot({ key: 'B', lot: 'B', steps: [step('Etching', 'Etcher 2', 120, 2, 12), step('Drilling', 'Drill 2', 120, 0, 2)] }),
    lot({ key: 'C', lot: 'C', steps: [step('Etching', 'Etcher 1', 96, 0, 2)] }),
  ];
  const r = yieldDrops(lots, '2026-12-13');
  assert.equal(r.drops.length, 1);
  assert.equal(r.drops[0].equipment, 'Etcher 2');
  assert.match(r.drops[0].message, /Etcher 2 in Etching: first pass yield 88\.3% vs 98\.1%/);
});

test('ignores old steps and tiny samples', () => {
  const lots = [
    lot({ key: 'A', steps: [step('Etching', 'Etcher 1', 200, 0, 0), step('Etching', 'Etcher 2', 10, 0, 5)] }),
    lot({ key: 'B', steps: [step('Etching', 'Etcher 3', 200, 0, 60, '2026-01-01')] }),
  ];
  assert.equal(yieldDrops(lots, '2026-12-13').drops.length, 0);
});
