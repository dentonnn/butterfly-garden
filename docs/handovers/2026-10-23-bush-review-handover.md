# Bush Chapter Review — Handover

**Written:** 2026-10-23, following the review of the author's 11:19 HKT report.

**Status:** Review and remediation planning complete. No application code or tests were changed. Remediation execution has not been requested.

## Start Here

1. Work in `/Users/dentonsmacbookair/butterfly-garden`.
2. Read `docs/superpowers/plans/2026-10-23-bush-review-remediation.md` and the Bush spec at `docs/superpowers/specs/2026-10-22-bush-chapter-design.md`.
3. Compare the live checkout with the reviewed revision before applying fixes. The reference comparison is `git diff fca4a13e48a35853dcde8defb609a0f2441c7ce2..307974b9586c2f97ab59ced2e625bdbe8540f069`.
4. Treat `.codex-review/report-20261023-111948.md` as the author's account, not independent proof. This directory is locally ignored, so another checkout may not contain it; the actionable findings are reproduced below.

## Repository and Authority

- Reviewed HEAD: `307974b9586c2f97ab59ced2e625bdbe8540f069` on `main`, matching the locally recorded `origin/main` ref at review time. No fetch was performed to establish remote freshness.
- Parent: `fca4a13e48a35853dcde8defb609a0f2441c7ce2`.
- At the start of this documentation task, the only tracked local modification was `.gitignore:4`, adding `.codex-review/`. Preserve it. The plan and this note are new local documents created by this task.
- This handover authorizes no implementation, commit, push, merge, deployment, or external sharing. Follow the user's next instruction for execution scope.
- Preserve working-tree changes and use named-file staging if a later instruction authorizes a commit.

## Verified Baseline

- The existing `npm test` suite ran during the review: **93 tests passed, 0 failed**. This was before any remediation; it is not evidence that the defects below are fixed.
- The current catalogue contains **145 narration keys and 145 `.m4a` files**. The feature commit added **29 clips**, not the report's 25. Matilda (Enhanced) is recorded in `voice/manifest.json`; recording order and listening quality were not established.
- A fresh scan of generated layouts for seeds 1–1000 reproduced minimums of **6 stems** and **23 near props**. A 500-seed scan found no entries at the hard-coded fallback coordinates; the fallback branches still bypass the clearance predicate if reached.
- Core chapter data, gift/reward hooks, cruise/landing/camera configuration, wasp encounter integration, and the cosmetic unlock rule are present. The wasp gets a pass before hunts.
- No browser playthrough, real WebGL smoke screenshot, audio listening check, or device performance measurement was performed by this review. The existing garden test uses a stubbed canvas context.

## Findings to Carry Forward

Line numbers below refer to reviewed HEAD and may move during remediation.

