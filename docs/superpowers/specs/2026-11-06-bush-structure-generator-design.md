# Bush Structure Generator — Design

**Date:** 2026-11-06
**Status:** Approved in conversation (bush first; real structure generator; 1.6×; same rules, drain scaled).
**Player:** the author's daughter, ~4. Guided by the firefly and the counting pips.

## Intent

The bush is the last stage and the one that should feel like a world. Today its props are scattered inside a fixed 26 m ring: pretty, but shapeless and the same shape every seed. Make the bush **1.6× bigger** and give it a **generated structure** — zones with character, landmarks, routes — so each new garden feels different but is always navigable and always keeps the mission legs clear.

## Goals

- Bush fence radius 30 → 48 m; density scales so it does not feel empty.
- A pure, seeded **zone generator** produces 4–6 zones of different kinds, each with its own structures.
- Structures are legible and flyable: giant stems with gaps, petal plateaux at heights, leaf bridges, a canopy ceiling, light shafts, dew.
- Mission legs, flowers and the home clearing stay clear (margin enforced and tested).
- Same five flowers, gifts, missions and rules; nectar drain scaled to the longer distances.
- Deterministic per seed, like every other layout.

## Non-goals

- Season chapters are **not** changed in this phase (the generator is designed to be reused later).
- No new flowers, gifts, missions, predators or story beats.
- No new art assets: everything is built from the existing primitive kit (icosahedra, spheres, cylinders, rings).
- No collision on decorative plateaux/leaves: only stems collide, through the existing trunk hazards.

## Anti-goals

- A bigger stage that is just more empty grass.
- A structure that blocks a mission leg, hides a flower, or traps the butterfly.
- New invisible obstacles: anything that pushes her must be in the hazard list and drawn.
- Frame-rate loss from unbounded prop counts.

## Zones

A zone is a disc `{x, z, r, kind, seed}` placed on a ring between 12 m and the fence, never overlapping another zone's core, never closer than 6 m to a mission leg or 7 m to a flower.

| Kind | Structure | Collides |
|---|---|---|
| `stemforest` | 4–7 giant stems in a loose cluster with 3–5 m gaps, tufts at the tops | yes (trunk hazards) |
| `cathedral` | 2–3 tall pillars and a ring of light shafts overhead | pillars yes |
| `petalplateau` | 3–5 broad petals stacked at 3–8 m, offset so she can weave | no |
| `leafbridge` | 2–3 long leaves spanning a gap at 2.5–5 m | no |
| `dewmarsh` | many small leaves low to the ground plus dew beads, mist | no |
| `open` | almost nothing: a breathing space that shows the flowers | no |

Zone count and kinds are drawn from the seed. At least one `open` zone always exists so the stage never feels walled in.

## Sizing and flight balance

- `fenceRadius` 48, `bushProps` placement range 4.5 → 44 m.
- Flower ring for bush layouts: radius 0.38R–0.72R (18–35 m) instead of the fixed 11–22 m.
- Nectar drain 0.014 → **0.010** (distance grows ~1.6×; three sips still complete a leg with margin).
- Camera, cruise, hero scale, landing radius unchanged.
- Prop budget: near props ~23 (existing) + zone props ≤ 60, stems ≤ 22 — bounded.

## Builder-check resolutions

1. **Clearance is per prop, not per zone disc.** Zones may straddle mission legs. Structural stems keep ≥3 m from every leg and ≥4 m from every flower; decorative props keep the existing 0.9 m footprint margin. Zone centres sit ≥10 m apart; zone radius 6–12 m.
2. **Heights are above local ground and capped at 5.5 m**, below the bush's 6 m soft ceiling. Petal plateaux sit at 2.5–5.2 m. No flight.js changes.
3. **Near props keep their scatter** but skip the `open` zone's disc, so the open zone reads open. The existing six decorative near-stems stay non-colliding; only structural stems collide.
4. **Hide leaves and thermals scale with the stage for the bush only:** leaves at 0.25R–0.6R (count 8–10), thermals at 0.3R–0.6R. Without this the wasp missions lose their counterplay at the new distances.
5. **The edge is marked:** the eight authored bush trees are pushed to 0.95R and a rim of 10 stems is generated at 0.97R (visual + trunk hazards). Fog stays.
6. **Zone exclusion list:** pond + 2 m, authored trees + 2 m, hide leaves + 3 m, flowers + 4 m. Hills are terrain, not obstacles: structures sit on local ground height.
7. **Reward gating stays.** The cathedral zone gets no always-on shafts (the light-shafts reward keeps its reveal); dewmarsh gets low leaves and mist, not dew beads (the dew reward keeps its reveal).
8. **Landmarks are real data** (`landmark: true` on one structure per zone); "routes" means the mission legs stay clear — no separate corridor carving.

## Where it lives

- New `src/bush-zones.js`: pure `bushZones(chapter, seed)` → `{ zones, stems, structures }`. No Three.js.
- `src/layout.js`: for `biome === 'bush'`, widen the flower ring and add generated stems to `trees` + trunk hazards before the hazard list is returned.
- `src/bush.js`: build the zone structures from `bushZones()` output; keep existing near props.
- `src/chapters/bush.js`: fence 48, drain 0.010.
- Firefly, pips and counting already work at any size.

## Verification

- Pure tests: determinism; zone count 4–6; kinds valid; every zone inside the fence; zones not overlapping; at least one `open`; every generated stem ≥ 3 m from every mission leg and ≥ 4 m from every flower; prop counts bounded; flower radii inside 0.38R–0.72R across 100 seeds.
- Browser: bush loads, the firefly leads, a full mission can be flown, screenshots show at least three distinct zones, and the frame stays responsive.
- The existing bush chapter tests (hide marker, occluders, stems) keep passing.
