# Batch 3 Implementation Plan: Speed & Inertia, Weather, Terrain, Kite Chase

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Speed control with inertia, live per-chapter weather with thermals, hilly terrain with more trees and a hollow tree, and a scripted kite chase escaped by flying through the hollow tree.

**Architecture:** `flight.js` gains eased velocities, a ground function and lift. New pure modules `terrain.js` (hills) and `weather.js` (wind drift, gusts, showers, snow, thermals). `hazards.js` gains trunk/hollow collision, hole-crossing detection and the chase state machine. Chapters add `hills`, `weather`, inner trees, hollows and kite missions. `garden.js` displaces the ground and places everything on it; `main.js` wires speed keys, weather, lift, drain scaling and the chase.

**Spec:** `docs/superpowers/specs/2026-09-05-flight-weather-terrain-kite-design.md`

## Global Constraints

- Pure modules stay pure: `flight.js`, `terrain.js`, `weather.js`, `hazards.js`, `missions.js`, `chapters/*`, `music/*`.
- Existing behaviour preserved unless the spec says otherwise; existing tests updated only where inertia legitimately changes timing.
- Port 8940; `git add -- <paths>`; verify UI with real pointer clicks.

---

## File Structure

| Path | Change | Responsibility |
|---|---|---|
| `src/flight.js` | modify | speed input, inertia, ground floor, lift |
| `src/terrain.js` | create | `groundHeight(x, z, hills)` |
| `src/weather.js` | create | weather state machine, wind vector, showers, thermals |
| `src/hazards.js` | modify | trunk/hollow collision, `crossedHole`, chase machine |
| `src/chapters/{spring,autumn,winter}.js` | modify | hills, weather, inner trees, hollows, kite missions |
| `src/garden.js` | modify | displaced ground, terrain placement, hollow tree mesh, thermal discs, shower column, snow, wind arrow data |
| `src/butterfly.js` | modify | `makeKite()` |
| `src/ui.js` | modify | speed gauge, wind arrow |
| `src/main.js` | modify | speed keys/wheel, weather loop, lift, drain scaling, terrain-aware checks, chase wiring |
| `tests/flight.test.js`, `tests/terrain.test.js`, `tests/weather.test.js`, `tests/hazards.test.js`, `tests/chapters.test.js` | modify/create | |

---

### Task 1: Flight v2 — speed, inertia, ground, lift

**Files:** modify `src/flight.js`, `tests/flight.test.js`

**Interfaces:**
- State adds `speed` (m/s, starts at cruise), `turnVel` (rad/s), `mul` (current speed multiplier). `vy` already exists.
- `input.speed` −1..1. `opts.ground(x, z) -> number`, `opts.lift` m/s.
- `RATES` adds `tauSpeed: 0.7, tauTurn: 0.35, tauV: 0.5, boostMax: 1.8, slowMin: 0.5`.
- `speedTarget(speedInput) -> multiplier` exported for the HUD and drain scaling.

- [ ] **Step 1: Update tests.** Replace these existing tests in `tests/flight.test.js`:

```js
test('held turn input overrides the magnet (with inertia, judged after 1.5 s)', () => {
  let b = createButterfly({ x: 0, y: 1.5, z: 0, heading: 0 });
  const target = { x: 30, y: 1.5, z: 0 }; // magnet wants +pi/2
  b = run(b, 90, { turn: -1, climb: 0, fold: false }, target, { k: 1 });
  assert.ok(b.heading < -1.8, `heading ${b.heading} should have turned right (negative), away from the magnet`);
});

test('speedMul scales forward speed (steady state)', () => {
  const NONE2 = { turn: 0, climb: 0, fold: false };
  let slow = createButterfly({}); let fast = createButterfly({}); fast.speedMul = 1.25;
  slow = run(slow, 240, NONE2, null, {}); fast = run(fast, 240, NONE2, null, {});
  const s0 = slow.z, f0 = fast.z;
  slow = run(slow, 60, NONE2, null, {}); fast = run(fast, 60, NONE2, null, {});
  assert.ok(Math.abs((fast.z - f0) / (slow.z - s0) - 1.25) < 0.02);
});
```
and append:
```js
import { speedTarget } from '../src/flight.js';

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
```

- [ ] **Step 2: Rewrite `step` in `src/flight.js`**

