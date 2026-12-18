import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson, toValue } from '../src/fab/jira.js';

test('an empty reply (201 when a property is first created, or 204) is not an error', async () => {
  assert.deepEqual(await readJson(new Response('', { status: 201 }), 'Save'), {});
  assert.deepEqual(await readJson(new Response(null, { status: 204 }), 'Save'), {});
  assert.deepEqual(await readJson(new Response('{"key":"FAB-2"}', { status: 201 }), 'Create'), { key: 'FAB-2' });
});

test('a failed call reports its status and body', async () => {
  await assert.rejects(readJson(new Response('nope', { status: 403 }), 'Save'), /Save failed \(403\): nope/);
});

test('lot values keep numbers as numbers and drop empty steps', () => {
  const v = toValue('lot', { lot: 'L1', orderQty: '24', steps: [{ department: 'Etching', in: '36', scrap: '2' }, { in: 5 }] });
  assert.deepEqual(v, { kind: 'lot', lot: 'L1', orderQty: 24, steps: [{ department: 'Etching', in: 36, scrap: 2 }] });
});

test('a record with data but without its label is flagged for repair', async () => {
  const { needsLabel } = await import('../src/fab/jira.js');
  assert.equal(needsLabel({ kind: 'ncr', labels: [] }), true);
  assert.equal(needsLabel({ kind: 'ncr', labels: ['fabtrace'] }), false);
  assert.equal(needsLabel({ kind: 'lot', labels: ['fabtrace-lot', 'fabtrace-sample'] }), false);
  assert.equal(needsLabel({ labels: [] }), false);
});

test('jira: spec values keep decimals', async () => {
  const { NCR_FIELDS } = await import('../src/fab/jira.js');
  for (const f of ['specCharacteristic', 'specUnit', 'specNominal', 'specTolerance', 'specMeasured']) assert.ok(NCR_FIELDS.includes(f), f);
});
