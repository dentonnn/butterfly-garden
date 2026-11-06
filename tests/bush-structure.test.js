import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { generateLayout } from '../src/layout.js';
import { getChapter } from '../src/chapters/index.js';
import { bushProps, buildBush } from '../src/bush.js';
import { paletteFor } from '../src/palette.js';

const raw = () => getChapter('bush');
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the bush layout carries zones, and every stem has a tree and a matching trunk hazard', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const lay = generateLayout(raw(), seed);
    assert.ok(lay.zones && lay.zones.zones.length >= 4, `seed ${seed}: no zones on the layout`);
    for (const st of lay.zones.stems) {
      assert.ok(lay.trees.some(t => Math.abs(t.x - st.x) < 0.01 && Math.abs(t.z - st.z) < 0.01 && Math.abs(t.h - st.h) < 0.01), `seed ${seed}: stem has no tree`);
      const hz = lay.hazards.find(h => h.type === 'trunk' && Math.abs(h.x - st.x) < 0.01 && Math.abs(h.z - st.z) < 0.01);
      assert.ok(hz, `seed ${seed}: stem has no collision`);
      assert.ok(Math.abs(hz.r - Math.max(0.4, +(st.h * 0.16).toFixed(2))) < 1e-9, `seed ${seed}: wrong stem radius`);
      assert.ok(Math.abs(hz.top - +(st.h * 2.2).toFixed(1)) < 1e-9, `seed ${seed}: wrong stem top`);
    }
  }
});

test('the bigger bush spreads its flowers and hide leaves outward', () => {
  const R = raw().fenceRadius;
  assert.equal(R, 48);
  for (let seed = 1; seed <= 20; seed++) {
    const lay = generateLayout(raw(), seed);
    for (const f of lay.flowers) {
      const r = dist(f, lay.home);
      assert.ok(r >= 0.37 * R && r <= 0.73 * R, `seed ${seed}: ${f.id} at ${r}`);
    }
    assert.ok(lay.leaves.length >= 8, `seed ${seed}: only ${lay.leaves.length} hide leaves`);
    for (const l of lay.leaves) {
      const r = dist(l, lay.home);
      assert.ok(r >= 0.24 * R && r <= 0.61 * R, `seed ${seed}: hide leaf at ${r}`);
    }
  }
});

test('the built bush draws every zone structure and keeps near props out of the open zone', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const lay = generateLayout(raw(), seed);
    const props = bushProps(lay);
    const built = buildBush(new THREE.Scene(), lay, props, paletteFor(lay));
    const zs = lay.zones.structures;
    const expected = zs.petals.length + zs.leaves.length + zs.bridges.length + zs.canopy.length + zs.mist.length;
    assert.equal(built.zonesG.children.length, expected, `seed ${seed}: zone meshes ${built.zonesG.children.length} vs ${expected}`);
    const open = lay.zones.zones.filter(z => z.kind === 'open');
    for (const n of props.near) {
      for (const z of open) assert.ok(dist(n, z) >= z.r - 0.01, `seed ${seed}: a near prop sits in the open zone`);
    }
  }
});
