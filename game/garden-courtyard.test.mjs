import test from 'node:test';
import assert from 'node:assert/strict';
import { COURTYARD_KEY, loadCourtyard, normalizeLayout, saveCourtyard } from './extension/garden/state.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('H4 restores all furniture choices and gives its ten points only on first completion', () => {
  const storage = memoryStorage();
  assert.equal(loadCourtyard(storage).points, 0);
  const first = saveCourtyard(storage, { bench: 1, planter: 0, lamp: 1 });
  assert.equal(first.firstCompletion, true);
  assert.deepEqual(loadCourtyard(storage).layout, { bench: 1, planter: 0, lamp: 1 });
  assert.equal(loadCourtyard(storage).points, 10);
  const later = saveCourtyard(storage, { bench: 0, planter: 1, lamp: 0 });
  assert.equal(later.firstCompletion, false);
  assert.equal(later.state.points, 10);
  assert.deepEqual(loadCourtyard(storage).layout, later.state.layout);
});

test('broken and incompatible stored data do not break the activity or invent points', () => {
  const storage = memoryStorage();
  for (const text of ['{broken', 'null', '{"version":9,"completed":true}']) {
    storage.setItem(COURTYARD_KEY, text);
    assert.equal(loadCourtyard(storage).completed, false);
    assert.equal(loadCourtyard(storage).points, 0);
  }
  assert.deepEqual(normalizeLayout({ bench: -1, planter: 99, lamp: 1, other: 1 }), { bench: 0, planter: 0, lamp: 1 });
  storage.setItem(COURTYARD_KEY, '{"version":1,"completed":true,"points":9999}');
  assert.equal(loadCourtyard(storage).points, 10);
});

test('failed storage writes never report a completed activity', () => {
  const storage = { getItem() { return null; }, setItem() { throw new Error('Storage full'); } };
  assert.throws(() => saveCourtyard(storage, { bench: 1, planter: 1, lamp: 1 }), /Storage full/);
  assert.equal(loadCourtyard(storage).completed, false);
  assert.equal(loadCourtyard({ getItem() { throw new Error('Storage disabled'); } }).completed, false);
});
