# Bush Structure Generator — Validation Record

**Date:** 2026-11-06
**Plan:** `docs/superpowers/plans/2026-11-06-bush-structure-generator.md`
**Spec:** `docs/superpowers/specs/2026-11-06-bush-structure-generator-design.md`

## Environment

| Item | Value |
|---|---|
| Machine | Apple M2, macOS |
| Browser | Google Chrome 156, headless, isolated profile |
| Viewport | 1280 × 800 |
| Server | `node tools/serve.mjs 8941` (isolated) |
| Driver | Chrome DevTools Protocol |

## Tests

`npm test` — **169 pass, 0 fail** (was 161). New coverage:

| Test | What it pins |
|---|---|
| `tests/bush-zones.test.js` | determinism; 4–6 zones; one `open`; radius 6–12; inside the fence; ≥10 m apart; stems ≥3.2 m from legs, ≥4.2 m from flowers, ≥3.2 m from hide leaves, ≥3.4 m apart; decorations ≤5.4 m; bounded counts; 100 seeds |
| `tests/bush-structure.test.js` | every stem has a tree and a matching trunk hazard (`r = h·0.16`, `top = h·2.2`); flowers at 0.37R–0.73R; ≥8 hide leaves at 0.24R–0.61R; the built scene draws every zone mesh; near props stay out of the open zone |
| existing bush tests | hide marker, occluders, corridor clearance, layout rules — all still pass |

## Zone variety (sampled seeds)

| Seed | Zones | Stems | Structures |
|---|---|---|---|
| 1 | cathedral, petalplateau, stemforest, dewmarsh, leafbridge, open | 3 | 5 petals, 6 leaves, 3 bridges, 5 canopy, 1 mist |
| 2 | cathedral, petalplateau, stemforest, leafbridge, open | 5 | 3 petals, 2 bridges, 5 canopy |
| 3 | dewmarsh, leafbridge, petalplateau, stemforest, open | 5 | 4 petals, 5 leaves, 2 bridges, 1 mist |
| 7 | cathedral, dewmarsh, petalplateau, leafbridge, stemforest, open | 6 | 4 petals, 8 leaves, 3 bridges, 5 canopy, 1 mist |
| 42 | petalplateau, dewmarsh, stemforest, leafbridge, cathedral, open | 5 | 4 petals, 7 leaves, 2 bridges, 5 canopy, 1 mist |

## Browser checks

| ID | Check | Result |
|---|---|---|
| size | Bush fence is the new size | **pass** — `fenceRadius 48` |
| zones | The built scene carries zone meshes | **pass** — 16 zone meshes for the run's seed; kinds `leafbridge, stemforest, petalplateau, dewmarsh, open` |
| occluders | Stems are fadeable occluders | **pass** — 83 occluders |
| flight | A mission flower can still be landed on at the new distances | **pass** — `targetPos 1`, one pip lit |
| frame | The bigger stage stays responsive | **pass** — 61 rAF frames in one second (re-run after the fix pass: 61, 7 stems, kinds cathedral/stemforest/leafbridge/petalplateau/dewmarsh/open) |
| errors | No page exceptions | **pass** — none |

Screenshots: `docs/reviews/bush-structure-2026-11-06/` (`bush-wide.png`, `bush-zones.png`).

## Review fix pass (same day)

An independent review found 1 Critical, 5 Important and several Minor issues. All Critical/Important were fixed; suite is **174/174**.

| Finding | Fix |
|---|---|
| Zone petals/leaves/bridges never faded or shortened the boom (shown by the old screenshot) | they now join `occluders` like near props; test `zone petals, leaves and bridges are fadeable camera occluders` |
| The generator could ship no structure (3.7% of seeds) or an empty stem forest; 3–5 stems where the spec says 4–7 | forests request 4–7 and their zones are placed ≥6 m from legs; an empty forest degrades to `open`; one guaranteed fallback stem; tests assert ≥1 stem per seed, ≥4 per forest |
| Decorative props had no clearance (14% of seeds covered a flower at bloom height) | `decoClear` keeps petals/leaves/bridges clear of flowers, hide leaves, trees and the pond; test over 40 production layouts |
| The wasp's counterplay got worse at 1.6× | every wasp hunt leg now gets a hide leaf within 10 m; test asserts it |
| The 10-stem rim from resolution 5 was never built | built at 0.97R with trunk hazards; test asserts ≥16 rim trees |
| Tests were vacuous (upper bounds, raw chapter instead of generated layouts) | minima asserted over `generateLayout` for 60–100 seeds; production clearance, landmark, rim and occluder tests added |
| Minor: `landmark` incomplete; zones could straddle the pond; wrong numbers in README/handover | landmark set on any stem success; pond clearance widened; "96 m across" and the stem-count range corrected |

Deferred minors (recorded, not fixed): horizontal rounding can shave ~4 cm off a clearance; zone prop heights are absolute rather than above local ground (a mist disc can sit on a hill); near props can still intersect zone stems; the `??` fallback placements remain latent; fog at 48 m is un-tuned.

## Not claimed

- No child play session: the bigger map's felt size and the wasp's counterplay with scaled hide leaves need watching her play.
- Fog at 48 m was not re-tuned; the outer ring reads as haze in wide shots.
- Seasons are unchanged; the generator is not yet reused for them.
- No GPU profiling beyond the rAF count above.
