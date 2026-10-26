# Bush Remediation — Validation Record

**Date:** 2026-10-23
**Reviewed baseline:** `307974b` (parent `fca4a13`), plus the remediation diff in the working tree
**Plan:** `docs/superpowers/plans/2026-10-23-bush-review-remediation.md`
**Spec:** `docs/superpowers/specs/2026-10-22-bush-chapter-design.md` (canopy rule amended)

## Environment

| Item | Value |
|---|---|
| Machine | Apple M2, macOS |
| Browser | Google Chrome, headless (`--headless=new`), ANGLE Metal renderer |
| Viewport | 1280 × 800, device scale 1 |
| Server | `node tools/serve.mjs 8941` (isolated port; the user's `8940` origin and saves were not touched) |
| Seeds | 7 (default), 177 (lowest canopy bottom near home) |
| Storage | Isolated Chrome profile per run; `localStorage.clear()` before each cassette |
| Audio | Chrome muted at the process level; no human listening |

Screenshots live in `docs/reviews/bush-remediation/`.

## Test results

| Command | Result |
|---|---|
| `node --test tests/speech.test.js tests/bush-occluders.test.js tests/hazards.test.js tests/save.test.js tests/bush-rewards.test.js tests/camera.test.js` | **43 pass, 0 fail** |
| `npm test` | **108 pass, 0 fail** (review baseline was 93) |

New/changed test files: `tests/bush-rewards.test.js` (new), `tests/camera.test.js` (new), plus additions to `tests/speech.test.js`, `tests/bush-occluders.test.js`, `tests/hazards.test.js`, `tests/save.test.js`.

Every new test watched fail first; failure messages are recorded in the execution ledger (`.superpowers/sdd/2026-10-23-bush-review-remediation/progress.md`, local scratch).

## Browser checks

All checks below ran in the isolated origin at port 8941. "Seeded" means localStorage was written directly; "debug jump" means `__bgJump`; "teleport" means `__bgTeleport` plus a ground read. Those are setup shortcuts, not played flights, and are labelled per row.

| ID | Check | Setup | Result |
|---|---|---|---|
| unlock/fresh-label | With no completion flags, the chapter button reads `🔒 The Bush` | fresh profile, `?chapter=bush` | **pass** |
| unlock/fresh-clickable | The locked button is not disabled | fresh profile | **pass** |
| unlock/direct-url | `?chapter=bush` loads the chapter without unlocks | fresh profile | **pass** |
| unlock/seeded-flags | With spring/autumn/winter `done:true`, the label loses `🔒` | **seeded**, not naturally completed | **pass** |
| mission1/played | Mission 1 completed through real flights and landings (no jumps, no teleports) | clicked Start → Fly!, flew and drank at all three flowers, returned home | **pass** (missionIndex 0 → 1; gifts `feast`, `leafroof`) |
| mission1/reward-card | Light-shafts reward card text | after real landing | **pass** |
| mission1/next-card | Wasp mission card follows | — | **pass** |
| mission2..mission5/reward | Each later mission reaches its reward card | **teleport play** with `__bgJump` (recorded shortcut) | **pass** (dew beads, pollen, lookout, flock) |
| end/title+note | Final screen shows `🌿 A world inside a bush` and the end note | after mission 5 | **pass** |
| end/next-label | Final button reads `Play spring again` | after mission 5 | **pass** |
| wasp/appears | A pass-mode wasp commits on leg 1 | jump to mission 2, real landing on flower 1, then held away from the target | **pass** |
| wasp/urgent-priority | The wasp line is urgent, not a held hint | narration enabled | **pass** (`current: "intro:bush"`, `queue: ["wasp", "card:bush:1", …]`) |
| marker/4.19-safe | `onLeaf` true at 4.19 m from the leaf centre | live encounter | **pass** |
| marker/4.21-unsafe | `onLeaf` false at 4.21 m | live encounter | **pass** |
| marker/visual | The ring is visibly on the ground, centred on the leaf, matching the 4.2 m bound | glow forced on via `setLeafGlow`, hero parked 2.5 m inside it, simulation frozen for the shot | **pass** — `task7-hide-marker.png`; live values `scale 1`, `opacity 0.69`, `outerWorld 4.2`, `innerWorld 3.57` |
| wasp/fold | Holding Space folds her | live encounter | **pass** |
| wasp/hidden-outcome | Hiding resolves the encounter and records `hide-leaf` | live encounter, held Space | **pass** |
| wasp/leafroof-window | Hide window grows from 4 s to 8 s after `leafroof` | encounter state read across runs | **pass** — the fresh-boot encounter reported `window: 4`; an earlier run in the same session, after mission 1 had granted `leafroof`, reported `window: 8` |
| save/continue | Continue restores missionIndex, gifts, discoveries, layers | seeded unfinished save | **pass** |
| save/finished-offers-start | A `done` save offers Start, not Continue | seeded finished save | **pass** |
| save/impossible-index | `missionIndex: 999` offers Start (falls back safely) | seeded impossible save | **pass** |
| audio/started | Web Audio graph is running, track `bush` | Start clicked | **pass** (graph only) |
| audio/ambience-api | `setAmbience` exists and is called for the bush | — | **pass** (graph only) |
| audio/mute | Mute drives the master gain to ~0 | pause menu | **pass** (0.7 → 0.0002, ramped) |
| audio/pause-resume | Pause menu closes on Resume | pause menu | **pass** |
| console/clean | No page exceptions or console errors across the whole run | all cassettes | **pass** (0 entries) |

### Blocked / not claimed as passed

| Check | Status | Why |
|---|---|---|
| audio/audibility | **blocked** | No human listened. Only Web Audio graph values were inspected; Chrome ran muted. Ambience, ducking and mix quality are unproven to the ear. |
| Winter end screen and its Next → Bush label | **blocked** | Reaching the winter end screen requires the kite-chase mission; that was outside this automation. `src/chapters/winter.js` carries `endNote`, and `ui.showEnd` renders `chapter.endNote` — the same code path was verified on the Bush end screen — but the winter screen itself was not reached. |
| Autumn/Winter chase camera vs the old 8 m / 3.5 m | **partial** | `tests/camera.test.js` pins the exact values, but no kite chase was triggered in the browser to compare visually. |
| Pollen animation by eye | **partial** | `tests/bush-rewards.test.js` proves all 40 points rise and wrap; the browser screenshot caught the reward card, not the particle motion. |
| Device/mobile frame cost | **not measured** | Desktop headless only; no mobile inference. |

## Canopy obstruction evidence (finding R4)

18 sampled views (seeds 7 and 177; the five flower heights; home climb at 1.5, 3.0, 4.5 and 6.0 m). For each view: is the camera inside a canopy sphere, is the hero inside one, and does the camera→hero segment cross one.

- **No reproducible obstruction.** The only flagged sample was seed 7 at the 6 m ceiling, and it is a **false positive**: the camera was 5.04 m from a sphere centre of radius 5.14 m (10 cm inside the boundary). Canopy uses front-side-only `MeshToonMaterial`, so a camera inside a sphere sees no surface from it at all, and the screenshot shows the hero fully readable with no canopy between camera and hero.
- No sample had the camera outside a sphere with that sphere between camera and hero. Seed 177 (lowest canopy bottom near home, 2.55 m) produced no flagged view either.

**Decision:** not reproduced, so per the plan's fallback the spec's canopy exclusion is **retained**. A first attempt that added canopy meshes to the fade list was reverted; canopy stays out of `fadeOccluders`, and there is no `userData.baseOpacity` mechanism. The spec now records the sampled views rather than an exception. The geometry bounds from the handover (2,799 of 7,000 spheres with bottoms below 6 m over seeds 1–1000) are overlap potential, not observed obstruction.

## Fade cost (finding R8)

300 frames per cassette, same viewport/device/browser/shadows. Canopy is not an occluder.

| Cassette | Occluders | fade p50 | fade p95 | fade max | frame p50 | frame p95 |
|---|---|---|---|---|---|---|
| Bush — static, home at 3 m (simulation frozen) | 74 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.7 ms |
| Bush — live autopilot to first flower | 74 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.7 ms |
| Spring — static, home at 3 m | 50 | 0.1 ms | 0.2 ms | 0.3 ms | 16.7 ms | 16.7 ms |
| Spring — live autopilot to first flower | 50 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.8 ms |

Bush carries 24 more occluders than Spring (near-field macro props and tree tufts). The measured containment/raycast cost is well under one frame at 60 Hz, so the cached-bounds optimization is **deferred**, not claimed as needed. Frame times are vsync-capped at 16.7 ms and cannot show headroom.

## Fade cost (finding R8)

300 frames per cassette, same viewport/device/browser/shadows.

| Cassette | Occluders | fade p50 | fade p95 | fade max | frame p50 | frame p95 |
|---|---|---|---|---|---|---|
| Bush — static, home at 3 m (simulation frozen) | 81 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.7 ms |
| Bush — live autopilot to first flower | 81 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.7 ms |
| Spring — static, home at 3 m | 50 | 0.1 ms | 0.2 ms | 0.3 ms | 16.7 ms | 16.7 ms |
| Spring — live autopilot to first flower | 50 | 0.1 ms | 0.2 ms | 0.2 ms | 16.7 ms | 16.7 ms |

Bush carries 31 more occluders than Spring (canopy added). The measured containment/raycast cost is well under one frame at 60 Hz, so the cached-bounds optimization is **deferred**, not claimed as needed. Frame times are vsync-capped at 16.7 ms and cannot show headroom.

## Finding status

| ID | Status |
|---|---|
| R1 wasp narration priority | **fixed + verified** (unit + browser) |
| R2 hide marker vs 4.2 m predicate | **fixed + verified** (unit geometry, browser boundary) |
| R3 missing browser validation | **addressed** (this record + screenshots); winter/audio limits above |
| R4 canopy obstruction | **not reproduced** in 18 sampled views; false-positive sample explained; exclusion retained, attempted fade change reverted |
| R5 pollen vertex animation | **fixed + unit-verified**; motion not inspected by eye |
| R6 invalid save progress | **fixed + verified** (unit + browser invalid index) |
| R7 chase camera drift | **fixed + unit-verified**; browser chase comparison blocked |
| R8 fade cost | **measured**, optimization deferred with numbers |

## Accounting corrections to the earlier author report

- The feature commit added **29** voice clips, not 25 (145 keys / 145 `.m4a` in the catalogue).
- The debug hooks at the reviewed commit were **four** (`__bgScene`, `__bgCamera`, `__bgKeys`, `__bgHide`); this remediation adds a fifth — `__bgGarden` — solely to measure `fadeOccluders`, recorded as a ruling.
- The `dew`/`feast` unit cases in `tests/missions.test.js` use **Spring** data; they prove the shared drain/fill rule, not Bush progression. Bush progression is covered only by the browser play above.
- The earlier "not ready to sign off" verdict was a recommendation; no release gate was exercised.

## Changes made in this remediation

| File | Change |
|---|---|
| `src/speech.js` | `wasp` and `oof-wasp` mapped to urgent (tier 0) |
| `src/garden.js` | Hide marker built from `chapter.hideRadius` (inner 0.85 r, outer r) with an opacity pulse when an explicit radius exists; `fadeOccluders` restores each mesh's own base opacity |
| `src/bush.js` | Pollen loop iterates vertices 0…count-1 against `props.sparkles[i].y` (canopy remains a non-occluder) |
| `src/save.js` | `normalizeSave(raw, missionCount)` rejects impossible indexes and invalid ranges; filters/repairs entry shapes; pantry floored |
| `src/main.js` | Load passes `chapter.missions.length` and assigns mission fields only; camera via `cameraView`; `__bgGarden` debug hook |
| `src/camera.js` | New pure `cameraView(camera, mode)` with exact legacy ratios |
| `tests/*` | New and extended cases listed above |
| `docs/superpowers/specs/2026-10-22-bush-chapter-design.md` | Canopy exclusion retained; sampled views recorded so the next review does not re-litigate it |

No commit or push was made. `.gitignore` keeps the user's `.codex-review/` line.
