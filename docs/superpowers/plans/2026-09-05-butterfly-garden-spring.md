# Butterfly Garden (Chapter One: Spring) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable, offline, single-folder 3D butterfly flight game for a 3.5-year-old: fly from the garden home to three flowers and back, five missions, gifts, layered music, gentle hazards and one rehearsed predator.

**Architecture:** Pure-JavaScript simulation modules (`flight`, `missions`, `hazards`) with no DOM or Three.js imports, unit-tested with Node's built-in runner. Rendering (`garden`, `butterfly`), sound (`audio`) and overlay (`ui`) are separate modules wired together by `main.js`. Chapter content is a data file.

**Tech Stack:** Plain ES modules, Three.js 0.170.0 vendored locally, Web Audio API, Node 22 `node --test`. Zero npm dependencies.

**Spec:** `docs/superpowers/specs/2026-09-05-butterfly-garden-design.md`

## Global Constraints

- No image or audio asset files. All geometry built in code, all sound generated with Web Audio.
- Runs offline from a local folder. Serve with `./serve.sh` (Chrome blocks ES modules over `file://`).
- Simulation modules (`src/flight.js`, `src/missions.js`, `src/hazards.js`, `src/chapters/*.js`) must not import Three.js or touch `document`/`window`.
- Coordinate convention: y is up; heading 0 faces +z; `forward(h) = (sin h, 0, cos h)`. Units are metres.
- No game over, no lives. Predators in chapter one cost at most one third of the tank.
- Camera never rolls.
- Shared machine: never bind a server to 8788, 8789, 8547, 5176, 8931. This project uses **8940**.
- Commit after every task with `git add -- <paths>`; never `git add -A`.

---

## File Structure

| Path | Responsibility |
|---|---|
| `package.json` | name, `"type": "module"`, `test` script |
| `serve.sh` | static server on port 8940 and open the browser |
| `vendor/three.module.js` | pinned Three.js 0.170.0 ES module |
| `index.html` | canvas, overlay DOM skeleton, styles, loads `src/main.js` |
| `src/flight.js` | butterfly kinematics: magnet, floor/ceiling, fence, fold, tired |
| `src/chapters/spring.js` | data: home, fence, flowers, gifts, facts, missions, hazards, leaves, trees, pond |
| `src/missions.js` | mission state machine: target, tank, gifts, discoveries, music layers, rewards |
| `src/hazards.js` | web/branch/rain collision, web wiggle escape, predator encounter timer |
| `src/audio.js` | layered music, danger drone, sound effects |
| `src/garden.js` | builds the Three.js scene from chapter data; lights flowers, beams, path line, reward effects |
| `src/butterfly.js` | butterfly, friend, bird and dragonfly meshes and their animation |
| `src/ui.js` | title, HUD, story cards, fact toasts, encounter banner, discoveries page |
| `src/main.js` | game loop, input, camera, wiring of all events |
| `tests/flight.test.js`, `tests/missions.test.js`, `tests/hazards.test.js` | unit tests |
| `README.md` | how to run, how to play, how to add a chapter |

---

### Task 1: Scaffold, vendored Three.js, empty test run

**Files:**
- Create: `package.json`, `serve.sh`, `.gitignore`, `vendor/three.module.js`, `index.html`, `tests/smoke.test.js`

**Interfaces:**
- Produces: `npm test` runs `node --test` (auto-discovers `tests/*.test.js`); `./serve.sh` serves the folder on 8940.

- [ ] **Step 1: Create package.json, .gitignore, serve.sh**

```json
{
  "name": "butterfly-garden",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
```

`.gitignore`:
```
.DS_Store
node_modules/
```

`serve.sh`:
```bash
#!/usr/bin/env bash
# Serves the game on http://127.0.0.1:8940 (Chrome refuses ES modules over file://).
cd "$(dirname "$0")"
PORT="${PORT:-8940}"
(sleep 1; open "http://127.0.0.1:$PORT/") &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
```
Then `chmod +x serve.sh`.

- [ ] **Step 2: Vendor Three.js**

```bash
mkdir -p vendor
curl -fsSL -o vendor/three.module.js https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js
head -c 200 vendor/three.module.js   # expect a Three.js banner / license comment
```

- [ ] **Step 3: Write the smoke test**

`tests/smoke.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('test runner works', () => { assert.equal(1 + 1, 2); });
```

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: 1 pass.

- [ ] **Step 5: Write index.html skeleton** (final styles and overlay come in Task 7; this is enough to see a blank canvas load)

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Butterfly Garden</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #bfe6ff; font-family: -apple-system, "Helvetica Neue", sans-serif; }
  canvas { display: block; }
</style>
</head>
<body>
<div id="overlay"></div>
<script type="module" src="src/main.js"></script>
</body>
</html>
```

- [ ] **Step 6: Commit**

```bash
git add -- package.json .gitignore serve.sh vendor/three.module.js index.html tests/smoke.test.js
git commit -m "chore: scaffold project, vendor three.js 0.170, node test runner"
```

---

### Task 2: Flight maths (`src/flight.js`)

**Files:**
- Create: `src/flight.js`, `tests/flight.test.js`

**Interfaces:**
- Produces:
  - `LIMITS = { floor, ceiling, minY, maxY }`, `RATES = { speed, playerTurn, magnetTurnMax, climb, magnetClimbMax, assist }`
  - `wrapAngle(a)`, `headingTo(from, to)`, `distanceXZ(a, b)`, `forward(heading) -> {x, z}`
  - `createButterfly({x, y, z, heading}) -> state` where state = `{ x, y, z, heading, folded, tired, speedMul, vy, turnRate }`
  - `step(state, input, target, dt, opts) -> newState`; `input = { turn: -1..1 (+1 = LEFT, heading increases), climb: -1..1, fold: bool }`; `target = { x, y, z } | null`; `opts = { k: magnet gain (1/s, default 1), fence: { x, z, radius } | null }`

- [ ] **Step 1: Write the failing tests**

`tests/flight.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createButterfly, step, LIMITS, RATES, wrapAngle, headingTo, distanceXZ } from '../src/flight.js';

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

