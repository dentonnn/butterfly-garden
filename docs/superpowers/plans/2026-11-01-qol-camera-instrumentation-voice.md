# QoL Phase (Camera, Instrumentation, Voice) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop foliage from hiding the butterfly, record local friction data for the next polish round, and replace the mechanical narrator with short rewritten lines recorded through an open-source neural voice.

**Architecture:** Two pure modules carry the new logic — `src/camera.js` gains a boom-clamp function, `src/stats.js` is new and takes injected `now`/`storage`. `src/garden.js` widens its occluder set and improves fade detection; `src/main.js` wires the boom clamp with hysteresis and feeds stats. Voice is a build-time change: shorter strings in the narration catalogue and chapter data, plus a new Kokoro build script writing the existing clip contract.

**Tech Stack:** Native ES modules, vendored Three.js r170, Node's built-in test runner, Python 3.11 + `uv` + `kokoro-onnx` (build-time only), `afconvert` for m4a.

**Spec:** `docs/superpowers/specs/2026-11-01-qol-camera-instrumentation-voice-design.md`

## Global Constraints

- No new runtime dependencies; the game still runs from `./serve.sh` with no build.
- Existing chapter camera values and legacy ratios are unchanged when unobstructed.
- Fade opacity becomes 0.12 (was 0.22); faded outlines stay hidden.
- Nothing leaves the machine; stats are local-only and the toggle defaults to On.
- Narration stays one sentence at a time with the scheduler's 0.6 s gap.
- Spoken lines: 3–7 words for system/goto, ≤ 12 words for cards and facts.
- `npm test` must stay green; every new behaviour gets a test that failed first.

## Review Focus

1. A tree canopy between camera and butterfly: the camera must shorten smoothly, never end up below the 1.6 m floor, and must not pump in and out frame to frame.
2. The meadow migration: hedge blobs hidden by `setFenceRadius` must not be treated as blockers.
3. Helper-wings hands-off play: it is not a stall and must not dominate the stats report.
4. A reload mid-sitting (Restart, Shuffle, chapter switch): stats must not double-count play time or lose the aggregate.
5. A chapter whose story text changed while its clips were recorded earlier: the manifest hash must force a re-record, never serve a stale clip.

---

### Task 1: Pure boom-clamp maths

**Files:**
- Modify: `src/camera.js`
- Test: `tests/camera.test.js`

**Interfaces:**
- Produces: `boomFactor(desiredLength, hitDistance, { floor = 1.6, margin = 0.6, minFactor = 0 } = {}) -> number` returning a factor in `[minFactor, 1]`; `Infinity` hit returns 1.

- [ ] **Step 1: Write the failing tests** — add to `tests/camera.test.js`: unobstructed returns 1; blocked at 4 m with desired 6 m returns `(4 - 0.6) / 6`; a hit at 1 m clamps to the 1.6 m floor factor `1.6 / 6`; a `minFactor` of 0.75 never returns less; `hitDistance = Infinity` returns 1.
- [ ] **Step 2: Run `node --test tests/camera.test.js`** and confirm the new tests fail with "boomFactor is not a function".
- [ ] **Step 3: Implement `boomFactor`** in `src/camera.js` as a pure function; clamp with `Math.max(minFactor, Math.min(1, (hit - margin) / desired, 1))` and floor by `floor / desired`.
- [ ] **Step 4: Run the test file** — all pass.
- [ ] **Step 5: Commit** `feat(camera): pure boom-clamp factor`.

### Task 2: Occluder set and fade detection

**Files:**
- Modify: `src/garden.js` (hedge build ~line 194, `fadeable`, `fadeOccluders` ~line 298)
- Test: `tests/bush-occluders.test.js`, new `tests/garden-fade.test.js`

**Interfaces:**
- Produces: `garden.occlusionDistance(from, to) -> number` (world-space distance to the nearest visible occluder along the segment, `Infinity` if clear); `garden.fadeOccluders(from, to)` unchanged signature but samples three rays and fades to 0.12.

