import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSave } from '../src/save.js';

test('nothing saved, or a finished run, means no continue', () => {
  assert.equal(normalizeSave(null), null);
  assert.equal(normalizeSave(undefined), null);
  assert.equal(normalizeSave({ seed: 123, done: true }), null);
  assert.equal(normalizeSave('nonsense'), null);
});

test('a shuffle-only save (seed alone) loads with empty progress', () => {
  assert.deepEqual(normalizeSave({ seed: 42, done: false }), {
    missionIndex: 0, gifts: [], discoveries: [], layers: [], pantry: 0, rewards: [],
  });
});

test('a real save keeps its progress and repairs wrong types', () => {
  const s = normalizeSave({
    seed: 7, missionIndex: 2, gifts: ['dew'], discoveries: [{ id: 'x' }], layers: ['bass'], pantry: 3, rewards: ['friend'],
  });
  assert.equal(s.missionIndex, 2);
  assert.deepEqual(s.gifts, ['dew']);
  assert.deepEqual(s.layers, ['bass']);
  assert.equal(s.pantry, 3);
  assert.deepEqual(s.rewards, ['friend']);
  const bad = normalizeSave({ missionIndex: -3, gifts: 'dew', pantry: 'two', rewards: {} });
  assert.equal(bad.missionIndex, 0);
  assert.deepEqual(bad.gifts, []);
  assert.equal(bad.pantry, 0);
  assert.deepEqual(bad.rewards, []);
});