test('held turn input overrides the magnet', () => {
  let b = createButterfly({ x: 0, y: 1.5, z: 0, heading: 0 });
  const target = { x: 30, y: 1.5, z: 0 }; // magnet wants +pi/2
  b = run(b, 60, { turn: -1, climb: 0, fold: false }, target, { k: 1 });
  assert.ok(b.heading < -RATES.playerTurn * 0.9, `heading ${b.heading} should have turned right (negative), away from the magnet`);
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

test('speedMul scales forward speed', () => {
  const slow = run(createButterfly({}), 60, NONE, null, {});
  let fast = createButterfly({}); fast.speedMul = 1.25;
  fast = run(fast, 60, NONE, null, {});
  assert.ok(Math.abs(fast.z / slow.z - 1.25) < 0.01);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: `tests/flight.test.js` fails to load (`Cannot find module '../src/flight.js'`).

- [ ] **Step 3: Implement `src/flight.js`**

```js
// Pure flight maths. No Three.js, no DOM.
// Convention: y up, heading 0 faces +z, forward(h) = (sin h, 0, cos h), metres and seconds.

export const LIMITS = { floor: 0.6, ceiling: 6.0, minY: 0.3, maxY: 8.0 };
export const RATES = {
  speed: 4.0,          // m/s cruise
  playerTurn: 2.2,     // rad/s while a turn key is held
  magnetTurnMax: 2.0,  // rad/s cap on the magnet's turning
  climb: 2.0,          // m/s while a climb key is held
  magnetClimbMax: 1.2, // m/s cap on the magnet's vertical pull
  assist: 6.0,         // 1/s spring strength of the floor and ceiling
  fenceTurn: 3.0,      // rad/s the fence may use to bring her home
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function wrapAngle(a) {
  a = a % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}
export function headingTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }
export function distanceXZ(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
export function forward(heading) { return { x: Math.sin(heading), z: Math.cos(heading) }; }

export function createButterfly(o = {}) {
  return {
    x: o.x ?? 0, y: o.y ?? 1.5, z: o.z ?? 0,
    heading: o.heading ?? 0,
    folded: false, tired: false, speedMul: 1,
    vy: 0, turnRate: 0,
  };
}

/**
 * Advance the butterfly by dt seconds.
 * input:  { turn: -1..1 (+1 = left: heading increases toward +x, screen-left for the chase camera), climb: -1..1, fold: bool }
 * target: { x, y, z } the magnet pulls toward, or null
 * opts:   { k: magnet gain 1/s (0 = free flight), fence: { x, z, radius } | null }
 */
export function step(b, input, target, dt, opts = {}) {
  const k = opts.k ?? 1.0;
  const fence = opts.fence ?? null;
  const turnIn = clamp(input?.turn ?? 0, -1, 1);
  const climbIn = clamp(input?.climb ?? 0, -1, 1);
  const folded = !!input?.fold;

  // --- heading: player wins while holding a key, otherwise the magnet steers
  let turnRate = 0;
  if (turnIn !== 0) turnRate = turnIn * RATES.playerTurn;
  else if (target) {
    const err = wrapAngle(headingTo(b, target) - b.heading);
    turnRate = clamp(k * err, -RATES.magnetTurnMax, RATES.magnetTurnMax);
  }
  // --- fence: blend toward the centre as she nears the edge, regardless of input
  if (fence) {
    const d = distanceXZ(b, fence);
    const start = fence.radius * 0.8;
    if (d > start) {
      const w = clamp((d - start) / (fence.radius - start), 0, 1);
      const err = wrapAngle(headingTo(b, fence) - b.heading);
      const homeTurn = clamp(RATES.fenceTurn * Math.sign(err) * Math.max(Math.abs(err), 0.5), -RATES.fenceTurn, RATES.fenceTurn);
      turnRate = turnRate * (1 - w) + homeTurn * w;
    }
  }
  const heading = wrapAngle(b.heading + turnRate * dt);

  // --- altitude: player, else magnet toward the target's height; tired sinks; floor/ceiling springs
  let vy = 0;
  if (climbIn !== 0) vy = climbIn * RATES.climb;
  else if (target && target.y != null) vy = clamp(k * (target.y - b.y), -RATES.magnetClimbMax, RATES.magnetClimbMax);
  if (b.tired) vy -= 0.5;
  if (b.y < LIMITS.floor) vy += (LIMITS.floor - b.y) * RATES.assist;
  if (b.y > LIMITS.ceiling) vy += (LIMITS.ceiling - b.y) * RATES.assist;
  const y = clamp(b.y + vy * dt, LIMITS.minY, LIMITS.maxY);

  // --- forward motion
  const speed = folded ? 0 : RATES.speed * (b.speedMul ?? 1) * (b.tired ? 0.6 : 1);
  const f = forward(heading);
  let x = b.x + f.x * speed * dt;
  let z = b.z + f.z * speed * dt;
  if (fence) {
    const d = distanceXZ({ x, z }, fence);
    if (d > fence.radius) { x = fence.x + (x - fence.x) * fence.radius / d; z = fence.z + (z - fence.z) * fence.radius / d; }
  }
  return { ...b, x, y, z, heading, folded, vy, turnRate };
}
```

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: all flight tests pass. If the fence test fails on "turned back inside", raise `RATES.fenceTurn` to 4; the hard clamp guarantees the radius assertion regardless.

- [ ] **Step 5: Commit**

```bash
git add -- src/flight.js tests/flight.test.js
git commit -m "feat(flight): magnet, floor/ceiling, fence, fold and tired kinematics with tests"
```

---

### Task 3: Chapter data and mission state machine

**Files:**
- Create: `src/chapters/spring.js`, `src/missions.js`, `tests/missions.test.js`

**Interfaces:**
- Produces (chapter data shape, used by garden/main/missions):
  ```js
  {
    id, title,
    home: { x, z },            // home patch centre; butterfly starts here facing +z
    fenceRadius,               // metres
    sunlight: { x, y, z },     // sun position for the sky ball
    pond: { x, z, r },
    trees: [{ x, z, h }],      // canopy radius = h * 0.55 (shade zone)
    flowers: [{ id, name, colour (hex int), x, z, h (head height), fact, gift: { id, name, desc }, musicLayer }],
    leaves: [{ x, z }],        // hide leaves
    hazards: [{ type: 'web', x, y, z, r, rot } | { type: 'branch', x, y, z, len, rot, r } | { type: 'rain', x, z, r }],
    missions: [{ card, flowers: [flowerId x3], predator: null | { type: 'bulbul', mode: 'pass'|'swoop', leg: 0|1|2 }, guide: null | { leg }, reward: { effect, card } }],
  }
  ```
- Produces (missions.js):
  - `TANK_START = 0.5`, `FILL_BASE = 1/3`, `FILL_BIGSIP = 0.5`, `STARTLE_LOSS = 1/3`, `DRAIN_RATE = 0.012` (per second)
  - `createMissionState() -> { missionIndex, phase: 'card'|'flying'|'chapter-done', targetPos, tank, gifts: string[], discoveries: [{kind, id, title, text}], layers: string[], predatorFired: bool }`
  - `currentMission(state, chapter)`, `currentTargetId(state, chapter) -> flowerId | 'home' | null`
  - `beginFlight(state)`, `landOnFlower(state, chapter, flowerId) -> { state, events }`, `arriveHome(state, chapter) -> { state, events }`
  - `drainTank(state, dt)`, `isTired(state)`, `startle(state)`, `markPredatorFired(state)`, `addDiscovery(state, d)`
  - events: `{type:'drink', flowerId, tank}`, `{type:'wrong-flower'}`, `{type:'gift', gift}`, `{type:'fact', text, title}`, `{type:'music', layer}`, `{type:'tank-full'}`, `{type:'target', id}`, `{type:'reward', reward}`, `{type:'card', text}`, `{type:'mission-complete'}`, `{type:'chapter-done'}`

- [ ] **Step 1: Write the chapter data**

`src/chapters/spring.js`:
```js
// Chapter one: a spring afternoon. Data only. This is the file Charlotte can change:
// colours are hex numbers, positions are metres from the centre of the garden.
export const spring = {
  id: 'spring',
  title: 'A Spring Afternoon',
  home: { x: 0, z: 0 },
  fenceRadius: 34,
  sunlight: { x: 30, y: 40, z: -20 },
  pond: { x: -14, z: 14, r: 5 },
  trees: [
    { x: 24, z: 6, h: 9 }, { x: -22, z: -12, h: 8 }, { x: 4, z: -26, h: 10 },
    { x: -6, z: 27, h: 8 }, { x: 26, z: -18, h: 7 }, { x: -27, z: 8, h: 9 },
    { x: 14, z: 24, h: 8 }, { x: 22, z: 20, h: 6 },
  ],
  flowers: [
    { id: 'lantana', name: 'Lantana', colour: 0xff8a3d, x: 12, z: 6, h: 1.4,
      fact: 'Lantana is the favourite flower of most Hong Kong butterflies.',
      gift: { id: 'sunwings', name: 'Sun wings', desc: 'Fly faster in the sunshine. Butterflies bask in the sun to warm their flight muscles.' },
      musicLayer: 'pluck' },
    { id: 'ixora', name: 'Ixora', colour: 0xe8352b, x: -18, z: 18, h: 1.2,
      fact: 'Ixora grows in clusters, so one landing gives many sips.',
      gift: { id: 'bigsip', name: 'Big sip', desc: 'Each landing fills more of your tank. A long proboscis reaches deep into clustered flowers.' },
      musicLayer: 'bass' },
    { id: 'buddleia', name: 'Buddleia', colour: 0x9b5de5, x: -10, z: -18, h: 1.8,
      fact: 'Buddleia is called the butterfly bush because so many butterflies visit it.',
      gift: { id: 'scent', name: 'Sweet scent', desc: 'Your flight path glows brighter. Butterflies smell flowers with their antennae.' },
      musicLayer: 'shaker' },
    { id: 'milkweed', name: 'Milkweed', colour: 0xffd23f, x: 16, z: -14, h: 1.5,
      fact: 'Caterpillars can only eat milkweed. It is their host plant.',
      gift: { id: 'badtaste', name: 'Bad taste', desc: 'Birds hesitate before swooping. Milkweed makes butterflies taste awful.' },
      musicLayer: 'chimes' },
    { id: 'hibiscus', name: 'Hibiscus', colour: 0xff2e63, x: 4, z: 20, h: 1.6,
      fact: 'Hibiscus is so big that bees and butterflies share it.',
      gift: { id: 'eyespots', name: 'Eye spots', desc: 'More time to hide. Eyespots on wings startle predators.' },
      musicLayer: 'melody2' },
  ],
  leaves: [
    { x: 6, z: 10 }, { x: -8, z: 8 }, { x: 8, z: -8 }, { x: -12, z: -6 }, { x: 0, z: 14 }, { x: 14, z: -4 },
  ],
  hazards: [
    { type: 'web', x: 6, y: 1.5, z: 3, r: 1.1, rot: 0.9 },
    { type: 'web', x: -9, y: 1.4, z: 9, r: 1.1, rot: -0.4 },
    { type: 'web', x: 8, y: 1.6, z: -7, r: 1.0, rot: 2.0 },
    { type: 'branch', x: -5, y: 1.4, z: -9, len: 7, rot: 1.2, r: 0.25 },
    { type: 'branch', x: 3, y: 1.5, z: 11, len: 6, rot: 0.2, r: 0.25 },
    { type: 'rain', x: -13, z: 4, r: 3.5 },
  ],
  missions: [
    { card: "It's warm today. Let's see what's blooming.",
      flowers: ['lantana', 'hibiscus', 'lantana'], predator: null, guide: null,
      reward: { effect: 'friend', card: 'A friend has come to visit our garden!' } },
    { card: 'The lantana smells sweetest in the afternoon sun.',
      flowers: ['lantana', 'buddleia', 'hibiscus'], predator: null, guide: null,
      reward: { effect: 'lantana-bloom', card: 'A new lantana has bloomed by the arch.' } },
    { card: "The dragonfly says there's ixora on the far side of the pond.",
      flowers: ['ixora', 'buddleia', 'lantana'], predator: null, guide: { leg: 0 },
      reward: { effect: 'lilypads', card: 'Lily pads have opened on the pond.' } },
    { card: 'A shadow! Birds are hungry in spring. Remember the hiding leaf.',
      flowers: ['hibiscus', 'ixora', 'buddleia'], predator: { type: 'bulbul', mode: 'pass', leg: 1 }, guide: null,
      reward: { effect: 'show-milkweed', card: 'Your friend shows you the milkweed on the sunny side.' } },
    { card: 'Time to find the milkweed. Our caterpillars can only eat that one plant.',
      flowers: ['milkweed', 'lantana', 'milkweed'], predator: { type: 'bulbul', mode: 'swoop', leg: 2 }, guide: null,
      reward: { effect: 'egg', card: 'You laid an egg on the milkweed. See you in summer, little one.' } },
  ],
};
```
Note: a flower may repeat within a mission (lantana twice in mission 1). `landOnFlower` grants each gift and fact once per chapter, but every landing drinks.

- [ ] **Step 2: Write the failing tests**

`tests/missions.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spring } from '../src/chapters/spring.js';
import {
  createMissionState, currentTargetId, beginFlight, landOnFlower, arriveHome,
  drainTank, isTired, startle, markPredatorFired, addDiscovery,
  TANK_START, FILL_BASE, FILL_BIGSIP, STARTLE_LOSS, DRAIN_RATE,
} from '../src/missions.js';

const types = (events) => events.map(e => e.type);

test('chapter data is well formed', () => {
  assert.equal(spring.missions.length, 5);
  const ids = new Set(spring.flowers.map(f => f.id));
  for (const m of spring.missions) {
    assert.equal(m.flowers.length, 3);
    for (const id of m.flowers) assert.ok(ids.has(id), `unknown flower ${id}`);
  }
  assert.equal(spring.missions[0].predator, null);
  assert.equal(spring.missions[1].predator, null);
  assert.equal(spring.missions[2].predator, null);
  assert.equal(spring.missions[3].predator.mode, 'pass');
  assert.equal(spring.missions[4].predator.mode, 'swoop');
});

test('new state starts on mission 0 with a card and half a tank', () => {
  const s = createMissionState();
  assert.equal(s.missionIndex, 0); assert.equal(s.phase, 'card'); assert.equal(s.tank, TANK_START);
  assert.equal(currentTargetId(s, spring), 'lantana');
});

test('landing on the wrong flower drinks but does not advance', () => {
  let s = beginFlight(createMissionState());
  const r = landOnFlower(s, spring, 'hibiscus');
  assert.ok(types(r.events).includes('drink'));
  assert.ok(types(r.events).includes('wrong-flower'));
  assert.equal(currentTargetId(r.state, spring), 'lantana');
  assert.ok(r.state.tank > TANK_START);
});

test('three correct landings fill the tank and point home; gift/fact/music granted once', () => {
  let s = beginFlight(createMissionState());
  let r = landOnFlower(s, spring, 'lantana');
  assert.deepEqual(types(r.events).filter(t => ['gift', 'fact', 'music'].includes(t)), ['gift', 'fact', 'music']);
  assert.deepEqual(r.state.gifts, ['sunwings']);
  assert.deepEqual(r.state.layers, ['pluck']);
  assert.equal(currentTargetId(r.state, spring), 'hibiscus');
  r = landOnFlower(r.state, spring, 'hibiscus');
  assert.equal(currentTargetId(r.state, spring), 'lantana');
  r = landOnFlower(r.state, spring, 'lantana');
  assert.ok(!types(r.events).includes('gift'), 'no second gift for the same flower');
  assert.ok(types(r.events).includes('tank-full'));
  assert.equal(r.state.tank, 1);
  assert.equal(currentTargetId(r.state, spring), 'home');
  assert.equal(r.state.discoveries.length, 4); // 2 gifts + 2 facts
});

test('landing while not flying does nothing', () => {
  const s = createMissionState();
  const r = landOnFlower(s, spring, 'lantana');
  assert.equal(r.events.length, 0); assert.equal(r.state, s);
});

test('arriving home before the tank is full does nothing', () => {
  const s = beginFlight(createMissionState());
  const r = arriveHome(s, spring);
  assert.equal(r.events.length, 0);
});

test('arriving home with a full tank rewards, advances the mission, resets the tank to a sip', () => {
  let s = beginFlight(createMissionState());
  for (const id of spring.missions[0].flowers) s = landOnFlower(s, spring, id).state;
  const r = arriveHome(s, spring);
  assert.deepEqual(types(r.events), ['reward', 'card', 'mission-complete']);
  assert.equal(r.events[0].reward.effect, 'friend');
  assert.equal(r.state.missionIndex, 1); assert.equal(r.state.phase, 'card');
  assert.equal(r.state.tank, TANK_START); assert.equal(r.state.targetPos, 0);
  assert.equal(r.state.predatorFired, false);
});

test('finishing mission five ends the chapter', () => {
  let s = createMissionState();
  for (let i = 0; i < spring.missions.length; i++) {
    s = beginFlight(s);
    for (const id of spring.missions[i].flowers) s = landOnFlower(s, spring, id).state;
    const r = arriveHome(s, spring); s = r.state;
    if (i < 4) assert.equal(r.events.at(-1).type, 'mission-complete');
    else assert.equal(r.events.at(-1).type, 'chapter-done');
  }
  assert.equal(s.phase, 'chapter-done');
  assert.equal(currentTargetId(s, spring), null);
  assert.deepEqual([...s.gifts].sort(), ['badtaste', 'bigsip', 'eyespots', 'scent', 'sunwings']);
});

test('big sip fills more per landing', () => {
  let s = beginFlight(createMissionState()); s = { ...s, gifts: ['bigsip'], tank: 0 };
  const r = landOnFlower(s, spring, 'hibiscus'); // wrong flower still drinks
  assert.ok(Math.abs(r.state.tank - FILL_BIGSIP) < 1e-9);
  const base = landOnFlower({ ...beginFlight(createMissionState()), tank: 0 }, spring, 'hibiscus');
  assert.ok(Math.abs(base.state.tank - FILL_BASE) < 1e-9);
});

test('tank drains only while flying, and empty means tired', () => {
  const idle = drainTank(createMissionState(), 10);
  assert.equal(idle.tank, TANK_START);
  let s = beginFlight(createMissionState());
  s = drainTank(s, 1);
  assert.ok(Math.abs(s.tank - (TANK_START - DRAIN_RATE)) < 1e-9);
  s = drainTank(s, 1000);
  assert.equal(s.tank, 0); assert.ok(isTired(s));
});

test('startle loses one third and never goes negative', () => {
  let s = { ...createMissionState(), tank: 1 };
  s = startle(s); assert.ok(Math.abs(s.tank - (1 - STARTLE_LOSS)) < 1e-9);
  s = startle({ ...s, tank: 0.1 }); assert.equal(s.tank, 0);
});

test('predator fired flag and discoveries dedupe', () => {
  let s = markPredatorFired(createMissionState()); assert.equal(s.predatorFired, true);
  s = addDiscovery(s, { kind: 'fact', id: 'hide', title: 'Hiding', text: 'x' });
  s = addDiscovery(s, { kind: 'fact', id: 'hide', title: 'Hiding', text: 'x' });
  assert.equal(s.discoveries.length, 1);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test`
Expected: `tests/missions.test.js` fails to load (`Cannot find module '../src/missions.js'`).

- [ ] **Step 4: Implement `src/missions.js`**

```js
// Mission state machine. Pure: no DOM, no Three.js. All functions return new objects.

export const TANK_START = 0.5;   // she keeps a sip for the next trip
export const FILL_BASE = 1 / 3;
export const FILL_BIGSIP = 0.5;
export const STARTLE_LOSS = 1 / 3;
export const DRAIN_RATE = 0.012; // tank units per second while flying (full tank ~ 83 s)

export function createMissionState() {
  return { missionIndex: 0, phase: 'card', targetPos: 0, tank: TANK_START, gifts: [], discoveries: [], layers: [], predatorFired: false };
}

export function currentMission(state, chapter) { return chapter.missions[state.missionIndex] ?? null; }

export function currentTargetId(state, chapter) {
  if (state.phase === 'chapter-done') return null;
  const m = currentMission(state, chapter);
  if (!m) return null;
  return state.targetPos >= m.flowers.length ? 'home' : m.flowers[state.targetPos];
}

export function beginFlight(state) { return { ...state, phase: 'flying' }; }
export function markPredatorFired(state) { return { ...state, predatorFired: true }; }
export function isTired(state) { return state.tank <= 0; }
export function startle(state) { return { ...state, tank: Math.max(0, state.tank - STARTLE_LOSS) }; }

export function drainTank(state, dt) {
  if (state.phase !== 'flying') return state;
  return { ...state, tank: Math.max(0, state.tank - DRAIN_RATE * dt) };
}

export function addDiscovery(state, d) {
  if (state.discoveries.some(x => x.kind === d.kind && x.id === d.id)) return state;
  return { ...state, discoveries: [...state.discoveries, d] };
}

export function landOnFlower(state, chapter, flowerId) {
  const events = [];
  if (state.phase !== 'flying') return { state, events };
  const flower = chapter.flowers.find(f => f.id === flowerId);
  if (!flower) return { state, events };
  const m = currentMission(state, chapter);
  const expected = currentTargetId(state, chapter);
  const fill = state.gifts.includes('bigsip') ? FILL_BIGSIP : FILL_BASE;
  let next = { ...state, tank: Math.min(1, state.tank + fill) };
  events.push({ type: 'drink', flowerId, tank: next.tank });
  if (flowerId !== expected) { events.push({ type: 'wrong-flower', flowerId }); return { state: next, events }; }

  if (flower.gift && !next.gifts.includes(flower.gift.id)) {
    next = { ...next, gifts: [...next.gifts, flower.gift.id] };
    next = addDiscovery(next, { kind: 'gift', id: flower.gift.id, title: flower.gift.name, text: flower.gift.desc, flowerId });
    events.push({ type: 'gift', gift: flower.gift });
  }
  if (flower.fact && !next.discoveries.some(d => d.kind === 'fact' && d.id === flowerId)) {
    next = addDiscovery(next, { kind: 'fact', id: flowerId, title: flower.name, text: flower.fact });
    events.push({ type: 'fact', title: flower.name, text: flower.fact });
  }
  if (flower.musicLayer && !next.layers.includes(flower.musicLayer)) {
    next = { ...next, layers: [...next.layers, flower.musicLayer] };
    events.push({ type: 'music', layer: flower.musicLayer });
  }
  next = { ...next, targetPos: state.targetPos + 1 };
  if (next.targetPos >= m.flowers.length) { next = { ...next, tank: 1 }; events.push({ type: 'tank-full' }); }
  events.push({ type: 'target', id: currentTargetId(next, chapter) });
  return { state: next, events };
}

export function arriveHome(state, chapter) {
  const events = [];
  if (state.phase !== 'flying' || currentTargetId(state, chapter) !== 'home') return { state, events };
  const m = currentMission(state, chapter);
  events.push({ type: 'reward', reward: m.reward });
  events.push({ type: 'card', text: m.reward.card });
  const last = state.missionIndex + 1 >= chapter.missions.length;
  const next = {
    ...state, tank: TANK_START, targetPos: 0, predatorFired: false,
    missionIndex: last ? state.missionIndex : state.missionIndex + 1,
    phase: last ? 'chapter-done' : 'card',
  };
  events.push({ type: last ? 'chapter-done' : 'mission-complete' });
  return { state: next, events };
}
```

- [ ] **Step 5: Run tests**

Run: `npm test`
Expected: all pass (flight + missions + smoke).

- [ ] **Step 6: Commit**

```bash
git add -- src/chapters/spring.js src/missions.js tests/missions.test.js
git commit -m "feat(missions): spring chapter data and mission state machine with tests"
```

---

### Task 4: Hazards, web escape and predator encounter (`src/hazards.js`)

**Files:**
- Create: `src/hazards.js`, `tests/hazards.test.js`

**Interfaces:**
- Consumes: butterfly state `{x, y, z}` from flight.js; `chapter.hazards`, `chapter.trees`, `chapter.leaves`.
- Produces:
  - `checkHazards(b, hazards) -> { web: hazard|null, branch: hazard|null, rain: bool }`
  - `branchPushOut(b, branch) -> { x, y, z }` position nudged 0.5 m off the branch axis
  - `inShade(b, trees) -> bool` (inside a canopy radius `h * 0.55` and below the canopy)
  - `nearestLeaf(b, leaves) -> leaf`, `onLeaf(b, leaf) -> bool` (within 1.6 m in XZ and y < 2.2)
  - `createWebTrap() -> { wiggles: 0, lastDir: 0 }`, `wiggle(trap, turn) -> trap`, `WEB_WIGGLES_TO_ESCAPE = 4`, `isFree(trap)`
  - `createEncounter({ mode, hideWindow = 4, hesitation = 0 }) -> enc`, `stepEncounter(enc, dt, { onLeaf, folded }) -> enc`; phases `'announce' -> 'hunting' -> 'resolved' -> 'done'`, `enc.result` in `'hidden'|'swooped'|'passed'`, `enc.progress` 0..1 of the hide window while hunting.

- [ ] **Step 1: Write the failing tests**

`tests/hazards.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkHazards, branchPushOut, inShade, nearestLeaf, onLeaf,
  createWebTrap, wiggle, isFree, WEB_WIGGLES_TO_ESCAPE,
  createEncounter, stepEncounter,
} from '../src/hazards.js';

const hazards = [
  { type: 'web', x: 0, y: 1.5, z: 0, r: 1.0, rot: 0 },
  { type: 'branch', x: 10, y: 1.5, z: 0, len: 6, rot: 0, r: 0.25 }, // runs along +z from (10, 1.5, -3) to (10, 1.5, 3)
  { type: 'rain', x: -10, z: 0, r: 3 },
];

test('web catches inside its radius, not outside', () => {
  assert.ok(checkHazards({ x: 0.3, y: 1.6, z: 0.2 }, hazards).web);
  assert.equal(checkHazards({ x: 2, y: 1.5, z: 0 }, hazards).web, null);
});

test('branch hits near its axis along its length, misses beyond its ends', () => {
  assert.ok(checkHazards({ x: 10.3, y: 1.5, z: 1 }, hazards).branch);
  assert.equal(checkHazards({ x: 10.3, y: 1.5, z: 5 }, hazards).branch, null);
  assert.equal(checkHazards({ x: 12, y: 1.5, z: 0 }, hazards).branch, null);
});

test('rain is a vertical column', () => {
  assert.equal(checkHazards({ x: -10, y: 5, z: 1 }, hazards).rain, true);
  assert.equal(checkHazards({ x: -5, y: 1, z: 0 }, hazards).rain, false);
});

test('branchPushOut moves the butterfly at least 0.5 m off the axis', () => {
  const b = { x: 10.1, y: 1.5, z: 0 };
  const p = branchPushOut(b, hazards[1]);
  assert.ok(Math.hypot(p.x - 10, p.y - 1.5) >= 0.5 - 1e-9);
});

test('shade under a canopy', () => {
  const trees = [{ x: 0, z: 0, h: 10 }];
  assert.equal(inShade({ x: 2, y: 1.5, z: 2 }, trees), true);
  assert.equal(inShade({ x: 8, y: 1.5, z: 0 }, trees), false);
  assert.equal(inShade({ x: 0, y: 9.5, z: 0 }, trees), false);
});

test('nearest leaf and onLeaf', () => {
  const leaves = [{ x: 0, z: 0 }, { x: 10, z: 0 }];
  assert.equal(nearestLeaf({ x: 7, z: 1 }, leaves), leaves[1]);
  assert.equal(onLeaf({ x: 10.5, y: 1.2, z: 0.5 }, leaves[1]), true);
  assert.equal(onLeaf({ x: 10.5, y: 4, z: 0.5 }, leaves[1]), false);
  assert.equal(onLeaf({ x: 13, y: 1, z: 0 }, leaves[1]), false);
});

test('web trap: only direction changes count as wiggles', () => {
  let t = createWebTrap();
  t = wiggle(t, -1); t = wiggle(t, -1); t = wiggle(t, 0);
  assert.equal(t.wiggles, 1);
  t = wiggle(t, 1); t = wiggle(t, -1); t = wiggle(t, 1);
  assert.equal(t.wiggles, WEB_WIGGLES_TO_ESCAPE);
  assert.ok(isFree(t));
});

test('encounter: announce then hunting, hidden when folded on the leaf', () => {
  let e = createEncounter({ mode: 'swoop', hideWindow: 4 });
  assert.equal(e.phase, 'announce');
  e = stepEncounter(e, 1.6, { onLeaf: false, folded: false });
  assert.equal(e.phase, 'hunting');
  e = stepEncounter(e, 1, { onLeaf: true, folded: false });
  assert.equal(e.phase, 'hunting');
  e = stepEncounter(e, 0.1, { onLeaf: true, folded: true });
  assert.equal(e.phase, 'resolved'); assert.equal(e.result, 'hidden');
  e = stepEncounter(e, 3, {});
  assert.equal(e.phase, 'done');
});

test('encounter: window runs out -> swooped in swoop mode, passed in pass mode', () => {
  for (const [mode, result] of [['swoop', 'swooped'], ['pass', 'passed']]) {
    let e = createEncounter({ mode, hideWindow: 4 });
    e = stepEncounter(e, 2, {});
    for (let i = 0; i < 50; i++) e = stepEncounter(e, 0.1, {});
    assert.equal(e.phase, 'resolved'); assert.equal(e.result, result);
  }
});

test('encounter: eyespots and bad taste extend the window', () => {
  let e = createEncounter({ mode: 'swoop', hideWindow: 6, hesitation: 1.5 });
  assert.equal(e.window, 7.5);
  e = stepEncounter(e, 2, {});
  e = stepEncounter(e, 7, {});
  assert.equal(e.phase, 'hunting');
  assert.ok(e.progress > 0.9 && e.progress < 1);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: `tests/hazards.test.js` fails to load.

- [ ] **Step 3: Implement `src/hazards.js`**

```js
// Hazard geometry checks and the predator encounter timer. Pure: no DOM, no Three.js.

export const WEB_WIGGLES_TO_ESCAPE = 4;
export const ANNOUNCE_TIME = 1.5;   // seconds of shadow + music drop before the bird hunts
export const RESOLVE_TIME = 2.5;    // seconds the outcome animation plays

function branchEnds(h) {
  const dx = Math.sin(h.rot) * h.len / 2, dz = Math.cos(h.rot) * h.len / 2;
  return [{ x: h.x - dx, y: h.y, z: h.z - dz }, { x: h.x + dx, y: h.y, z: h.z + dz }];
}
function closestOnSegment(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz)));
  return { x: a.x + abx * t, y: a.y + aby * t, z: a.z + abz * t };
}

export function checkHazards(b, hazards) {
  let web = null, branch = null, rain = false;
  for (const h of hazards) {
    if (h.type === 'web') {
      if (Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) < h.r) web = h;
    } else if (h.type === 'branch') {
      const [a, c] = branchEnds(h);
      const q = closestOnSegment(b, a, c);
      if (Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) < h.r + 0.3) branch = h;
    } else if (h.type === 'rain') {
      if (Math.hypot(b.x - h.x, b.z - h.z) < h.r) rain = true;
    }
  }
  return { web, branch, rain };
}

