# Batch 2 Implementation Plan: Pause Menu, Chapter Loader, Autumn, Winter, Music Tracks

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a pause menu, a chapter loader with per-chapter progress, the autumn and winter chapters with their new mechanics, and six rotating generated music tracks.

**Architecture:** New mechanics are data-driven switches read from chapter/mission data: wind and fence override in `flight.js`, sunset/closed flowers/pantry/drain/predator arrays in `missions.js`, hide types in `hazards.js`. `garden.js` reads a `look` block per chapter. `main.js` loads the chapter from the URL and wires the pause menu. Music tracks are data in `src/music/tracks.js`; `audio.js` switches tracks with a crossfade.

**Tech Stack:** unchanged (plain ES modules, vendored Three.js 0.170, Web Audio, `node --test`).

**Spec:** `docs/superpowers/specs/2026-09-05-autumn-winter-pause-music-design.md`

## Global Constraints

- Simulation modules stay pure (no DOM, no Three.js): `flight.js`, `missions.js`, `hazards.js`, `chapters/*.js`, `music/tracks.js`.
- Existing spring behaviour must not change except where the spec says (end screen text, `predators` array form).
- Predator data shape everywhere: `mission.predators = [{ type, mode: 'pass'|'hunt', leg, hideWindow? }]`. `'swoop'` is accepted as an alias of `'hunt'`.
- Port 8940. Commit with `git add -- <paths>`.
- Verify UI with REAL pointer clicks (`chrome-devtools click`) and `document.elementFromPoint`, never only `el.click()`.

---

## File Structure

| Path | Change | Responsibility |
|---|---|---|
| `src/flight.js` | modify | `opts.wind`, `opts.windMul` |
| `src/missions.js` | modify | `firedPredators`, `legFrom`, drain override + gifts, closed flowers, pantry goal, `restartMission` |
| `src/hazards.js` | modify | `hideType` ('leaf' / 'fold' / 'climb'), `announceTime` option, mode alias |
| `src/chapters/spring.js` | modify | `predators` arrays, `look`, `tracks`, `drainRate` |
| `src/chapters/autumn.js` | create | autumn data |
| `src/chapters/winter.js` | create | winter data |
| `src/chapters/index.js` | create | `CHAPTERS`, `getChapter` |
| `src/music/tracks.js` | create | six tracks, `noteFreq` |
| `src/audio.js` | modify | `setTrack`, `setVolume`, `setMuted`, track crossfade |
| `src/garden.js` | modify | `look`, buds, wind leaves, dusk, hedge gap, pantry, mantis/lizard meshes, new rewards |
| `src/ui.js` | modify | pause menu, sunset/wind/pantry HUD, chapter select on title, end screen per chapter |
| `src/main.js` | modify | chapter loader, settings, pause, new mechanics wiring |
| `tests/*.test.js` | modify/create | see tasks |

---

### Task 1: Wind in flight.js

**Files:** modify `src/flight.js`, `tests/flight.test.js`

**Interfaces:** `step(b, input, target, dt, { ..., wind: {x, z} | null, windMul: number (default 1) })`. Wind drift is `wind * windMul * dt` added to position after forward motion, not applied while folded. Fence clamp still applies after drift.

- [ ] **Step 1: Add failing tests** (append to `tests/flight.test.js`)

```js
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
```

- [ ] **Step 2: Run** `npm test` → the two new tests fail (drift 0).

- [ ] **Step 3: Implement** in `step`, after the forward-motion lines and before the fence clamp:

```js
  if (opts.wind && !folded) { const wm = opts.windMul ?? 1; x += opts.wind.x * wm * dt; z += opts.wind.z * wm * dt; }
```

- [ ] **Step 4: Run** `npm test` → all pass. **Step 5: Commit** `git add -- src/flight.js tests/flight.test.js && git commit -m "feat(flight): wind drift with windMul"`.

---

### Task 2: Missions: predator arrays, leg tracking, drain override, closed flowers, pantry, restart

**Files:** modify `src/missions.js`, `src/chapters/spring.js`, `tests/missions.test.js`

**Interfaces (new/changed):**
- state gains `firedPredators: number[]`, `legFrom: 'home' | flowerId`, `pantry: number`. `predatorFired` is removed.
- `markPredatorFired(state, index)`; `arriveHome` and `restartMission` reset `firedPredators` to `[]`.
- `drainTank(state, dt, chapter?)`: rate = `chapter?.drainRate ?? DRAIN_RATE`, ×0.7 with gift `fur`, ×0.8 with gift `glide`.
- `landOnFlower`: if `mission.open` exists and excludes `flowerId` → `{ state, events: [{ type: 'closed-flower', flowerId }] }`, no drink.
- `arriveHome` with `chapter.goal?.type === 'pantry'`: `pantry += gifts.includes('store') ? 2 : 1`; emits `{ type: 'pantry', value, total }`; chapter ends when `pantry >= total` or on the last mission.
- `restartMission(state)`: same mission, `targetPos 0`, `tank TANK_START`, `phase 'card'`, `legFrom 'home'`, `firedPredators []`.
- Spring data: `predator: null` → `predators: []`, `predator: {...}` → `predators: [{...}]`.

- [ ] **Step 1: Update spring data** — replace the five `predator:` fields:

```js
predators: [],                                                   // missions 1–3
predators: [{ type: 'bulbul', mode: 'pass', leg: 1 }],           // mission 4
predators: [{ type: 'bulbul', mode: 'hunt', leg: 2 }],           // mission 5
```
and add to the top of `spring`: `drainRate: 0.012, predatorCost: 'third', tracks: ['meadow', 'waltz', 'pond'],` and a `look` block:
```js
look: { sky: 0xbfe6ff, ground: 0x7ccc5a, trunk: 0x8b5a2b, canopy: [0x3e9a48, 0x55b45a], bare: false, frost: false, groundLeaves: false, pondFrozen: false },
```

- [ ] **Step 2: Update existing tests** in `tests/missions.test.js`: `spring.missions[0].predator` → `.predators.length === 0` (missions 0–2), `spring.missions[3].predators[0].mode === 'pass'`, `spring.missions[4].predators[0].mode === 'hunt'`; `r.state.predatorFired === false` → `assert.deepEqual(r.state.firedPredators, [])`; the "predator fired flag" test → `markPredatorFired(createMissionState(), 0)` and `assert.deepEqual(s.firedPredators, [0])`.

- [ ] **Step 3: Add failing tests** (append):

```js
test('legFrom tracks where the current leg started', () => {
  let s = beginFlight(createMissionState());
  assert.equal(s.legFrom, 'home');
  s = landOnFlower(s, spring, 'lantana').state; assert.equal(s.legFrom, 'lantana');
  s = landOnFlower(s, spring, 'buddleia').state; assert.equal(s.legFrom, 'lantana', 'wrong flower does not move the leg start');
});

test('drain rate honours chapter override and the fur/glide gifts', () => {
  const ch = { ...spring, drainRate: 0.024 };
  let s = beginFlight(createMissionState());
  s = drainTank(s, 1, ch); assert.ok(Math.abs(s.tank - (TANK_START - 0.024)) < 1e-9);
  let f = { ...beginFlight(createMissionState()), gifts: ['fur'] };
  f = drainTank(f, 1, ch); assert.ok(Math.abs(f.tank - (TANK_START - 0.024 * 0.7)) < 1e-9);
  let g = { ...beginFlight(createMissionState()), gifts: ['glide', 'fur'] };
  g = drainTank(g, 1, ch); assert.ok(Math.abs(g.tank - (TANK_START - 0.024 * 0.7 * 0.8)) < 1e-9);
});

test('closed flowers refuse landing', () => {
  const ch = { ...spring, missions: [{ ...spring.missions[0], open: ['hibiscus'] }] };
  const s = beginFlight(createMissionState());
  const r = landOnFlower(s, ch, 'lantana');
  assert.deepEqual(r.events.map(e => e.type), ['closed-flower']);
  assert.equal(r.state.tank, TANK_START);
});

test('pantry goal: deliveries fill the pantry and end the chapter when full', () => {
  const ch = { ...spring, goal: { type: 'pantry', deliveries: 2 }, missions: spring.missions.slice(0, 3) };
  let s = createMissionState();
  s = beginFlight(s); for (const id of ch.missions[0].flowers) s = landOnFlower(s, ch, id).state;
  let r = arriveHome(s, ch); s = r.state;
  const p = r.events.find(e => e.type === 'pantry'); assert.equal(p.value, 1); assert.equal(p.total, 2);
  assert.equal(r.events.at(-1).type, 'mission-complete');
  s = beginFlight(s); for (const id of ch.missions[1].flowers) s = landOnFlower(s, ch, id).state;
  r = arriveHome(s, ch);
  assert.equal(r.events.at(-1).type, 'chapter-done'); assert.equal(r.state.pantry, 2);
});

test('store gift counts a delivery double', () => {
  const ch = { ...spring, goal: { type: 'pantry', deliveries: 5 } };
  let s = { ...beginFlight(createMissionState()), gifts: ['store'] };
  for (const id of ch.missions[0].flowers) s = landOnFlower(s, ch, id).state;
  const r = arriveHome(s, ch); assert.equal(r.state.pantry, 2);
});

test('restartMission keeps the mission, resets flight state', () => {
  let s = beginFlight({ ...createMissionState(), missionIndex: 2 });
  s = landOnFlower(s, spring, 'ixora').state; s = markPredatorFired(s, 0);
  const r = restartMission(s);
  assert.equal(r.missionIndex, 2); assert.equal(r.targetPos, 0); assert.equal(r.tank, TANK_START);
  assert.equal(r.phase, 'card'); assert.equal(r.legFrom, 'home'); assert.deepEqual(r.firedPredators, []);
  assert.deepEqual(r.gifts, s.gifts, 'gifts survive');
});
```
Import `restartMission` at the top of the test file.

