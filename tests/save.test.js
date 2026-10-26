import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSave } from '../src/save.js';

const N = 5; // an ordinary chapter's mission count

test('nothing saved, or a finished run, means no continue', () => {
  assert.equal(normalizeSave(null, N), null);
  assert.equal(normalizeSave(undefined, N), null);
  assert.equal(normalizeSave({ seed: 123, done: true }, N), null);
  assert.equal(normalizeSave('nonsense', N), null);
});

test('a shuffle-only save (seed alone) loads with empty progress', () => {
  assert.deepEqual(normalizeSave({ seed: 42, done: false }, N), {
    missionIndex: 0, gifts: [], discoveries: [], layers: [], pantry: 0, rewards: [],
  });
});

test('a real save keeps its progress and repairs wrong types', () => {
  const s = normalizeSave({
    seed: 7, missionIndex: 2, gifts: ['dew'], discoveries: [{ id: 'x', kind: 'fact', title: 'T', text: 'y' }], layers: ['bass'], pantry: 3, rewards: ['friend'],
  }, N);
  assert.equal(s.missionIndex, 2);
  assert.deepEqual(s.gifts, ['dew']);
  assert.deepEqual(s.layers, ['bass']);
  assert.equal(s.pantry, 3);
  assert.deepEqual(s.rewards, ['friend']);
  const bad = normalizeSave({ missionIndex: -3, gifts: 'dew', pantry: 'two', rewards: {} }, N);
  assert.equal(bad.missionIndex, 0);
  assert.deepEqual(bad.gifts, []);
  assert.equal(bad.pantry, 0);
  assert.deepEqual(bad.rewards, []);
});

test('a mission index that cannot exist rejects the whole save', () => {
  assert.equal(normalizeSave({ missionIndex: N }, N), null, 'index equal to the mission count');
  assert.equal(normalizeSave({ missionIndex: 999 }, N), null);
  assert.equal(normalizeSave({ missionIndex: N - 1 }, N).missionIndex, N - 1, 'the last real mission still loads');
  assert.equal(normalizeSave({ missionIndex: -1 }, N).missionIndex, 0, 'negative falls back to the first mission');
  assert.equal(normalizeSave({ missionIndex: 1.5 }, N).missionIndex, 0, 'noninteger falls back');
  assert.equal(normalizeSave({ missionIndex: 'two' }, N).missionIndex, 0);
  assert.equal(normalizeSave({}, N).missionIndex, 0);
});

test('an invalid mission count rejects the save rather than guessing a range', () => {
  for (const count of [0, -1, 2.5, '5', NaN, Infinity, undefined, null]) {
    assert.equal(normalizeSave({ missionIndex: 0 }, count), null, `missionCount ${String(count)}`);
  }
});

test('malformed entries are dropped and entry shapes are repaired', () => {
  const s = normalizeSave({
    missionIndex: 1,
    gifts: ['dew', 3, null, { id: 'x' }, 'feast', ['nope']],
    layers: ['bass', false, 7],
    rewards: ['friend', 0, null],
    discoveries: [
      { kind: 'fact', id: 'a', title: 'A', text: 'aa' },
      { kind: 'gift', id: 'b', title: 'B', text: 'bb', flowerId: 'clover' },
      { kind: 'gift', id: 'c', title: 'C', text: 'cc', flowerId: 7 },
      { kind: 'other', id: 'd', title: 'D', text: 'dd' },
      { kind: 'fact', id: 1, title: 'E', text: 'ee' },
      { kind: 'fact', id: 'f', title: 'F' },
      { kind: 'fact', id: 'g', title: 'G', text: 9 },
      null, 'x', [], { kind: 'fact', id: 'h', title: 'H', text: 'hh', extra: 'junk' },
    ],
    pantry: 3.9,
  }, N);
  assert.deepEqual(s.gifts, ['dew', 'feast']);
  assert.deepEqual(s.layers, ['bass']);
  assert.deepEqual(s.rewards, ['friend']);
  assert.deepEqual(s.discoveries, [
    { kind: 'fact', id: 'a', title: 'A', text: 'aa' },
    { kind: 'gift', id: 'b', title: 'B', text: 'bb', flowerId: 'clover' },
    { kind: 'gift', id: 'c', title: 'C', text: 'cc' }, // valid entry, unusable flowerId dropped
    { kind: 'fact', id: 'h', title: 'H', text: 'hh' },
  ]);
  assert.equal(s.pantry, 3);
});

test('pantry is a nonnegative finite integer', () => {
  assert.equal(normalizeSave({ pantry: -4 }, N).pantry, 0);
  assert.equal(normalizeSave({ pantry: 'two' }, N).pantry, 0);
  assert.equal(normalizeSave({ pantry: Infinity }, N).pantry, 0);
  assert.equal(normalizeSave({ pantry: 2.7 }, N).pantry, 2);
  assert.equal(normalizeSave({}, N).pantry, 0);
});
