import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { buildBush } from '../src/bush.js';
import { paletteFor } from '../src/palette.js';

function pollenRig() {
  const sparks = [{ x: 0, y: 2, z: 0 }, { x: 1, y: 3.5, z: 1 }, { x: -2, y: 1.5, z: 2 }, { x: 3, y: 2.75, z: -1 }];
  const props = { near: [], petals: [], leaves: [], stems: [], canopy: [], shafts: [], dew: [], sparkles: sparks };
  const scene = new THREE.Scene();
  const bu = buildBush(scene, { id: 'bush' }, props, paletteFor({ id: 'bush' }));
  let pollen = null;
  scene.traverse(o => { if (o.isPoints && o.geometry.attributes.position.count === sparks.length) pollen = o; });
  assert.ok(pollen, 'no pollen Points object in the scene');
  bu.reward('pollen');
  return { bu, pollen, p: pollen.geometry.attributes.position, sparks };
}

test('the pollen reward moves every point by its own height budget', () => {
  const { bu, p, sparks } = pollenRig();
  const before = sparks.map((_, i) => p.getY(i));
  bu.update(0.1, 0);
  for (let i = 0; i < sparks.length; i++) {
    assert.ok(Math.abs(p.getY(i) - (before[i] + 0.35 * 0.1)) < 1e-6, `vertex ${i}: ${p.getY(i)} vs ${before[i] + 0.035}`);
  }
});

test('every pollen point wraps inside its own 1.2 m band and stays finite', () => {
  const { bu, p, sparks } = pollenRig();
  const start = sparks.map((s, i) => p.getY(i));
  for (let step = 0; step < 40; step++) bu.update(0.25, step * 0.25);
  for (let i = 0; i < sparks.length; i++) {
    const y = p.getY(i);
    assert.ok(Number.isFinite(y), `vertex ${i} y is ${y}`);
    assert.ok(y >= start[i] - 1e-6, `vertex ${i} fell below its start: ${y} < ${start[i]}`);
    assert.ok(y <= start[i] + 1.2 + 1e-6, `vertex ${i} escaped its band: ${y} > ${start[i] + 1.2}`);
    assert.ok(Number.isFinite(p.getX(i)) && Number.isFinite(p.getZ(i)), `vertex ${i} x/z is not finite`);
  }
});

test('the pollen opacity keeps pulsing while the reward is shown', () => {
  const { bu, pollen } = pollenRig();
  const seen = new Set();
  for (const t of [0, 0.1, 0.2, 0.3]) { bu.update(1 / 60, t); seen.add(+pollen.material.opacity.toFixed(3)); }
  assert.ok(seen.size > 1, 'opacity never changed');
  for (const o of seen) assert.ok(o >= 0.44 && o <= 0.96, `opacity ${o} outside the original 0.7 ± 0.25 range`);
});
