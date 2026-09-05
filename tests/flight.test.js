import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createButterfly, step, LIMITS, RATES, wrapAngle, headingTo, distanceXZ, speedTarget } from '../src/flight.js';

const DT = 1 / 60;
const NONE = { turn: 0, climb: 0, fold: false };
function run(b, n, input, target, opts) { for (let i = 0; i < n; i++) b = step(b, input, target, DT, opts); return b; }

test('wrapAngle keeps angles in (-pi, pi]', () => {
  assert.ok(Math.abs(wrapAngle(3 * Math.PI) - Math.PI) < 1e-9);
  assert.ok(Math.abs(wrapAngle(-3 * Math.PI) - Math.PI) < 1e-9 || Math.abs(wrapAngle(-3 * Math.PI) + Math.PI) < 1e-9);
  assert.equal(wrapAngle(0.5), 0.5);
});

test('headingTo: +x target is heading pi/2, +z target is heading 0', () => {
  assert.ok(Math.abs(headingTo({ x: 0, z: 0 }, { x: 10, z: 0 }) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(headingTo({ x: 0, z: 0 }, { x: 0, z: 10 })) < 1e-9);
});

test('magnet turns the butterfly toward the target and gets it there', () => {
  let b = createButterfly({ x: 0, y: 1.5, z: 0, heading: 0 });
  const target = { x: 12, y: 1.5, z: 0 };
  let best = Infinity;
  for (let i = 0; i < 60 * 12; i++) { b = step(b, NONE, target, DT, { k: 1 }); best = Math.min(best, distanceXZ(b, target)); }
  assert.ok(best < 1.0, `never got closer than ${best}`);
});

test('after two seconds the magnet has the heading pointing at the target', () => {
  let b = createButterfly({ x: 0, y: 1.5, z: 0, heading: 0 });
  const target = { x: 0, y: 1.5, z: -30 }; // directly behind
  b = run(b, 120, NONE, target, { k: 1.5 });
  const err = Math.abs(wrapAngle(headingTo(b, target) - b.heading));
  assert.ok(err < 0.35, `heading error ${err}`);
});

test('held turn input overrides the magnet (with inertia, judged after 1.5 s)', () => {
  let b = createButterfly({ x: 0, y: 1.5, z: 0, heading: 0 });
  const target = { x: 30, y: 1.5, z: 0 }; // magnet wants +pi/2
  b = run(b, 90, { turn: -1, climb: 0, fold: false }, target, { k: 1 });
  assert.ok(b.heading < -1.8, `heading ${b.heading} should have turned right (negative), away from the magnet`);
});

test('k = 0 means free flight: heading does not change without input', () => {
  let b = createButterfly({ heading: 0.3 });
  b = run(b, 60, NONE, { x: 50, y: 1.5, z: 0 }, { k: 0 });
  assert.ok(Math.abs(b.heading - 0.3) < 1e-9);
});

test('cannot dive below minY, and drifts back up to the floor when released', () => {
  let b = createButterfly({ y: 1.0 });
  b = run(b, 180, { turn: 0, climb: -1, fold: false }, null, {});
  assert.ok(b.y >= LIMITS.minY - 1e-9, `y ${b.y}`);
  b = run(b, 180, NONE, null, {});
  assert.ok(b.y >= LIMITS.floor - 0.05, `y ${b.y} should be back near the floor`);
});

test('cannot climb above maxY, and settles back below the ceiling when released', () => {
  let b = createButterfly({ y: 3.0 });
  b = run(b, 300, { turn: 0, climb: 1, fold: false }, null, {});
  assert.ok(b.y <= LIMITS.maxY + 1e-9, `y ${b.y}`);
  b = run(b, 300, NONE, null, {});
  assert.ok(b.y <= LIMITS.ceiling + 0.05, `y ${b.y} should be back under the ceiling`);
});

test('fence turns the butterfly back and never lets it past the radius', () => {
  const fence = { x: 0, z: 0, radius: 20 };
  let b = createButterfly({ x: 15, y: 1.5, z: 0, heading: Math.PI / 2 }); // flying outward
  const far = { x: 200, y: 1.5, z: 0 };
  let maxD = 0;
  for (let i = 0; i < 60 * 8; i++) { b = step(b, { turn: 1, climb: 0, fold: false }, far, DT, { k: 1, fence }); maxD = Math.max(maxD, distanceXZ(b, fence)); }
  assert.ok(maxD <= fence.radius + 1e-6, `went out to ${maxD}`);
  assert.ok(distanceXZ(b, fence) < fence.radius * 0.95, 'should have been turned back inside');
});

test('folded wings hold still', () => {
  let b = createButterfly({ x: 1, y: 1.5, z: 2, heading: 0.7 });
  const b2 = run(b, 60, { turn: 0, climb: 0, fold: true }, { x: 10, y: 1.5, z: 10 }, { k: 1 });
  assert.equal(b2.x, 1); assert.equal(b2.z, 2); assert.equal(b2.folded, true);
});

test('tired butterfly flies slower and sinks', () => {
  const fresh = run(createButterfly({ y: 3 }), 60, NONE, null, {});
  let t = createButterfly({ y: 3 }); t.tired = true;
  t = run(t, 60, NONE, null, {});
  assert.ok(t.z < fresh.z, 'tired should cover less ground');
  assert.ok(t.y < 3, 'tired should sink');
});

test('speedMul scales forward speed (steady state)', () => {
  let slow = createButterfly({}); let fast = createButterfly({}); fast.speedMul = 1.25;
  slow = run(slow, 240, NONE, null, {}); fast = run(fast, 240, NONE, null, {});
  const s0 = slow.z, f0 = fast.z;
  slow = run(slow, 60, NONE, null, {}); fast = run(fast, 60, NONE, null, {});
  assert.ok(Math.abs((fast.z - f0) / (slow.z - s0) - 1.25) < 0.02);
});

test('wind drifts the butterfly sideways, halved by windMul, not while folded', () => {
  const wind = { x: 2, z: 0 };
  const a = run(createButterfly({}), 60, NONE, null, { wind });
  assert.ok(Math.abs(a.x - 2) < 0.05, `drifted ${a.x}, expected ~2 m in 1 s`);
  const h = run(createButterfly({}), 60, NONE, null, { wind, windMul: 0.5 });
  assert.ok(Math.abs(h.x - 1) < 0.05, `halved drift ${h.x}`);
  const f = run(createButterfly({}), 60, { turn: 0, climb: 0, fold: true }, null, { wind });
  assert.equal(f.x, 0);
});

test('wind cannot push her through the fence', () => {
  const fence = { x: 0, z: 0, radius: 10 };
  const b = run(createButterfly({ x: 9, heading: 0 }), 300, NONE, null, { wind: { x: 5, z: 0 }, fence });
  assert.ok(distanceXZ(b, fence) <= fence.radius + 1e-6);
});

test('speed input: boost eases up to 1.8x, slow eases down to 0.5x, release returns to cruise', () => {
  assert.equal(speedTarget(1), 1.8); assert.equal(speedTarget(-1), 0.5); assert.equal(speedTarget(0), 1);
  let b = createButterfly({});
  b = run(b, 30, { turn: 0, climb: 0, fold: false, speed: 1 }, null, {});
  assert.ok(b.speed > RATES.speed * 1.2 && b.speed < RATES.speed * 1.8, `easing up: ${b.speed}`);
  b = run(b, 240, { turn: 0, climb: 0, fold: false, speed: 1 }, null, {});
  assert.ok(Math.abs(b.speed - RATES.speed * 1.8) < 0.05, `at boost: ${b.speed}`);
  b = run(b, 240, { turn: 0, climb: 0, fold: false, speed: -1 }, null, {});
  assert.ok(Math.abs(b.speed - RATES.speed * 0.5) < 0.05, `at slow: ${b.speed}`);
  b = run(b, 240, NONE, null, {});
  assert.ok(Math.abs(b.speed - RATES.speed) < 0.05, `back to cruise: ${b.speed}`);
});

test('turn inertia: turn rate builds up and coasts after release', () => {
  let b = createButterfly({});
  b = step(b, { turn: 1, climb: 0, fold: false }, null, 1 / 60, {});
  assert.ok(b.turnVel > 0 && b.turnVel < RATES.playerTurn * 0.2, `first frame small: ${b.turnVel}`);
  b = run(b, 90, { turn: 1, climb: 0, fold: false }, null, {});
  assert.ok(b.turnVel > RATES.playerTurn * 0.9, `built up: ${b.turnVel}`);
  const h0 = b.heading;
  b = run(b, 10, NONE, null, {});
  assert.ok(wrapAngle(b.heading - h0) > 0.1, 'still turning a little after release');
});

test('vertical inertia and thermal lift', () => {
  let b = createButterfly({ y: 2 });
  b = step(b, { turn: 0, climb: 1, fold: false }, null, 1 / 60, {});
  assert.ok(b.vy > 0 && b.vy < RATES.climb * 0.2, 'climb builds up');
  let l = createButterfly({ y: 2 });
  l = run(l, 120, NONE, null, { lift: 1.5 });
  assert.ok(l.y > 3.5, `thermal lifted her to ${l.y}`);
});

test('terrain: floor and ceiling follow the ground', () => {
  const ground = () => 3;
  let b = createButterfly({ y: 3.5 });
  b = run(b, 240, { turn: 0, climb: -1, fold: false }, null, { ground });
  assert.ok(b.y >= 3 + LIMITS.minY - 1e-9, `never below ground+minY: ${b.y}`);
  b = run(b, 240, NONE, null, { ground });
  assert.ok(b.y >= 3 + LIMITS.floor - 0.1, `settles near ground+floor: ${b.y}`);
  b = run(b, 400, { turn: 0, climb: 1, fold: false }, null, { ground });
  assert.ok(b.y <= 3 + LIMITS.maxY + 1e-9);
});

test('fold still stops instantly', () => {
  let b = run(createButterfly({}), 60, { turn: 0, climb: 0, fold: false, speed: 1 }, null, {});
  const z0 = b.z; b = step(b, { turn: 0, climb: 0, fold: true }, null, 1 / 60, {});
  assert.equal(b.z, z0); assert.equal(b.speed, 0);
});