export function branchPushOut(b, h) {
  const [a, c] = branchEnds(h);
  const q = closestOnSegment(b, a, c);
  let nx = b.x - q.x, ny = b.y - q.y, nz = b.z - q.z;
  let n = Math.hypot(nx, ny, nz);
  if (n < 1e-6) { nx = 0; ny = 1; nz = 0; n = 1; }
  const d = h.r + 0.5;
  return { x: q.x + nx / n * d, y: q.y + ny / n * d, z: q.z + nz / n * d };
}

export function inShade(b, trees) {
  return trees.some(t => Math.hypot(b.x - t.x, b.z - t.z) < t.h * 0.55 && b.y < t.h * 0.9);
}

export function nearestLeaf(b, leaves) {
  let best = null, bd = Infinity;
  for (const l of leaves) { const d = Math.hypot(b.x - l.x, b.z - l.z); if (d < bd) { bd = d; best = l; } }
  return best;
}
export function onLeaf(b, leaf) { return !!leaf && Math.hypot(b.x - leaf.x, b.z - leaf.z) < 1.6 && b.y < 2.2; }

export function createWebTrap() { return { wiggles: 0, lastDir: 0 }; }
export function wiggle(trap, turn) {
  const dir = Math.sign(turn);
  if (dir === 0 || dir === trap.lastDir) return trap;
  return { wiggles: trap.wiggles + 1, lastDir: dir };
}
export function isFree(trap) { return trap.wiggles >= WEB_WIGGLES_TO_ESCAPE; }