```js
export const RATES = {
  speed: 4.0, playerTurn: 2.2, magnetTurnMax: 2.0, climb: 2.0, magnetClimbMax: 1.2, assist: 6.0, fenceTurn: 3.0,
  tauSpeed: 0.7, tauTurn: 0.35, tauV: 0.5, boostMax: 1.8, slowMin: 0.5,
};
export function speedTarget(s) { s = clamp(s ?? 0, -1, 1); return s > 0 ? 1 + (RATES.boostMax - 1) * s : 1 + (1 - RATES.slowMin) * s; }
const ease = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

export function createButterfly(o = {}) {
  return { x: o.x ?? 0, y: o.y ?? 1.5, z: o.z ?? 0, heading: o.heading ?? 0, folded: false, tired: false, speedMul: 1,
    vy: 0, turnRate: 0, turnVel: 0, speed: RATES.speed, mul: 1 };
}

export function step(b, input, target, dt, opts = {}) {
  const k = opts.k ?? 1.0, fence = opts.fence ?? null;
  const g = opts.ground ? opts.ground(b.x, b.z) : 0;
  const turnIn = clamp(input?.turn ?? 0, -1, 1), climbIn = clamp(input?.climb ?? 0, -1, 1), folded = !!input?.fold;

  // --- desired turn rate: player wins, else magnet; fence blends toward the centre near the edge
  let want = 0;
  if (turnIn !== 0) want = turnIn * RATES.playerTurn;
  else if (target) want = clamp(k * wrapAngle(headingTo(b, target) - b.heading), -RATES.magnetTurnMax, RATES.magnetTurnMax);
  if (fence) {
    const d = distanceXZ(b, fence), start = fence.radius * 0.8;
    if (d > start) { const w = clamp((d - start) / (fence.radius - start), 0, 1); const err = wrapAngle(headingTo(b, fence) - b.heading);
      const homeTurn = clamp(RATES.fenceTurn * Math.sign(err) * Math.max(Math.abs(err), 0.5), -RATES.fenceTurn, RATES.fenceTurn); want = want * (1 - w) + homeTurn * w; }
  }
  const turnVel = ease(b.turnVel ?? 0, want, dt, RATES.tauTurn);
  const heading = wrapAngle(b.heading + turnVel * dt);

  // --- desired vertical velocity, eased; floor/ceiling springs relative to the ground
  let wantV = 0;
  if (climbIn !== 0) wantV = climbIn * RATES.climb;
  else if (target && target.y != null) wantV = clamp(k * (target.y - b.y), -RATES.magnetClimbMax, RATES.magnetClimbMax);
  if (climbIn === 0 && opts.lift) wantV += opts.lift;
  if (b.tired) wantV -= 0.5;
  let vy = ease(b.vy ?? 0, wantV, dt, RATES.tauV);
  if (b.y < g + LIMITS.floor) vy += (g + LIMITS.floor - b.y) * RATES.assist * dt * 10;
  if (b.y > g + LIMITS.ceiling) vy += (g + LIMITS.ceiling - b.y) * RATES.assist * dt * 10;
  const y = clamp(b.y + vy * dt, g + LIMITS.minY, g + LIMITS.maxY);

  // --- forward speed: eased toward cruise × speed input × environment; fold stops instantly
  const mul = speedTarget(input?.speed) * (b.speedMul ?? 1) * (b.tired ? 0.6 : 1);
  const speed = folded ? 0 : ease(b.speed ?? RATES.speed, RATES.speed * mul, dt, RATES.tauSpeed);
  const f = forward(heading);
  let x = b.x + f.x * speed * dt, z = b.z + f.z * speed * dt;
  if (opts.wind && !folded) { const wm = opts.windMul ?? 1; x += opts.wind.x * wm * dt; z += opts.wind.z * wm * dt; }
  if (fence) { const d = distanceXZ({ x, z }, fence); if (d > fence.radius) { x = fence.x + (x - fence.x) * fence.radius / d; z = fence.z + (z - fence.z) * fence.radius / d; } }
  return { ...b, x, y, z, heading, folded, vy, turnVel, turnRate: turnVel, speed, mul };
}
```
Note the floor/ceiling spring uses `assist * dt * 10` so it acts on velocity per frame comparably to before (6/s · 1/60 · 10 = 1 m/s per metre of intrusion per frame ≈ the previous 6 m/s per metre). Tune if the floor test fails: raise to 12.

- [ ] **Step 3:** `npm test` → all flight tests pass (wind tests unchanged). Commit `feat(flight): speed input, inertia, terrain floor, thermal lift`.

---

### Task 2: Terrain (`src/terrain.js`)

- [ ] **Test** `tests/terrain.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight } from '../src/terrain.js';
test('gaussian hills: peak at centre, half height near r/1.2, ~0 far away, flat with none', () => {
  const hills = [{ x: 10, z: 0, r: 6, h: 3 }];
  assert.ok(Math.abs(groundHeight(10, 0, hills) - 3) < 1e-9);
  assert.ok(groundHeight(14, 0, hills) > 1 && groundHeight(14, 0, hills) < 2.5);
  assert.ok(groundHeight(40, 0, hills) < 0.01);
  assert.equal(groundHeight(0, 0, []), 0); assert.equal(groundHeight(0, 0), 0);
});
```
- [ ] **Implement**:
```js
// Rolling hills as a sum of gaussian bumps. Pure.
export function groundHeight(x, z, hills = []) {
  let y = 0;
  for (const h of hills) { const d2 = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r); y += h.h * Math.exp(-2 * d2); }
  return y;
}
```
- [ ] Commit `feat(terrain): gaussian hills`.

