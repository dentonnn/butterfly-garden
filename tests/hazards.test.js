import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkHazards, branchPushOut, inShade, nearestLeaf, onLeaf,
  createWebTrap, wiggle, isFree, WEB_WIGGLES_TO_ESCAPE,
  createEncounter, stepEncounter,
} from '../src/hazards.js';

const hazards = [
  { type: 'web', x: 0, y: 1.5, z: 0, r: 1.0, rot: 0 },
  { type: 'branch', x: 10, y: 1.5, z: 0, len: 6, rot: 0, r: 0.25 }, // runs along +z from (10, 1.5, -3) to (10, 1.5, 3)
  { type: 'rain', x: -10, z: 0, r: 3 },
];

test('web catches inside its radius, not outside', () => {
  assert.ok(checkHazards({ x: 0.3, y: 1.6, z: 0.2 }, hazards).web);
  assert.equal(checkHazards({ x: 2, y: 1.5, z: 0 }, hazards).web, null);
});

test('branch hits near its axis along its length, misses beyond its ends', () => {
  assert.ok(checkHazards({ x: 10.3, y: 1.5, z: 1 }, hazards).branch);
  assert.equal(checkHazards({ x: 10.3, y: 1.5, z: 5 }, hazards).branch, null);
  assert.equal(checkHazards({ x: 12, y: 1.5, z: 0 }, hazards).branch, null);
});

test('rain is a vertical column', () => {
  assert.equal(checkHazards({ x: -10, y: 5, z: 1 }, hazards).rain, true);
  assert.equal(checkHazards({ x: -5, y: 1, z: 0 }, hazards).rain, false);
});

test('branchPushOut moves the butterfly at least 0.5 m off the axis', () => {
  const b = { x: 10.1, y: 1.5, z: 0 };
  const p = branchPushOut(b, hazards[1]);
  assert.ok(Math.hypot(p.x - 10, p.y - 1.5) >= 0.5 - 1e-9);
});

test('shade under a canopy', () => {
  const trees = [{ x: 0, z: 0, h: 10 }];
  assert.equal(inShade({ x: 2, y: 1.5, z: 2 }, trees), true);
  assert.equal(inShade({ x: 8, y: 1.5, z: 0 }, trees), false);
  assert.equal(inShade({ x: 0, y: 9.5, z: 0 }, trees), false);
});

test('nearest leaf and onLeaf', () => {
  const leaves = [{ x: 0, z: 0 }, { x: 10, z: 0 }];
  assert.equal(nearestLeaf({ x: 7, z: 1 }, leaves), leaves[1]);
  assert.equal(onLeaf({ x: 10.5, y: 1.2, z: 0.5 }, leaves[1]), true);
  assert.equal(onLeaf({ x: 10.5, y: 4, z: 0.5 }, leaves[1]), false);
  assert.equal(onLeaf({ x: 13, y: 1, z: 0 }, leaves[1]), false);
  // macro leaves (the bush) widen the hide volume to match the visible leaf and its glow ring
  assert.equal(onLeaf({ x: 13, y: 1, z: 0 }, leaves[1], 4, 2.6), true);
  assert.equal(onLeaf({ x: 10.5, y: 1.2, z: 0.5 }, leaves[1], 4, 2.6), true);
  assert.equal(onLeaf({ x: 10.5, y: 2.8, z: 0.5 }, leaves[1], 4, 2.6), false);
  // the bush boundary is the interior of the 4.2 m marker, at the 2.6 m height limit
  assert.equal(onLeaf({ x: 14.19, y: 1, z: 0 }, leaves[1], 4.2, 2.6), true);
  assert.equal(onLeaf({ x: 14.21, y: 1, z: 0 }, leaves[1], 4.2, 2.6), false);
  assert.equal(onLeaf({ x: 10.5, y: 2.61, z: 0.5 }, leaves[1], 4.2, 2.6), false);
});

test('web trap: only direction changes count as wiggles', () => {
  let t = createWebTrap();
  t = wiggle(t, -1); t = wiggle(t, -1); t = wiggle(t, 0);
  assert.equal(t.wiggles, 1);
  t = wiggle(t, 1); t = wiggle(t, -1); t = wiggle(t, 1);
  assert.equal(t.wiggles, WEB_WIGGLES_TO_ESCAPE);
  assert.ok(isFree(t));
});

test('encounter: announce then hunting, hidden when folded on the leaf', () => {
  let e = createEncounter({ mode: 'swoop', hideWindow: 4 });
  assert.equal(e.phase, 'announce');
  e = stepEncounter(e, 1.6, { onLeaf: false, folded: false });
  assert.equal(e.phase, 'hunting');
  e = stepEncounter(e, 1, { onLeaf: true, folded: false });
  assert.equal(e.phase, 'hunting');
  e = stepEncounter(e, 0.1, { onLeaf: true, folded: true });
  assert.equal(e.phase, 'resolved'); assert.equal(e.result, 'hidden');
  e = stepEncounter(e, 3, {});
  assert.equal(e.phase, 'done');
});

test('encounter: window runs out -> swooped in swoop mode, passed in pass mode', () => {
  for (const [mode, result] of [['swoop', 'swooped'], ['pass', 'passed']]) {
    let e = createEncounter({ mode, hideWindow: 4 });
    e = stepEncounter(e, 2, {});
    for (let i = 0; i < 50; i++) e = stepEncounter(e, 0.1, {});
    assert.equal(e.phase, 'resolved'); assert.equal(e.result, result);
  }
});

