# Story Cutscenes — Validation Record

**Date:** 2026-11-06
**Plan:** `docs/superpowers/plans/2026-11-06-story-cutscenes.md`
**Spec:** `docs/superpowers/specs/2026-11-01-story-cutscenes-design.md`

## Environment

| Item | Value |
|---|---|
| Machine | Apple M2, macOS |
| Browser | Google Chrome 156, headless (`--headless=new`), isolated profile |
| Viewport | 1280 × 800 |
| Server | `node tools/serve.mjs 8941` (isolated; the user's `8940` origin untouched) |
| Driver | Chrome DevTools Protocol over Node's built-in WebSocket |
| Audio | Not listened to; narration checked through the scheduler state and clip manifest |

## Test results

| Command | Result |
|---|---|
| `npm test` | **158 pass, 0 fail** (was 145) |
| `node --test tests/story.test.js` | 6 pass — scene limits, camera path, player, skip, fresh-start rule |
| `node --test tests/story-stage.test.js` | 3 pass — buds close/open, frost/hatch safe, unknown cue no-op |
| `node --test tests/ui-cards.test.js` | 4 pass — glyph/accent card, plain card, caption, replay button |

New clips: 24 written + the intro/end renames; catalogue is **167 lines / 167 clips**, all `af_heart`.

## Browser checks

| ID | Check | Result |
|---|---|---|
| boot/intro | A fresh boot plays the `intro` scene over a drifting camera; the title card is hidden until it ends | **pass** — `__bgStory() = {id:'intro', beat:0, active:true}`, caption "This is Butter. She lives in a garden." |
| skip/mash | Six ArrowLeft presses do not skip; the scene keeps running | **pass** — still beat 0 after the mash |
| skip/enter | Enter ends the scene and shows the title | **pass** — `active:false`, title visible |
| open/fresh | Start on a fresh save plays `spring-open` | **pass** — `{id:'spring-open', beat:0}` |
| open/skip | Enter skips it and the mission card appears | **pass** |
| card/story | The card is a big panel with the flower glyph, the target's accent and the story line | **pass** — glyph 🌼, `big-story`, "The flowers are shy. Wake them with a sip!" |
| replay | Pause → Watch story again replays the chapter scene | **pass** — `{id:'spring-open', active:true}` after the click |
| errors | No page exceptions during the run | **pass** — `[]` |

Screenshots: `docs/reviews/story-2026-11-06/` (`intro-scene.png`, `spring-scene.png`, `story-card.png`).

## Design decisions taken during the build

- **Cinematic cameras do not fade foliage.** The first pass reused the gameplay fade and produced a large translucent slab across the opening shot; scenes now call `garden.resetFade()` and leave foliage opaque, letting the slow camera drift do the work.
- The intro plays only when there is no save; a continued save goes straight to the title, as specified.
- The finale runs once per page, before the bush end screen.

## Review fix pass (same day)

An independent whole-branch review found 2 Critical and 5 Important issues. All were fixed with tests; suite is **161/161**.

| Finding | Fix |
|---|---|
| Stages leaked: skipping `spring-open` after beat 1 left every flower closed and the mission unwinnable | `garden.snapshotStage()` / `restoreStage()` capture openness, pantry, snow and wind at scene start and restore on every exit, including skip and replay; test `a scene can be rolled back without changing flower openness or the pantry` |
| The boot-time intro could not speak (browser autoplay) | the intro now plays when Start is pressed — a real gesture — before the chapter opening; boot stays silent |
| Scene lines were droppable teaching-tier and survived a skip | `scene` is story tier and excluded from the same-prefix replacement; `voice.stop()` on scene start and end; test `scene beats queue as story and never replace each other` |
| Cinematic cameras could sit inside foliage | the shot raycasts to the anchor and climbs in 2.5 m steps until clear; the spring screenshot in this record was replaced with a clear one |
| The bush door and the finale egg had no picture | new `door` cue lights the giant buddleia; `hatch` places the egg at home when the chapter has no milkweed (the finale runs in the bush); the egg cue moved to "The little egg is opening"; a friend joins on "Hello, new butterfly!" |
| No firefly on the story card | CSS firefly drifts across big cards; plain cards hide it; UI test asserts it |
| 20 s measured in capped simulation time | the scene player gets wall-clock time (capped at 0.5 s per frame); physics keeps its 0.05 s cap |
| Minor: autumn lost "and back" | card is "To the meadow with our friends, then home!" and its clip was re-recorded |
| Minor: a missing anchor silently fell back to home | anchors return `null`; `startScene` declines and warns |
| Minor: planned `buds` on/off API | `storyStage('buds', on)` supported alongside the two explicit cues |

## What this record does not claim

- No human listening check of the 24 new lines.
- No child play session: pacing (whether 4.5 s per beat is right for her) needs watching her react.
- The wasp territorial change is **not** in this build; narration only.
- No performance measurement of the extra camera path (negligible: no extra raycasts during scenes).
