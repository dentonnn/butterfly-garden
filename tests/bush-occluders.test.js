import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { buildBush, bushProps } from '../src/bush.js';
import { buildGarden } from '../src/garden.js';
import { getChapter } from '../src/chapters/index.js';
import { generateLayout } from '../src/layout.js';
import { paletteFor } from '../src/palette.js';
import { groundHeight } from '../src/terrain.js';

const lay = () => generateLayout(getChapter('bush'), 7);

test('the bush hide marker hugs the 4.2 m safe radius and never grows', () => {
  const fake2d = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => fake2d, style: {} }) };
  const chapter = lay();
  const g = buildGarden(new THREE.Scene(), chapter);
  assert.equal(g.leafMeshes.length, chapter.leaves.length);
  for (const m of g.leafMeshes) {
    const outer = () => m.glow.geometry.parameters.outerRadius * m.glow.scale.x;
    const inner = () => m.glow.geometry.parameters.innerRadius * m.glow.scale.x;
    assert.ok(Math.abs(outer() - chapter.hideRadius) < 1e-6, `outer ${outer()} vs hide radius ${chapter.hideRadius}`);
    assert.ok(Math.abs(inner() - 0.85 * chapter.hideRadius) < 1e-6, `inner ${inner()}`);
    // the marker only animates while it is shown, so switch the glow on before sampling phases
    g.setLeafGlow(m.data);
    const opacities = new Set();
    for (const t of [0, 0.26, 0.52, 1.3]) {
      g.update(1 / 60, t);
      assert.equal(m.glow.scale.x, 1, `marker was scaled to ${m.glow.scale.x} at t=${t}`);
      assert.ok(outer() <= chapter.hideRadius + 1e-6, `marker grew to ${outer()} at t=${t}`);
      assert.ok(inner() <= chapter.hideRadius + 1e-6, `marker inner grew to ${inner()} at t=${t}`);
      assert.ok(m.glow.material.opacity >= 0.4 && m.glow.material.opacity <= 0.8, `opacity ${m.glow.material.opacity}`);
      opacities.add(+m.glow.material.opacity.toFixed(3));
    }
    assert.ok(opacities.size > 1, 'the marker pulse is dead: opacity never changed across phases');
  }
});

test('every bush occluder is fadeable and keeps an outline we can hide', () => {
  const chapter = lay();
  const bu = buildBush(new THREE.Scene(), chapter, bushProps(chapter), paletteFor(chapter));
  assert.ok(bu.occluders.length >= 20, `occluders ${bu.occluders.length}`);
  for (const o of bu.occluders) {
    assert.equal(o.material.transparent, true, `${o.geometry.type} is opaque, so fadeOccluders cannot fade it`);
    assert.ok(o.children.some(c => c.name === 'outline'), `${o.geometry.type} has no outline to hide`);
  }
});

test('every tree in the bush has a visible stem matching its collision height', () => {
  const chapter = lay();
  const bu = buildBush(new THREE.Scene(), chapter, bushProps(chapter), paletteFor(chapter));
  for (const t of chapter.trees) {
    const base = groundHeight(t.x, t.z, chapter.hills ?? []);
    const y = base + t.h * 2.2 / 2;
    const stem = bu.occluders.find(o => Math.abs(o.position.x - t.x) < 0.01 && Math.abs(o.position.z - t.z) < 0.01 && Math.abs(o.position.y - y) < 0.01);
    assert.ok(stem, `tree at ${t.x},${t.z} is an invisible obstacle`);
  }
});

test('the camera fade really fades a bush stem and hides its outline', () => {
  const fake2d = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => fake2d, style: {} }) };
  const g = buildGarden(new THREE.Scene(), lay());
  const o = g.occluders.find(x => x.geometry.type === 'CylinderGeometry');
  assert.ok(o, 'no stem occluder to test');
  const outline = o.children.find(c => c.name === 'outline');
  assert.ok(outline, 'stem occluder has no outline');
  const p = new THREE.Vector3(); o.getWorldPosition(p);
  const at = (dx, dy, dz) => p.clone().add(new THREE.Vector3(dx, dy, dz));
  g.fadeOccluders(at(3, 0, 0), at(-3, 0, 0));
  assert.ok(Math.abs(o.material.opacity - 0.22) < 0.01, `opacity ${o.material.opacity}`);
  assert.equal(outline.visible, false);
  g.fadeOccluders(at(0, 40, 0), at(0, 50, 0));
  assert.equal(o.material.opacity, 1);
  assert.equal(outline.visible, true);
});

test('the fade clears a leaf the camera is buried inside', () => {
  const fake2d = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => fake2d, style: {} }) };
  const g = buildGarden(new THREE.Scene(), lay());
  const box = new THREE.Box3();
  let leaf = null, at = null;
  for (const o of g.occluders) {
    box.setFromObject(o);
    const size = box.getSize(new THREE.Vector3());
    if (size.y < 2 && Math.max(size.x, size.z) > 3) { leaf = o; at = box.getCenter(new THREE.Vector3()); break; }
  }
  assert.ok(leaf, 'no leaf slab to bury the camera in');
  const outline = leaf.children.find(c => c.name === 'outline');
  g.fadeOccluders(at, at.clone().add(new THREE.Vector3(0, 0, 20)));
  assert.ok(Math.abs(leaf.material.opacity - 0.22) < 0.01, `opacity ${leaf.material.opacity}`);
  assert.equal(outline.visible, false);
});
