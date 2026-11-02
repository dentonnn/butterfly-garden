import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guidePoint } from '../src/guide.js';

test('the guide sits ahead of her on the line to the target', () => {
  const from = { x: 0, y: 2, z: 0 }, to = { x: 10, y: 2, z: 0 };
  const p = guidePoint(from, to, { ahead: 4, lift: 1 });
  assert.deepEqual({ x: p.x, y: p.y, z: p.z }, { x: 4, y: 3, z: 0 });
  assert.equal(p.dist, 10);
});

test('the guide never overshoots a close target', () => {
  const p = guidePoint({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { ahead: 4 });
  assert.ok(Math.abs(p.x - 1.2) < 1e-9, `x ${p.x}`);
});

test('no target or no distance means no guide', () => {
  assert.equal(guidePoint(null, { x: 1, y: 1, z: 1 }), null);
  assert.equal(guidePoint({ x: 0, y: 0, z: 0 }, null), null);
  assert.equal(guidePoint({ x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: 1 }), null);
});