| ID | Severity / evidence | Location and consequence | Plan task |
|---|---|---|---|
| R1 | Major; confirmed scheduling defect | `src/speech.js:9–11` omits `wasp` and `oof-wasp`, so they default to teaching tier 2. `src/main.js:333,351` passes an interrupt option, but `src/voice.js:35` accepts only the ID. A warning can be delayed, replaced, or dropped instead of queued as urgent. | 1 |
| R2 | Major; confirmed cue/predicate mismatch | `src/garden.js:120` gives the Bush marker an outer radius of `1.9 * 3 = 5.7 m`, and `:348` pulses its scale. `src/chapters/bush.js:23` specifies hide radius 4.2 m; `src/hazards.js:95` tests strictly inside it. The displayed outer band is unsafe. The mismatch also exists at a smaller scale in older seasons; scope the correction to Bush. | 2 |
| R3 | Major validation gap; missing planned evidence | Original implementation plan `docs/superpowers/plans/2026-10-22-bush-chapter.md:14` explicitly requires a Bush smoke screenshot and clean console. The author report admits no browser run. Real rendering, navigation, encounter feel, and audio remain unverified. | 7 |
| R4 | Minor; geometric fact, runtime effect unobserved | `src/bush.js:46,104–107`: canopy centers are at least 9 m high, but sphere radii extend down into flight space. In seeds 1–1000, 2,799/7,000 spheres had bottoms below 6 m; the lowest was 2.55 m. Canopy is excluded from the fade list. This establishes overlap potential, not an observed blocked camera. | 6 |
| R5 | Minor; confirmed animation bug | `src/bush.js:151` uses component-style indexes with vertex-based `getY`/`setY`. Only 13 of 40 valid vertices are updated; source-height lookup is misaligned and later indexes are out of bounds. | 4 |
| R6 | Minor; confirmed invalid-save crash path | `src/save.js:7` accepts arbitrary nonnegative integer mission indexes. `src/main.js:166` dereferences `missionNow().card` even when that mission does not exist. Array contents also receive no shape validation. | 3 |
| R7 | Minor; confirmed behavior drift | `src/main.js:501–505` multiplies the default 6 m camera distance by 1.55 during kite chases: 9.3 m instead of the old 8 m. Existing Autumn/Winter behavior changed with the Bush addition. | 5 |
| R8 | Minor performance risk; unmeasured | `src/garden.js:300` computes world bounds for each non-ray-hit occluder each frame, across all chapters. The extra work is real; a material frame-rate regression has not been measured. | 6 |

The review found no new access-control issue: the lock is intentionally cosmetic, and direct URL access is a specified behavior. Do not harden it into a blocked chapter entry.

## Important Interpretation Corrections

- Urgent narration must wait for the current sentence and the scheduler gap; do not implement overlapping or sentence-cutting speech to fix R1.
- Bush encounters have a base hide window of 4 seconds, but normal progression earns `leafroof` in mission 1 and adds 4 seconds thereafter. Do not describe every played hunt as a 4-second window.
- Center height does not prove canopy geometry stays overhead. Conversely, the sampled geometry bounds do not prove a user actually saw obstruction; capture that evidence before calling it an observed visual defect.
- The report's broad claim about automatic mission-test coverage is inaccurate: `tests/missions.test.js:143–149` tests dew/feast using Spring data. Shared logic coverage is useful but does not prove Bush progression or UI wiring.
- The feature adds four debug hooks (`__bgScene`, `__bgCamera`, `__bgKeys`, `__bgHide`) at `src/main.js:533–534`, rather than the report's two.
- The previous review's “not ready to sign off” verdict is a recommendation based on these findings. No release/merge gate was exercised, and no production-readiness claim is made.

## Runtime Setup and Save Protection

The game uses native modules and needs a local server:

```sh
node tools/serve.mjs 8940
```

The server binds to `127.0.0.1`. Check port ownership before starting another process. Use a distinct port or an isolated browser profile for fixture saves; the browser's localStorage origin includes the port. Never clear the user's normal-origin progress to run the unlock checks.

Useful hooks include `__bg()`, `__bgJump(n)`, `__bgTeleport(x,y,z,heading)`, `__bgHide()`, `__bgScene()`, `__bgCamera()`, and `__bgAudio.debug()`. Debug jumps are setup shortcuts and must be identified in the validation record. There is no seed query parameter: set a per-chapter save containing the desired seed in the isolated origin, then reload.

Per-chapter storage keys are `butterfly-garden.spring`, `.autumn`, `.winter`, and `.bush`; settings use `butterfly-garden.settings`. `savedSeed()` ignores a seed on a save marked done, so do not claim a fixed completed-save seed controls the next generated run.

## Expected Handback After Authorized Execution

Return the implementation diff, focused and full-suite results, local browser screenshots and validation record, and each finding's status: fixed / verified acceptable / deferred with evidence / blocked. Keep real flight outcomes separate from seeded saves and debug jumps. Keep audio listening separate from inspecting graph state. Record any browser or device limitations instead of marking them passed.

The two immediate priorities are correcting the wasp warning/hide cue and completing the browser smoke check. The remediation plan contains the remaining bounded fixes and evidence requirements.