- [ ] **Step 4: Run** `npm test` → new tests fail.

- [ ] **Step 5: Implement** in `src/missions.js`:

```js
export function createMissionState() {
  return { missionIndex: 0, phase: 'card', targetPos: 0, tank: TANK_START, gifts: [], discoveries: [], layers: [], firedPredators: [], legFrom: 'home', pantry: 0 };
}
export function markPredatorFired(state, index = 0) { return state.firedPredators.includes(index) ? state : { ...state, firedPredators: [...state.firedPredators, index] }; }
export function beginFlight(state) { return { ...state, phase: 'flying', legFrom: state.targetPos === 0 ? 'home' : state.legFrom }; }
export function restartMission(state) { return { ...state, targetPos: 0, tank: TANK_START, phase: 'card', legFrom: 'home', firedPredators: [] }; }

export function drainTank(state, dt, chapter) {
  if (state.phase !== 'flying') return state;
  let rate = chapter?.drainRate ?? DRAIN_RATE;
  if (state.gifts.includes('fur')) rate *= 0.7;
  if (state.gifts.includes('glide')) rate *= 0.8;
  return { ...state, tank: Math.max(0, state.tank - rate * dt) };
}
```
In `landOnFlower`, after the `flower` lookup and before drinking:
```js
  const m = currentMission(state, chapter);
  if (m.open && !m.open.includes(flowerId)) return { state, events: [{ type: 'closed-flower', flowerId }] };
```
(and remove the later duplicate `const m = ...` line). After the wrong-flower early return, when the landing is correct, set `next = { ...next, legFrom: flowerId }` alongside the `targetPos` increment.

In `arriveHome`, replace the body after the two `events.push` lines with:
```js
  const goal = chapter.goal;
  let pantry = state.pantry;
  if (goal?.type === 'pantry') { pantry = Math.min(goal.deliveries, pantry + (state.gifts.includes('store') ? 2 : 1)); events.push({ type: 'pantry', value: pantry, total: goal.deliveries }); }
  const lastMission = state.missionIndex + 1 >= chapter.missions.length;
  const last = lastMission || (goal?.type === 'pantry' && pantry >= goal.deliveries);
  const next = {
    ...state, tank: TANK_START, targetPos: 0, firedPredators: [], legFrom: 'home', pantry,
    missionIndex: last ? state.missionIndex : state.missionIndex + 1,
    phase: last ? 'chapter-done' : 'card',
  };
  events.push({ type: last ? 'chapter-done' : 'mission-complete' });
  return { state: next, events };
```

- [ ] **Step 6: Run** `npm test` → all pass. **Step 7: Commit** `git add -- src/missions.js src/chapters/spring.js tests/missions.test.js && git commit -m "feat(missions): predator arrays, leg tracking, drain override, closed flowers, pantry goal, restart"`.

---

### Task 3: Hazards: hide types and announce time

**Files:** modify `src/hazards.js`, `tests/hazards.test.js`

**Interfaces:** `createEncounter({ mode, hideWindow, hesitation, hideType = 'leaf', announceTime = ANNOUNCE_TIME })`. `mode` `'swoop'` normalises to `'hunt'`. `stepEncounter(enc, dt, { onLeaf, folded, high })`: hidden when (`leaf`: onLeaf && folded) / (`fold`: folded) / (`climb`: high). Expiry: `pass` → `'passed'`, `hunt` → `'swooped'`.

- [ ] **Step 1: Failing tests** (append):

```js
test('hide types: fold anywhere for mantis, climb for lizard, leaf otherwise', () => {
  let m = createEncounter({ mode: 'hunt', hideType: 'fold' }); m = stepEncounter(m, 2, {});
  m = stepEncounter(m, 0.1, { folded: true }); assert.equal(m.result, 'hidden');
  let l = createEncounter({ mode: 'hunt', hideType: 'climb' }); l = stepEncounter(l, 2, {});
  l = stepEncounter(l, 0.1, { folded: true, onLeaf: true }); assert.equal(l.phase, 'hunting');
  l = stepEncounter(l, 0.1, { high: true }); assert.equal(l.result, 'hidden');
  let b = createEncounter({ mode: 'hunt' }); b = stepEncounter(b, 2, {});
  b = stepEncounter(b, 0.1, { folded: true }); assert.equal(b.phase, 'hunting');
});

test('swoop is an alias of hunt; announceTime is configurable', () => {
  let e = createEncounter({ mode: 'swoop', announceTime: 2.5 });
  assert.equal(e.mode, 'hunt');
  e = stepEncounter(e, 2, {}); assert.equal(e.phase, 'announce');
  e = stepEncounter(e, 0.6, {}); assert.equal(e.phase, 'hunting');
});
```

- [ ] **Step 2: Run** → fail. **Step 3: Implement**:

```js
export function createEncounter({ mode = 'pass', hideWindow = 4, hesitation = 0, hideType = 'leaf', announceTime = ANNOUNCE_TIME } = {}) {
  return { mode: mode === 'swoop' ? 'hunt' : mode, phase: 'announce', t: 0, window: hideWindow + hesitation, result: null, progress: 0, hideType, announceTime };
}
export function stepEncounter(enc, dt, { onLeaf = false, folded = false, high = false } = {}) {
  if (enc.phase === 'done') return enc;
  const t = enc.t + dt;
  if (enc.phase === 'announce') return t >= enc.announceTime ? { ...enc, phase: 'hunting', t: 0, progress: 0 } : { ...enc, t };
  if (enc.phase === 'hunting') {
    const hidden = enc.hideType === 'fold' ? folded : enc.hideType === 'climb' ? high : (onLeaf && folded);
    if (hidden) return { ...enc, phase: 'resolved', result: 'hidden', t: 0, progress: 1 };
    if (t >= enc.window) return { ...enc, phase: 'resolved', result: enc.mode === 'hunt' ? 'swooped' : 'passed', t: 0, progress: 1 };
    return { ...enc, t, progress: t / enc.window };
  }
  if (enc.phase === 'resolved') return t >= RESOLVE_TIME ? { ...enc, phase: 'done', t } : { ...enc, t };
  return enc;
}
```
Update the existing test that used `mode: 'swoop'` expectations (they still pass: `'swoop'` → `'hunt'` → `'swooped'`).

- [ ] **Step 4: Run** → pass. **Step 5: Commit** `git add -- src/hazards.js tests/hazards.test.js && git commit -m "feat(hazards): hide types and announce time"`.

---

### Task 4: Chapter data: autumn, winter, index, validation test

**Files:** create `src/chapters/autumn.js`, `src/chapters/winter.js`, `src/chapters/index.js`, `tests/chapters.test.js`

**Interfaces:** chapter shape as spring plus: `subtitle`, `look`, `drainRate`, `predatorCost`, `tracks`, optional `goal`, mission optional `wind {heading, strength}`, `sunset` (s), `fenceRadius`, `open [ids]`, `predators []`. Flower optional `meadow: true` (rendered beyond the hedge). `index.js` exports `CHAPTERS` and `getChapter(id)`.

