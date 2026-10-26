# Bush Review Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct the Bush review defects, complete the missing browser validation, and preserve existing season behavior.

**Architecture:** Keep the existing mission, flight, and encounter systems. Correct their data boundaries and rendering cues locally; extract only the small camera calculation needed to test legacy behavior. Investigate canopy obstruction and fade cost with browser evidence before changing art or optimizing rendering.

**Tech stack:** Native ES modules, vendored Three.js r170, Web Audio, Node's built-in test runner; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-10-22-bush-chapter-design.md`

**Related:** `docs/superpowers/plans/2026-10-22-bush-chapter.md`; `docs/handovers/2026-10-23-bush-review-handover.md`.

**Baseline:** `307974b9586c2f97ab59ced2e625bdbe8540f069`, parent `fca4a13e48a35853dcde8defb609a0f2441c7ce2`. Written 2026-10-23 after the read-only review. This document schedules work; no remediation has been implemented.

## Global Constraints

- Unlock remains a soft lock: show `🔒 The Bush` until Spring, Autumn, and Winter are done; keep the button clickable and `?chapter=bush` usable.
- Preserve Bush tuning: fence 30, drain 0.014, predator cost `third`, fog 0.017, hero scale 0.85, cruise 3.4, landing radius 2.4, flora scale 2.6, leaf scale 3, camera `{dist: 5.2, height: 2.2, look: 2.6}`, shade cold disabled.
- Preserve the five flowers, gifts, mission order, reward effects, and five-friend finale.
- Preserve the existing narration rule: finish the current sentence, then use the scheduler's 0.6-second gap. Urgent means next in queue, not overlapping speech.
- Preserve the local `.gitignore` change that adds `.codex-review/`; never stage unrelated edits or reset the worktree.
- No commit, push, publication, or deployment is authorized by this planning task. Execution requires a subsequent instruction; this plan does not grant additional authority.
- Do not re-record existing voice assets or change unrelated season visuals as part of the hide-marker correction.

## Review Focus

1. A wasp appears while story narration and a teaching hint are queued: the wasp warning must be the next sentence, and the current sentence must finish. Task 1 owns the scheduler test.
2. A butterfly folds near the displayed Bush hide boundary, including during marker animation: the marker must agree with the horizontal hide predicate. Task 2 owns the geometry/predicate test and browser check.
3. Continue receives an impossible mission index or malformed discovery entry: it must not crash or silently load an invalid mission. Task 3 owns save-schema tests.
4. A player returns to an Autumn or Winter kite chase: the default camera must retain its previous distance and height. Task 5 owns pure camera tests and browser comparison.
5. The camera enters low canopy or a swaying near prop: the hero and destination must remain readable, and containment fading must still work. Tasks 6 and 7 own browser evidence and any resulting geometry/fade regression tests.

## File Map

| Responsibility | Files |
|---|---|
| Wasp narration priority | `src/speech.js`, `tests/speech.test.js` |
| Bush marker and hide-volume agreement | `src/garden.js`, `src/chapters/bush.js` (read-only tuning source), `src/hazards.js` (existing predicate), `tests/bush-occluders.test.js`, `tests/hazards.test.js` |
| Save validation | `src/save.js`, `src/main.js` load call, `tests/save.test.js` |
| Pollen point animation | `src/bush.js`, new `tests/bush-rewards.test.js` |
| Camera calculation | new `src/camera.js`, `src/main.js`, new `tests/camera.test.js` |
| Conditional canopy/fade fixes | `src/bush.js`, `src/garden.js`, existing Bush geometry tests; Bush spec if the canopy exclusion is amended |
| Runtime evidence and final reconciliation | new `docs/reviews/2026-10-23-bush-remediation-validation.md`, local screenshots under `docs/reviews/bush-remediation/` |

## Task 1: Give Wasp Lines the Existing Urgent Priority

**Severity:** Major. **Files:** `src/speech.js`, `tests/speech.test.js`.

