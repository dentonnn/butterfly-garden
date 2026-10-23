import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, getTrack, noteFreq } from '../src/music/tracks.js';

test('noteFreq', () => {
  assert.ok(Math.abs(noteFreq('A4') - 440) < 1e-6);
  assert.ok(Math.abs(noteFreq('C4') - 261.63) < 0.01);
  assert.ok(Math.abs(noteFreq('F#3') - 185.0) < 0.01);
});
test('seven tracks, patterns match step count, notes valid', () => {
  assert.equal(TRACKS.length, 7);
  for (const t of TRACKS) {
    for (const name of ['pluck', 'bass', 'chimes', 'melody2']) {
      const p = t.patterns[name]; assert.equal(p.length, t.steps, `${t.id}.${name}`);
      for (const n of p) if (n) assert.ok(noteFreq(n) > 20, `${t.id} bad note ${n}`);
    }
    for (const n of t.pad) assert.ok(noteFreq(n) > 20);
    assert.ok(t.tempo >= 60 && t.tempo <= 120);
  }
  assert.equal(getTrack('nope').id, TRACKS[0].id);
});
