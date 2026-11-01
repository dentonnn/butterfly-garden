# QoL Phase — Camera, Instrumentation, Voice

**Date:** 2026-11-01
**Status:** Approved in conversation (grilling session, rounds 1–5). This document records the agreed scope for execution.
**Player:** the author's daughter, 3 years 10 months. Plays on a Macbook with the keyboard arrows only (helper wings available). English narration.

## Intent

Make the existing game stop getting in her way, and make the narrator something she wants to listen to. Nothing here adds new game content: the story phase is separate and gated on its own design approval.

Success: she is never hidden behind foliage for more than a moment, the narration is short and warm rather than mechanical, and the next round of polish is chosen from her observed behaviour rather than guesses.

## Goals

1. **Camera:** when foliage blocks the line of sight, shorten the camera boom and fade the occluder more aggressively. Leave the existing framing untouched when nothing blocks.
2. **Instrumentation:** record local, aggregate friction signals so the next polish round can rank her real friction points.
3. **Voice:** rewrite every spoken line much shorter and simpler, then re-record with an open-source neural voice (Kokoro first, cloud fallback).

## Non-goals

- No story cutscenes, chapter plot changes, or new missions (separate phase, gated on a design document).
- No touch controls, no launcher, no new chapters.
- No changes to flight physics, mission rules, hazards, or legend/UI layout beyond the two new toggles.
- No re-tune of chapter cameras in the normal case: the R7 legacy ratios stay exactly as they are.

## Anti-goals

- A camera that visibly pumps or snaps every frame. Any change must be smooth.
- A fade that turns *everything* translucent, making the garden look broken.
- Telemetry that leaves the machine, or a stats system that slows the frame rate.
- Rewritten lines that change the game's *meaning*: the mission rules, gifts, and facts must still be recognisable, just shorter.

## Constraints

- Native ES modules, vendored Three.js r170, no new runtime dependencies. Voice tooling is build-time only.
- The game must keep working offline from `serve.sh`; voice clips ship in the repo.
- Keyboard input and the existing pause menu patterns stay unchanged.
- Existing tests must keep passing; new behaviour gets new tests.
- Narration remains one sentence at a time with the scheduler's 0.6 s gap (see `src/speech.js`). No overlapping speech.

## 1. Camera occlusion

Today: `garden.fadeOccluders(cameraPos, butterflyPos)` casts one ray at the butterfly centre against a fixed occluder list (trees, hollows, bush props). Hit meshes drop to 0.22 opacity. The hedge (60 blobs) and many foliage meshes are not in the list, and the camera never moves, so when a tree canopy sits between camera and butterfly the view is partly transparent but the butterfly is still small and hard to track.

Design:

1. **Wider occluder set.** Add the hedge blobs and any other large foliage that can sit between camera and butterfly to the fadeable occluder list. Flowers, webs, branches (thin) and grass stay out: fading them would flicker constantly and does not help.
2. **Better detection.** Fade test samples the butterfly plus two points offset perpendicular to the view direction (±0.5 m, roughly a wingspan) so a canopy clipping one wing still fades. Fade opacity drops from 0.22 to 0.12 (much clearer), and the outline of a faded mesh stays hidden as now.
3. **Boom shortening.** Each frame, cast one ray from just above the butterfly toward the desired camera position. If a fadeable occluder is hit closer than the desired distance, place the camera at `hitDistance − 0.6 m`, never closer than 2.8 m. This is a pure function in `src/camera.js`, so it is unit-tested without WebGL.
4. **Smoothing and asymmetry.** The camera keeps its existing exponential smoothing (3.5), but pulls *in* faster than it relaxes *out* (12 vs 3.5), so it never lingers inside a leaf. The default distances when unobstructed are unchanged.
5. **No popping into the butterfly.** The shortened distance never goes below 2.8 m; the butterfly stays readable and the near clip plane (0.1) is untouched. The first headless smoke at a 1.6 m floor produced an unreadable close-up (wings filling the frame), so the floor was raised; the aggressive fade is what keeps her visible, not an extreme dolly.

## 2. Instrumentation

A new pure module `src/stats.js` records friction signals locally. It takes an injected `now` and `storage`, so it is unit-tested with fakes.

Signals (aggregate counts per chapter and per mission, plus a bounded event list, max 200):

- `cameraBlocked`: seconds and event count where the boom was shortened or an occluder faded, plus the worst single occlusion in seconds.
- `restarts`: predator caught, nightfall, web trap, and manual Restart chapter, with a little context (`missionIndex`, cause).
- `timeToTarget`: seconds from `Fly!` to each landing (flower or home), per mission.
- `stalls`: periods of ≥ 8 s with no key input while flying, with mission index and target id.
- `missions`: started/completed counts; `gifts`, `discoveries`.
- `session`: chapter, seed, start/end time, total play seconds.