---

### Task 3: Weather (`src/weather.js`)

**Interfaces:** `createWeather(spec, seed = 1) -> state`, `stepWeather(state, spec, dt) -> state`, `windVector(state) -> {x, z}`, `inShower(state, p) -> bool`, `thermalLift(spec, p) -> number`, `setBaseWind(state, {heading, strength} | null)`. State: `{ t, heading, strength, gust, gustT, nextGust, shower: {x, z, t} | null, nextShower, rng }` (rng = mulberry32 seeded). `spec.snow` is read by main directly.

- [ ] **Test** `tests/weather.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeather, stepWeather, windVector, inShower, thermalLift, setBaseWind } from '../src/weather.js';
const spec = { wind: { heading: 0, strength: 1, variability: 0.8, gustiness: 1 }, showers: { every: [5, 6], duration: 4, radius: 5, speed: 3 }, snow: null, thermals: [{ x: 0, z: 0, r: 4, lift: 1.5 }] };
function run(w, s, seconds) { for (let i = 0; i < seconds * 20; i++) w = stepWeather(w, s, 0.05); return w; }

test('wind drifts within bounds and gusts happen', () => {
  let w = createWeather(spec, 7); let maxS = 0, minS = Infinity, maxH = 0, gusts = 0, prevGust = 0;
  for (let i = 0; i < 20 * 120; i++) { w = stepWeather(w, spec, 0.05); maxS = Math.max(maxS, w.strength); minS = Math.min(minS, w.strength); maxH = Math.max(maxH, Math.abs(w.heading)); if (w.gust > 0 && prevGust === 0) gusts++; prevGust = w.gust; }
  assert.ok(minS >= 0.5 && maxS <= 1 * 1.3 + 1.5 + 1e-9, `strength range ${minS}..${maxS}`);
  assert.ok(maxH <= 0.8 + 0.3 + 1e-9, `heading stays near base: ${maxH}`);
  assert.ok(gusts >= 3, `gusts in two minutes: ${gusts}`);
});
test('wind vector follows heading', () => {
  const w = { ...createWeather(spec, 1), heading: Math.PI / 2, strength: 2, gust: 0 };
  const v = windVector(w); assert.ok(Math.abs(v.x - 2) < 1e-9 && Math.abs(v.z) < 1e-9);
});
test('showers spawn, drift, expire', () => {
  let w = createWeather(spec, 3); let seen = false, gone = false, moved = 0;
  for (let i = 0; i < 20 * 30; i++) { const before = w.shower; w = stepWeather(w, spec, 0.05); if (w.shower) { seen = true; if (before) moved = Math.max(moved, Math.hypot(w.shower.x - before.x, w.shower.z - before.z)); } if (seen && !w.shower) gone = true; }
  assert.ok(seen && gone && moved > 0, `seen ${seen} gone ${gone} moved ${moved}`);
});
test('inShower and thermalLift', () => {
  const w = { ...createWeather(spec, 1), shower: { x: 10, z: 10, t: 0 } };
  assert.equal(inShower(w, { x: 12, z: 9 }), true); assert.equal(inShower(w, { x: 30, z: 0 }), false);
  assert.equal(thermalLift(spec, { x: 1, z: 1 }), 1.5); assert.equal(thermalLift(spec, { x: 10, z: 0 }), 0);
});
test('setBaseWind overrides the base for a mission and can be cleared', () => {
  let w = setBaseWind(createWeather(spec, 1), { heading: 1, strength: 3 });
  w = run(w, spec, 2); assert.ok(w.strength > 2, `strength ${w.strength}`);
  w = setBaseWind(w, null); w = run(w, spec, 30); assert.ok(w.strength < 2.9);
});
```
- [ ] **Implement**:
```js
// Live weather: wind that drifts and gusts, drifting showers, snow flag, thermals. Pure and seeded.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const between = (rng, [a, b]) => a + rng() * (b - a);

export function createWeather(spec, seed = 1) {
  const rng = mulberry32(seed);
  const base = spec?.wind ?? { heading: 0, strength: 0, variability: 0, gustiness: 0 };
  return { t: 0, base: null, heading: base.heading, strength: base.strength, gust: 0, gustT: 0, nextGust: 6 + rng() * 10, shower: null, nextShower: spec?.showers ? between(rng, spec.showers.every) : Infinity, rng };
}
export function setBaseWind(state, base) { return { ...state, base }; }

export function stepWeather(state, spec, dt) {
  const w = spec?.wind ?? { heading: 0, strength: 0, variability: 0, gustiness: 0 };
  const base = state.base ?? w;
  const t = state.t + dt;
  const heading = base.heading + (w.variability ?? 0) * (0.7 * Math.sin(t * 0.13) + 0.3 * Math.sin(t * 0.31 + 1.7));
  let gust = state.gust, gustT = state.gustT, nextGust = state.nextGust;
  if (gust > 0) { gustT += dt; if (gustT > 2) { gust = 0; gustT = 0; } }
  else if (t >= nextGust) { gust = 1.5 * (w.gustiness ?? 0); gustT = 0; nextGust = t + 8 + state.rng() * 12; }
  const strength = Math.max(0, base.strength * (1 + 0.3 * Math.sin(t * 0.21)) + gust);
  let shower = state.shower, nextShower = state.nextShower;
  if (shower) { const v = windVector({ heading, strength: Math.max(spec.showers.speed, 0.5), gust: 0 }); shower = { x: shower.x + v.x * dt, y: 0, z: shower.z + v.z * dt, t: shower.t + dt }; if (shower.t > spec.showers.duration) { shower = null; nextShower = t + between(state.rng, spec.showers.every); } }
  else if (spec?.showers && t >= nextShower) { const back = heading + Math.PI; shower = { x: Math.sin(back) * 25, z: Math.cos(back) * 25, t: 0 }; }
  return { ...state, t, heading, strength, gust, gustT, nextGust, shower, nextShower };
}
export function windVector(state) { const s = state.strength; return { x: Math.sin(state.heading) * s, z: Math.cos(state.heading) * s }; }
export function inShower(state, p) { return !!state.shower && Math.hypot(p.x - state.shower.x, p.z - state.shower.z) < (state.showerRadius ?? 6); }
export function thermalLift(spec, p) { for (const th of spec?.thermals ?? []) if (Math.hypot(p.x - th.x, p.z - th.z) < th.r) return th.lift; return 0; }
```
`inShower` uses `spec.showers.radius` via `state.showerRadius`: set `showerRadius: spec?.showers?.radius ?? 6` in `createWeather`.
- [ ] `npm test`; commit `feat(weather): drifting wind, gusts, showers, thermals`.