- [ ] **Step 1: Validation test** `tests/chapters.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, getChapter } from '../src/chapters/index.js';

test('three chapters, ids unique, getChapter falls back to spring', () => {
  assert.deepEqual(CHAPTERS.map(c => c.id), ['spring', 'autumn', 'winter']);
  assert.equal(getChapter('winter').id, 'winter');
  assert.equal(getChapter('nope').id, 'spring');
});

for (const ch of CHAPTERS) {
  test(`chapter ${ch.id} is well formed`, () => {
    const ids = new Set(ch.flowers.map(f => f.id));
    assert.equal(ids.size, ch.flowers.length, 'flower ids unique');
    assert.ok(ch.look && ch.tracks.length >= 1 && ch.drainRate > 0 && ['third', 'restart-leg'].includes(ch.predatorCost));
    assert.ok(ch.leaves.length >= 3);
    for (const f of ch.flowers) assert.ok(f.gift && f.fact && f.musicLayer, `${f.id} has gift, fact, layer`);
    for (const [i, m] of ch.missions.entries()) {
      assert.equal(m.flowers.length, 3, `mission ${i} has three flowers`);
      for (const id of m.flowers) assert.ok(ids.has(id), `mission ${i} unknown flower ${id}`);
      if (m.open) { for (const id of m.open) assert.ok(ids.has(id)); for (const id of m.flowers) assert.ok(m.open.includes(id), `mission ${i} target ${id} must be open`); }
      assert.ok(Array.isArray(m.predators));
      for (const p of m.predators) {
        assert.ok(['bulbul', 'dragonfly', 'sparrow', 'mantis', 'lizard'].includes(p.type));
        assert.ok(['pass', 'hunt'].includes(p.mode)); assert.ok(p.leg >= 0 && p.leg <= 3, 'leg 0..3 (3 = flight home)');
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
      if (p.mode === 'hunt') assert.ok(seen.has(p.type), `${ch.id}: ${p.type} hunts before a free pass`);
      seen.add(p.type);
    }
  }
});
```

- [ ] **Step 2: Run** → fails (no index). **Step 3: Write `src/chapters/index.js`**:

```js
import { spring } from './spring.js';
import { autumn } from './autumn.js';
import { winter } from './winter.js';
export const CHAPTERS = [spring, autumn, winter];
export function getChapter(id) { return CHAPTERS.find(c => c.id === id) ?? spring; }
```

- [ ] **Step 4: Write `src/chapters/autumn.js`**

```js
// Chapter: autumn — "When the Leaves Turn". Data only.
export const autumn = {
  id: 'autumn',
  title: 'When the Leaves Turn',
  subtitle: 'Autumn',
  home: { x: 0, z: 0 },
  fenceRadius: 34,
  sunlight: { x: -30, y: 28, z: -20 },
  pond: { x: -14, z: 14, r: 5 },
  drainRate: 0.016,
  predatorCost: 'restart-leg',
  tracks: ['autumnwind', 'pond', 'migration'],
  look: { sky: 0xf6c98a, ground: 0x9db85a, trunk: 0x6e4a2b, canopy: [0xd9772e, 0xb3541e], bare: false, frost: false, groundLeaves: true, pondFrozen: false },
  trees: [
    { x: 24, z: 6, h: 9 }, { x: -22, z: -12, h: 8 }, { x: 4, z: -26, h: 10 },
    { x: -6, z: 27, h: 8 }, { x: 26, z: -18, h: 7 }, { x: -27, z: 8, h: 9 },
    { x: 14, z: 24, h: 8 }, { x: 22, z: 20, h: 6 }, { x: -52, z: 6, h: 9 }, { x: -58, z: -10, h: 8 },
  ],
  flowers: [
    { id: 'bidens', name: 'Bidens', colour: 0xfff1b0, x: 14, z: 4, h: 1.3,
      fact: 'Bidens is the flower migrating butterflies stop at most in Hong Kong.',
      gift: { id: 'steady', name: 'Steady wings', desc: 'The wind pushes you half as much. Migrating butterflies fly low and hug the hedges.' }, musicLayer: 'pluck' },
    { id: 'eupatorium', name: 'Eupatorium', colour: 0xf2a1c9, x: -17, z: 17, h: 1.4,
      fact: 'Tiger butterflies gather on Eupatorium before they roost for the night.',
      gift: { id: 'nightsight', name: 'Night sight', desc: 'Twenty more seconds before the sun sets. Roosting butterflies find shelter early.' }, musicLayer: 'bass' },
    { id: 'duranta', name: 'Duranta', colour: 0x6f8be8, x: -9, z: -19, h: 1.7,
      fact: 'Duranta keeps blooming into autumn when other flowers have gone.',
      gift: { id: 'glide', name: 'Glide', desc: 'Nectar drains slower. Gliding between wing beats saves energy.' }, musicLayer: 'shaker' },
    { id: 'chrysanthemum', name: 'Chrysanthemum', colour: 0xffb000, x: 17, z: -15, h: 1.2,
      fact: 'Butterflies use the sun as a compass to find their way.',
      gift: { id: 'compass', name: 'Compass', desc: 'The beam is visible from anywhere and the path glows brighter.' }, musicLayer: 'chimes' },
    { id: 'cosmos', name: 'Cosmos', colour: 0xff6f91, x: 5, z: 21, h: 1.6,
      fact: 'A butterfly resting with closed wings keeps its warmth.',
      gift: { id: 'brave', name: 'Brave', desc: 'Two more seconds to hide.' }, musicLayer: 'melody2' },
    { id: 'meadow-eupatorium', name: 'Meadow eupatorium', colour: 0xf2a1c9, x: -56, z: 4, h: 1.4, meadow: true,
      fact: 'In winter, thousands of tiger butterflies gather in a few sheltered valleys.',
      gift: { id: 'flock', name: 'Flock', desc: 'Friends fly with you. Together is safer.' }, musicLayer: 'pluck' },
    { id: 'meadow-bidens', name: 'Meadow bidens', colour: 0xfff1b0, x: -60, z: -8, h: 1.3, meadow: true,
      fact: 'Some tiger butterflies fly here from far away every autumn.',
      gift: { id: 'traveller', name: 'Traveller', desc: 'A badge for the long flight.' }, musicLayer: 'bass' },
  ],
  leaves: [
    { x: 7, z: 9 }, { x: -8, z: 8 }, { x: 9, z: -8 }, { x: -12, z: -7 }, { x: 0, z: 15 }, { x: 15, z: -3 }, { x: -40, z: 0 }, { x: -50, z: -3 },
  ],
  hazards: [
    { type: 'web', x: 7, y: 1.5, z: 2, r: 1.1, rot: 0.9 },
    { type: 'web', x: -9, y: 1.4, z: 9, r: 1.1, rot: -0.4 },
    { type: 'branch', x: -5, y: 1.4, z: -9, len: 7, rot: 1.2, r: 0.25 },
    { type: 'branch', x: 3, y: 1.5, z: 11, len: 6, rot: 0.2, r: 0.25 },
    { type: 'branch', x: -44, y: 1.6, z: 2, len: 8, rot: 0.4, r: 0.3 },
  ],
  missions: [
    { card: 'The leaves are turning. The wind is waking up.',
      flowers: ['bidens', 'cosmos', 'bidens'], wind: { heading: 1.57, strength: 1.2 }, predators: [],
      reward: { effect: 'leaves-swirl', card: 'The leaves dance around our home.' } },
    { card: 'Fly early. The sun goes down sooner now.',
      flowers: ['eupatorium', 'duranta', 'chrysanthemum'], sunset: 120, predators: [{ type: 'dragonfly', mode: 'pass', leg: 1 }],
      reward: { effect: 'lanterns', card: 'Lanterns glow on the arch for the dark evenings.' } },
    { card: 'The dragonfly is hungry today. Watch the pond.',
      flowers: ['eupatorium', 'bidens', 'cosmos'], wind: { heading: -1.2, strength: 1.8 }, predators: [{ type: 'dragonfly', mode: 'hunt', leg: 0 }],
      reward: { effect: 'roost', card: 'A roosting branch now hangs over our home.' } },
    { card: 'Something is sitting very still on the cosmos.',
      flowers: ['duranta', 'cosmos', 'chrysanthemum'], sunset: 110, predators: [{ type: 'mantis', mode: 'pass', leg: 1 }, { type: 'dragonfly', mode: 'hunt', leg: 2 }],
      reward: { effect: 'gather', card: 'Friends gather on the roost. Tomorrow we fly together.' } },
    { card: 'Time to fly with the others, to the far meadow and back.',
      flowers: ['meadow-eupatorium', 'meadow-bidens', 'chrysanthemum'], wind: { heading: 1.57, strength: 2.2 }, sunset: 150, fenceRadius: 70,
      predators: [{ type: 'sparrow', mode: 'pass', leg: 2 }],
      reward: { effect: 'flock', card: 'The whole garden flew together. Winter is coming, and we are ready.' } },
  ],
};
```
Note `wind.heading` is the direction the wind blows TOWARD, in the heading convention (1.57 ≈ +x). Mission 5's wind blows toward +x while the meadow is at −x: headwind out, tailwind home.

- [ ] **Step 5: Write `src/chapters/winter.js`**