- [ ] **Step 1: Write failing tests** — a new `tests/garden-fade.test.js` using the existing fake-2d stub pattern: (a) hedge blobs are in `garden.occluders` and each has its own material instance; (b) `occlusionDistance` across a known tree position returns a finite distance close to the geometry; (c) `occlusionDistance` ignores a mesh whose `visible` is false; (d) fading a leaf sets opacity 0.12 and hides its outline; (e) a point offset 0.4 m from the butterfly centre behind a canopy still fades it (multi-sample).
- [ ] **Step 2: Run the new test file** and confirm failures.
- [ ] **Step 3: Implement** — give each hedge blob a cloned material and push each into `occluders`; add `occlusionDistance` using the existing raycaster against visible occluders (skip `!o.visible` and ancestors with `visible === false`); in `fadeOccluders` cast three parallel rays (centre plus ±0.5 m perpendicular offsets from the view direction) and set opacity `0.12` on any hit or contained mesh.
- [ ] **Step 4: Update the existing 0.22 expectations** in `tests/bush-occluders.test.js` to 0.12.
- [ ] **Step 5: Run `node --test tests/bush-occluders.test.js tests/garden-fade.test.js`** — pass.
- [ ] **Step 6: Commit** `feat(camera): wider occluder set and multi-sample fade`.

### Task 3: Boom clamp wiring with hysteresis

**Files:**
- Modify: `src/main.js` (state ~line 82, `animate` camera block ~line 503)
- Test: `tests/camera.test.js` (pure helper only)

**Interfaces:**
- Consumes: `boomFactor`, `garden.occlusionDistance`, `cameraView`.
- Produces: `clampBoom(current, desired, hit, mode)` in `src/camera.js`? No — hysteresis state lives in `main.js`; pure part is `modeFloor(mode) -> number` in `src/camera.js` (normal/hidden 1.6, chase `0.75 * dist`).

- [ ] **Step 1: Write failing test** for `modeFloor` in `tests/camera.test.js`: normal 1.6, hidden 1.6, chase `0.75 * 8 = 6`.
- [ ] **Step 2: Run it, confirm failure.**
- [ ] **Step 3: Implement `modeFloor`** in `src/camera.js`.
- [ ] **Step 4: Wire in `animate`** — desired offset including height; ray from butterfly to desired; `f = boomFactor(len, hit, { floor: modeFloor(mode), minFactor: floor / len })`; scale `dist`, `height`, `look` by `f`; hysteresis object holds `f` and releases only when the new factor would be `≥ f + 0.2`; pull-in lerp factor 12, release 3.5.
- [ ] **Step 5: Run `npm test`** — green.
- [ ] **Step 6: Commit** `feat(camera): shorten boom when foliage blocks the view`.

### Task 4: Stats module

**Files:**
- Create: `src/stats.js`
- Create: `tests/stats.test.js`

**Interfaces:**
- Produces: `createStats({ chapter, seed, now, storage, enabled = true })` returning `{ enabled, setEnabled, cameraBlocked(seconds), restart(cause, missionIndex), land(kind, seconds), stall(missionIndex, targetId), mission(count), gift(id), session(), report(), save(), load() }`; `summary(store) -> string` exported for tests.

- [ ] **Step 1: Write failing tests** — time-to-land accumulates; restarts bucket by cause; stalls count only when `stall()` is called; `report()` includes chapter and totals and stays under 200 events; `setEnabled(false)` clears the store; two `createStats` instances sharing a fake storage see the aggregate; `save()` is not called more than once per 15 s of fake time.
- [ ] **Step 2: Run, confirm failure.**
- [ ] **Step 3: Implement `src/stats.js`** — aggregate per chapter in `butterfly-garden.stats`, sessions array capped at 20, events capped at 200, `summary()` returns a plain-text report; guard every storage call in try/catch.
- [ ] **Step 4: Run the test file** — pass.
- [ ] **Step 5: Commit** `feat(stats): local friction recorder`.

### Task 5: Stats wiring, stall tracking, pause toggle, copy report

**Files:**
- Modify: `src/main.js` (imports, simulate/landing/predator handlers, UI callbacks, debug hook)
- Modify: `src/ui.js` (pause row: Learning data On/Off + Copy report)
- Test: `tests/stats.test.js` (progress-based stall tracker extracted as pure helper)

**Interfaces:**
- Consumes: `createStats`, `summary`.
- Produces: pure `makeStallTracker({ now })` in `src/stats.js` with `update({ time, distance, speed, flying }) -> boolean`; window hooks `__bgStats()`.