export function createEncounter({ mode = 'pass', hideWindow = 4, hesitation = 0 } = {}) {
  return { mode, phase: 'announce', t: 0, window: hideWindow + hesitation, result: null, progress: 0 };
}
export function stepEncounter(enc, dt, { onLeaf = false, folded = false } = {}) {
  if (enc.phase === 'done') return enc;
  const t = enc.t + dt;
  if (enc.phase === 'announce') return t >= ANNOUNCE_TIME ? { ...enc, phase: 'hunting', t: 0, progress: 0 } : { ...enc, t };
  if (enc.phase === 'hunting') {
    if (onLeaf && folded) return { ...enc, phase: 'resolved', result: 'hidden', t: 0, progress: 1 };
    if (t >= enc.window) return { ...enc, phase: 'resolved', result: enc.mode === 'swoop' ? 'swooped' : 'passed', t: 0, progress: 1 };
    return { ...enc, t, progress: t / enc.window };
  }
  if (enc.phase === 'resolved') return t >= RESOLVE_TIME ? { ...enc, phase: 'done', t } : { ...enc, t };
  return enc;
}
```

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -- src/hazards.js tests/hazards.test.js
git commit -m "feat(hazards): web/branch/rain checks, wiggle escape, predator encounter timer with tests"
```

---

### Task 5: Layered music and sound effects (`src/audio.js`)

**Files:**
- Create: `src/audio.js`

**Interfaces:**
- Produces: `createAudio() -> { start(), started (bool), unlock(layerName), setLayers(names[]), setDanger(bool), sfx(name) }`
  - Layer names: `'pluck' | 'bass' | 'shaker' | 'chimes' | 'melody2'` (matching `flower.musicLayer` in chapter data). `'pad'` and `'chirps'` are always on.
  - SFX names: `'drink' | 'gift' | 'chime' | 'squeak' | 'fanfare' | 'thud' | 'web' | 'shiver' | 'takeoff' | 'pass'`
  - `start()` must be called from a user gesture (creates and resumes the AudioContext). All other calls are safe before `start()` (they are queued or ignored).

No unit test: this module is exercised by playing. Verification is in Step 3.

- [ ] **Step 1: Implement `src/audio.js`**

```js
// Layered generative music and sound effects, Web Audio only. No audio files.
// Every layer runs in sync from the first beat; "unlocking" a layer ramps its gain up, so nothing ever restarts.

const F = { C2: 65.41, F2: 87.31, G2: 98.0, A2: 110.0, C3: 130.81, G3: 196.0, E3: 164.81,
  C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99,
  C6: 1046.5, E6: 1318.5, G6: 1568.0, C7: 2093.0, E7: 2637.0 };
const TEMPO = 84;
const STEP = 60 / TEMPO / 2;   // one eighth note in seconds
const STEPS = 32;              // four bars of 4/4
const _ = null;

// Note per eighth-note step, null = rest. Written as note names so Charlotte can change the tune.
const PATTERNS = {
  pluck:   ['C5', _, 'E5', _, 'G4', _, 'A4', _, 'C5', _, _, 'D5', 'E5', _, _, _, 'G4', _, 'A4', _, 'C5', _, 'E5', _, 'D5', _, _, 'C5', _, _, 'A4', _],
  bass:    ['C2', _, _, _, _, _, _, _, 'G2', _, _, _, _, _, _, _, 'A2', _, _, _, _, _, _, _, 'F2', _, _, _, _, _, 'G2', _],
  chimes:  [_, _, 'E6', _, _, _, _, _, _, _, _, _, _, _, 'G6', _, _, _, _, _, 'C6', _, _, _, _, _, _, _, _, _, 'E6', _],
  melody2: ['E4', _, _, _, 'G4', _, 'A4', _, _, _, _, _, 'G4', _, _, _, 'E4', _, _, _, 'D4', _, _, _, 'C4', _, _, _, 'D4', _, _, _],
};
const LEVEL = { pluck: 0.9, bass: 0.9, shaker: 0.7, chimes: 0.8, melody2: 0.7 };

export function createAudio() {
  let ctx = null, master, music, danger, drone;
  const layers = {};
  const pending = new Set();
  let stepIdx = 0, nextTime = 0, timer = null, chirpTimer = null;
  const api = { started: false };

  function osc(type, freq, t0, dur, gain, dest, opts = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (opts.sweepTo) o.frequency.exponentialRampToValueAtTime(opts.sweepTo, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + (opts.attack ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = o;
    if (opts.lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lowpass; o.connect(f); node = f; }
    node.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(t0, dur, gain, dest, band = 6000) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0); s.stop(t0 + dur + 0.02);
  }

  const voices = {
    pluck:   (n, t, dest) => osc('triangle', F[n], t, 0.35, 0.22, dest),
    bass:    (n, t, dest) => { osc('sine', F[n], t, 0.9, 0.28, dest, { attack: 0.02 }); osc('triangle', F[n], t, 0.5, 0.05, dest, { lowpass: 300 }); },
    chimes:  (n, t, dest) => { osc('sine', F[n], t, 1.6, 0.12, dest); osc('sine', F[n] * 2, t, 0.8, 0.03, dest); },
    melody2: (n, t, dest) => osc('square', F[n], t, 0.45, 0.06, dest, { lowpass: 1400 }),
  };

  function scheduleStep(i, t) {
    for (const name of Object.keys(PATTERNS)) {
      const n = PATTERNS[name][i];
      if (n) voices[name](n, t, layers[name].gain);
    }
    if (i % 2 === 1) noise(t, 0.06, i % 4 === 3 ? 0.16 : 0.09, layers.shaker.gain, 6500);
  }
  function tick() {
    while (nextTime < ctx.currentTime + 0.15) { scheduleStep(stepIdx, nextTime); nextTime += STEP; stepIdx = (stepIdx + 1) % STEPS; }
  }
  function chirp() {
    const t = ctx.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) osc('sine', 2400 + Math.random() * 600, t + i * 0.16, 0.12, 0.05, music, { sweepTo: 3200 });
    chirpTimer = setTimeout(chirp, 2000 + Math.random() * 4000);
  }

  api.start = () => {
    if (api.started) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 1; music.connect(master);
    for (const name of ['pluck', 'bass', 'shaker', 'chimes', 'melody2']) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(music); layers[name] = { gain: g };
    }
    // pad: three soft detuned voices through a slowly breathing lowpass
    const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 520;
    const padG = ctx.createGain(); padG.gain.value = 0.055; padF.connect(padG); padG.connect(music);
    for (const [f, d] of [[F.C3, 0], [F.G3, 3], [F.E3, -4]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d; o.connect(padF); o.start(); }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08; const lfoG = ctx.createGain(); lfoG.gain.value = 220; lfo.connect(lfoG); lfoG.connect(padF.frequency); lfo.start();
    // danger drone, silent until a predator appears
    danger = ctx.createGain(); danger.gain.value = 0; danger.connect(master);
    const dF = ctx.createBiquadFilter(); dF.type = 'lowpass'; dF.frequency.value = 180; dF.connect(danger);
    drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 55; drone.connect(dF); drone.start();
    nextTime = ctx.currentTime + 0.1; stepIdx = 0;
    timer = setInterval(tick, 25);
    chirpTimer = setTimeout(chirp, 1500);
    api.started = true;
    for (const name of pending) api.unlock(name);
    pending.clear();
  };

  api.unlock = (name) => {
    if (!api.started) { pending.add(name); return; }
    const l = layers[name]; if (!l) return;
    const now = ctx.currentTime; l.gain.gain.cancelScheduledValues(now); l.gain.gain.setValueAtTime(l.gain.gain.value, now);
    l.gain.gain.linearRampToValueAtTime(LEVEL[name], now + 2.0);
  };
  api.setLayers = (names) => { for (const n of names) api.unlock(n); };
  api.setDanger = (on) => {
    if (!api.started) return;
    const now = ctx.currentTime;
    music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(on ? 0.22 : 1, now + 0.8);
    danger.gain.cancelScheduledValues(now); danger.gain.setValueAtTime(danger.gain.value, now); danger.gain.linearRampToValueAtTime(on ? 0.16 : 0, now + 0.8);
  };

  const SFX = {
    drink:   (t) => ['C5', 'E5', 'G5'].forEach((n, i) => osc('sine', F[n], t + i * 0.1, 0.18, 0.12, master)),
    gift:    (t) => ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => osc('sine', F[n], t + i * 0.07, 0.4, 0.08, master)),
    chime:   (t) => { osc('sine', F.E6, t, 1.4, 0.12, master); osc('sine', F.G6, t + 0.12, 1.4, 0.1, master); },
    squeak:  (t) => osc('sine', 1300, t, 0.28, 0.18, master, { sweepTo: 380 }),
    fanfare: (t) => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => osc('square', F[n], t + i * 0.15, i === 3 ? 0.7 : 0.2, 0.07, master, { lowpass: 1800 })),
    thud:    (t) => osc('sine', 130, t, 0.16, 0.22, master, { sweepTo: 55 }),
    web:     (t) => { noise(t, 0.3, 0.09, master, 2200); osc('sine', 220, t, 0.35, 0.1, master, { sweepTo: 330 }); },
    shiver:  (t) => { for (let i = 0; i < 6; i++) osc('sine', 620, t + i * 0.05, 0.04, 0.06, master); },
    takeoff: (t) => osc('sine', 320, t, 0.15, 0.08, master, { sweepTo: 640 }),
    pass:    (t) => osc('sine', 900, t, 0.5, 0.06, master, { sweepTo: 500 }),
  };
  api.sfx = (name) => { if (!api.started || !SFX[name]) return; SFX[name](ctx.currentTime + 0.01); };
  return api;
}
```

- [ ] **Step 2: Syntax check**

Run: `node --check src/audio.js`
Expected: no output (parses cleanly). It cannot run in Node because it needs `window.AudioContext`; the play test in Task 9 verifies it audibly.

- [ ] **Step 3: Commit**

```bash
git add -- src/audio.js
git commit -m "feat(audio): layered generative soundtrack, danger drone and sound effects"
```

---

### Task 6: The garden scene (`src/garden.js`)

**Files:**
- Create: `src/garden.js`

**Interfaces:**
- Consumes: chapter data (Task 3), `THREE` from `vendor/three.module.js`.
- Produces: `buildGarden(scene, chapter) -> garden` with:
  - `garden.flowers: Map<id, { group, head, beam, ring, data }>` (`data.pos = {x, y: h, z}` is the landing point)
  - `garden.homePos = { x, y: 2.4, z }` (top of the arch, the home landing point), `garden.homeGlow`
  - `garden.leafMeshes: [{ mesh, glow, data }]`, `garden.hazardMeshes: [{ group, data }]`
  - `garden.setTarget(id | 'home' | null)` lights the flower head, shows its beam, or the home glow
  - `garden.setLeafGlow(leafData | null)`
  - `garden.updatePath(from {x,y,z}, to {x,y,z} | null, bright: bool)`
  - `garden.setShadow(pos | null)` moves the bird's ground shadow
  - `garden.applyReward(effect)` handles `'lantana-bloom' | 'lilypads' | 'egg'` (others are for `main.js`)
  - `garden.update(dt, t)` animates rain, beams, glow pulses, clouds