**Interfaces:** Keep `priorityOf(id)` and `createScheduler({now, play})` unchanged. `wasp` and `oof-wasp` must return tier `0`; unknown IDs must still return tier `2`.

- [ ] Add failing assertions for both IDs. Add a queue test with an active Bush story line, a queued `goto`, a held fact, and then `wasp`: the current line continues, the fact is dropped, and the warning precedes the queued story after `GAP`.
- [ ] Run `node --test tests/speech.test.js`; confirm the new assertions fail for the missing mapping.
- [ ] Add both IDs to `TIER_BY_ID`. Do not introduce a second interruption mechanism in `voice.js`; the extra `{interrupt: true}` arguments currently passed by callers have no effect.
- [ ] Run the targeted test; confirm priority, queue ordering, and the no-overlap rule pass.

**Acceptance:** Wasp warning/outcome IDs behave like the existing `bird`/`oof` IDs. Browser verification is completed in Task 7.

## Task 2: Align the Bush Hide Marker with the 4.2 m Safe Radius

**Severity:** Major. **Files:** `src/garden.js`, `tests/bush-occluders.test.js`, `tests/hazards.test.js`.

**Interfaces:** Extend the internal `makeLeaf(l, gy = 0, sc = 1, hideRadius = null)` helper. Pass `chapter.hideRadius` from the existing leaf-builder call. Keep `onLeaf(b, leaf, radius, height)` unchanged.

- [ ] Add a failing Bush geometry test using `buildGarden`: the marker's outer world radius must equal the chapter's 4.2 m horizontal threshold and must not expand beyond it after `garden.update` at several pulse phases.
- [ ] Pin `onLeaf` behavior at 4.19 m (true), 4.21 m (false), and above `hideHeight: 2.6` (false), using relative-to-ground height. The exact ring boundary is a boundary line; the safe region is its interior.
- [ ] Run `node --test tests/bush-occluders.test.js tests/hazards.test.js`; confirm the geometry assertion fails against the current 5.7 m marker.
- [ ] When an explicit hide radius is supplied, construct the marker with inner radius `0.85 * hideRadius` and outer radius `hideRadius`, in world units. Pulse its opacity rather than its scale. Preserve the existing marker construction/animation for chapters without an explicit radius.
- [ ] Run both targeted files and inspect the Bush marker at ground level and below the leaf in Task 7.

**Acceptance:** A marker that identifies the Bush hide boundary never visually expands the safe region. Keep the 4.2 m radius and 2.6 m height; increasing difficulty tuning is not the fix. The seasonal marker discrepancy predates this chapter and is outside this task.

## Task 3: Reject Impossible Save Progress and Repair Entry Shapes

**Severity:** Minor. **Files:** `src/save.js`, `src/main.js`, `tests/save.test.js`.

**Interfaces:** Change to `normalizeSave(raw, missionCount) -> null | {missionIndex, gifts, discoveries, layers, pantry, rewards}`. `missionCount` is the selected chapter's positive integer mission count; the load call supplies `chapter.missions.length`.

- [ ] Add failing tests for index equal to the mission count and index 999 (return `null`), invalid mission count (return `null`), and the existing valid/seed-only saves.
- [ ] Add shape tests: filter non-string items from gifts/layers/rewards; discard null/malformed discoveries; retain discoveries with `kind` of `fact` or `gift` and string `id`, `title`, and `text`, plus an optional string `flowerId`. Normalize pantry to a nonnegative finite integer.
- [ ] Run `node --test tests/save.test.js`; confirm the new cases fail before implementation.
- [ ] Preserve the current fallback to mission 0 for a missing, negative, or noninteger index; reject a nonnegative integer beyond the chapter range. Preserve `null` for finished saves. Keep seed loading on its existing path.
- [ ] Update the main load call and assign only the mission-progress fields into `ms`; replay `rewards` separately so that replay metadata does not become mission state.
- [ ] Run the save tests. In the isolated browser context used by Task 7, verify an invalid index offers Start and starts mission 0 without a console exception.