Storage key `butterfly-garden.stats`, capped size. Written on a 15 s interval and on `pagehide`, never more often. A pause-menu toggle **Learning data: On/Off** (default On) stops recording and clears the store when switched off. Nothing leaves the machine.

Reading it out: `window.__bgStats()` returns the live object; the pause menu gets a **Copy report** button that copies a human-readable summary to the clipboard and shows a toast. That is how the author captures an observation session.

## 3. Voice

**Rewrite.** Every spoken line (narration catalogue plus chapter card, fact and gift text) is rewritten to:

- 3–7 words for system/goto lines; ≤ 12 words for story cards and facts;
- present tense, concrete nouns, no subordinate clauses, no "can you see" questions longer than four words;
- warm but not babyish: the narrator is a friendly guide, not a cartoon;
- meaning preserved: same instruction, same gift, same fact.

The displayed card text and the spoken text stay the same string (this is already how the game works), so shorter lines also shorten the cards she sees.

**Recording.** New build script `tools/build-voice-kokoro.py`, run with `uv run --with kokoro-onnx --with soundfile`. It reads the same catalogue (`node -e` bridge or a JSON export) and writes the same `voice/<id>.m4a` + `voice/manifest.json` contract, so `src/voice.js` needs no change. Default voice: a warm female English voice (`af_heart`, fallback `af_bella`), speed 0.95 for a storyteller pace.

The existing `tools/build-voice.mjs` (macOS `say`) stays as the offline/no-network fallback.

**Escalation.** If the author judges a Kokoro sample mechanical, the same contract is generated through a cloud voice (ElevenLabs) with no code change. Decision is the author's; evidence is a generated sample clip committed nowhere (local only).

## Builder-check resolutions (settled as build calls)

A fresh builder read the first draft and raised seven gaps. They are settled here so the plan does not guess:

1. **Fade origin:** fade is tested from the *actual* camera position after shortening. The two mechanisms are complementary: the boom handles blockers near the butterfly; the fade handles anything that remains between the shortened camera and her. Hysteresis lives in `main.js` (stateful), not in the pure function: once shortened, release only when the clear distance exceeds the current one by 1.2 m, so the boom cannot pump.
2. **Boom is a 3D dolly, not XZ-only.** The clamp returns a factor `u` applied to `dist`, `height` **and** `look`, so the butterfly's place in frame (angle) is preserved at any distance. Floor: `u·L ≥ 2.8 m` along the boom.
3. **Rewrite scope:** all 145 narration strings plus chapter card/fact/gift-desc text (the spoken contract). Display-only text in `main.js`/`ui.js` is out of scope except the nightfall card and the long caught/oof toasts, which are shortened for her but may differ from the spoken line. The length test keys off narration ids.
4. **Stall = no progress, not no keys.** A stall is 8 s without the distance-to-target decreasing by ≥ 0.5 m, or speed < 0.5, while flying; the clock resets on card/pause/trap/tumble/landing. Hands-off watching with helper wings is not a stall.
5. **Session semantics:** the store holds all-time aggregates per chapter plus the last 20 session records (`{chapter, seed, start, end, seconds}`). `Copy report` shows the current sitting and the all-time numbers. Learning data off clears the store; no other reset.
6. **All camera modes may shorten**, with mode-aware floors: normal/hidden floor 2.8 m; chase may shorten only to 75% of its distance (6 m for the legacy 8 m) so the kite stays framed.
7. **Hedge:** each blob gets its own cloned material (no extra draw calls, since each blob is already its own mesh) and joins the occluder list. The ray tests filter out invisible meshes and meshes with invisible ancestors, because the vendored raycaster does not skip them (the meadow gap hides hedge blobs).

## What is left to the builder

- Exact occluder list entries for the hedge and any frozen/winter foliage.
- Stats event schema field names and summary text.
- The rewritten line text (creative, reviewed as a diff).
- Kokoro voice selection among `af_heart`, `af_bella`, `af_nicole` and the exact speed.

## Verification

- `npm test` green, including new camera, stats and narration-length tests.
- A headless-Chrome smoke run (the pattern used in `docs/reviews/2026-10-23-bush-remediation-validation.md`): screenshot with a tree deliberately between camera and butterfly; assert the boom shortened and the occluder opacity dropped; assert normal framing when unobstructed.
- A stats check in the same browser run: fly, trigger a caught event, read `__bgStats()`, confirm counts and that the store persists.
- Voice: generate a sample line, check duration is sane, all 145 keys have clips and `manifest.json` hashes match the catalogue.