- [ ] **Step 1: Implement `src/garden.js`**

```js
import * as THREE from '../vendor/three.module.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const GREEN = 0x5fae4a, DARK_GREEN = 0x3f8a3a, WOOD = 0x8b5a2b, SKY = 0xbfe6ff;

function makeFlowerStalk(colour, h, scale = 1) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, h, 6), lambert(DARK_GREEN));
  stem.position.y = h / 2; g.add(stem);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3 * scale, 6, 4), lambert(GREEN));
    leaf.scale.set(1, 0.15, 2); leaf.position.set(0.35 * s * scale, h * 0.45, 0); leaf.rotation.z = -0.5 * s; g.add(leaf);
  }
  const head = new THREE.Group(); head.position.y = h;
  const centre = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 8, 6), lambert(0xffe066, { emissive: 0x000000 }));
  head.add(centre);
  const petalMat = lambert(colour, { emissive: 0x000000 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 6, 4), petalMat);
    p.scale.set(1, 0.3, 1.7); const a = (i / n) * Math.PI * 2;
    p.position.set(Math.sin(a) * 0.42 * scale, 0, Math.cos(a) * 0.42 * scale); p.rotation.y = a; head.add(p);
  }
  g.add(head);
  return { group: g, head, petalMat, centreMat: centre.material };
}

function makeFlowerStation(f) {
  const group = new THREE.Group(); group.position.set(f.x, 0, f.z);
  const main = makeFlowerStalk(f.colour, f.h, f.id === 'hibiscus' ? 1.5 : 1);
  group.add(main.group);
  for (const [dx, dz, s] of [[0.9, 0.4, 0.7], [-0.7, 0.8, 0.6], [0.2, -1.0, 0.65]]) {
    const side = makeFlowerStalk(f.colour, f.h * s, 0.7); side.group.position.set(dx, 0, dz); group.add(side.group);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 14, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = f.h + 7; beam.visible = false; group.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 32), new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.visible = false; group.add(ring);
  return { group, head: main.head, petalMat: main.petalMat, beam, ring, data: { ...f, pos: { x: f.x, y: f.h, z: f.z } } };
}

function makeTree(t) {
  const g = new THREE.Group(); g.position.set(t.x, 0, t.z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, t.h * 0.5, 7), lambert(WOOD)); trunk.position.y = t.h * 0.25; g.add(trunk);
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.55, t.h * 0.55, 8), lambert(0x3e9a48)); c1.position.y = t.h * 0.55; g.add(c1);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.38, t.h * 0.45, 8), lambert(0x55b45a)); c2.position.y = t.h * 0.82; g.add(c2);
  return g;
}

function makeWeb(h) {
  const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.rotation.y = h.rot;
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  for (const rr of [0.33, 0.66, 1.0]) {
    const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rr * h.r, Math.sin(a) * rr * h.r, 0)); }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  const spokes = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; spokes.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * h.r, Math.sin(a) * h.r, 0)); }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokes), mat));
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h.y + h.r, 5), lambert(DARK_GREEN));
    post.position.set(s * h.r, -(h.y - (h.y + h.r) / 2), 0); g.add(post);
  }
  const spider = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), lambert(0x222222)); spider.position.set(h.r * 0.5, h.r * 0.3, 0.02); g.add(spider);
  return g;
}

function makeBranch(h) {
  const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.rotation.y = h.rot;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r * 1.3, h.len, 7), lambert(WOOD)); m.rotation.x = Math.PI / 2; g.add(m);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), lambert(GREEN)); leaf.scale.set(1, 0.2, 1.6);
    leaf.position.set((i % 2 ? 0.3 : -0.3), 0.15, -h.len / 2 + (i + 0.5) * h.len / 5); g.add(leaf);
  }
  return g;
}

function makeRain(h) {
  const g = new THREE.Group(); g.position.set(h.x, 0, h.z);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fb8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  col.position.y = 4.5; g.add(col);
  const sprinkler = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 6), lambert(0x999999)); sprinkler.position.y = 0.25; g.add(sprinkler);
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * h.r; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.sin(a) * r; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 0.12, transparent: true, opacity: 0.8 }));
  g.add(drops);
  return { group: g, drops };
}

function makeLeaf(l) {
  const g = new THREE.Group(); g.position.set(l.x, 0, l.z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), lambert(DARK_GREEN)); stem.position.y = 0.45; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), lambert(0x6fc25a)); leaf.scale.set(1.2, 0.08, 1.9); leaf.position.y = 0.95; g.add(leaf);
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.visible = false; g.add(glow);
  return { mesh: g, glow, data: l };
}

function scatter(scene, geometry, material, count, radius, yFn, scaleFn) {
  const inst = new THREE.InstancedMesh(geometry, material, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    p.set(Math.cos(a) * r, yFn(), Math.sin(a) * r); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI); const sc = scaleFn(); s.set(sc, sc, sc);
    m.compose(p, q, s); inst.setMatrixAt(i, m);
  }
  scene.add(inst);
}

export function buildGarden(scene, chapter) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 45, 110);
  scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x4f8a3a, 0.95));
  const sun = new THREE.DirectionalLight(0xfff4d6, 1.15); sun.position.set(chapter.sunlight.x, chapter.sunlight.y, chapter.sunlight.z); scene.add(sun);
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1a8 }));
  sunBall.position.set(chapter.sunlight.x * 2, chapter.sunlight.y * 1.6, chapter.sunlight.z * 2); scene.add(sunBall);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(chapter.fenceRadius + 30, 64), lambert(0x7ccc5a)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  scatter(scene, new THREE.ConeGeometry(0.12, 0.5, 4), lambert(0x4fa83f), 500, chapter.fenceRadius, () => 0.25, () => 0.7 + Math.random() * 0.8);
  scatter(scene, new THREE.SphereGeometry(0.12, 5, 4), lambert(0xffffff), 180, chapter.fenceRadius, () => 0.2, () => 0.8 + Math.random() * 0.6);
  // hedge marks the fence
  const hedgeGeo = new THREE.SphereGeometry(1.6, 7, 5), hedgeMat = lambert(0x3d8f3d);
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; const b = new THREE.Mesh(hedgeGeo, hedgeMat); b.position.set(Math.cos(a) * (chapter.fenceRadius + 1.5), 0.9, Math.sin(a) * (chapter.fenceRadius + 1.5)); b.scale.y = 0.8; scene.add(b); }
  for (const t of chapter.trees) scene.add(makeTree(t));

  const pond = new THREE.Mesh(new THREE.CircleGeometry(chapter.pond.r, 32), lambert(0x4fa3e0)); pond.rotation.x = -Math.PI / 2; pond.position.set(chapter.pond.x, 0.03, chapter.pond.z); scene.add(pond);
  const lilypads = new THREE.Group(); lilypads.visible = false;
  for (let i = 0; i < 6; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lambert(0x4fbf5a)); pad.rotation.x = -Math.PI / 2; const a = i * 1.1; pad.position.set(chapter.pond.x + Math.cos(a) * chapter.pond.r * 0.55, 0.06, chapter.pond.z + Math.sin(a) * chapter.pond.r * 0.55); lilypads.add(pad); }
  scene.add(lilypads);

  // clouds
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group(); const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let j = 0; j < 4; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + Math.random() * 1.4, 8, 6), mat); s.position.set(j * 1.8 - 2.7, Math.random() * 0.6, Math.random() * 1.2); c.add(s); }
    c.position.set((Math.random() - 0.5) * 120, 20 + Math.random() * 10, (Math.random() - 0.5) * 120); scene.add(c); clouds.push(c);
  }

  // home: arch, log, tall flowers, glow ring
  const home = new THREE.Group(); home.position.set(chapter.home.x, 0, chapter.home.z);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.16, 8, 28, Math.PI), lambert(WOOD)); arch.position.y = 0.2; home.add(arch);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 3.2, 9), lambert(0x7a4a22)); log.rotation.z = Math.PI / 2; log.position.set(3.2, 0.5, -1.6); home.add(log);
  const honey = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lambert(0xffb703)); honey.position.set(1.7, 0.6, -1.6); home.add(honey);
  const homeColours = [0xff8a3d, 0x9b5de5, 0xff2e63, 0xffd23f, 0xe8352b, 0xff8a3d];
  homeColours.forEach((c, i) => { const a = i / 6 * Math.PI * 2; const s = makeFlowerStalk(c, 1.6 + (i % 2) * 0.5, 0.9); s.group.position.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2); home.add(s.group); });
  const homeGlow = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 40), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  homeGlow.rotation.x = -Math.PI / 2; homeGlow.position.y = 0.05; homeGlow.visible = false; home.add(homeGlow);
  const homeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  homeBeam.position.y = 9; homeBeam.visible = false; home.add(homeBeam);
  scene.add(home);

  const flowers = new Map();
  for (const f of chapter.flowers) { const st = makeFlowerStation(f); scene.add(st.group); flowers.set(f.id, st); }
  const leafMeshes = chapter.leaves.map(l => { const m = makeLeaf(l); scene.add(m.mesh); return m; });
  const rains = [];
  const hazardMeshes = chapter.hazards.map(h => {
    let group;
    if (h.type === 'web') group = makeWeb(h);
    else if (h.type === 'branch') group = makeBranch(h);
    else { const r = makeRain(h); group = r.group; rains.push(r); }
    scene.add(group); return { group, data: h };
  });

  const pathGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
  const pathMat = new THREE.LineDashedMaterial({ color: 0xfff3a0, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.75 });
  const path = new THREE.Line(pathGeo, pathMat); path.frustumCulled = false; scene.add(path);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06; shadow.visible = false; scene.add(shadow);

  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lambert(0xfff8e1)); egg.visible = false; scene.add(egg);

  let target = null, activeLeaf = null;
  const garden = {
    flowers, leafMeshes, hazardMeshes, homeGlow,
    homePos: { x: chapter.home.x, y: 2.6, z: chapter.home.z },
    setTarget(id) {
      target = id;
      for (const [fid, st] of flowers) { const on = fid === id; st.beam.visible = on; st.ring.visible = on; st.petalMat.emissive.setHex(on ? 0x553311 : 0x000000); }
      homeGlow.visible = id === 'home'; homeBeam.visible = id === 'home';
    },
    setLeafGlow(leaf) { activeLeaf = leaf; for (const m of leafMeshes) m.glow.visible = m.data === leaf; },
    updatePath(from, to, bright) {
      path.visible = !!to; if (!to) return;
      const p = path.geometry.attributes.position; const lift = 1.5 + Math.hypot(to.x - from.x, to.z - from.z) * 0.12;
      const cx = (from.x + to.x) / 2, cy = Math.max(from.y, to.y) + lift, cz = (from.z + to.z) / 2;
      for (let i = 0; i < 24; i++) { const t = i / 23, u = 1 - t; p.setXYZ(i, u * u * from.x + 2 * u * t * cx + t * t * to.x, u * u * from.y + 2 * u * t * cy + t * t * to.y, u * u * from.z + 2 * u * t * cz + t * t * to.z); }
      p.needsUpdate = true; path.computeLineDistances(); pathMat.opacity = bright ? 1.0 : 0.65; pathMat.color.setHex(bright ? 0xffffff : 0xfff3a0);
    },
    setShadow(pos) { shadow.visible = !!pos; if (pos) shadow.position.set(pos.x, 0.06, pos.z); },
    applyReward(effect) {
      if (effect === 'lantana-bloom') { const s = makeFlowerStalk(0xff8a3d, 1.5, 1); s.group.position.set(chapter.home.x - 3.5, 0, chapter.home.z + 2.5); scene.add(s.group); }
      if (effect === 'lilypads') lilypads.visible = true;
      if (effect === 'egg') { const f = flowers.get('milkweed'); egg.position.set(f.data.x + 0.35, f.data.h * 0.45 + 0.1, f.data.z); egg.visible = true; }
    },
    update(dt, t) {
      for (const r of rains) { const p = r.drops.geometry.attributes.position; for (let i = 1; i < p.count * 3; i += 3) { p.array[i] -= 7 * dt; if (p.array[i] < 0) p.array[i] += 9; } p.needsUpdate = true; }
      for (const [fid, st] of flowers) if (fid === target) { st.beam.material.opacity = 0.12 + 0.06 * Math.sin(t * 3); st.ring.scale.setScalar(1 + 0.08 * Math.sin(t * 4)); }
      if (homeGlow.visible) homeGlow.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
      for (const m of leafMeshes) if (m.glow.visible) m.glow.scale.setScalar(1 + 0.15 * Math.sin(t * 6));
      for (const c of clouds) { c.position.x += dt * 0.4; if (c.position.x > 70) c.position.x = -70; }
    },
  };
  return garden;
}
```