**Acceptance:** Valid progress remains loadable; a seed-only save remains loadable with empty progress; malformed save content cannot make the reviewed Continue path dereference a missing mission or null discovery.

## Task 4: Animate Every Pollen Vertex Against Its Own Starting Height

**Severity:** Minor. **Files:** `src/bush.js`, new `tests/bush-rewards.test.js`.

**Interfaces:** Keep `buildBush(scene, chapter, props, palette)` and its `{update, reward}` API unchanged. Tests can locate the pollen `Points` object in the supplied scene; no new browser debug hook is needed.

- [ ] Add a failing scene-based test with known sparkle heights. After `reward('pollen')` and a small `update(dt, t)`, assert every point rises by `0.35 * dt`, all coordinates remain finite, and a point wrapping above its own start plus 1.2 m returns to that point's range.
- [ ] Run `node --test tests/bush-rewards.test.js`; confirm the current component/vertex index mix-up fails.
- [ ] Iterate `i` from 0 to `position.count - 1`; use `getY(i)`, `setY(i, ...)`, and `props.sparkles[i].y`. Preserve the existing speed, wrap distance, and opacity animation.
- [ ] Run the targeted test and inspect the earned reward in Task 7.

**Acceptance:** All 40 generated pollen points animate and wrap using their own source heights.

## Task 5: Restore Legacy Camera Values While Keeping Bush Overrides

**Severity:** Minor. **Files:** new `src/camera.js`, new `tests/camera.test.js`, `src/main.js`.

**Interfaces:** Export pure `cameraView(camera = {}, mode = 'normal') -> {dist, height, look}`, where mode is `normal`, `hidden`, or `chase`. Main retains its existing interpolation and `lookAt` behavior.

- [ ] Test default normal `{6, 2.6, 3}`, hidden `{3, 1.2, 3}`, and chase `{8, 3.5, 3}`; use approximate numeric comparisons. Test Bush normal `{5.2, 2.2, 2.6}` and partial overrides.
- [ ] Implement the helper using default base values and exact legacy ratios: hidden distance `3/6`, hidden height `1.2/2.6`, chase distance `8/6`, chase height `3.5/2.6`. Look distance remains the configured base value.
- [ ] Use the helper in main, preserving hidden-mode precedence. Run `node --test tests/camera.test.js`.
- [ ] Compare an Autumn or Winter chase against the parent commit's intended 8 m / 3.5 m settings during Task 7.

**Acceptance:** Existing chapters recover their exact old camera targets; Bush's normal camera remains as specified. Do not change flight physics to compensate for a camera difference.

## Task 6: Measure Canopy Obstruction and Fade Cost; Apply Only Supported Fixes

**Severity:** Minor risks; visible impact and device cost are not yet measured. **Files:** `src/bush.js`, `src/garden.js`, Bush geometry tests, validation record.

**Interfaces:** Preserve `garden.fadeOccluders(from, to)`, per-mesh fade opacity 0.22, and outline hide/restore. Preserve `buildBush`'s reward and update APIs.

- [ ] Capture the current view at seed 7 plus a seed with a low canopy bottom, at flower heights, normal cruise, and manual climb. Record actual camera/hero obstruction; center height alone does not prove clearance. `LIMITS.ceiling` is 6 m and `maxY` is 8 m relative to terrain, before camera height is added.
- [ ] If canopy blocks the hero/path, first test adding only obstructing canopy meshes to the existing fade list, with their outlines hidden on a hit and original opacity 0.94 restored when clear. Add a regression test for their fade/restore behavior. This would explicitly amend the spec's canopy exclusion: update that rule with the narrow exception and reference the reproduced obstruction in the validation record. Keep the canopy's size and placement unless this fails the visual check; any art-layout alternative must be recorded with its reason. If no obstruction is reproduced, retain the exclusion and record the sampled views.
- [ ] Measure `fadeOccluders` separately for Spring and Bush after warm-up, with the same viewport, camera path, shadows, device, and browser. Record p50/p95 call time over at least 300 frames and total frame-time observations; do not infer a mobile result from a desktop run.
- [ ] If containment work measurably dominates, replace repeated geometry/subtree traversal with cached local bounds transformed by each mesh's current world matrix. Account for sway, outlines, and the original opacity of any newly included canopy. Re-run the buried-camera and outline tests before comparing timings.
- [ ] If the measured cost is small, record the result and defer optimization. Avoid claiming a demonstrated frame-rate regression from the static loop alone.