---

### Task 4: Hazards — trunks, hollow tree, hole crossing, chase machine

**Files:** modify `src/hazards.js`, `tests/hazards.test.js`

**Interfaces:**
- `checkHazards(b, hazards)` also returns `trunk: hazard | null`. Types: `{ type: 'trunk', x, z, r, top }` (hit when XZ distance < r + 0.3 and b.y < top); `{ type: 'hollow', id, x, z, r, top, hole: { y, r, rot } }` (solid like a trunk except inside the hole cylinder: |lateral| < hole.r and |b.y − hole.y| < hole.r).
- `trunkPushOut(b, h) -> {x, z}` pushes to r + 0.5 horizontally.
- `crossedHole(prev, b, hollow) -> bool`: the segment prev→b crosses the hole plane (normal = forward(rot)) with the crossing point inside the hole disc.
- `createChase({ gap = 12, kiteSpeed = 4.6, holes }) -> chase`; `stepChase(chase, dt, { butterflySpeed, passedHole })`: phases `announce (2 s) → chasing → resolved (escaped | caught) → done`; `chase.holeIndex` is the next hole; passing a hole adds 4 m of gap; last hole passed → escaped; gap ≤ 0.6 → caught.

- [ ] **Tests** (append):
```js
import { trunkPushOut, crossedHole, createChase, stepChase } from '../src/hazards.js';

test('trunk blocks below its top, hollow lets her through the hole only', () => {
  const hz = [{ type: 'trunk', x: 0, z: 0, r: 0.8, top: 5 }, { type: 'hollow', id: 'h', x: 20, z: 0, r: 1.6, top: 7, hole: { y: 2.5, r: 0.9, rot: 0 } }];
  assert.ok(checkHazards({ x: 0.5, y: 1.5, z: 0.4 }, hz).trunk);
  assert.equal(checkHazards({ x: 0.5, y: 6, z: 0.4 }, hz).trunk, null);
  assert.equal(checkHazards({ x: 20, y: 2.5, z: 0 }, hz).trunk, null, 'inside the hole');
  assert.ok(checkHazards({ x: 21.2, y: 2.5, z: 0 }, hz).trunk, 'beside the hole is solid');
  assert.ok(checkHazards({ x: 20, y: 4.5, z: 0 }, hz).trunk, 'above the hole is solid');
  const p = trunkPushOut({ x: 0.3, y: 1, z: 0 }, hz[0]); assert.ok(Math.hypot(p.x, p.z) >= 1.3 - 1e-9);
});

test('crossedHole detects passing through the plane inside the disc', () => {
  const hollow = { type: 'hollow', id: 'h', x: 0, z: 0, r: 1.6, top: 7, hole: { y: 2.5, r: 0.9, rot: 0 } };
  assert.equal(crossedHole({ x: 0.2, y: 2.6, z: -0.5 }, { x: 0.2, y: 2.6, z: 0.5 }, hollow), true);
  assert.equal(crossedHole({ x: 0.2, y: 2.6, z: 0.5 }, { x: 0.2, y: 2.6, z: -0.5 }, hollow), true, 'either direction');
  assert.equal(crossedHole({ x: 1.5, y: 2.6, z: -0.5 }, { x: 1.5, y: 2.6, z: 0.5 }, hollow), false, 'outside the disc');
  assert.equal(crossedHole({ x: 0, y: 2.6, z: -2 }, { x: 0, y: 2.6, z: -1 }, hollow), false, 'did not reach the plane');
});

test('chase: gap shrinks at cruise, grows when boosting, hole bonus, escape and catch', () => {
  let c = createChase({ holes: ['a', 'b'] }); assert.equal(c.phase, 'announce');
  c = stepChase(c, 2.1, { butterflySpeed: 4 }); assert.equal(c.phase, 'chasing'); assert.equal(c.gap, 12);
  c = stepChase(c, 1, { butterflySpeed: 4 }); assert.ok(Math.abs(c.gap - 11.4) < 1e-9);
  c = stepChase(c, 1, { butterflySpeed: 7.2 }); assert.ok(c.gap > 11.4);
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'a' }); assert.equal(c.holeIndex, 1); assert.ok(c.gap > 15);
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'a' }); assert.equal(c.holeIndex, 1, 'same hole again does nothing');
  c = stepChase(c, 0.1, { butterflySpeed: 4, passedHole: 'b' }); assert.equal(c.phase, 'resolved'); assert.equal(c.result, 'escaped');
  let d = createChase({ holes: ['a'], gap: 1 }); d = stepChase(d, 2.1, { butterflySpeed: 4 }); d = stepChase(d, 1, { butterflySpeed: 4 });
  assert.equal(d.result, 'caught');
});
```
- [ ] **Implement** (append to `hazards.js`, and extend `checkHazards`):
```js
function hollowInside(b, h) {
  const f = { x: Math.sin(h.hole.rot), z: Math.cos(h.hole.rot) };
  const dx = b.x - h.x, dz = b.z - h.z;
  const lateral = dx * f.z - dz * f.x;
  return Math.abs(lateral) < h.hole.r && Math.abs(b.y - h.hole.y) < h.hole.r;
}
// in checkHazards' loop:
//   else if (h.type === 'trunk' || h.type === 'hollow') {
//     if (Math.hypot(b.x - h.x, b.z - h.z) < h.r + 0.3 && b.y < h.top && !(h.type === 'hollow' && hollowInside(b, h))) trunk = h;
//   }
// and return { web, branch, rain, trunk }.
export function trunkPushOut(b, h) {
  let nx = b.x - h.x, nz = b.z - h.z; let n = Math.hypot(nx, nz); if (n < 1e-6) { nx = 1; nz = 0; n = 1; }
  const d = h.r + 0.5; return { x: h.x + nx / n * d, z: h.z + nz / n * d };
}
export function crossedHole(prev, b, h) {
  const f = { x: Math.sin(h.hole.rot), z: Math.cos(h.hole.rot) };
  const s0 = (prev.x - h.x) * f.x + (prev.z - h.z) * f.z, s1 = (b.x - h.x) * f.x + (b.z - h.z) * f.z;
  if (s0 === s1 || (s0 > 0) === (s1 > 0)) return false;
  const u = s0 / (s0 - s1);
  const cx = prev.x + (b.x - prev.x) * u, cy = prev.y + (b.y - prev.y) * u, cz = prev.z + (b.z - prev.z) * u;
  const lateral = (cx - h.x) * f.z - (cz - h.z) * f.x;
  return Math.hypot(lateral, cy - h.hole.y) < h.hole.r;
}
export const CHASE_ANNOUNCE = 2.0, CHASE_RESOLVE = 3.0;
export function createChase({ gap = 12, kiteSpeed = 4.6, holes = [] } = {}) {
  return { phase: 'announce', t: 0, gap, kiteSpeed, holes, holeIndex: 0, result: null };
}
export function stepChase(c, dt, { butterflySpeed = 0, passedHole = null } = {}) {
  if (c.phase === 'done') return c;
  const t = c.t + dt;
  if (c.phase === 'announce') return t >= CHASE_ANNOUNCE ? { ...c, phase: 'chasing', t: 0 } : { ...c, t };
  if (c.phase === 'chasing') {
    let gap = c.gap - (c.kiteSpeed - butterflySpeed) * dt, holeIndex = c.holeIndex;
    if (passedHole && passedHole === c.holes[holeIndex]) { holeIndex++; gap += 4; if (holeIndex >= c.holes.length) return { ...c, phase: 'resolved', result: 'escaped', t: 0, gap, holeIndex }; }
    if (gap <= 0.6) return { ...c, phase: 'resolved', result: 'caught', t: 0, gap: 0.6, holeIndex };
    return { ...c, t, gap, holeIndex };
  }
  if (c.phase === 'resolved') return t >= CHASE_RESOLVE ? { ...c, phase: 'done', t } : { ...c, t };
  return c;
}
```
- [ ] `npm test`; commit `feat(hazards): trunks, hollow tree, hole crossing, kite chase machine`.