```js
// Chapter: winter — "Food for the Winter". Data only.
export const winter = {
  id: 'winter',
  title: 'Food for the Winter',
  subtitle: 'Winter',
  home: { x: 0, z: 0 },
  fenceRadius: 34,
  sunlight: { x: 20, y: 18, z: -30 },
  pond: { x: -14, z: 14, r: 5 },
  drainRate: 0.024,
  predatorCost: 'restart-leg',
  goal: { type: 'pantry', deliveries: 5 },
  tracks: ['frost', 'pond', 'waltz'],
  look: { sky: 0xe8f0f7, ground: 0xc9d3c2, trunk: 0x5a4636, canopy: [0x6b5a4a, 0x7d6a58], bare: true, frost: true, groundLeaves: false, pondFrozen: true },
  trees: [
    { x: 24, z: 6, h: 9 }, { x: -22, z: -12, h: 8 }, { x: 4, z: -26, h: 10 },
    { x: -6, z: 27, h: 8 }, { x: 26, z: -18, h: 7 }, { x: -27, z: 8, h: 9 }, { x: 14, z: 24, h: 8 },
  ],
  flowers: [
    { id: 'camellia', name: 'Camellia', colour: 0xd7263d, x: 13, z: 5, h: 1.5,
      fact: 'Camellias bloom in the coldest months, when almost nothing else does.',
      gift: { id: 'fur', name: 'Fur coat', desc: 'Nectar drains slower. A hairy body holds the heat in.' }, musicLayer: 'pluck' },
    { id: 'bauhinia', name: 'Bauhinia', colour: 0xb04fb0, x: -16, z: 18, h: 2.0,
      fact: 'The Bauhinia is the Hong Kong orchid tree. It flowers from November to March.',
      gift: { id: 'sunseeker', name: 'Sun seeker', desc: 'Fly faster in the sunshine. Winter butterflies bask whenever they can.' }, musicLayer: 'bass' },
    { id: 'aloe', name: 'Aloe', colour: 0xff7a1a, x: -10, z: -18, h: 1.3,
      fact: 'Aloe flowers hold lots of nectar for winter visitors.',
      gift: { id: 'quick', name: 'Quick wings', desc: 'Fly a little faster. Short dashes between shelters.' }, musicLayer: 'shaker' },
    { id: 'lantana', name: 'Winter lantana', colour: 0xff8a3d, x: 16, z: -13, h: 1.4,
      fact: 'Some butterflies stay awake all winter in Hong Kong because lantana keeps blooming.',
      gift: { id: 'store', name: 'Big delivery', desc: 'Each delivery fills the pantry twice as much.' }, musicLayer: 'chimes' },
    { id: 'ivy', name: 'Ivy', colour: 0xc8d84a, x: 5, z: 20, h: 1.6,
      fact: 'Butterflies can see ultraviolet light that we cannot.',
      gift: { id: 'sharp', name: 'Sharp eyes', desc: 'You spot predators a second earlier.' }, musicLayer: 'melody2' },
  ],
  leaves: [
    { x: 7, z: 9 }, { x: -8, z: 8 }, { x: 9, z: -8 }, { x: -12, z: -7 }, { x: 0, z: 15 }, { x: 15, z: -3 },
  ],
  hazards: [
    { type: 'web', x: 7, y: 1.5, z: 2, r: 1.0, rot: 0.9 },
    { type: 'branch', x: -5, y: 1.4, z: -9, len: 7, rot: 1.2, r: 0.25 },
    { type: 'branch', x: 3, y: 1.5, z: 11, len: 6, rot: 0.2, r: 0.25 },
  ],
  missions: [
    { card: "Frost! Only a few flowers are awake. Let's fill the pantry.",
      flowers: ['camellia', 'ivy', 'camellia'], open: ['camellia', 'ivy'], predators: [],
      reward: { effect: 'pantry', card: 'The first jar is in the log.' } },
    { card: 'The sparrow is hungry too. Hide fast.',
      flowers: ['bauhinia', 'camellia', 'aloe'], open: ['bauhinia', 'camellia', 'aloe'], predators: [{ type: 'sparrow', mode: 'pass', leg: 1 }],
      reward: { effect: 'pantry', card: 'Two jars. The nights are long.' } },
    { card: 'Stay high. Something cold is waiting in the grass.',
      flowers: ['aloe', 'ivy', 'lantana'], open: ['aloe', 'ivy', 'lantana'], predators: [{ type: 'lizard', mode: 'pass', leg: 0 }, { type: 'sparrow', mode: 'hunt', leg: 2 }],
      reward: { effect: 'pantry', card: 'Three jars. Halfway there.' } },
    { card: 'The coldest day. Every sip counts.',
      flowers: ['lantana', 'bauhinia', 'camellia'], open: ['lantana', 'bauhinia', 'camellia'], predators: [{ type: 'sparrow', mode: 'hunt', leg: 0 }, { type: 'lizard', mode: 'hunt', leg: 1 }],
      reward: { effect: 'pantry', card: 'Four jars. One more.' } },
    { card: 'One more delivery and we can sleep till spring.',
      flowers: ['camellia', 'aloe', 'bauhinia'], predators: [{ type: 'sparrow', mode: 'hunt', leg: 1 }, { type: 'sparrow', mode: 'hunt', leg: 2 }],
      reward: { effect: 'pantry', card: 'We made it. The first spring bud is opening.' } },
  ],
};
```

- [ ] **Step 6: Run** `npm test` → all pass. **Step 7: Commit** `git add -- src/chapters tests/chapters.test.js && git commit -m "feat(chapters): autumn and winter data, chapter index, validation tests"`.

---

### Task 5: Music tracks and audio track switching

**Files:** create `src/music/tracks.js`, `tests/tracks.test.js`; modify `src/audio.js`

**Interfaces:**
- `noteFreq('C4') -> 261.63` (supports `#`, octaves 1–7).
- `TRACKS: [{ id, name, tempo, steps, pad: [note names], patterns: { pluck, bass, chimes, melody2 } (arrays of length steps), shaker: 'eighths' | 'sparse' }]`, `getTrack(id)`.
- `audio.setTrack(track)` (safe before start), `audio.currentTrack` (id), `audio.setVolume(0..1)`, `audio.setMuted(bool)`.

- [ ] **Step 1: Test** `tests/tracks.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, getTrack, noteFreq } from '../src/music/tracks.js';

test('noteFreq', () => {
  assert.ok(Math.abs(noteFreq('A4') - 440) < 1e-6);
  assert.ok(Math.abs(noteFreq('C4') - 261.63) < 0.01);
  assert.ok(Math.abs(noteFreq('F#3') - 185.0) < 0.01);
});
test('six tracks, patterns match step count, notes valid', () => {
  assert.equal(TRACKS.length, 6);
  for (const t of TRACKS) {
    for (const name of ['pluck', 'bass', 'chimes', 'melody2']) {
      const p = t.patterns[name]; assert.equal(p.length, t.steps, `${t.id}.${name}`);
      for (const n of p) if (n) assert.ok(noteFreq(n) > 20, `${t.id} bad note ${n}`);
    }
    for (const n of t.pad) assert.ok(noteFreq(n) > 20);
    assert.ok(t.tempo >= 60 && t.tempo <= 120);
  }
  assert.equal(getTrack('nope').id, TRACKS[0].id);
});
```

- [ ] **Step 2: Write `src/music/tracks.js`**