- [ ] **Step 2: Syntax check and commit**

Run: `node --check src/garden.js`
Expected: parses. (Visual verification happens in Task 9's play test.)

```bash
git add -- src/garden.js
git commit -m "feat(garden): low-poly garden scene built from chapter data"
```

---

### Task 7: Creatures (`src/butterfly.js`)

**Files:**
- Create: `src/butterfly.js`

**Interfaces:**
- Produces:
  - `makeButterfly({ colour, edge, scale }) -> { group, update(t, { folded, landed, tumble, bank }) }`. `tumble` is 0..1 progress of a barrel roll (0 = none); `bank` is a roll angle in radians applied when not tumbling.
  - `makeBird() -> { group, update(t) }` (bulbul: dark body, red vent, flapping)
  - `makeDragonfly() -> { group, update(t) }`
  - All groups face local +z, so `group.rotation.y = heading` matches flight.js.

- [ ] **Step 1: Implement `src/butterfly.js`**

```js
import * as THREE from '../vendor/three.module.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, ...extra });

function wingGeometry(mirror) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.1); s.lineTo(0.55, 0.62); s.lineTo(1.15, 0.5); s.lineTo(1.3, 0.2); s.lineTo(0.95, -0.05);
  s.lineTo(1.05, -0.5); s.lineTo(0.7, -0.78); s.lineTo(0.3, -0.55); s.lineTo(0.05, -0.2); s.lineTo(0, 0.1);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(Math.PI / 2);            // shape y -> world +z (forward)
  if (mirror) g.scale(-1, 1, 1);
  return g;
}

export function makeButterfly({ colour = 0xf28c28, edge = 0x2b1d0e, scale = 1 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.6, 3, 6), lambert(edge)); body.rotation.x = Math.PI / 2; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), lambert(edge)); head.position.z = 0.4; group.add(head);
  for (const s of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), lambert(edge));
    ant.position.set(s * 0.08, 0.15, 0.5); ant.rotation.x = -0.9; ant.rotation.z = s * 0.35; group.add(ant);
  }
  const wingMat = lambert(colour);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); group.add(pivot);
    const w = new THREE.Mesh(wingGeometry(s < 0), wingMat); pivot.add(w);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(w.geometry), new THREE.LineBasicMaterial({ color: edge })); pivot.add(outline);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), lambert(edge)); spot.rotation.x = -Math.PI / 2; spot.position.set(s * 0.9, 0.005, 0.25); pivot.add(spot);
    wings.push({ pivot, side: s });
  }
  group.scale.setScalar(scale);
  return {
    group,
    update(t, { folded = false, landed = false, tumble = 0, bank = 0 } = {}) {
      let a;
      if (folded) a = 1.45;
      else if (landed) a = 0.9 + 0.45 * Math.sin(t * 3.5);
      else a = 0.15 + 0.8 * Math.sin(t * 2 * Math.PI * 4.5);
      for (const w of wings) w.pivot.rotation.z = -w.side * a;
      group.rotation.z = tumble > 0 ? tumble * Math.PI * 4 : (bank ?? 0);
    },
  };
}

export function makeBird() {
  const group = new THREE.Group();
  const dark = lambert(0x3a3a3a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), dark); body.scale.set(0.8, 0.75, 1.5); group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), lambert(0x1e1e1e)); head.position.set(0, 0.28, 0.55); group.add(head);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 5), lambert(0x1e1e1e)); crest.position.set(0, 0.55, 0.45); crest.rotation.x = -0.4; group.add(crest);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 5), lambert(0x333333)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.25, 0.85); group.add(beak);
  const vent = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), lambert(0xe0262b)); vent.position.set(0, -0.2, -0.45); group.add(vent);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.7), dark); tail.position.set(0, 0.05, -0.85); group.add(tail);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); group.add(pivot);
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.5), lambert(0x4a4a4a)); w.position.x = s * 0.6; pivot.add(w);
    wings.push({ pivot, side: s });
  }
  return { group, update(t) { const a = 0.6 * Math.sin(t * 2 * Math.PI * 3); for (const w of wings) w.pivot.rotation.z = -w.side * a; } };
}

export function makeDragonfly() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.7, 3, 6), lambert(0x2fa8d8)); body.rotation.x = Math.PI / 2; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), lambert(0x1f7fa8)); head.position.z = 0.42; group.add(head);
  const wings = [];
  const wmat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (const z of [0.12, -0.08]) {
    const pivot = new THREE.Group(); pivot.position.z = z; group.add(pivot);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.13), wmat); w.rotation.x = -Math.PI / 2; w.position.x = s * 0.32; pivot.add(w);
    wings.push({ pivot, side: s });
  }
  return { group, update(t) { const a = 0.35 * Math.sin(t * 2 * Math.PI * 12); for (const w of wings) w.pivot.rotation.z = -w.side * a; } };
}
```

- [ ] **Step 2: Syntax check and commit**

Run: `node --check src/butterfly.js`

```bash
git add -- src/butterfly.js
git commit -m "feat(creatures): butterfly, bulbul and dragonfly meshes with flap animation"
```

---

### Task 8: Overlay UI and page styles (`index.html`, `src/ui.js`)

**Files:**
- Modify: `index.html` (replace the whole file)
- Create: `src/ui.js`

**Interfaces:**
- Produces: `createUI({ onStart, onNewGame, onFly, onHelper }) -> ui` with
  `showTitle({ canContinue }), hideTitle(), setTank(v 0..1), setGifts(ids[], allGifts[]), setMission(i, n, targetName, colourHex), showCard(text, button), hideCard(), toast(title, text, ms), showBanner(kind: 'encounter'|'web'|'tired'|null, text), setBannerProgress(p), flash(), setDiscoveries(list), showEnd(text), helperValue()`
- `onHelper(value)` fires with the helper-wings gain 0..2.5; `onStart()` on Continue/Start; `onNewGame()` clears progress; `onFly()` when the story card button is pressed.

- [ ] **Step 1: Replace `index.html`**

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Butterfly Garden</title>
<style>
  :root { --ink: #3b2a1a; --card: rgba(255, 252, 240, 0.96); --accent: #ff8a3d; }
  html, body { margin: 0; height: 100%; overflow: hidden; background: #bfe6ff; font-family: -apple-system, "Avenir Next", "Helvetica Neue", sans-serif; color: var(--ink); }
  canvas { display: block; }
  #overlay { position: fixed; inset: 0; pointer-events: none; }
  #overlay > * { pointer-events: auto; }
  .hud { position: absolute; top: 16px; left: 16px; display: flex; flex-direction: column; gap: 8px; }
  .tank { width: 220px; height: 26px; border-radius: 14px; background: rgba(255,255,255,0.55); border: 3px solid #fff; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
  .tank > div { height: 100%; width: 50%; background: linear-gradient(90deg, #ffb703, #ffd23f); transition: width 0.3s; }
  .tank.low > div { background: linear-gradient(90deg, #ff6b6b, #ffa8a8); }
  .label { font-size: 18px; font-weight: 700; text-shadow: 0 1px 0 #fff; display: flex; align-items: center; gap: 8px; }
  .dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #fff; display: inline-block; }
  .gifts { display: flex; gap: 6px; }
  .gift { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,0.5); border: 2px solid #fff; display: grid; place-items: center; font-size: 20px; opacity: 0.35; filter: grayscale(1); }
  .gift.on { opacity: 1; filter: none; background: #fff3a0; }
  .topright { position: absolute; top: 16px; right: 16px; display: flex; gap: 8px; }
  button { font: inherit; font-size: 20px; font-weight: 700; color: var(--ink); background: #fff; border: 3px solid var(--accent); border-radius: 18px; padding: 10px 22px; cursor: pointer; box-shadow: 0 3px 0 var(--accent); }
  button:active { transform: translateY(2px); box-shadow: none; }
  button.big { font-size: 28px; padding: 16px 40px; }
  .card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); background: var(--card); border-radius: 28px; padding: 32px 40px; max-width: 620px; width: calc(100% - 64px); box-sizing: border-box; text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,0.2); }
  .card h1 { font-size: 44px; margin: 0 0 8px; }
  .card p { font-size: 26px; line-height: 1.35; margin: 12px 0 24px; }
  .card .row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .card small { display: block; margin-top: 18px; font-size: 15px; opacity: 0.7; }
  .toast { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); background: var(--card); border-radius: 18px; padding: 14px 22px; max-width: 560px; font-size: 20px; box-shadow: 0 6px 20px rgba(0,0,0,0.18); transition: opacity 0.4s; }
  .toast b { display: block; font-size: 16px; color: var(--accent); text-transform: uppercase; letter-spacing: 0.04em; }
  .banner { position: absolute; left: 50%; top: 20px; transform: translateX(-50%); background: rgba(60, 30, 10, 0.85); color: #fff; border-radius: 16px; padding: 12px 24px; font-size: 24px; font-weight: 700; text-align: center; min-width: 320px; }
  .banner .bar { height: 8px; border-radius: 4px; background: rgba(255,255,255,0.25); margin-top: 8px; overflow: hidden; }
  .banner .bar > div { height: 100%; background: #ffd23f; width: 0%; }
  .banner.web { background: rgba(255,255,255,0.9); color: var(--ink); }
  .banner.tired { background: rgba(80, 100, 200, 0.85); }
  .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; transition: opacity 0.5s; }
  .disc { position: absolute; inset: 40px; background: var(--card); border-radius: 28px; padding: 24px 32px; overflow: auto; box-shadow: 0 12px 40px rgba(0,0,0,0.2); }
  .disc h2 { margin: 0 0 12px; font-size: 32px; }
  .disc ul { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
  .disc li { background: #fff; border-radius: 16px; padding: 12px 16px; font-size: 18px; }
  .disc li b { display: block; font-size: 20px; margin-bottom: 4px; }
  .disc .close { position: absolute; top: 16px; right: 16px; }
  .slider { display: flex; align-items: center; gap: 10px; justify-content: center; font-size: 18px; margin-top: 12px; }
  input[type=range] { width: 200px; }
  .keys { font-size: 16px; opacity: 0.75; margin-top: 10px; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<div id="overlay"></div>
<script type="module" src="src/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: Implement `src/ui.js`**

```js
// DOM overlay: title, HUD, story cards, toasts, banners, discoveries. No game logic here.

const GIFT_ICON = { sunwings: '☀️', bigsip: '🍯', scent: '🌸', badtaste: '🤢', eyespots: '👁️' };

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

export function createUI({ onStart, onNewGame, onFly, onHelper }) {
  const root = document.getElementById('overlay');

  const hud = el('div', 'hud'); hud.hidden = true;
  const tank = el('div', 'tank'); tank.appendChild(el('div')); hud.appendChild(tank);
  const label = el('div', 'label'); hud.appendChild(label);
  const gifts = el('div', 'gifts'); hud.appendChild(gifts);
  root.appendChild(hud);

  const topright = el('div', 'topright'); topright.hidden = true;
  const discBtn = el('button', null, 'Discoveries'); topright.appendChild(discBtn);
  root.appendChild(topright);

  const disc = el('div', 'disc'); disc.hidden = true;
  const discClose = el('button', 'close', 'Close'); disc.appendChild(discClose);
  disc.appendChild(el('h2', null, 'Discoveries'));
  const discList = el('ul'); disc.appendChild(discList);
  root.appendChild(disc);
  discBtn.onclick = () => { disc.hidden = false; }; discClose.onclick = () => { disc.hidden = true; };

  const title = el('div', 'card');
  title.innerHTML = `<h1>🦋 Butterfly Garden</h1><p>A spring afternoon</p>`;
  const trow = el('div', 'row'); title.appendChild(trow);
  const startBtn = el('button', 'big', 'Start'); trow.appendChild(startBtn);
  const newBtn = el('button', null, 'New game'); newBtn.hidden = true; trow.appendChild(newBtn);
  const slider = el('div', 'slider'); slider.innerHTML = `<span>Helper wings</span>`;
  const range = document.createElement('input'); range.type = 'range'; range.min = '0'; range.max = '2.5'; range.step = '0.1'; range.value = '1.2'; slider.appendChild(range);
  const rangeVal = el('span', null, 'lots'); slider.appendChild(rangeVal);
  title.appendChild(slider);
  title.appendChild(el('div', 'keys', 'Arrows ← → turn · ↑ ↓ up and down · SPACE fold wings and hide<br>or hold the mouse and drag'));
  root.appendChild(title);
  const describeHelper = (v) => v < 0.3 ? 'free flight' : v < 1 ? 'a little' : v < 1.8 ? 'lots' : 'nearly flies itself';
  range.oninput = () => { rangeVal.textContent = describeHelper(+range.value); onHelper(+range.value); };
  startBtn.onclick = () => onStart();
  newBtn.onclick = () => onNewGame();

  const card = el('div', 'card'); card.hidden = true;
  const cardText = el('p'); card.appendChild(cardText);
  const cardBtn = el('button', 'big', 'Fly!'); card.appendChild(cardBtn);
  root.appendChild(card);
  cardBtn.onclick = () => onFly();

  const toastEl = el('div', 'toast'); toastEl.hidden = true; root.appendChild(toastEl);
  let toastTimer = null;

  const banner = el('div', 'banner'); banner.hidden = true;
  const bannerText = el('div'); banner.appendChild(bannerText);
  const bar = el('div', 'bar'); bar.appendChild(el('div')); banner.appendChild(bar);
  root.appendChild(banner);

  const flashEl = el('div', 'flash'); root.appendChild(flashEl);

  const end = el('div', 'card'); end.hidden = true; root.appendChild(end);

  return {
    showTitle({ canContinue }) { title.hidden = false; startBtn.textContent = canContinue ? 'Continue' : 'Start'; newBtn.hidden = !canContinue; },
    hideTitle() { title.hidden = true; hud.hidden = false; topright.hidden = false; },
    helperValue() { return +range.value; },
    setTank(v) { tank.firstChild.style.width = `${Math.round(v * 100)}%`; tank.classList.toggle('low', v < 0.2); },
    setGifts(ids, all) {
      gifts.innerHTML = '';
      for (const g of all) { const d = el('div', 'gift' + (ids.includes(g.id) ? ' on' : ''), GIFT_ICON[g.id] ?? '★'); d.title = g.name; gifts.appendChild(d); }
    },
    setMission(i, n, targetName, colour) {
      label.innerHTML = `<span>Mission ${i + 1} of ${n}</span> · <span class="dot" style="background:#${(colour ?? 0xffffff).toString(16).padStart(6, '0')}"></span><span>Fly to: ${targetName}</span>`;
    },
    showCard(text, button = 'Fly!') { cardText.textContent = text; cardBtn.textContent = button; card.hidden = false; },
    hideCard() { card.hidden = true; },
    toast(titleText, text, ms = 4500) {
      toastEl.innerHTML = `<b>${titleText}</b>${text}`; toastEl.hidden = false; toastEl.style.opacity = '1';
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; setTimeout(() => { toastEl.hidden = true; }, 400); }, ms);
    },
    showBanner(kind, text) {
      if (!kind) { banner.hidden = true; return; }
      banner.hidden = false; banner.className = `banner ${kind}`; bannerText.textContent = text; bar.hidden = kind !== 'encounter';
    },
    setBannerProgress(p) { bar.firstChild.style.width = `${Math.round((1 - p) * 100)}%`; },
    flash() { flashEl.style.transition = 'none'; flashEl.style.opacity = '0.85'; requestAnimationFrame(() => { flashEl.style.transition = 'opacity 0.6s'; flashEl.style.opacity = '0'; }); },
    setDiscoveries(list) {
      discList.innerHTML = list.length ? '' : '<li>Nothing yet. Fly to a flower!</li>';
      for (const d of list) { const li = el('li', null, `<b>${d.kind === 'gift' ? '🎁 ' : '💡 '}${d.title}</b>${d.text}`); discList.appendChild(li); }
    },
    showEnd(text) { end.innerHTML = `<h1>🌼 Spring is over</h1><p>${text}</p><small>Summer is the caterpillar's chapter. Coming soon.</small>`; end.hidden = false; },
  };
}
```

- [ ] **Step 3: Syntax check and commit**

Run: `node --check src/ui.js`

```bash
git add -- index.html src/ui.js
git commit -m "feat(ui): title, HUD, story cards, toasts, banners and discoveries overlay"
```

---

### Task 9: Game loop and wiring (`src/main.js`)

**Files:**
- Create: `src/main.js`

**Interfaces:**
- Consumes everything above. Sign convention for turning: `input.turn = +1` means LEFT (heading increases toward +x, which is screen-left for a chase camera looking along +z). ArrowLeft sets `+1`, ArrowRight `-1`, mouse drag right sets negative.

- [ ] **Step 1: Implement `src/main.js`**

```js
import * as THREE from '../vendor/three.module.js';
import { spring } from './chapters/spring.js';
import { createButterfly, step, forward, distanceXZ } from './flight.js';
import * as M from './missions.js';
import { checkHazards, branchPushOut, inShade, nearestLeaf, onLeaf, createWebTrap, wiggle, isFree, createEncounter, stepEncounter, ANNOUNCE_TIME, RESOLVE_TIME } from './hazards.js';
import { createAudio } from './audio.js';
import { buildGarden } from './garden.js';
import { makeButterfly, makeBird, makeDragonfly } from './butterfly.js';
import { createUI } from './ui.js';

const chapter = spring;
const SAVE_KEY = 'butterfly-garden.spring';
const HIDE_FACT = 'Folded wings show the brown underside, so the bird thinks she is a leaf.';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------- renderer, scene, camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 220);
const camLook = new THREE.Vector3();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const garden = buildGarden(scene, chapter);
const audio = createAudio();
const hero = makeButterfly({ colour: 0xf28c28, edge: 0x2b1d0e }); scene.add(hero.group);
const friend = makeButterfly({ colour: 0xff7bc1, edge: 0x3b1d3a, scale: 0.85 }); friend.group.visible = false; scene.add(friend.group);
const bird = makeBird(); bird.group.visible = false; scene.add(bird.group);
const dragonfly = makeDragonfly(); scene.add(dragonfly.group);
const allGifts = chapter.flowers.map(f => f.gift);

// ---------- state
let b = createButterfly({ x: chapter.home.x, y: 2.8, z: chapter.home.z + 1, heading: 0 });
let ms = M.createMissionState();
let paused = true;
let cardStage = 'mission';       // 'reward' | 'mission'
let pendingCard = '';
let landing = null;              // { t, dur, kind: 'flower'|'home', id, pos }
let noLandUntil = 0;
let trap = null, webCooldownUntil = 0;
let enc = null, encLeaf = null, encHandled = false;
let birdPrev = new THREE.Vector3();
let tumble = 0;
let time = 0, last = performance.now();
let helperK = 1.2;
let lastShiver = -99, lastThud = -99, flightStart = 0;
let friendMode = 'home', friendT = 0;
let appliedRewards = [];
let lastBanner = '';
const toastQ = []; let toastBusyUntil = 0;
function say(title, text, ms = 4500) { toastQ.push({ title, text, ms }); }
function pumpToasts() { if (time < toastBusyUntil || !toastQ.length) return; const t = toastQ.shift(); ui.toast(t.title, t.text, t.ms); toastBusyUntil = time + t.ms / 1000 + 0.3; }

// ---------- input
const keys = new Set();
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code));
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });
addEventListener('pointermove', e => { if (drag) { drag.dx = (e.clientX - drag.x) / (innerWidth * 0.18); drag.dy = (e.clientY - drag.y) / (innerHeight * 0.18); } });
addEventListener('pointerup', () => { drag = null; });
const input = { turn: 0, climb: 0, fold: false };
function readInput() {
  let turn = 0, climb = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) turn += 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) turn -= 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) climb += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) climb -= 1;
  if (drag) { turn = clamp(-drag.dx, -1, 1); climb = clamp(-drag.dy, -1, 1); }
  input.turn = turn; input.climb = climb; input.fold = keys.has('Space');
}

