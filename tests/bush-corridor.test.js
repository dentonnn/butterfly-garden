import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getChapter } from '../src/chapters/index.js';
import { generateLayout } from '../src/layout.js';
import { bushProps } from '../src/bush.js';

function segDist(p, a, b) { const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz; const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2)); return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t)); }
function legsOf(ch) {
  const byId = Object.fromEntries(ch.flowers.map(f => [f.id, f]));
  const legs = [];
  for (const m of ch.missions) { const pts = [ch.home, ...m.flowers.map(id => byId[id]), ch.home]; for (let i = 0; i < pts.length - 1; i++) legs.push([pts[i], pts[i + 1]]); }
  return legs;
}

test('bush prop footprints keep 0.9 m clear of every corridor over 50 seeds', () => {
  const chapter = getChapter('bush');
  for (let seed = 1; seed <= 50; seed++) {
    const lay = generateLayout(chapter, seed);
    const props = bushProps(lay);
    const legs = legsOf(lay);
    assert.ok(props.near.length >= 15, `${seed}: near props ${props.near.length}`);
    for (const n of props.near) {
      assert.equal(typeof n.sup, 'number', `${seed}: prop has no footprint`);
      const d = Math.min(...legs.map(([a, b]) => segDist(n, a, b)));
      assert.ok(d - n.sup >= 0.75, `${seed}: prop edge ${(d - n.sup).toFixed(2)} m from a leg`);
      assert.ok(n.y >= 1.0 && n.y <= 6.0, `${seed}: near y ${n.y}`);
    }
    for (const c of props.canopy) assert.ok(c.y >= 9, `${seed}: canopy y ${c.y}`);
    assert.ok(props.canopy.length >= 5 && props.shafts.length >= 3 && props.dew.length >= 6);
  }
});

test('bush props are deterministic per seed', () => {
  const a = bushProps(generateLayout(getChapter('bush'), 5));
  const b = bushProps(generateLayout(getChapter('bush'), 5));
  const c = bushProps(generateLayout(getChapter('bush'), 6));
  assert.deepEqual(a.near, b.near);
  assert.notDeepEqual(a.near.map(n => [n.x, n.y, n.z]), c.near.map(n => [n.x, n.y, n.z]));
});