```js
// Six generated music tracks. Notes are names so the tunes are easy to change. `_` is a rest.
const _ = null;
const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function noteFreq(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name); if (!m) return 0;
  const n = SEMI[m[1]] + (parseInt(m[2], 10) + 1) * 12;   // MIDI number
  return 440 * Math.pow(2, (n - 69) / 12);
}

export const TRACKS = [
  { id: 'meadow', name: 'Morning Meadow', tempo: 84, steps: 32, pad: ['C3', 'G3', 'E4'], shaker: 'eighths', patterns: {
    pluck:   ['C5', _, 'E5', _, 'G4', _, 'A4', _, 'C5', _, _, 'D5', 'E5', _, _, _, 'G4', _, 'A4', _, 'C5', _, 'E5', _, 'D5', _, _, 'C5', _, _, 'A4', _],
    bass:    ['C2', _, _, _, _, _, _, _, 'G2', _, _, _, _, _, _, _, 'A2', _, _, _, _, _, _, _, 'F2', _, _, _, _, _, 'G2', _],
    chimes:  [_, _, 'E6', _, _, _, _, _, _, _, _, _, _, _, 'G6', _, _, _, _, _, 'C6', _, _, _, _, _, _, _, _, _, 'E6', _],
    melody2: ['E4', _, _, _, 'G4', _, 'A4', _, _, _, _, _, 'G4', _, _, _, 'E4', _, _, _, 'D4', _, _, _, 'C4', _, _, _, 'D4', _, _, _] } },
  { id: 'waltz', name: 'Lantana Waltz', tempo: 96, steps: 24, pad: ['F3', 'C4', 'A4'], shaker: 'sparse', patterns: {
    pluck:   ['A4', _, 'C5', 'F5', _, _, 'A4', _, 'C5', 'E5', _, _, 'G4', _, 'A#4', 'D5', _, _, 'G4', _, 'C5', 'E5', _, _],
    bass:    ['F2', _, _, _, _, _, 'F2', _, _, _, _, _, 'A#2', _, _, _, _, _, 'C3', _, _, _, _, _],
    chimes:  [_, _, _, _, 'F6', _, _, _, _, _, _, _, _, _, _, _, 'A6', _, _, _, _, _, 'C6', _],
    melody2: ['F4', _, _, _, _, _, 'A4', _, _, 'G4', _, _, 'F4', _, _, _, _, _, 'E4', _, _, 'F4', _, _] } },
  { id: 'pond', name: 'Pond Reflections', tempo: 72, steps: 32, pad: ['A2', 'E3', 'C4'], shaker: 'sparse', patterns: {
    pluck:   ['A4', _, _, 'C5', _, _, 'E5', _, _, _, 'D5', _, _, 'C5', _, _, 'A4', _, _, 'G4', _, _, 'E4', _, _, _, 'G4', _, _, 'A4', _, _],
    bass:    ['A2', _, _, _, _, _, _, _, _, _, _, _, 'F2', _, _, _, _, _, _, _, 'G2', _, _, _, _, _, _, _, 'E2', _, _, _],
    chimes:  [_, _, _, _, _, 'E6', _, _, _, _, _, _, _, 'A6', _, _, _, _, _, _, _, _, 'C6', _, _, _, _, _, 'E6', _, _, _],
    melody2: [_, _, _, _, 'C4', _, _, _, 'E4', _, _, _, _, _, _, _, 'D4', _, _, _, _, _, _, _, 'A3', _, _, _, _, _, _, _] } },
  { id: 'autumnwind', name: 'Autumn Wind', tempo: 92, steps: 32, pad: ['D3', 'A3', 'F4'], shaker: 'eighths', patterns: {
    pluck:   ['D5', _, 'F5', _, 'A4', _, 'C5', _, 'D5', _, _, 'E5', 'F5', _, _, _, 'A4', _, 'B4', _, 'D5', _, 'C5', _, 'A4', _, _, 'F4', _, _, 'D4', _],
    bass:    ['D2', _, _, _, _, _, _, _, 'A2', _, _, _, _, _, _, _, 'F2', _, _, _, _, _, _, _, 'C2', _, _, _, _, _, 'A2', _],
    chimes:  ['A6', _, _, _, _, _, _, _, _, _, _, _, 'D6', _, _, _, _, _, _, _, _, _, 'F6', _, _, _, _, _, _, _, 'A5', _],
    melody2: ['F4', _, _, _, 'A4', _, _, _, 'G4', _, _, _, 'F4', _, 'E4', _, 'D4', _, _, _, 'F4', _, _, _, 'E4', _, _, _, 'D4', _, _, _] } },
  { id: 'migration', name: 'Migration', tempo: 100, steps: 32, pad: ['E3', 'B3', 'G4'], shaker: 'eighths', patterns: {
    pluck:   ['E5', _, 'E5', 'G5', _, 'B4', _, 'D5', 'E5', _, _, 'G5', 'F#5', _, 'E5', _, 'B4', _, 'D5', _, 'E5', _, 'G5', _, 'A5', _, 'G5', _, 'E5', _, 'D5', _],
    bass:    ['E2', _, _, _, 'E2', _, _, _, 'G2', _, _, _, 'G2', _, _, _, 'A2', _, _, _, 'A2', _, _, _, 'B2', _, _, _, 'D3', _, 'B2', _],
    chimes:  [_, _, _, _, _, _, 'B6', _, _, _, _, _, _, _, 'E6', _, _, _, _, _, _, _, 'G6', _, _, _, _, _, _, _, 'B5', _],
    melody2: ['G4', _, _, 'G4', _, _, 'B4', _, 'A4', _, _, 'G4', _, _, 'E4', _, 'D4', _, _, 'E4', _, _, 'G4', _, 'A4', _, _, 'B4', _, _, 'G4', _] } },
  { id: 'frost', name: 'Frost', tempo: 66, steps: 32, pad: ['A2', 'E3', 'B3'], shaker: 'sparse', patterns: {
    pluck:   ['A4', _, _, _, 'E5', _, _, _, _, _, 'B4', _, _, _, 'C5', _, 'A4', _, _, _, 'G4', _, _, _, _, _, 'E4', _, _, _, _, _],
    bass:    ['A2', _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, 'E2', _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
    chimes:  ['E6', _, _, _, _, _, _, _, 'B6', _, _, _, _, _, _, _, _, _, _, _, 'A6', _, _, _, _, _, _, _, 'E6', _, _, _],
    melody2: [_, _, _, _, _, _, _, _, 'C4', _, _, _, 'B3', _, _, _, _, _, _, _, _, _, _, _, 'A3', _, _, _, _, _, _, _] } },
];
export function getTrack(id) { return TRACKS.find(t => t.id === id) ?? TRACKS[0]; }
```

- [ ] **Step 3: Modify `src/audio.js`**: remove the `F`, `TEMPO`, `STEP`, `STEPS`, `PATTERNS` constants and import `{ noteFreq, getTrack } from './music/tracks.js'`. Track state: `let track = getTrack('meadow'); let stepDur = 60 / track.tempo / 2;`. Pad oscillators are kept in an array `padOscs` so they can be retuned. Replace `voices` to take a frequency: `pluck: (f, t, dest) => osc('triangle', f, ...)` etc. Replace `scheduleStep`:

```js
  function scheduleStep(i, t) {
    for (const name of ['pluck', 'bass', 'chimes', 'melody2']) {
      const n = track.patterns[name][i];
      if (n) voices[name](noteFreq(n), t, layers[name].gain);
    }
    if (track.shaker === 'eighths' ? i % 2 === 1 : i % 8 === 4) noise(t, 0.06, i % 4 === 3 ? 0.16 : 0.09, layers.shaker.gain, 6500);
  }
  function tick() {
    while (nextTime < ctx.currentTime + 0.15) { scheduleStep(stepIdx, nextTime); nextTime += stepDur; stepIdx = (stepIdx + 1) % track.steps; }
  }
```
SFX that used `F.X` use `noteFreq('X')` instead (e.g. `noteFreq('E6')`). Pad creation: `for (const [n, d] of track.pad.map((n, i) => [n, [0, 3, -4][i]])) { const o = ...; o.frequency.value = noteFreq(n); padOscs.push(o); }`.

New API:
```js
  api.currentTrack = track.id;
  api.setTrack = (t) => {
    if (!t || t.id === track.id) return;
    track = t; stepDur = 60 / t.tempo / 2; api.currentTrack = t.id;
    if (!api.started) return;
    const now = ctx.currentTime;
    music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(0.05, now + 0.7);
    setTimeout(() => { if (!api.started) return; stepIdx = 0; nextTime = ctx.currentTime + 0.05; padOscs.forEach((o, i) => o.frequency.setTargetAtTime(noteFreq(track.pad[i]), ctx.currentTime, 0.2)); const n2 = ctx.currentTime; music.gain.cancelScheduledValues(n2); music.gain.setValueAtTime(music.gain.value, n2); music.gain.linearRampToValueAtTime(dangerOn ? 0.22 : 1, n2 + 0.8); }, 750);
  };
  let volume = 0.7, muted = false, dangerOn = false;
  const applyMaster = () => { if (api.started) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05); };
  api.setVolume = (v) => { volume = Math.max(0, Math.min(1, v)); applyMaster(); };
  api.setMuted = (m) => { muted = !!m; applyMaster(); };
```
`setDanger` sets `dangerOn = on` first. `start()` calls `applyMaster()` after creating `master`.

- [ ] **Step 4: Run** `npm test && node --check src/audio.js` → pass. **Step 5: Commit** `git add -- src/music/tracks.js tests/tracks.test.js src/audio.js && git commit -m "feat(audio): six generated tracks with crossfade switching, volume and mute"`.

---

### Task 6: Garden: look, buds, wind leaves, dusk, hedge gap, pantry, mantis and lizard, new rewards

**Files:** modify `src/garden.js`

**Interfaces (additions to the `garden` object):** `setOpen(ids | null)`, `setFenceRadius(r)`, `setWind({x, z} | null)`, `setDusk(u 0..1)`, `setPantry(n)`, `placeMantis(flowerId | null)`, `placeLizard(flowerId | null)`, `lizardPos()`, and `applyReward` handles `'leaves-swirl' | 'lanterns' | 'roost'` (plus the spring three). `buildGarden` reads `chapter.look` (falls back to the spring look if absent).

- [ ] **Step 1: Look-driven world.** At the top of `buildGarden`:

```js
  const look = chapter.look ?? { sky: SKY, ground: 0x7ccc5a, trunk: WOOD, canopy: [0x3e9a48, 0x55b45a], bare: false, frost: false, groundLeaves: false, pondFrozen: false };
  scene.background = new THREE.Color(look.sky);
  scene.fog = new THREE.Fog(look.sky, 45, 110);
  const hemi = new THREE.HemisphereLight(0xe8f6ff, 0x4f8a3a, 0.95); scene.add(hemi);
```
Ground uses `lambert(look.ground)`. `makeTree(t, look)`:
```js
function makeTree(t, look) {
  const g = new THREE.Group(); g.position.set(t.x, 0, t.z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, t.h * 0.5, 7), lambert(look.trunk)); trunk.position.y = t.h * 0.25; g.add(trunk);
  if (look.bare) {
    for (let i = 0; i < 4; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, t.h * 0.45, 5), lambert(look.trunk)); br.position.y = t.h * 0.55; br.rotation.z = 0.7; br.rotation.y = i * Math.PI / 2; br.position.x = Math.cos(i * Math.PI / 2) * t.h * 0.12; br.position.z = Math.sin(i * Math.PI / 2) * t.h * 0.12; g.add(br); }
    const c = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.3, t.h * 0.3, 7), lambert(look.canopy[0])); c.position.y = t.h * 0.7; g.add(c);
  } else {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.55, t.h * 0.55, 8), lambert(look.canopy[0])); c1.position.y = t.h * 0.55; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.38, t.h * 0.45, 8), lambert(look.canopy[1])); c2.position.y = t.h * 0.82; g.add(c2);
  }
  return g;
}
```
Frost and ground leaves use `scatter` with flat discs:
```js
  if (look.frost) scatter(scene, new THREE.CircleGeometry(0.25, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), 400, chapter.fenceRadius, () => 0.03, () => 0.6 + Math.random());
  if (look.groundLeaves) scatter(scene, new THREE.CircleGeometry(0.3, 5).rotateX(-Math.PI / 2), lambert(0xd9772e), 350, chapter.fenceRadius, () => 0.04, () => 0.6 + Math.random());
```
Pond colour `look.pondFrozen ? 0xdfeaf2 : 0x4fa3e0`. Grass tufts use `look.bare ? 0x9aa48a : 0x4fa83f`.

- [ ] **Step 2: Buds, hedge group, pantry, mantis, lizard, wind leaves, dusk.** In `makeFlowerStation`, add after the side stalks:
```js
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), lambert(0x6a9a4a)); bud.scale.set(1, 1.5, 1); bud.position.y = f.h; bud.visible = false; group.add(bud);
```
and return `bud`. Hedge: collect bushes into `hedge = []` with their angle `a`. Pantry jars at home:
```js
  const jars = []; for (let i = 0; i < 5; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lambert(0xffb703)); j.position.set(2.2 + i * 0.5, 1.15, -1.6); j.visible = false; home.add(j); jars.push(j); }
```
Mantis and lizard meshes (built once, hidden):
```js
  const mantis = new THREE.Group();
  const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 6), lambert(0x4fbf3a)); mBody.rotation.z = 0.9; mantis.add(mBody);
  const mHead = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 3), lambert(0x3fa82f)); mHead.position.set(0.3, 0.32, 0); mHead.rotation.z = -1.2; mantis.add(mHead);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.35, 4), lambert(0x3fa82f)); arm.position.set(0.32, 0.12, s * 0.08); arm.rotation.z = 0.5; mantis.add(arm); }
  mantis.visible = false; scene.add(mantis);
  const lizard = new THREE.Group();
  const lBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.6, 3, 6), lambert(0x7a5a3a)); lBody.rotation.x = Math.PI / 2; lizard.add(lBody);
  const lTail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 5), lambert(0x7a5a3a)); lTail.rotation.x = -Math.PI / 2; lTail.position.z = -0.65; lizard.add(lTail);
  const lHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), lambert(0x8a6a4a)); lHead.position.z = 0.45; lizard.add(lHead);
  lizard.visible = false; scene.add(lizard);
```
Wind leaves:
```js
  const LN = 300, lpos = new Float32Array(LN * 3);
  for (let i = 0; i < LN; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * chapter.fenceRadius; lpos[i * 3] = Math.cos(a) * r; lpos[i * 3 + 1] = 0.5 + Math.random() * 5; lpos[i * 3 + 2] = Math.sin(a) * r; }
  const leafGeo = new THREE.BufferGeometry(); leafGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const windLeaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: 0xd9772e, size: 0.3 })); windLeaves.visible = false; scene.add(windLeaves);
  let wind = null;
```
Dusk colours: `const skyDay = new THREE.Color(look.sky), skyDusk = new THREE.Color(0x5a4a7a);`.

- [ ] **Step 3: New garden methods**

```js
    setOpen(ids) { for (const [fid, st] of flowers) { const open = !ids || ids.includes(fid); st.head.visible = open; st.bud.visible = !open; st.data.open = open; } },
    setFenceRadius(r) { const gap = r > chapter.fenceRadius; for (const h of hedge) h.mesh.visible = !(gap && Math.abs(Math.atan2(Math.sin(h.a - Math.PI), Math.cos(h.a - Math.PI))) < 0.35); },
    setWind(v) { wind = v; windLeaves.visible = !!v; },
    setDusk(u) { const c = skyDay.clone().lerp(skyDusk, u); scene.background.copy(c); scene.fog.color.copy(c); hemi.intensity = 0.95 - 0.5 * u; sun.intensity = 1.15 - 0.7 * u; },
    setPantry(n) { jars.forEach((j, i) => { j.visible = i < n; }); },
    placeMantis(id) { mantis.visible = !!id; if (id) { const f = flowers.get(id).data; mantis.position.set(f.x + 0.35, f.h + 0.15, f.z); } },
    placeLizard(id) { lizard.visible = !!id; if (id) { const f = flowers.get(id).data; lizard.position.set(f.x + 1.2, 0.18, f.z + 0.8); lizard.rotation.y = -0.8; } },
    lizardPos() { return lizard.visible ? { x: lizard.position.x, z: lizard.position.z } : null; },
```
`applyReward` additions:
```js
      if (effect === 'leaves-swirl') { swirl.visible = true; }
      if (effect === 'lanterns') { for (const dx of [-1.6, 0, 1.6]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 })); l.position.set(chapter.home.x + dx, 2.2 - Math.abs(dx) * 0.25, chapter.home.z); scene.add(l); } }
      if (effect === 'roost') { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), lambert(look.trunk)); br.rotation.z = Math.PI / 2; br.position.set(chapter.home.x, 3.6, chapter.home.z - 2.5); scene.add(br); }
```
where `swirl` is a hidden ring of 12 small orange leaf discs at home, radius 3, height 1–2, rotated in `update`:
```js
  const swirl = new THREE.Group(); swirl.position.set(chapter.home.x, 0, chapter.home.z); swirl.visible = false;
  for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 5), lambert(0xd9772e)); const a = i / 12 * Math.PI * 2; l.position.set(Math.cos(a) * 3, 1 + (i % 3) * 0.5, Math.sin(a) * 3); swirl.add(l); }
  scene.add(swirl);
```
`update(dt, t)` additions:
```js
      if (swirl.visible) swirl.rotation.y += dt * 0.8;
      if (wind) { const p = windLeaves.geometry.attributes.position; const R = chapter.fenceRadius;
        for (let i = 0; i < p.count; i++) { let x = p.getX(i) + wind.x * 2.5 * dt, y = p.getY(i) + Math.sin(t * 3 + i) * 0.4 * dt, z = p.getZ(i) + wind.z * 2.5 * dt;
          if (Math.hypot(x, z) > R) { x = -x * 0.95; z = -z * 0.95; } p.setXYZ(i, x, Math.max(0.3, Math.min(6, y)), z); }
        p.needsUpdate = true; }
```
(`sun` must be a `const` in scope: rename the directional light variable so `setDusk` can reach it.)

- [ ] **Step 4:** `node --check src/garden.js`, then commit `git add -- src/garden.js && git commit -m "feat(garden): chapter looks, buds, wind leaves, dusk, hedge gap, pantry, mantis and lizard"`.

---

### Task 7: UI: pause menu, chapter select, HUD extras, end screen

**Files:** modify `src/ui.js`, `index.html`

**Interfaces:** `createUI({ chapter, chapters: [{id, subtitle, done}], settings: {helper, volume, muted}, onStart, onNewGame, onFly, onHelper, onVolume, onMute, onNextTrack, onChapter(id), onRestart, onPause, onResume })`. New methods: `showPause(trackName)`, `hidePause()`, `setTrackName(name)`, `setSunset(secondsLeft | null)`, `setWind(strength | null)`, `setPantry(n, total | null)`, `showEnd(text, { nextId, nextLabel })`, `cardOpen()` (true while title, story card or end card is visible).