- [ ] **Step 1: Write failing test** for `makeStallTracker`: no stall while distance decreases ≥ 0.5 m per 8 s; stall when distance is flat for 8 s; clock resets when `flying` is false.
- [ ] **Step 2: Run, confirm failure.**
- [ ] **Step 3: Implement tracker** in `src/stats.js`.
- [ ] **Step 4: Wire `main.js`** — create stats at boot; count camera-blocked seconds from the boom factor; `restart()` on caught/nightfall/web/restart-chapter; `land()` with time since `flightStart`; `stall()` from the tracker each frame; `mission()` on completion; `save()` on the 15 s interval and `pagehide`; `window.__bgStats = () => stats`; toggle callback persists `settings.learning` and clears when off; Copy report uses `navigator.clipboard.writeText(stats.report())` with a toast fallback.
- [ ] **Step 5: Wire `ui.js`** — add the row and button in the pause menu, callbacks optional with defaults so existing callers keep working.
- [ ] **Step 6: Run `npm test`** — green.
- [ ] **Step 7: Commit** `feat(stats): wire local recorder, toggle and copy report`.

### Task 6: Rewrite every spoken line

**Files:**
- Modify: `src/narration.js`
- Modify: `src/chapters/spring.js`, `autumn.js`, `winter.js`, `bush.js` (card, fact, gift.desc only)
- Modify: `src/main.js` (nightfall card, caught/oof toasts only)
- Test: new `tests/narration-length.test.js`

**Interfaces:**
- Produces: same exported `LINES` shape and ids; text only changed.

- [ ] **Step 1: Write the failing length test** — for every `{ id, text }` in `LINES`: `id` starting `card:`/`fact:`/`reward:` ≤ 12 words; all others ≤ 8 words; no line ends with "?" when longer than 5 words; every text non-empty and unique per id.
- [ ] **Step 2: Run it and record how many lines currently fail.**
- [ ] **Step 3: Rewrite** `narration.js` INTRO/END/GOTO/SYSTEM and the chapter card/fact/gift text to the rules; keep every id and every instruction's meaning; keep flower names.
- [ ] **Step 4: Shorten** the nightfall card and caught/oof toasts in `main.js`.
- [ ] **Step 5: Run `npm test`** — length test and all others pass.
- [ ] **Step 6: Commit** `feat(voice): rewrite lines short and simple for a three-year-old`.

### Task 7: Kokoro recording pipeline

**Files:**
- Create: `tools/build-voice-kokoro.py`
- Create: `tools/export-lines.mjs` (writes `voice/lines.json` from `LINES`, already emitted by the mjs builder — extract to a shared one-liner)
- Modify: `README.md` (voice section)
- Test: `tests/voice-clips.test.js`

**Interfaces:**
- Consumes: `voice/lines.json` `{ id: text }`; writes `voice/<id>.m4a` and `voice/manifest.json` `{ voice, rate, lines: { id: sha1 } }` — the contract `src/voice.js` already reads.

- [ ] **Step 1: Confirm network + uv** — `uv run --with kokoro-onnx --with soundfile python -c "import kokoro_onnx; print('ok')"`.
- [ ] **Step 2: Write failing test** — every id in `voice/lines.json` has a clip file and a manifest hash equal to `sha1(text)`; `manifest.voice` is non-empty; total clip count equals catalogue count.
- [ ] **Step 3: Implement the Python builder** — download the ONNX model + voices into `voice/.kokoro/` on first run (`--models-dir`), voice `af_heart`, speed 0.95, skip unchanged via manifest, write wav then `afconvert -f m4af -d aac -b 48000` to m4a, delete orphans.
- [ ] **Step 4: Run the builder** — all clips generated; inspect one duration is 0.5–6 s.
- [ ] **Step 5: Run `npm test`** — voice-clips test passes.
- [ ] **Step 6: Commit** `feat(voice): Kokoro recording pipeline and regenerated clips`.

### Task 8: Docs, smoke evidence, handover

**Files:**
- Modify: `README.md` (camera, stats, voice commands)
- Create: `docs/reviews/2026-11-01-qol-validation.md`
- Create: `docs/handovers/2026-11-01-qol-handover.md`

- [ ] **Step 1: Browser smoke** — headless Chrome on an isolated port; seed a save; teleport behind a tree via `__bgTeleport`; read `__bgCamera()` and `__bgGarden()` before/after; assert distance shortened and a faded occluder's opacity is 0.12; screenshot.
- [ ] **Step 2: Stats smoke** — fly, force a caught event, read `__bgStats().report()`, reload, confirm the aggregate persisted and sessions grew by one.
- [ ] **Step 3: Update README** with the two new pause toggles and the Kokoro command; keep `build-voice.mjs` documented as fallback.
- [ ] **Step 4: Write the validation record** with commands, results, limits (no human listening; headless audio muted).
- [ ] **Step 5: Write the handover** — what shipped, what needs the author (observation session to rank top-3 polish, story doc answers, voice taste check), and the exact next commands.
- [ ] **Step 6: Full `npm test` + commit** `docs: QoL validation and handover`.