test('encounter: eyespots and bad taste extend the window', () => {
  let e = createEncounter({ mode: 'swoop', hideWindow: 6, hesitation: 1.5 });
  assert.equal(e.window, 7.5);
  e = stepEncounter(e, 2, {});
  e = stepEncounter(e, 7, {});
  assert.equal(e.phase, 'hunting');
  assert.ok(e.progress > 0.9 && e.progress < 1);
});

test('hide types: fold anywhere for mantis, climb for lizard, leaf otherwise', () => {
  let m = createEncounter({ mode: 'hunt', hideType: 'fold' }); m = stepEncounter(m, 2, {});
  m = stepEncounter(m, 0.1, { folded: true }); assert.equal(m.result, 'hidden');
  let l = createEncounter({ mode: 'hunt', hideType: 'climb' }); l = stepEncounter(l, 2, {});
  l = stepEncounter(l, 0.1, { folded: true, onLeaf: true }); assert.equal(l.phase, 'hunting');
  l = stepEncounter(l, 0.1, { high: true }); assert.equal(l.result, 'hidden');
  let b = createEncounter({ mode: 'hunt' }); b = stepEncounter(b, 2, {});
  b = stepEncounter(b, 0.1, { folded: true }); assert.equal(b.phase, 'hunting');
});

test('swoop is an alias of hunt; announceTime is configurable', () => {
  let e = createEncounter({ mode: 'swoop', announceTime: 2.5 });
  assert.equal(e.mode, 'hunt');
  e = stepEncounter(e, 2, {}); assert.equal(e.phase, 'announce');
  e = stepEncounter(e, 0.6, {}); assert.equal(e.phase, 'hunting');
});

import { trunkPushOut, crossedHole, createChase, stepChase } from '../src/hazards.js';

test('trunk blocks below its top, hollow lets her through the hole only', () => {
  const hz = [{ type: 'trunk', x: 0, z: 0, r: 0.8, top: 5 }, { type: 'hollow', id: 'h', x: 20, z: 0, r: 1.6, top: 7, hole: { y: 2.5, r: 0.9, rot: 0 } }];
  assert.ok(checkHazards({ x: 0.5, y: 1.5, z: 0.4 }, hz).trunk);
  assert.equal(checkHazards({ x: 0.5, y: 6, z: 0.4 }, hz).trunk, null);
  assert.equal(checkHazards({ x: 20, y: 2.5, z: 0 }, hz).trunk, null, 'inside the hole');
  assert.ok(checkHazards({ x: 21.2, y: 2.5, z: 0 }, hz).trunk, 'beside the hole is solid');
  assert.ok(checkHazards({ x: 20, y: 4.5, z: 0 }, hz).trunk, 'above the hole is solid');
  const p = trunkPushOut({ x: 0.3, y: 1, z: 0 }, hz[0]); assert.ok(Math.hypot(p.x, p.z) >= 1.3 - 1e-9);
});

test('crossedHole detects passing through the plane inside the disc', () => {
  const hollow = { type: 'hollow', id: 'h', x: 0, z: 0, r: 1.6, top: 7, hole: { y: 2.5, r: 0.9, rot: 0 } };
  assert.equal(crossedHole({ x: 0.2, y: 2.6, z: -0.5 }, { x: 0.2, y: 2.6, z: 0.5 }, hollow), true);
  assert.equal(crossedHole({ x: 0.2, y: 2.6, z: 0.5 }, { x: 0.2, y: 2.6, z: -0.5 }, hollow), true, 'either direction');
  assert.equal(crossedHole({ x: 1.5, y: 2.6, z: -0.5 }, { x: 1.5, y: 2.6, z: 0.5 }, hollow), false, 'outside the disc');
  assert.equal(crossedHole({ x: 0, y: 2.6, z: -2 }, { x: 0, y: 2.6, z: -1 }, hollow), false, 'did not reach the plane');
});

test('chase: gap shrinks at cruise, grows when boosting, hole bonus, escape and catch', () => {
  let c = createChase({ holes: ['a', 'b'] }); assert.equal(c.phase, 'announce');
  c = stepChase(c, 2.1, { butterflySpeed: 4 }); assert.equal(c.phase, 'chasing'); assert.equal(c.gap, 12);
  c = stepChase(c, 1, { butterflySpeed: 4 }); assert.ok(Math.abs(c.gap - 10.6) < 1e-9);
  c = stepChase(c, 1, { butterflySpeed: 7.2 }); assert.ok(c.gap > 10.6);
  const capped = stepChase({ ...c, gap: 19.9 }, 1, { butterflySpeed: 9 }); assert.equal(capped.gap, 20, 'gap is capped');
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'a' }); assert.equal(c.holeIndex, 1); assert.ok(c.gap > 15);
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'a' }); assert.equal(c.holeIndex, 1, 'same hole again does nothing');
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'b' }); assert.equal(c.phase, 'resolved'); assert.equal(c.result, 'escaped');
  let d = createChase({ holes: ['a'], gap: 1 }); d = stepChase(d, 2.1, { butterflySpeed: 4 }); d = stepChase(d, 1, { butterflySpeed: 4 });
  assert.equal(d.result, 'caught');
});
