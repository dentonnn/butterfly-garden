import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { buildGarden } from '../src/garden.js';
import { getChapter } from '../src/chapters/index.js';
import { generateLayout } from '../src/layout.js';

const fake2d = new Proxy({}, { get: () => () => {} });
globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => fake2d, style: {} }) };

const spring = () => generateLayout(getChapter('spring'), 7);
const gardenFor = () => buildGarden(new THREE.Scene(), spring());

test('the hedge joins the occluder set, one material each', () => {
  const g = gardenFor();
  const hedge = g.occluders.filter(o => o.userData.hedge);
  assert.equal(hedge.length, 60, `hedge occluders ${hedge.length}`);
  const materials = new Set(hedge.map(o => o.material.uuid));
  assert.equal(materials.size, 60, 'hedge blobs share a material, so fading one fades the ring');
  assert.ok(hedge.every(o => o.material.transparent), 'a hedge blob cannot fade while opaque');
});

test('occlusionDistance measures to a real blocker and reports clear sky', () => {
  const g = gardenFor();
  const canopy = g.occluders.find(o => o.geometry.type === 'IcosahedronGeometry' && !o.userData.hedge);
  assert.ok(canopy, 'no canopy occluder to test');
  const p = new THREE.Vector3(); canopy.getWorldPosition(p);
  const from = p.clone().add(new THREE.Vector3(0, 0, 25));
  const to = p.clone().add(new THREE.Vector3(0, 0, -25));
  const d = g.occlusionDistance(from, to);
  assert.ok(Number.isFinite(d), `expected a hit, got ${d}`);
  assert.ok(d > 20 && d < 30, `hit distance ${d} is not inside the segment`);
  assert.equal(g.occlusionDistance(p.clone().add(new THREE.Vector3(0, 40, 0)), p.clone().add(new THREE.Vector3(0, 50, 0))), Infinity);
});

test('occlusionDistance ignores meshes the meadow gap has hidden', () => {
  const g = gardenFor();
  const hedge = g.occluders.filter(o => o.userData.hedge)[0];
  const p = new THREE.Vector3(); hedge.getWorldPosition(p);
  const from = p.clone().add(new THREE.Vector3(0, 0, 6));
  const to = p.clone().add(new THREE.Vector3(0, 0, -6));
  hedge.visible = false;
  assert.equal(g.occlusionDistance(from, to), Infinity);
  hedge.visible = true;
  assert.ok(Number.isFinite(g.occlusionDistance(from, to)), 'a visible hedge blob should block again');
});

test('fading is deeper than before, and an off-centre butterfly still clears the canopy', () => {
  const g = gardenFor();
  const canopy = g.occluders.find(o => o.geometry.type === 'IcosahedronGeometry' && !o.userData.hedge);
  canopy.geometry.computeBoundingSphere();
  const R = canopy.geometry.boundingSphere.radius;
  const c = new THREE.Vector3(); canopy.getWorldPosition(c);
  const camera = c.clone().add(new THREE.Vector3(0, 0, R + 6));
  // aim just past the canopy: the centre ray misses, one sampled ray ends inside it
  const to = c.clone().add(new THREE.Vector3(R + 0.2, 0, 0));
  g.fadeOccluders(camera, to);
  assert.ok(Math.abs(canopy.material.opacity - 0.12) < 1e-6, `opacity ${canopy.material.opacity}`);
  assert.equal(canopy.children.find(ch => ch.name === 'outline')?.visible, false);
});

test('fading eases in over a few frames instead of snapping', () => {
  const g = gardenFor();
  const canopy = g.occluders.find(o => o.geometry.type === 'IcosahedronGeometry' && !o.userData.hedge);
  canopy.geometry.computeBoundingSphere();
  const c = new THREE.Vector3(); canopy.getWorldPosition(c);
  const camera = c.clone().add(new THREE.Vector3(0, 0, 30));
  const to = c.clone().add(new THREE.Vector3(0, 0, -30));
  g.fadeOccluders(camera, to, 1 / 60);
  const first = canopy.material.opacity;
  assert.ok(first > 0.12 && first < 1, `first frame ${first} should be part-way, not a snap`);
  for (let i = 0; i < 60; i++) g.fadeOccluders(camera, to, 1 / 60);
  assert.ok(Math.abs(canopy.material.opacity - 0.12) < 0.02, `settled at ${canopy.material.opacity}`);
  // and it eases back out again
  g.fadeOccluders(camera, c.clone().add(new THREE.Vector3(0, 60, 0)), 1 / 60);
  assert.ok(canopy.material.opacity > 0.12 && canopy.material.opacity < 0.9, `returning ${canopy.material.opacity}`);
});