- [ ] **Step 1: CSS additions** (`index.html`): `.pause-btn { font-size: 22px; padding: 8px 14px; }`, `.menu .row { margin: 10px 0; display:flex; gap:10px; justify-content:center; flex-wrap:wrap; align-items:center; font-size: 18px; }`, `.menu button.small { font-size: 16px; padding: 6px 14px; }`, `.menu button.on { background: #fff3a0; }`, `.hudx { display:flex; gap:10px; font-size:18px; font-weight:700; text-shadow:0 1px 0 #fff; }`, `.pantry { display:flex; gap:4px; } .pantry span { width:18px; height:22px; border-radius:6px; border:2px solid #fff; background:rgba(255,255,255,0.4); display:inline-block; } .pantry span.on { background:#ffb703; }`.

- [ ] **Step 2: ui.js changes.** Title: heading uses `chapter.title`, subtitle `chapter.subtitle`; below the buttons a chapter row:
```js
  const chRow = el('div', 'row'); title.appendChild(chRow);
  for (const c of chapters) { const b = el('button', 'small' + (c.id === chapter.id ? ' on' : ''), `${c.subtitle}${c.done ? ' ✓' : ''}`); b.onclick = () => onChapter(c.id); chRow.appendChild(b); }
```
Both helper sliders (title and menu) share one handler that also updates the other's value. Pause button in `topright`: `const pauseBtn = el('button', 'pause-btn', '⏸'); pauseBtn.onclick = () => onPause();`.

Pause menu card (hidden by default):
```js
  const menu = el('div', 'card menu'); menu.hidden = true;
  menu.appendChild(el('h1', null, 'Paused'));
  const resumeBtn = el('button', 'big', 'Resume'); menu.appendChild(resumeBtn); resumeBtn.onclick = () => onResume();
  const mHelper = el('div', 'row'); mHelper.innerHTML = '<span>Helper wings</span>'; const mRange = document.createElement('input'); mRange.type = 'range'; mRange.min = '0'; mRange.max = '2.5'; mRange.step = '0.1'; mHelper.appendChild(mRange); const mRangeVal = el('span'); mHelper.appendChild(mRangeVal); menu.appendChild(mHelper);
  const mSound = el('div', 'row'); mSound.innerHTML = '<span>Sound</span>'; const vol = document.createElement('input'); vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.step = '5'; mSound.appendChild(vol); const muteBtn = el('button', 'small', 'Mute'); mSound.appendChild(muteBtn); menu.appendChild(mSound);
  const mMusic = el('div', 'row'); const trackName = el('span', null, ''); mMusic.appendChild(el('span', null, '🎵')); mMusic.appendChild(trackName); const nextBtn = el('button', 'small', 'Next track'); mMusic.appendChild(nextBtn); menu.appendChild(mMusic);
  const mCh = el('div', 'row'); mCh.appendChild(el('span', null, 'Chapter')); for (const c of chapters) { const b = el('button', 'small' + (c.id === chapter.id ? ' on' : ''), `${c.subtitle}${c.done ? ' ✓' : ''}`); b.onclick = () => onChapter(c.id); mCh.appendChild(b); } menu.appendChild(mCh);
  const restartBtn = el('button', 'small', 'Restart chapter'); menu.appendChild(restartBtn); restartBtn.onclick = () => onRestart();
  root.appendChild(menu);
  vol.value = String(Math.round(settings.volume * 100)); vol.oninput = () => onVolume(+vol.value / 100);
  muteBtn.classList.toggle('on', settings.muted); muteBtn.onclick = () => { const m = !muteBtn.classList.contains('on'); muteBtn.classList.toggle('on', m); onMute(m); };
  nextBtn.onclick = () => onNextTrack();
```
HUD extras under the gifts row: `const hudx = el('div', 'hudx'); const sunEl = el('span'); const windEl = el('span'); const pantryEl = el('div', 'pantry'); hudx.append(sunEl, windEl, pantryEl); hud.appendChild(hudx);`.

Methods:
```js
    showPause(name) { trackName.textContent = name; mRange.value = String(range.value); mRangeVal.textContent = describeHelper(+range.value); menu.hidden = false; },
    hidePause() { menu.hidden = true; },
    setTrackName(name) { trackName.textContent = name; },
    setSunset(s) { sunEl.textContent = s == null ? '' : `🌇 ${Math.max(0, Math.ceil(s))}s`; },
    setWind(w) { windEl.textContent = w == null ? '' : `🍃 wind ${w >= 2 ? 'strong' : w >= 1.5 ? 'medium' : 'light'}`; },
    setPantry(n, total) { pantryEl.innerHTML = ''; if (total == null) return; for (let i = 0; i < total; i++) pantryEl.appendChild(el('span', i < n ? 'on' : '')); },
    cardOpen() { return !title.hidden || !card.hidden || !end.hidden; },
    showEnd(text, next) { end.innerHTML = `<h1>${chapter.endTitle ?? 'Chapter complete'}</h1><p>${text}</p>`; if (next) { const b = el('button', 'big', next.nextLabel); b.onclick = () => onChapter(next.nextId); end.appendChild(b); } if (chapter.endNote) end.appendChild(el('small', null, chapter.endNote)); end.hidden = false; },
```
Spring data gets `endTitle: '🌼 Spring is over'`, `endNote: 'Summer, the caterpillar chapter, comes later. Next up: Autumn.'`; autumn `endTitle: '🍂 Autumn is over'`; winter `endTitle: '❄️ We made it to spring'`.

- [ ] **Step 3:** `node --check src/ui.js`; commit `git add -- src/ui.js index.html src/chapters/spring.js && git commit -m "feat(ui): pause menu, chapter select, sunset/wind/pantry HUD, chapter end screens"`.

---

### Task 8: main.js: chapter loader, settings, pause, new mechanics

**Files:** modify `src/main.js`

- [ ] **Step 1: Chapter and settings at boot**

```js
import { CHAPTERS, getChapter } from './chapters/index.js';
import { TRACKS, getTrack } from './music/tracks.js';
const chapter = getChapter(new URLSearchParams(location.search).get('chapter') || 'spring');
const SAVE_KEY = `butterfly-garden.${chapter.id}`;
const SETTINGS_KEY = 'butterfly-garden.settings';
function loadSettings() { try { return { helper: 1.2, volume: 0.7, muted: false, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { helper: 1.2, volume: 0.7, muted: false }; } }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }
const settings = loadSettings(); let helperK = settings.helper;
function chapterDone(id) { try { return !!JSON.parse(localStorage.getItem(`butterfly-garden.${id}`) || 'null')?.done; } catch { return false; } }
const chapterList = CHAPTERS.map(c => ({ id: c.id, subtitle: c.subtitle ?? c.id, done: chapterDone(c.id) }));
function gotoChapter(id) { location.href = `${location.pathname}?chapter=${id}`; }
```
UI creation passes `chapter, chapters: chapterList, settings` and the new callbacks:
```js
  onHelper: v => { helperK = v; settings.helper = v; saveSettings(); },
  onVolume: v => { audio.setVolume(v); settings.volume = v; saveSettings(); },
  onMute: m => { audio.setMuted(m); settings.muted = m; saveSettings(); },
  onNextTrack: () => { const i = TRACKS.findIndex(t => t.id === audio.currentTrack); const t = TRACKS[(i + 1) % TRACKS.length]; audio.setTrack(t); ui.setTrackName(t.name); },
  onChapter: id => gotoChapter(id),
  onRestart: () => { try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); },
  onPause: () => togglePause(true), onResume: () => togglePause(false),
```
`audio.start()` in `onStart` is followed by `audio.setVolume(settings.volume); audio.setMuted(settings.muted);`. Title slider initial value comes from `settings.helper` (ui reads `settings.helper`).

Pause:
```js
let menuOpen = false;
function togglePause(open) {
  if (open && (ui.cardOpen() || menuOpen)) return;
  menuOpen = open; if (open) ui.showPause(getTrack(audio.currentTrack).name); else ui.hidePause();
}
addEventListener('keydown', e => { if (e.code === 'Escape') togglePause(!menuOpen); });
```
`frame` uses `if (!paused && !menuOpen) simulate(dt);`.

Track per mission in `showMissionCard`: `const tr = getTrack(chapter.tracks[ms.missionIndex % chapter.tracks.length]); audio.setTrack(tr); ui.setTrackName(tr.name);`.