---

### Task 5: Chapter data — hills, weather, inner trees, hollows, kite missions

**Files:** modify the three chapter files and `tests/chapters.test.js`

- [ ] **Validation additions** (`tests/chapters.test.js`, inside the per-chapter test):
```js
    assert.ok(Array.isArray(ch.hills) && ch.weather && ch.weather.wind, 'hills and weather present');
    const hollowIds = new Set(ch.hazards.filter(h => h.type === 'hollow').map(h => h.id));
    for (const m of ch.missions) for (const p of m.predators) {
      if (p.type === 'kite') { assert.equal(p.mode, 'chase'); assert.ok(p.holes.length >= 1); for (const id of p.holes) assert.ok(hollowIds.has(id), `${ch.id}: unknown hollow ${id}`); }
    }
```
and allow `'kite'` in the type list and `'chase'` in the mode list. Update the "pass before hunt" test to skip `chase`. Update the spring `missions.length === 5` assertion in `tests/missions.test.js` to stay 5 (spring unchanged); autumn/winter now have 6.

- [ ] **Spring additions**: `hills: [{ x: 14, z: -12, r: 9, h: 2.2 }, { x: -12, z: -20, r: 8, h: 1.6 }, { x: 8, z: 22, r: 7, h: 1.4 }]`, `weather: { wind: { heading: 0.8, strength: 0.6, variability: 1.0, gustiness: 0.2 }, showers: { every: [60, 120], duration: 25, radius: 6, speed: 1.2 }, snow: null, thermals: [{ x: 12, z: 6, r: 4, lift: 1.2 }, { x: -4, z: -6, r: 4, lift: 1.2 }, { x: 4, z: 20, r: 3.5, lift: 1.0 }] }`, inner trees `{ x: 4, z: -8, h: 7 }, { x: -6, z: 12, h: 6 }, { x: 20, z: -4, h: 8 }` added to `trees`, and hazards `{ type: 'trunk', x: 4, z: -8, r: 0.5, top: 3.5 }, { type: 'trunk', x: -6, z: 12, r: 0.45, top: 3 }, { type: 'trunk', x: 20, z: -4, r: 0.55, top: 4 }`. Milkweed sits on the first hill (it is at 16, −14).
- [ ] **Autumn**: `hills: [{ x: 17, z: -15, r: 9, h: 2.5 }, { x: -10, z: -19, r: 8, h: 2.0 }, { x: -40, z: 2, r: 10, h: 1.5 }]`, `weather: { wind: { heading: 1.57, strength: 1.4, variability: 0.8, gustiness: 0.8 }, showers: null, snow: null, thermals: [{ x: 14, z: 4, r: 4, lift: 1.4 }, { x: 5, z: 21, r: 4, lift: 1.2 }] }`, inner trees `{ x: 2, z: -10, h: 8 }, { x: -8, z: 4, h: 7 }, { x: 9, z: 12, h: 9 }` with matching `trunk` hazards, and a hollow: hazard `{ type: 'hollow', id: 'old-oak', x: 9, z: 12, r: 1.7, top: 9, hole: { y: 2.6, r: 1.0, rot: 0.4 } }` (the tree at 9, 12 becomes the hollow tree: remove it from `trees`, the garden renders hollows itself). New mission 5 inserted before the migration:
```js
    { card: 'A big shadow is circling. If the kite comes, fly through the old hollow tree.',
      flowers: ['chrysanthemum', 'bidens', 'cosmos'], predators: [{ type: 'kite', mode: 'chase', leg: 1, holes: ['old-oak'] }],
      reward: { effect: 'kite-feather', card: 'The kite gave up. A feather drifted down as a trophy.' } },
```
- [ ] **Winter**: `hills: [{ x: 13, z: 5, r: 8, h: 2.4 }, { x: -16, z: 18, r: 7, h: 1.2 }, { x: 5, z: -14, r: 9, h: 1.8 }]`, `weather: { wind: { heading: -0.6, strength: 1.2, variability: 0.4, gustiness: 0.5 }, showers: null, snow: { slow: 0.85 }, thermals: [{ x: 13, z: 5, r: 3.5, lift: 1.5 }, { x: 5, z: 20, r: 3, lift: 1.5 }] }`, bauhinia `h: 4.2` (a tree: the garden draws a trunk under stations with `tree: true`; add `tree: true` to bauhinia), inner trees `{ x: -2, z: -9, h: 8 }, { x: 8, z: 12, h: 7 }` with trunks, hollows `{ type: 'hollow', id: 'hollow-a', x: -2, z: -9, r: 1.6, top: 8, hole: { y: 2.4, r: 1.0, rot: 1.2 } }, { type: 'hollow', id: 'hollow-b', x: 8, z: 12, r: 1.6, top: 7, hole: { y: 2.4, r: 1.0, rot: -0.5 } }` (remove those two from `trees`). New mission 6:
```js
    { card: 'The kite is back, and faster. Two hollow trees stand between us and home.',
      flowers: ['aloe', 'camellia', 'ivy'], predators: [{ type: 'kite', mode: 'chase', leg: 2, holes: ['hollow-a', 'hollow-b'], kiteSpeed: 5.0 }],
      reward: { effect: 'pantry', card: 'Safe. And the pantry is full to the brim.' } },
```
- [ ] `npm test`; commit `feat(chapters): hills, weather, inner trees, hollow trees, kite missions`.

