import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, getChapter } from '../src/chapters/index.js';

test('chapters, ids unique, getChapter falls back to spring, bush unlocks last', () => {
  assert.deepEqual(CHAPTERS.map(c => c.id), ['spring', 'autumn', 'winter', 'bush']);
  assert.equal(getChapter('bush').id, 'bush');
  assert.equal(getChapter('nope').id, 'spring');
});

for (const ch of CHAPTERS) {
  test(`chapter ${ch.id} is well formed`, () => {
    const ids = new Set(ch.flowers.map(f => f.id));
    assert.equal(ids.size, ch.flowers.length, 'flower ids unique');
    assert.ok(ch.look && ch.tracks.length >= 1 && ch.drainRate > 0 && ['third', 'restart-leg'].includes(ch.predatorCost));
    assert.ok(ch.leaves.length >= 3);
    assert.ok(Array.isArray(ch.hills) && ch.weather && ch.weather.wind, 'hills and weather present');
    const hollowIds = new Set(ch.hazards.filter(h => h.type === 'hollow').map(h => h.id));
    for (const f of ch.flowers) assert.ok(f.gift && f.fact && f.musicLayer, `${f.id} has gift, fact, layer`);
    for (const [i, m] of ch.missions.entries()) {
      assert.equal(m.flowers.length, 3, `mission ${i} has three flowers`);
      for (const id of m.flowers) assert.ok(ids.has(id), `mission ${i} unknown flower ${id}`);
      if (m.open) { for (const id of m.open) assert.ok(ids.has(id)); for (const id of m.flowers) assert.ok(m.open.includes(id), `mission ${i} target ${id} must be open`); }
      assert.ok(Array.isArray(m.predators));
      for (const p of m.predators) {
        assert.ok(['bulbul', 'dragonfly', 'sparrow', 'mantis', 'lizard', 'kite', 'wasp'].includes(p.type));
        assert.ok(['pass', 'hunt', 'chase'].includes(p.mode)); assert.ok(p.leg >= 0 && p.leg <= 3, 'leg 0..3 (3 = flight home)');
        if (p.type === 'kite') { assert.equal(p.mode, 'chase'); assert.ok(p.holes.length >= 1); for (const id of p.holes) assert.ok(hollowIds.has(id), `${ch.id}: unknown hollow ${id}`); }
      }
      if (m.wind) assert.ok(m.wind.strength > 0);
      if (m.sunset) assert.ok(m.sunset >= 60);
      assert.ok(m.reward && m.reward.effect && m.reward.card);
    }
    if (ch.goal) assert.equal(ch.goal.type, 'pantry');
  });
}

test('every predator type gets a pass before a hunt within its chapter', () => {
  for (const ch of CHAPTERS) {
    const seen = new Set();
    for (const m of ch.missions) for (const p of m.predators) {
      if (p.mode === 'chase') continue;
      if (p.mode === 'hunt') assert.ok(seen.has(p.type), `${ch.id}: ${p.type} hunts before a free pass`);
      seen.add(p.type);
    }
  }
});