- [ ] **Step 2: Mission setup on Fly** (in `onFly` after `beginFlight`), a `setupMission()` helper:
```js
function missionNow() { return M.currentMission(ms, chapter); }
let sunsetLeft = null, sunsetTotal = null, windVec = null;
function setupMission() {
  const m = missionNow();
  fenceRadius = m.fenceRadius ?? chapter.fenceRadius; garden.setFenceRadius(fenceRadius);
  garden.setOpen(m.open ?? null);
  if (m.wind) { const f = forward(m.wind.heading); windVec = { x: f.x * m.wind.strength, z: f.z * m.wind.strength }; } else windVec = null;
  garden.setWind(windVec); ui.setWind(m.wind ? m.wind.strength : null);
  sunsetTotal = m.sunset ? m.sunset + (ms.gifts.includes('nightsight') ? 20 : 0) : null; sunsetLeft = sunsetTotal;
  ui.setSunset(sunsetLeft); garden.setDusk(0);
  refreshTarget();
}
```
`refreshTarget()` additionally places mantis/lizard for the current leg:
```js
  const m = missionNow(); const legTarget = id && id !== 'home' ? id : null;
  const mant = m?.predators.find(p => p.type === 'mantis' && p.leg === ms.targetPos);
  const liz = m?.predators.find(p => p.type === 'lizard' && p.leg === ms.targetPos);
  garden.placeMantis(mant && legTarget ? legTarget : null); garden.placeLizard(liz && legTarget ? legTarget : null);
```
Sunset in `simulate` (before landings):
```js
  if (sunsetLeft != null) { sunsetLeft -= dt; ui.setSunset(sunsetLeft); garden.setDusk(1 - Math.max(0, sunsetLeft) / sunsetTotal);
    if (sunsetLeft <= 0) { nightFall(); return; } }
```
```js
function nightFall() {
  ms = M.restartMission(ms); enc = null; encLeaf = null; garden.setLeafGlow(null); audio.setDanger(false); bird.group.visible = false; garden.setShadow(null);
  b = createButterfly({ x: chapter.home.x, y: 2.8, z: chapter.home.z + 1, heading: 0 });
  sunsetLeft = null; ui.setSunset(null); garden.setDusk(0); garden.setWind(null);
  cardStage = 'reward'; paused = true; ui.showCard('The night turned cold. Let\'s try again in the morning.', 'Morning');
}
```
Wind and drain in `simulate`: `b = step(b, input, target, dt, { k, fence: { x: chapter.home.x, z: chapter.home.z, radius: fenceRadius }, wind: windVec, windMul: ms.gifts.includes('steady') ? 0.5 : 1 });` and `ms = M.drainTank(ms, dt, chapter);`. Speed: `if (!cold && (ms.gifts.includes('sunwings') || ms.gifts.includes('sunseeker'))) mul = 1.25; if (ms.gifts.includes('quick')) mul *= 1.15;`.

Closed flowers: the landing loop skips stations with `st.data.open === false`; tired target uses the nearest open flower.

- [ ] **Step 3: Predators (array, types, cost)**

```js
const LEAF_TYPES = ['bulbul', 'dragonfly', 'sparrow'];
let encIndex = -1, encType = null;
function maybeStartEncounter() {
  const m = missionNow();
  if (!m || ms.phase !== 'flying' || landing) return;
  const tgtId = M.currentTargetId(ms, chapter);
  m.predators.forEach((p, i) => {
    if (enc || p.leg !== ms.targetPos || ms.firedPredators.includes(i) || time - flightStart < 2) return;
    const tgt = targetPoint(); if (!tgt) return;
    const d = distanceXZ(b, tgt);
    let go = false;
    if (LEAF_TYPES.includes(p.type)) go = d > 7 && time - flightStart >= 3;
    else if (p.type === 'mantis') go = d < 6 && tgtId !== 'home';
    else if (p.type === 'lizard') { const lp = garden.lizardPos(); go = !!lp && distanceXZ(b, lp) < 7; }
    if (!go) return;
    ms = M.markPredatorFired(ms, i); encIndex = i; encType = p.type;
    const hideType = p.type === 'mantis' ? 'fold' : p.type === 'lizard' ? 'climb' : 'leaf';
    const base = p.hideWindow ?? (p.type === 'sparrow' ? 3 : 4);
    enc = createEncounter({ mode: p.mode, hideType, hideWindow: base + (ms.gifts.includes('eyespots') ? 2 : 0) + (ms.gifts.includes('brave') ? 2 : 0), hesitation: ms.gifts.includes('badtaste') ? 1.5 : 0, announceTime: 1.5 + (ms.gifts.includes('sharp') ? 1 : 0) });
    encHandled = false;
    if (hideType === 'leaf') { encLeaf = nearestLeaf(b, chapter.leaves); garden.setLeafGlow(encLeaf); } else encLeaf = null;
    audio.setDanger(true);
    if (p.type === 'bulbul' || p.type === 'sparrow') { bird.setKind(p.type); bird.group.visible = true; birdPrev.set(b.x - 14, b.y + 8, b.z + 6); }
  });
}
```
Encounter step passes `high: b.y > 2.0`. Autopilot during a lizard hunt raises the target: in `targetPoint()`, `if (enc && enc.phase === 'hunting' && enc.hideType === 'climb') { const p = ...normal target...; return { ...p, y: 3.2 }; }`.

Cost:
```js
function applyPredatorCost() {
  ms = M.startle(ms);
  if (chapter.predatorCost === 'restart-leg') {
    const p = ms.legFrom === 'home' ? garden.homePos : flowerPoint(ms.legFrom);
    b = { ...b, x: p.x, y: p.y + 1.2, z: p.z }; noLandUntil = time + 2.5;
    say('Back to the start', 'You flew back to safety. Try that flight again.', 4000);
  }
}
```
`resolveEncounter('swooped')` calls `applyPredatorCost()` instead of `M.startle`. On `hidden`/`passed` for mantis and lizard: `garden.placeMantis(null)`, `garden.placeLizard(null)`; fact lines: mantis "She folded up like a leaf and the mantis lost sight of her." / lizard "Lizards cannot jump. Up high she is safe." The dragonfly hunter: while `encType === 'dragonfly'` the dragonfly mesh follows `birdPose()` instead of its pond hover.

Banner text per hide type: `fold` → "A mantis! Press SPACE to fold up", `climb` → "A lizard! Fly UP, above the grass".

`bird.setKind(kind)` in `butterfly.js`: recolours body (`sparrow` 0x8a6a4a, vent hidden; `bulbul` as now). Add to `makeBird`: keep material refs, `setKind(k) { dark.color.setHex(k === 'sparrow' ? 0x8a6a4a : 0x3a3a3a); vent.visible = k !== 'sparrow'; crest.visible = k !== 'sparrow'; }`.

- [ ] **Step 4: Rewards, pantry, flock, end screen**

`handleEvents`: `case 'pantry': garden.setPantry(e.value); ui.setPantry(e.value, e.total); break;`. `applyReward`: `'gather'` → `friends = 3`, `'flock'` → `friends = 5`, `'friend'` / `'show-milkweed'` as before (`friends = max(friends, 1)`). Friends are an array of `makeButterfly` instances created lazily up to 5, orbiting home with different phases; during autumn mission 5 (`missionNow().fenceRadius`) they trail the hero instead (`b - forward*2 ± side`).

Chapter end: in `onFly` reward stage when `ms.phase === 'chapter-done'`: `const i = CHAPTERS.findIndex(c => c.id === chapter.id); const next = CHAPTERS[(i + 1) % CHAPTERS.length]; ui.showEnd(pendingCard, { nextId: next.id, nextLabel: next.id === 'spring' ? 'Play spring again' : `Next: ${next.subtitle}` });`.

Save includes `pantry`; load restores `pantry` and calls `garden.setPantry`/`ui.setPantry` when `chapter.goal`. At boot: `if (chapter.goal) ui.setPantry(ms.pantry, chapter.goal.deliveries);`.

`__bgJump(n)` also sets `legFrom: 'home', firedPredators: []`.

- [ ] **Step 5:** `node --check src/main.js && npm test`; commit `git add -- src/main.js src/butterfly.js && git commit -m "feat(game): chapter loader, settings, pause menu, wind, sunset, predator types, cost policy, pantry, tracks"`.

---

### Task 9: Play test (real pointer clicks) and README

- [ ] **Step 1:** `./serve.sh` (or the running server). In headless Chrome via `chrome-devtools`: for each chapter URL `?chapter=spring|autumn|winter`: title shows chapter subtitle and chapter buttons; real click Start → card → Fly → flying; Esc opens the pause menu (real key), Resume closes it; Next track changes the name; chapter button navigates. Autumn: mission 1 wind drift visible in `__bg().b.x` bias; mission 2 sunset counter decreases and `nightFall` after expiry (use `__bgSunset(2)` debug hook to shorten); mission 4 mantis fold hide; mission 5 fence 70 and meadow landing. Winter: closed flowers refuse landing (`closed-flower` toast), pantry increments, lizard climb hide, chapter ends when pantry full. Use `document.elementFromPoint` on Start, Fly, Resume, and a chapter button to prove nothing overlays them.
- [ ] **Step 2:** README: chapters, pause menu, debug hooks list. Commit.
