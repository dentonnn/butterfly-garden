import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/chapters/index.js';
import { generateLayout } from '../src/layout.js';

const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function segDist(p, a, b) { const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz; const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2)); return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t)); }

for (const ch of CHAPTERS) {
  test(`layout rules hold for ${ch.id} over 20 seeds`, () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = generateLayout(ch, seed);
      const home = g.home, byId = Object.fromEntries(g.flowers.map(f => [f.id, f]));
      assert.equal(g.flowers.length, ch.flowers.length); assert.deepEqual(g.flowers.map(f => f.id), ch.flowers.map(f => f.id));
      const garden = g.flowers.filter(f => !f.meadow), meadow = g.flowers.filter(f => f.meadow);
      for (const f of garden) { const r = d(f, home); const [lo, hi] = ch.biome === 'bush' ? [0.37 * ch.fenceRadius, 0.73 * ch.fenceRadius] : [9, 22.5]; assert.ok(r >= lo && r <= hi, `${ch.id}/${seed}: ${f.id} at ${r}`); assert.ok(d(f, g.pond) >= g.pond.r + 2.9, `${f.id} in the pond`); }
      for (let i = 0; i < garden.length; i++) for (let j = i + 1; j < garden.length; j++) assert.ok(d(garden[i], garden[j]) >= 7.9, `${ch.id}/${seed}: ${garden[i].id} and ${garden[j].id} too close`);
      for (const f of meadow) { const r = d(f, home); assert.ok(r >= 53 && r <= 61, `meadow ${f.id} at ${r}`); }
      for (const h of g.hills) assert.ok(d(h, home) >= 7);
      assert.ok(g.leaves.length >= 6);
      for (const l of g.leaves) for (const f of g.flowers) assert.ok(d(l, f) >= 3, 'leaf on a flower');
      const legs = [];
      for (const m of g.missions) { const pts = [home, ...m.flowers.map(id => byId[id]), home]; for (let i = 0; i < pts.length - 1; i++) legs.push([pts[i], pts[i + 1], m, i]); }
      const [ylo, yhi] = ch.biome === 'bush' ? [2.2, 3.4] : [1.3, 1.7];
      for (const h of g.hazards) {
        if (h.type === 'web' || h.type === 'branch') { assert.ok(legs.some(([a, b]) => segDist(h, a, b) <= 3.2), `${h.type} not on a leg`); assert.ok(h.y >= ylo && h.y <= yhi); }
        if (h.type === 'trunk') { const rr = ch.biome === 'bush' ? 1.6 : 0.6; for (const f of g.flowers) assert.ok(d(h, f) >= 4, 'trunk on a flower'); for (const [a, b] of legs.filter(([a, b]) => !a.meadow && !b.meadow)) assert.ok(segDist(h, a, b) >= 2.4, 'trunk blocking a leg'); assert.ok(h.r <= rr && h.top > (ch.biome === 'bush' ? 12 : 2), `${ch.id}/${seed}: trunk r ${h.r} top ${h.top}`); }
        assert.ok(h.type === 'hollow' || h.meadow || d(h, home) <= g.fenceRadius + 1, 'hazard outside the fence');
      }
      for (const m of g.missions) for (const p of m.predators) if (p.type === 'kite') {
        const pts = [home, ...m.flowers.map(id => byId[id]), home]; const a = pts[p.leg], b = pts[p.leg + 1];
        for (const id of p.holes) { const h = g.hazards.find(x => x.type === 'hollow' && x.id === id); assert.ok(h, `hollow ${id} exists`); assert.ok(segDist(h, a, b) <= 0.5, `hollow ${id} on the chase leg`); const along = ((h.x - a.x) * (b.x - a.x) + (h.z - a.z) * (b.z - a.z)) / (d(a, b) ** 2); assert.ok(along > 0.2 && along < 0.85, `hollow ${id} placed ${along} along`); assert.ok(Math.abs(Math.atan2(b.x - a.x, b.z - a.z) - h.hole.rot) < 0.02, 'hole faces along the leg'); }
      }
      for (const th of g.weather.thermals) for (const t of g.trees) assert.ok(d(th, t) >= 5, 'thermal under a tree');
      assert.ok(g.trees.length >= 6);
    }
  });
}

test('deterministic per seed, different across seeds', () => {
  const a = generateLayout(CHAPTERS[0], 5), b = generateLayout(CHAPTERS[0], 5), c = generateLayout(CHAPTERS[0], 6);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.flowers.map(f => [f.x, f.z]), c.flowers.map(f => [f.x, f.z]));
  assert.equal(a.seed, 5);
});
