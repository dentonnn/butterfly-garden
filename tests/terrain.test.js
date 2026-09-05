import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight } from '../src/terrain.js';
test('gaussian hills: peak at centre, part height near r/1.2, ~0 far away, flat with none', () => {
  const hills = [{ x: 10, z: 0, r: 6, h: 3 }];
  assert.ok(Math.abs(groundHeight(10, 0, hills) - 3) < 1e-9);
  assert.ok(groundHeight(14, 0, hills) > 1 && groundHeight(14, 0, hills) < 2.5);
  assert.ok(groundHeight(40, 0, hills) < 0.01);
  assert.equal(groundHeight(0, 0, []), 0); assert.equal(groundHeight(0, 0), 0);
});