---

### Task 6: Garden — terrain, hollow trees, thermals, shower, snow

**Files:** modify `src/garden.js`, `src/butterfly.js` (`makeKite`)

- [ ] Ground: replace the `CircleGeometry` ground with a `PlaneGeometry(2·worldR, 2·worldR, 96, 96)` rotated flat, each vertex `y = groundHeight(x, z, chapter.hills)`, `computeVertexNormals()`. Export a local `gy = (x, z) => groundHeight(x, z, chapter.hills ?? [])`.
- [ ] Placement: every `group.position.y` for flowers, trees, leaves, web posts, branches, rain columns, mantis, lizard, home, jars and hedge bushes uses `gy(x, z)`. Flower station `data.gy = gy(f.x, f.z)`, `data.pos.y = gy + f.h`. Stations with `f.tree` get a trunk `CylinderGeometry(0.25, 0.4, f.h − 0.6)` under the head and no leaves. `scatter` takes `yFn(x, z)` so grass/daisies/frost/leaves sit on the terrain.
- [ ] Hollow tree: `makeHollow(h, look)`: trunk cylinder r, height top, canopy cone; a dark `RingGeometry`-backed disc hole (`CircleGeometry(hole.r)` black, both sides) at hole.y facing `rot`, plus a glowing ring (`RingGeometry(hole.r, hole.r + 0.25)` yellow, `visible = false`) exposed as `garden.hollows.get(id).glow`; `garden.setHollowGlow(id | null)`.
- [ ] Thermals: for each `chapter.weather.thermals`, a faint additive disc on the ground (`CircleGeometry(r)`, colour 0xfff1a8, opacity 0.18) and 12 rising point sparkles; `update` bobs them.
- [ ] Shower: a movable rain column (same as `makeRain` but hidden) with `garden.setShower(pos | null)`; snow: `Points` of 500 white flakes falling over the fence disc when `look.frost`; `garden.setSnow(bool)`.
- [ ] Wind arrow: nothing in garden (HUD only). `setWind(v)` unchanged for leaves.
- [ ] `makeKite()` in `butterfly.js`: body ellipsoid 0.9 long dark brown, wings `BoxGeometry(2.2, 0.05, 0.6)` each side flapping slowly (1.2 Hz, small amplitude), forked tail (two thin boxes in a V), yellow beak. `update(t)`.
- [ ] Rewards: `'kite-feather'` → a brown feather (flat elongated box) leaning on the log.
- [ ] `node --check`; commit `feat(garden): terrain, hollow trees, thermals, shower, snow, kite`.

