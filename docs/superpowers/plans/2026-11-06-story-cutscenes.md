# Story Cutscenes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the game a story a three-year-old can follow: in-engine cutscenes before each chapter and at the end, story-beat mission cards made front and centre, and Butter named throughout.

**Architecture:** Scene data lives in a new `src/story.js`; a pure player and a pure camera path live in `src/cutscene.js`; `src/main.js` wires them to the real garden, voice and UI. Narration is generated from the same scene data, so the recorder and the game cannot disagree. No simulation, mission or hazard rules change.

**Tech Stack:** Native ES modules, vendored Three.js r170, Node test runner, Kokoro (already installed for the voice build).

**Spec:** `docs/superpowers/specs/2026-11-01-story-cutscenes-design.md` (decisions section is binding: Butter, meadow-then-home, wasp = cross guardian with a hook and no mechanical change, egg-hatch finale, ≤20 s auto-advancing skippable scenes, front-and-centre cards).

## Global Constraints

- No changes to flight, missions, hazards, fuel, predators or chapter numbers.
- The wasp keeps its current trigger; only narration changes. The territorial trigger is the recorded hook, not this phase.
- Every cutscene ≤ 20 s, advances on its own, skips on Enter or Space only.
- Spoken lines: cutscene lines ≤ 10 words; card/fact/reward ≤ 12; system/goto ≤ 8.
- All existing 145 tests keep passing; new behaviour gets new tests.
- Voice clips are re-recorded only for changed lines; the manifest hash drives it.

## Review Focus

1. A child mashing arrows during a cutscene must not skip it; only Enter/Space ends it.
2. A cutscene that is skipped at beat 1 must still clear its camera, caption and stage state and show the mission card next.
3. Replaying the story from the pause menu mid-flight must not lose the mission state or the tank.
4. Continuing a save (no fresh mission 0) must not replay the opening scene on every Start.
5. A chapter without a scene entry must boot normally.

---

### Task 1: Scene data, camera path, player

**Files:** Create `src/story.js`, `src/cutscene.js`; create `tests/story.test.js`.

**Interfaces:**
- Produces: `SCENES` keyed by `intro|spring-open|autumn-open|winter-open|bush-open|finale`, each `{ id, anchor, radius: [from, to], height: [from, to], angle, sweep, beats: [{ text, seconds, stage }] }`; `sceneDuration(scene)`; `cameraAt(scene, anchorPoint, t)`; `createPlayer(scene, { onBeat, onEnd })` with `tick(dt)`, `skip()`, `get done`.

- [ ] **Step 1: failing tests** — duration is the sum of beat seconds and ≤20; `cameraAt` returns a point at `radius[0]` at t=0 and `radius[1]` at the end, always looking at the anchor; `createPlayer` fires each beat exactly once in order and `onEnd` once; `skip()` ends immediately and only once.
- [ ] **Step 2: run and watch them fail** (`node --test tests/story.test.js`).
- [ ] **Step 3: implement** the three exports.
- [ ] **Step 4: run the test file** — pass.
- [ ] **Step 5: commit** `feat(story): scene data, camera path and player`.

### Task 2: Narration from scenes, Butter in the intros

**Files:** Modify `src/narration.js`, `tests/narration-length.test.js`, `tests/voice-clips.test.js`.

**Interfaces:** Produces line ids `scene:<sceneId>:<i>` for every beat; `intro:*`/`end:*` mention Butter.

- [ ] **Step 1: failing test** — every scene beat has a line id and clip; length limits include cutscene lines (≤10).
- [ ] **Step 2: run, confirm failure.**
- [ ] **Step 3: implement** — import `SCENES`, push `scene:` lines, rewrite INTRO/END for Butter.
- [ ] **Step 4: `node tools/export-lines.mjs`, run the Kokoro builder, run tests.**
- [ ] **Step 5: commit** `feat(voice): Butter and the story lines`.

### Task 3: Story stage hooks in the garden

**Files:** Modify `src/garden.js`; create `tests/story-stage.test.js`.

**Interfaces:** Produces `garden.storyStage(name, on)` for `buds`, `leaves`, `frost`, `hatch`, `none`; returns nothing, never throws on unknown names.

- [ ] **Step 1: failing test** — `buds` off hides flower heads and shows buds; on reverses it; `frost` turns snow on and empties the pantry; `hatch` shows the egg and a friend; an unknown name is a no-op.
- [ ] **Step 2: run, confirm failure.**
- [ ] **Step 3: implement** using existing `setOpen`, `setSnow`, `setPantry`, `applyReward`.
- [ ] **Step 4: run the test file** — pass.
- [ ] **Step 5: commit** `feat(story): garden stage hooks`.

### Task 4: Front-and-centre cards, captions, replay control

**Files:** Modify `src/ui.js`, `index.html`, `tests/ui-cards.test.js` (DOM stub).

**Interfaces:** `ui.showCard(text, button, { glyph, colour, big })`; `ui.showStory(text)`, `ui.hideStory()`; pause menu gains `Watch story again` calling `onReplayStory`.

- [ ] **Step 1: failing DOM tests** — a big card renders the glyph and accent colour; story caption shows and hides; the pause menu has the replay button and calls its callback.
- [ ] **Step 2: run, confirm failure.**
- [ ] **Step 3: implement** — markup, CSS (wide glass panel, big glyph, 22 px line), caption bar with skip hint.
- [ ] **Step 4: run the test file** — pass.
- [ ] **Step 5: commit** `feat(ui): story cards, captions and replay`.

### Task 5: Wiring the cutscenes into the game

**Files:** Modify `src/main.js`; test `tests/story.test.js` (wiring helpers only).

**Interfaces:** Consumes everything above.

- [ ] **Step 1: failing test** for `shouldPlayOpen(scene, save)` pure helper (new game yes, continued save no, missing scene no, replay yes).
- [ ] **Step 2: run, confirm failure.**
- [ ] **Step 3: implement** — cutscene state in `main.js`: start on boot for `intro`, on a fresh Start for the chapter scene, after the bush chapter for `finale`; camera override in `animate` via `cameraAt` while active; `storyStage` on beat change; caption + skip on Enter/Space in the keydown handler (captured before the card-button path); restore state on end; pause-menu replay.
- [ ] **Step 4: `npm test`** — pass.
- [ ] **Step 5: commit** `feat(story): play cutscenes at the right moments`.

### Task 6: Dress the mission cards

**Files:** Modify `src/chapters/spring.js`, `autumn.js`, `winter.js`, `bush.js`; extend `tests/chapters.test.js` or narration-length tests.

- [ ] **Step 1: failing test** — every mission card names a story event and stays ≤ 12 words (covered by the narration test once text changes).
- [ ] **Step 2: rewrite** each chapter's mission cards per the spec table (same flowers, rules, numbers).
- [ ] **Step 3: export lines, re-record changed clips, run tests.**
- [ ] **Step 4: commit** `feat(story): dress the mission cards`.

### Task 7: Browser evidence and docs

**Files:** Create `docs/reviews/2026-11-06-story-validation.md`, update README and handover.

- [ ] **Step 1: headless smoke** — boot shows the intro caption and a moving camera; Enter skips; Start on a fresh save plays the chapter scene and ends on the mission card; mashing arrows does not skip; replay from pause works; screenshots saved.
- [ ] **Step 2: full `npm test`.**
- [ ] **Step 3: README** — story section, replay control, Butter.
- [ ] **Step 4: validation record + handover**, then commit `docs: story validation and handover`.