// ---------- ui
const ui = createUI({
  onHelper: v => { helperK = v; },
  onStart: () => { audio.start(); audio.setLayers(ms.layers); ui.hideTitle(); ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries); showMissionCard(); },
  onNewGame: () => { try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); },
  onFly: () => {
    if (cardStage === 'reward') { if (ms.phase === 'chapter-done') { ui.hideCard(); ui.showEnd(pendingCard); return; } showMissionCard(); return; }
    ui.hideCard(); paused = false; ms = M.beginFlight(ms); flightStart = time; refreshTarget(); audio.sfx('takeoff');
  },
});
function showMissionCard() {
  cardStage = 'mission'; paused = true;
  const m = M.currentMission(ms, chapter); ui.showCard(m.card, 'Fly!'); refreshTarget();
}
function refreshTarget() {
  const id = M.currentTargetId(ms, chapter);
  garden.setTarget(id);
  const f = id && id !== 'home' ? chapter.flowers.find(x => x.id === id) : null;
  ui.setMission(ms.missionIndex, chapter.missions.length, f ? f.name : id === 'home' ? 'Home' : '—', f ? f.colour : 0xfff3a0);
}

// ---------- save / load
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ missionIndex: ms.missionIndex, gifts: ms.gifts, discoveries: ms.discoveries, layers: ms.layers, done: ms.phase === 'chapter-done', rewards: appliedRewards })); } catch {} }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!s || s.done) return false;
    ms = { ...M.createMissionState(), missionIndex: s.missionIndex, gifts: s.gifts, discoveries: s.discoveries, layers: s.layers };
    for (const r of s.rewards || []) applyReward(r, true);
    return true;
  } catch { return false; }
}
function applyReward(effect, silent = false) {
  if (!appliedRewards.includes(effect)) appliedRewards.push(effect);
  garden.applyReward(effect);
  if (effect === 'friend') friend.group.visible = true;
  if (effect === 'show-milkweed') { friend.group.visible = true; if (!silent) { friendMode = 'tour'; friendT = 0; } }
}

// ---------- targets
function flowerPoint(id) { const st = garden.flowers.get(id); return { x: st.data.x, y: st.data.h + 0.4, z: st.data.z }; }
function nearestFlowerId() { let best = null, bd = Infinity; for (const [id, st] of garden.flowers) { const d = distanceXZ(b, st.data); if (d < bd) { bd = d; best = id; } } return best; }
function targetPoint() {
  if (enc && enc.phase === 'hunting' && encLeaf) return { x: encLeaf.x, y: 1.3, z: encLeaf.z };
  if (M.isTired(ms)) return flowerPoint(nearestFlowerId());
  const id = M.currentTargetId(ms, chapter);
  if (!id) return null;
  return id === 'home' ? garden.homePos : flowerPoint(id);
}

// ---------- events from the mission machine
function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'drink': audio.sfx('drink'); break;
      case 'wrong-flower': say('Yum', 'A sip! But this is not the flower we need. Follow the light.'); break;
      case 'gift': audio.sfx('gift'); say(`Gift: ${e.gift.name}`, e.gift.desc, 6000); ui.setGifts(ms.gifts, allGifts); break;
      case 'fact': say(e.title, e.text, 5000); break;
      case 'music': audio.unlock(e.layer); break;
      case 'tank-full': say('Tank full!', 'Time to fly home.'); break;
      case 'target': refreshTarget(); break;
      case 'reward': applyReward(e.reward.effect); audio.sfx('fanfare'); break;
      case 'card': pendingCard = e.text; break;
      case 'mission-complete': save(); break;
      case 'chapter-done': save(); break;
    }
  }
  ui.setDiscoveries(ms.discoveries);
}

// ---------- landing
function startLanding(kind, id, pos) {
  landing = { t: 0, dur: kind === 'home' ? 2.2 : 1.6, kind, id, pos };
  b = { ...b, x: pos.x, y: pos.y + 0.3, z: pos.z, vy: 0, turnRate: 0 };
  const r = kind === 'flower' ? M.landOnFlower(ms, chapter, id) : M.arriveHome(ms, chapter);
  ms = r.state; handleEvents(r.events);
}
function finishLanding() {
  const l = landing; landing = null; noLandUntil = time + 2.5;
  b = { ...b, y: l.pos.y + 1.2 };
  if (l.kind === 'home') { cardStage = 'reward'; paused = true; ui.showCard(pendingCard, ms.phase === 'chapter-done' ? 'The end' : 'Next'); ui.showBanner(null); }
  else audio.sfx('takeoff');
}

