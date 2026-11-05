import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, sceneDuration } from '../src/story.js';
import { cameraAt, createPlayer, shouldPlayOpen } from '../src/cutscene.js';

const anchor = { x: 1, y: 2, z: -3 };

test('every scene is at most twenty seconds and has beats', () => {
  for (const [id, scene] of Object.entries(SCENES)) {
    assert.equal(scene.id, id);
    assert.ok(scene.beats.length >= 2, `${id} needs at least two beats`);
    const d = sceneDuration(scene);
    assert.ok(d <= 20, `${id} runs ${d}s`);
    for (const b of scene.beats) assert.ok(b.text.trim().length > 0 && b.seconds > 0, `${id} has an empty beat`);
  }
});

test('the camera starts at the wide radius and ends close, always on the anchor', () => {
  const scene = SCENES['spring-open'];
  const a = cameraAt(scene, anchor, 0);
  const b = cameraAt(scene, anchor, sceneDuration(scene));
  const dist = (p) => Math.hypot(p.position.x - anchor.x, p.position.z - anchor.z);
  assert.ok(Math.abs(dist(a) - scene.radius[0]) < 1e-9, `start ${dist(a)}`);
  assert.ok(Math.abs(dist(b) - scene.radius[1]) < 1e-9, `end ${dist(b)}`);
  assert.ok(Math.abs(a.position.y - (anchor.y + scene.height[0])) < 1e-9);
  for (const p of [a, b]) assert.deepEqual(p.look, { x: anchor.x, y: anchor.y + 2, z: anchor.z });
  const beyond = cameraAt(scene, anchor, sceneDuration(scene) + 10);
  assert.ok(Math.abs(dist(beyond) - scene.radius[1]) < 1e-9, 'past the end stays at the final framing');
});

test('the camera sweeps around the anchor', () => {
  const scene = SCENES['autumn-open'];
  const a = cameraAt(scene, anchor, 0).position;
  const b = cameraAt(scene, anchor, sceneDuration(scene)).position;
  const angle = (p) => Math.atan2(p.x - anchor.x, p.z - anchor.z);
  assert.ok(Math.abs(angle(b) - angle(a)) > 0.1, 'the view should move, not just zoom');
});

test('the player fires every beat once, in order, then ends once', () => {
  const scene = SCENES['winter-open'];
  const beats = [], ends = [];
  const p = createPlayer(scene, { onBeat: (i) => beats.push(i), onEnd: () => ends.push(1) });
  const total = sceneDuration(scene);
  for (let i = 0; i < 200; i++) p.tick(total / 100);
  assert.deepEqual(beats, scene.beats.map((_, i) => i));
  assert.equal(ends.length, 1);
  assert.ok(p.done);
  p.tick(1);
  assert.equal(ends.length, 1, 'ending is idempotent');
});

test('skipping ends the scene immediately and only once', () => {
  const ends = [];
  const p = createPlayer(SCENES.intro, { onEnd: () => ends.push(1) });
  p.tick(0.1);
  p.skip();
  assert.equal(ends.length, 1);
  p.skip();
  p.tick(5);
  assert.equal(ends.length, 1, 'a second skip or a tick must not end it again');
});

test('the opening scene plays only on a fresh start', () => {
  const scene = SCENES['spring-open'];
  assert.equal(shouldPlayOpen(scene, { missionIndex: 0, gifts: [], discoveries: [] }), true, 'fresh start');
  assert.equal(shouldPlayOpen(scene, { missionIndex: 1, gifts: [], discoveries: [] }), false, 'continued save');
  assert.equal(shouldPlayOpen(scene, { missionIndex: 0, gifts: ['scent'], discoveries: [] }), false, 'a save with gifts');
  assert.equal(shouldPlayOpen(scene, { missionIndex: 0, gifts: [], discoveries: [{ id: 'x' }] }), false, 'a save with discoveries');
  assert.equal(shouldPlayOpen(null, {}), false, 'no scene');
  assert.equal(shouldPlayOpen(scene, { missionIndex: 3 }, true), true, 'replay');
});