---

### Task 7: UI — speed gauge and wind arrow

- [ ] `ui.setSpeed(mul)`: a 6-segment gauge next to the tank (`.speed span.on`), 3 lit at cruise, 6 at boost, 1 at slow. `ui.setWind(strength, heading)`: text `🍃` + an arrow character rotated via `style.transform = rotate(deg)`; hidden when strength < 0.3. CSS: `.speed { display:flex; gap:3px } .speed span { width:10px; height:16px; border-radius:3px; background:rgba(255,255,255,.4); border:2px solid #fff } .speed span.on { background:#4fa3e0 } .arrow { display:inline-block; transition: transform .3s }`. Title keys line adds `SHIFT faster · Z slower · wheel`.
- [ ] Commit `feat(ui): speed gauge and wind arrow`.

---

### Task 8: main.js wiring

- [ ] **Speed input**: `keys.has('ShiftLeft') || keys.has('ShiftRight')` → `input.speed = 1`; `KeyZ` → −1; else `wheelBias` (wheel event: `wheelBias = clamp(wheelBias − e.deltaY / 600, −1, 1)`). `ui.setSpeed(b.mul)` each frame. Drain: `M.drainTank(ms, dt * (0.6 + 0.4 * b.mul * b.mul), chapter)`.
- [ ] **Terrain**: `const gy = (x, z) => groundHeight(x, z, chapter.hills ?? [])`; `step(..., { ground: gy, lift })`; hazards passed to `checkHazards` are a copy with `y += gy(x, z)` for webs/branches (built once at boot: `const HZ = chapter.hazards.map(h => h.y != null ? { ...h, y: h.y + gy(h.x, h.z) } : h)`; hollows' `hole.y` likewise offset). `onLeaf` height check → `b.y − gy < 2.2` (pass `{ ...b, y: b.y − gy(b.x, b.z) }`). Lizard `high` → `b.y − gy > 2.0`; climb target `y: gy + 3.2`; leaf target `y: gy + 1.3`; home/flower points use `pos.y`. `inShade` unchanged.
- [ ] **Trunks**: `if (hz.trunk) { const p = trunkPushOut(b, hz.trunk); b = { ...b, x: p.x, z: p.z }; thud throttled; }`.
- [ ] **Weather**: `let weather = createWeather(chapter.weather, Date.now() % 100000)`; per simulate `weather = stepWeather(weather, chapter.weather, dt)`; `windVec = windVector(weather)` unless the mission overrides (then `setBaseWind` on mission start, `null` at home). Gust onset → `audio.sfx('gust')` (a noise sweep, add to audio) and `say` once per mission. `ui.setWind(weather.strength, weather.heading)`. Showers: `cold = hz.rain || inShower(weather, b) || inShade(...)`; `garden.setShower(weather.shower)`. Snow: `if (chapter.weather.snow) mul *= chapter.weather.snow.slow; garden.setSnow(true)`. Thermals: `lift = cold ? 0 : thermalLift(chapter.weather, b)`; when lift > 0 and not shown recently → `say('Warm air!', 'A thermal lifts her for free. Butterflies ride rising warm air.')`.
- [ ] **Chase**: in `maybeStartEncounter`, `p.type === 'kite'` → start when `d > 8` and 3 s in: `chase = createChase({ holes: p.holes, kiteSpeed: p.kiteSpeed ?? 4.6 })`, `kite.group.visible = true`, `audio.setTrack(getTrack('migration'))`, `audio.setDanger(true)`, `garden.setHollowGlow(p.holes[0])`. Each simulate while `chase`: `passedHole = holes.find(id => crossedHole(prevB, b, hollowById(id)))`; `chase = stepChase(chase, dt, { butterflySpeed: b.speed, passedHole })`; on hole index change → `garden.setHollowGlow(next)`, chime; `targetPoint()` while chasing → entrance point of the current hole (`hollow − forward(rot)·4`, y = hole.y) until within 2.5 m, then exit point (`+ forward(rot)·4`) (track `holeSide`). Resolved: `escaped` → chime, fact, discovery `kite`, kite flies up and away; `caught` → `applyPredatorCost()`, flash, squeak, toast 'The kite caught up. Fly faster (SHIFT) and through the hole!'. Done → `chase = null`, `garden.setHollowGlow(null)`, `audio.setDanger(false)`, track back to the mission's track. Banner while chasing: `🦅 A kite! Fly through the hollow tree — SHIFT to go faster` with `setBannerProgress(1 − gap / 12)`. Kite pose: behind her by `gap` along −forward, 2 m higher, `lookAt` her; camera distance 8 while chasing. Landing is blocked while chasing (`landingBlocked()` also true).
- [ ] `node --check src/main.js && npm test`; commit `feat(game): speed keys, weather loop, terrain-aware checks, thermals, kite chase`.

---

### Task 9: Play test and README

- [ ] Real pointer clicks on Start/Fly again; headless checks: `__bg().b.mul` rises with Shift held (dispatch keydown ShiftLeft), tank drains faster; `weather.strength` varies over 60 s and a gust fires; a shower appears in spring within 130 s (use `__bgWeather()` hook returning weather state); flying into a thermal raises `b.y`; ground under milkweed > 1.5 m and landing works at the raised height; trunk bounce when teleported into a trunk; autumn mission 5 chase: with Shift held she escapes through `old-oak` (`crossedHole` fires, result escaped); without Shift the kite catches her (result caught, restart-leg). Winter mission 6: two holes. Screenshots of hills + hollow tree + kite.
- [ ] README: controls (Shift/Z/wheel), weather, terrain, kite. Commit.
