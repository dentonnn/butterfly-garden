# Butterfly Garden — Batch 3 Design: Speed & Inertia, Weather, Terrain, Kite Chase

**Date:** 2026-09-05
**Status:** Approved in chat by Denton; ready for planning
**Builds on:** batch 2 (main @ aad72a4)

## 1. Flight model v2 (`flight.js`)

- **Speed input.** `input.speed` in −1..1: Shift = +1 (boost), Z = −1 (slow), mouse wheel nudges a persistent bias in −1..1 used when no key is held. Target speed multiplier = `1 + 0.8·speed` for speed > 0, `1 + 0.5·speed` for speed < 0 → range 0.5–1.8 × cruise. A speed gauge sits beside the tank.
- **Inertia.** Three eased velocities: forward `speed` (time constant 0.7 s), `turnVel` (0.35 s), vertical `vy` (0.5 s). Inputs and the magnet set *desired* values; the state eases toward them. Folding wings still stops instantly (she has landed on something). Bank angle comes from `turnVel`.
- **Terrain floor.** `opts.ground(x, z)` returns ground height. Floor = ground + 0.6, ceiling = ground + 6, hard minimum ground + 0.3. Absent → 0.
- **Thermal lift.** `opts.lift` (m/s) adds to the desired vertical velocity when no climb key is held.
- **Fuel.** Drain scales with the speed multiplier: `× (0.6 + 0.4·mul²)` (boost 1.8 ≈ 1.9×, slow 0.5 ≈ 0.7×).

## 2. Weather (`weather.js`, pure)

Chapter data `weather = { wind: { heading, strength, variability, gustiness }, showers: { every: [min, max], duration, radius, speed } | null, snow: { slow } | null, thermals: [{ x, z, r, lift }] }`. Mission `wind` still overrides the base wind for that mission.

- `createWeather(spec, seed)`, `stepWeather(state, spec, dt)`, `windVector(state)`, `inShower(state, p)`, `thermalLift(spec, p)`.
- Wind heading and strength drift with slow sinusoids; gusts arrive at random intervals (seeded), lasting ~2 s, with strength + 1.5·gustiness. The HUD wind arrow rotates with the live heading; a gust plays a whoosh and a visible leaf burst.
- Showers: a circle that spawns at the upwind edge and drifts across; inside = rain (slow + shiver), rendered as a moving rain column.
- Snow: constant flurry; flight ×0.85; rendered as falling white points.
- Thermals: sunny patches (rendered as faint shimmering discs); inside and not shaded → lift.

| Chapter | Wind | Showers | Snow | Thermals |
|---|---|---|---|---|
| Spring | 0.6 m/s, variability 1.0, gustiness 0.2 | every 60–120 s, 25 s, r 6 | – | 3 |
| Autumn | 1.4 m/s, variability 0.8, gustiness 0.8 | – | – | 2 |
| Winter | 1.2 m/s, variability 0.4, gustiness 0.5 | – | slow 0.85 | 2 (rare, precious) |

## 3. Terrain and obstacles

- `chapter.hills = [{ x, z, r, h }]` gaussian bumps; `groundHeight(x, z, hills)` in `terrain.js` (pure). Ground mesh is a displaced plane. Flowers, trees, leaves, hazards, mantis, lizard and the pantry sit on the terrain; a flower's landing height is `ground + h`.
- Elevation: some stations on hilltops (h_ground ≈ 3 m), the Bauhinia is a tree with flowers at 4.2 m.
- **Inner trees** added to every chapter; trunks are obstacles (`hazard type 'trunk'`: XZ radius, bounce like a branch).
- **Hollow tree** (`hazard type 'hollow'`): a fat trunk with a round hole at height `y`, radius `r`, facing `rot`. Passing through = crossing the hole plane inside `r`. Outside the hole the trunk is solid.

## 4. The kite chase

- Predator `{ type: 'kite', mode: 'chase', leg, holes: [hollowIds] }`. Announce (2 s): a big shadow, the music jumps to the Migration track, banner "A kite! Fly through the hollow tree!". The magnet's target becomes the entrance of the next hole, then its exit.
- `createChase({ gap: 12, kiteSpeed: 4.6, holes })`, `stepChase(chase, dt, { butterflySpeed, passedHole })`: gap shrinks by (kiteSpeed − butterflySpeed)·dt, so boosting gains and dawdling loses. Passing a hole: gap += 4 and the next hole becomes the target; passing the last hole → `escaped`. gap ≤ 0.6 → `caught` → chapter cost, chase restarts from the leg start.
- Kite mesh: large dark bird with forked tail following behind at `gap`, camera pulls back to 8 m. On escape: kite pulls up and away, chime, fact "Kites are too big to follow her through the hollow tree."
- Placement: autumn gets a new mission 5 "The kite" (one hole); migration becomes mission 6. Winter gets mission 6 "The kite returns" (two holes, kiteSpeed 5.0).

## 5. Tests

- `flight.js`: speed range and easing, turn inertia, vertical inertia, terrain floor and ceiling follow the ground, thermal lift, fold still instant.
- `weather.js`: deterministic with a seed; wind stays within bounds; gusts occur; shower drifts and expires; thermal lift only inside.
- `terrain.js`: bump heights, zero far away.
- `hazards.js`: trunk and hollow collision, hole crossing detection, chase machine (gain/lose, hole bonus, escape, caught).
- Chapter validation: kite predators reference existing hollows; hills valid; 6 missions where expected.