// ---------- predator encounter
function maybeStartEncounter() {
  const m = M.currentMission(ms, chapter);
  if (!m || !m.predator || ms.predatorFired || ms.phase !== 'flying' || landing) return;
  if (ms.targetPos !== m.predator.leg || time - flightStart < 3) return;
  const tgt = targetPoint(); if (!tgt || distanceXZ(b, tgt) < 7) return;
  ms = M.markPredatorFired(ms);
  enc = createEncounter({ mode: m.predator.mode, hideWindow: 4 + (ms.gifts.includes('eyespots') ? 2 : 0), hesitation: ms.gifts.includes('badtaste') ? 1.5 : 0 });
  encHandled = false; encLeaf = nearestLeaf(b, chapter.leaves); garden.setLeafGlow(encLeaf);
  audio.setDanger(true); bird.group.visible = true; birdPrev.set(b.x - 14, b.y + 8, b.z + 6);
}
function resolveEncounter(result) {
  if (result === 'hidden') { audio.sfx('chime'); say('Hidden!', HIDE_FACT, 6000); ms = M.addDiscovery(ms, { kind: 'fact', id: 'hide', title: 'Hiding', text: HIDE_FACT }); ui.setDiscoveries(ms.discoveries); }
  else if (result === 'swooped') { ms = M.startle(ms); audio.sfx('squeak'); ui.flash(); tumble = 1; say('Oof!', 'The bird bumped you and spilled some nectar. Next time, hide on the leaf!', 5000); }
  else { audio.sfx('pass'); say('Phew', 'It flew right past. Next time, hide on the glowing leaf.', 5000); }
}
function birdPose() {
  const p = new THREE.Vector3();
  if (enc.phase === 'announce') { const u = enc.t / ANNOUNCE_TIME; p.set(b.x - 14 + 10 * u, b.y + 8 - 3 * u, b.z + 6 - 4 * u); }
  else if (enc.phase === 'hunting') { const a = enc.t * 1.6; p.set(b.x + Math.cos(a) * 5, b.y + 3, b.z + Math.sin(a) * 5); }
  else { const u = clamp(enc.t / RESOLVE_TIME, 0, 1);
    if (enc.result === 'swooped') { const dive = Math.min(1, u / 0.35), away = Math.max(0, (u - 0.35) / 0.65); p.set(b.x + (1 - dive) * 5 + away * 12, b.y + (1 - dive) * 3 + away * 8, b.z - (1 - dive) * 5 + away * 6); }
    else p.set(b.x + 5 + u * 16, b.y + 3 + u * 10, b.z + 5 + u * 8);
  }
  return p;
}

// ---------- banners
function updateBanner() {
  let kind = null, text = '';
  if (enc && enc.phase === 'hunting') { kind = 'encounter'; text = onLeaf(b, encLeaf) ? 'On the leaf! Hold SPACE to hide' : 'A bird! Fly to the glowing leaf'; ui.setBannerProgress(enc.progress); }
  else if (enc && enc.phase === 'announce') { kind = 'encounter'; text = 'A shadow…'; ui.setBannerProgress(0); }
  else if (trap) { kind = 'web'; text = 'Stuck in a web! Wiggle ← → to get free'; }
  else if (M.isTired(ms)) { kind = 'tired'; text = 'So sleepy… find any flower for a sip'; }
  const key = kind + '|' + text;
  if (key !== lastBanner) { lastBanner = key; ui.showBanner(kind, text); }
}

// ---------- simulation
function simulate(dt) {
  readInput();
  if (landing) { landing.t += dt; if (landing.t >= landing.dur) finishLanding(); return; }
  if (tumble > 0) tumble = Math.max(0, tumble - dt / 0.9);
  const hz = checkHazards(b, chapter.hazards);

  if (trap) {
    trap = wiggle(trap, input.turn);
    if (isFree(trap)) { trap = null; webCooldownUntil = time + 3; const f = forward(b.heading); b = { ...b, x: b.x + f.x * 1.8, z: b.z + f.z * 1.8 }; audio.sfx('takeoff'); }
    return;
  }
  if (hz.web && time > webCooldownUntil) { trap = createWebTrap(); audio.sfx('web'); return; }

  const cold = hz.rain || inShade(b, chapter.trees);
  let mul = 1;
  if (cold) { mul = 0.6; if (time - lastShiver > 8) { lastShiver = time; audio.sfx('shiver'); say('Brrr', hz.rain ? 'Rain! Butterflies need sunshine to fly.' : 'Shade is chilly. Butterflies need sunshine to fly.'); } }
  else if (ms.gifts.includes('sunwings')) mul = 1.25;
  b.speedMul = mul; b.tired = M.isTired(ms);

  const target = targetPoint();
  const assisted = (enc && enc.phase === 'hunting') || M.isTired(ms);
  const k = assisted ? Math.max(helperK, 1.5) : helperK;
  b = step(b, input, target, dt, { k, fence: { x: chapter.home.x, z: chapter.home.z, radius: chapter.fenceRadius } });
  if (hz.branch) { b = { ...b, ...branchPushOut(b, hz.branch) }; if (time - lastThud > 0.5) { lastThud = time; audio.sfx('thud'); } }

  if (enc) {
    enc = stepEncounter(enc, dt, { onLeaf: onLeaf(b, encLeaf), folded: b.folded });
    if (enc.phase === 'resolved' && !encHandled) { encHandled = true; resolveEncounter(enc.result); }
    if (enc.phase === 'done') { enc = null; encLeaf = null; garden.setLeafGlow(null); audio.setDanger(false); bird.group.visible = false; garden.setShadow(null); }
  } else maybeStartEncounter();

  ms = M.drainTank(ms, dt);
  ui.setTank(ms.tank);

  if (time > noLandUntil) {
    for (const [id, st] of garden.flowers) {
      if (distanceXZ(b, st.data) < 1.3 && Math.abs(b.y - st.data.h) < 1.6) { startLanding('flower', id, st.data.pos); return; }
    }
    if (M.currentTargetId(ms, chapter) === 'home' && distanceXZ(b, chapter.home) < 3.2) startLanding('home', null, garden.homePos);
  }
}

// ---------- animation (runs even while paused)
function animate(dt) {
  garden.update(dt, time);
  const f = forward(b.heading);
  hero.group.position.set(b.x, b.y + (landing ? 0 : Math.sin(time * 9) * 0.06), b.z);
  hero.group.rotation.y = b.heading;
  hero.group.rotation.x = clamp(-(b.vy ?? 0) * 0.15, -0.4, 0.4);
  hero.update(time, { folded: b.folded, landed: !!landing, tumble, bank: clamp((b.turnRate ?? 0) * 0.25, -0.5, 0.5) });
  if (trap) hero.group.position.x += Math.sin(time * 30) * 0.05;

  const target = paused ? null : targetPoint();
  garden.updatePath(b, target, ms.gifts.includes('scent'));

  if (enc) { const p = birdPose(); bird.group.position.copy(p); const dir = p.clone().sub(birdPrev); if (dir.lengthSq() > 1e-6) bird.group.lookAt(p.clone().add(dir)); birdPrev.copy(p); bird.update(time); garden.setShadow(enc.phase === 'done' ? null : p); }

  if (friend.group.visible) {
    let fp;
    if (friendMode === 'tour') { friendT += dt; const mw = garden.flowers.get('milkweed').data; const u = 0.5 - 0.5 * Math.cos(Math.min(friendT / 10, 1) * Math.PI * 2); fp = { x: chapter.home.x + (mw.x - chapter.home.x) * u, y: 2.2 + Math.sin(friendT * 2) * 0.4, z: chapter.home.z + (mw.z - chapter.home.z) * u }; if (friendT > 10) friendMode = 'home'; }
    else fp = { x: chapter.home.x + Math.cos(time * 0.5) * 4, y: 2.2 + Math.sin(time * 1.3) * 0.5, z: chapter.home.z + Math.sin(time * 0.7) * 4 };
    const prev = friend.group.position; const h = Math.atan2(fp.x - prev.x, fp.z - prev.z);
    if (Math.hypot(fp.x - prev.x, fp.z - prev.z) > 1e-4) friend.group.rotation.y = h;
    friend.group.position.set(fp.x, fp.y, fp.z); friend.update(time, {});
  }

  const m = M.currentMission(ms, chapter);
  const guiding = !paused && !landing && m && m.guide && ms.targetPos === m.guide.leg && ms.phase === 'flying';
  if (guiding) { dragonfly.group.position.set(b.x + f.x * 5, b.y + 0.6 + Math.sin(time * 3) * 0.3, b.z + f.z * 5); dragonfly.group.rotation.y = b.heading; }
  else { const p = chapter.pond; dragonfly.group.position.set(p.x + Math.cos(time * 0.8) * 2, 1.8 + Math.sin(time * 2) * 0.3, p.z + Math.sin(time * 0.8) * 2); dragonfly.group.rotation.y = time * 0.8 + Math.PI / 2; }
  dragonfly.update(time);

  const close = enc && enc.phase === 'resolved' && enc.result === 'hidden';
  const dist = close ? 3 : 6, height = close ? 1.2 : 2.6;
  const desired = new THREE.Vector3(b.x - f.x * dist, b.y + height, b.z - f.z * dist);
  const a = 1 - Math.exp(-dt * 3.5);
  camera.position.lerp(desired, a);
  camLook.lerp(new THREE.Vector3(b.x + f.x * 3, b.y + 0.3, b.z + f.z * 3), a);
  camera.lookAt(camLook);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (!paused) simulate(dt);
  updateBanner(); pumpToasts();
  animate(dt);
  renderer.render(scene, camera);
}

// ---------- boot
camera.position.set(b.x, b.y + 3, b.z - 7); camLook.set(b.x, b.y, b.z + 3);
const canContinue = load();
ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries); ui.setTank(ms.tank); refreshTarget();
ui.showTitle({ canContinue });
requestAnimationFrame(frame);
```

- [ ] **Step 2: Syntax check**

Run: `node --check src/main.js && npm test`
Expected: parses; all unit tests still pass.

- [ ] **Step 3: Play test**

Run: `./serve.sh` (opens http://127.0.0.1:8940/). Check each item; fix and re-check anything that fails:

1. Title shows, Start begins music (pad + chirps) and shows the mission 1 card. "Fly!" starts flight from home.
2. Arrow keys turn and climb; releasing them lets the magnet curve toward the lit flower; the dotted path and beam point at the lantana.
3. Landing on the lantana: drink sound, wings slow-flap, tank rises, gift toast, pluck layer fades in, next target lights (hibiscus).
4. Flying through the web near (6, 1.5, 3) sticks; wiggling left/right four times frees her.
5. Flying through the rain patch slows her and shows the Brrr toast once.
6. After three flowers the home glow appears; landing at home plays the fanfare, shows the reward card, then the next mission card.
7. Mission 4: on the leg to the second flower a shadow crosses, music drops, the leaf glows; the bird flies past whatever you do; hiding (fly to the leaf, hold Space) gives the chime and the hiding fact.
8. Mission 5: the bird can swoop; without hiding the screen flashes, she tumbles, the tank drops by a third, no game over.
9. Finishing mission 5 shows the egg on the milkweed and the end card.
10. Reload: Continue resumes at the current mission with gifts and discoveries intact; New game clears them.
11. Helper wings at 0 gives free flight; at 2.5 the butterfly nearly flies itself.
12. Camera never rolls; no frame-rate collapse (check Activity Monitor is not pegged).

- [ ] **Step 4: Commit**

```bash
git add -- src/main.js
git commit -m "feat(game): main loop, input, camera, encounter and reward wiring"
```

---

### Task 10: README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write README.md**

```markdown
# Butterfly Garden

A gentle 3D butterfly flight game for small pilots. Chapter one: a spring afternoon.

## Run

    ./serve.sh        # serves on http://127.0.0.1:8940 and opens the browser

No install, no build. Chrome refuses ES modules over `file://`, which is the only reason a server is needed.

## Play

- Arrows ← → turn, ↑ ↓ climb and dive. Or hold the mouse and drag.
- SPACE folds wings and holds still. Use it on a glowing leaf when a bird comes.
- Follow the dotted path to the lit flower. Drink from three flowers, fly home.
- "Helper wings" on the title screen sets how much the butterfly flies itself.

## Test

    npm test          # node --test (discovers tests/*.test.js)

## Add a chapter

Copy `src/chapters/spring.js`, change flowers, missions and hazards, and import it in `src/main.js`. Positions are metres from the centre of the garden; colours are hex numbers.

## Design

`docs/superpowers/specs/2026-09-05-butterfly-garden-design.md`
```

- [ ] **Step 2: Commit**

```bash
git add -- README.md
git commit -m "docs: README with run, play, test and chapter instructions"
```