**Acceptance:** No reproducible hero/path obstruction remains in the sampled views. Fade behavior remains correct for a ray hit and a camera inside geometry. Any optimization has before/after measurements; otherwise its deferral is explicit.

## Task 7: Complete Browser Validation and Reconcile the Evidence

**Severity:** Major validation gap. **Files:** new `docs/reviews/2026-10-23-bush-remediation-validation.md`; local screenshots in `docs/reviews/bush-remediation/`; tests/README only where evidence requires a correction.

- [ ] Run the targeted tests from Tasks 1–5, then `npm test` once. Record the final count; it should exceed the 93-test review baseline after new cases are added.
- [ ] Check for an existing server on port 8940. Reuse it only if it serves this checkout; otherwise use an available local port with `node tools/serve.mjs <port>`.
- [ ] Use an isolated browser profile or a distinct localhost port so tests do not overwrite the user's chapter saves. Record the port and seed. The existing server does not accept a seed URL parameter; seed the per-chapter localStorage entry before reloading.
- [ ] With no completion flags, verify the Bush label is locked but clickable and direct `?chapter=bush` works. Then seed the three completion flags and reload; verify the label unlocks. Distinguish this seeded UI check from naturally completing all seasons.
- [ ] Verify Winter's end-screen note and Next navigation to Bush, then Bush's final reward, five friends, end screen, and Play spring again. Debug jumps are allowed to set up cases, but record every shortcut; at least one complete Bush mission and one wasp pass/hunt must be played through the real flight/landing path.
- [ ] Verify wasp visibility, buzz, warning queue order, safe marker boundaries, folding, success/cost outcomes, leafroof extension, all five gifts, all reward visuals, and reward replay after Continue from an unfinished save. A finished save intentionally offers a fresh run, not Continue. Normal progression grants leafroof in mission 1, so later base-4-second encounters normally have an 8-second window.
- [ ] Verify ambience, music ducking, mute/unmute, volume, and pause/resume; check missing-clip requests and console errors. A clean console alone does not establish that audio is audible—record whether a human listened or whether only graph/media state was inspected.
- [ ] Capture Bush start, hide encounter, canopy view, earned pollen/lookout, and finale screenshots. Record device/browser, viewport, seed, commit/worktree state, test output, console observations, timing measurements, save cases, and remaining limitations in the validation record.
- [ ] Correct summary accounting in the new validation record: the original feature commit added 29 clips, not 25; four debug hooks, not two; the dew/feast unit cases use Spring data rather than exercising Bush progression. Keep the original author's report as historical input.

**Acceptance:** The validation record contains explicit pass/fail/blocked outcomes with supporting local evidence. Do not mark blocked browser/audio checks as passed. No commit/push follows automatically.

## Completion Checklist

- [ ] Tasks 1–5 pass their focused tests and the complete suite.
- [ ] Task 6 risks are resolved by a supported change or a documented measurement/visual decision.
- [ ] Task 7 browser checks have evidence and accurately identify any setup shortcuts.
- [ ] Diff contains only intended fixes, tests, and review documents; `.gitignore` remains the user's existing edit.
- [ ] Final handback states what changed, what was observed in a real browser, what remains unverified, and any remaining findings. Commit and publishing gates remain explicit.
