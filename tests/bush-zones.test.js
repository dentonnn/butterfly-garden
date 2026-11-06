import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bushZones, ZONE_KINDS } from '../src/bush-zones.js';
import { getChapter } from '../src/chapters/index.js';

const raw = () => getChapter('bush');
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const segDist = (p, a, b) => {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
};
const legsOf = (ch) => {
  const byId = Object.fromEntries(ch.flowers.map(f => [f.id, f]));
  const legs = [];
  for (const m of ch.missions) { const pts = [ch.home, ...m.flowers.map(id => byId[id]), ch.home]; for (let i = 0; i < pts.length - 1; i++) legs.push([pts[i], pts[i + 1]]); }
  return legs;
};

test('the generator is deterministic', () => {
  assert.deepEqual(bushZones(raw(), 77), bushZones(raw(), 77));
  assert.notDeepEqual(bushZones(raw(), 77), bushZones(raw(), 78));
});

test('zones are inside the fence, apart, and always include an open one', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const ch = raw(); const { zones } = bushZones(ch, seed);
    assert.ok(zones.length >= 4 && zones.length <= 6, `seed ${seed}: ${zones.length} zones`);
    assert.ok(zones.some(z => z.kind === 'open'), `seed ${seed}: no open zone`);
    for (const z of zones) {
      assert.ok(ZONE_KINDS.includes(z.kind), z.kind);
      assert.ok(z.r >= 6 && z.r <= 12, `seed ${seed}: radius ${z.r}`);
      assert.ok(dist(z, ch.home) + z.r <= ch.fenceRadius, `seed ${seed}: zone escapes the fence`);
    }
    for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++) {
      assert.ok(dist(zones[i], zones[j]) >= 10, `seed ${seed}: zones ${i}/${j} too close`);
    }
  }
});

test('every structural stem keeps the mission legs, flowers and leaves clear', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const ch = raw(); const { stems } = bushZones(ch, seed);
    for (const s of stems) {
      for (const [a, b] of legsOf(ch)) assert.ok(segDist(s, a, b) >= 3, `seed ${seed}: stem blocks a leg`);
      for (const f of ch.flowers) assert.ok(dist(s, f) >= 4, `seed ${seed}: stem crowds ${f.id}`);
      for (const l of ch.leaves) assert.ok(dist(s, l) >= 3, `seed ${seed}: stem crowds a hide leaf`);
      assert.ok(dist(s, ch.home) <= ch.fenceRadius - 2, `seed ${seed}: stem outside`);
    }
    for (const s of stems) assert.ok(stems.filter(o => o !== s).every(o => dist(o, s) >= 3), `seed ${seed}: stems overlap`);
  }
});

test('decorative structures stay below the soft ceiling', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { structures } = bushZones(raw(), seed);
    for (const p of [...structures.petals, ...structures.leaves, ...structures.bridges]) {
      assert.ok(p.y > 0.5 && p.y <= 5.5, `seed ${seed}: ${p.zone} at ${p.y} m`);
    }
    for (const c of structures.canopy) assert.ok(c.y >= 8 && c.y <= 14, `seed ${seed}: canopy at ${c.y}`);
  }
});

test('the prop budget stays bounded', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { stems, structures } = bushZones(raw(), seed);
    assert.ok(stems.length <= 22, `stems ${stems.length}`);
    assert.ok(structures.petals.length <= 30);
    assert.ok(structures.leaves.length <= 40);
    assert.ok(structures.bridges.length <= 10);
    assert.ok(structures.canopy.length <= 15);
    assert.ok(structures.mist.length <= 6);
  }
});

import { generateLayout } from '../src/layout.js';

test('production layouts keep the promise: stems exist, forests are forests, landmarks are real', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const lay = generateLayout(raw(), seed);
    const z = lay.zones;
    assert.ok(z.stems.length >= 1, `seed ${seed}: a bush with no structure at all`);
    z.zones.forEach((zone, i) => {
      if (zone.kind === 'stemforest') {
        const n = z.stems.filter(st => st.zoneIndex === i).length;
        assert.ok(n >= 4, `seed ${seed}: stemforest with ${n} stems`);
      }
      if (zone.kind !== 'open') assert.ok(zone.landmark, `seed ${seed}: ${zone.kind} has no landmark`);
    });
  }
});

test('decorative zone props keep clear of every flower', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const lay = generateLayout(raw(), seed);
    const s = lay.zones.structures;
    for (const p of [...s.petals, ...s.leaves, ...s.bridges]) {
      for (const f of lay.flowers) {
        assert.ok(Math.hypot(p.x - f.x, p.z - f.z) >= 2.2, `seed ${seed}: ${p.zone} prop crowds ${f.id}`);
      }
    }
  }
});
