# QoL Phase — Handover

**Written:** 2026-11-01, after an end-to-end run overnight.
**State:** QoL phase built, tested and committed. Story cutscenes are drafted but **not built** — they wait for your approval of the story design.

## Start here

1. `docs/superpowers/specs/2026-11-01-qol-camera-instrumentation-voice-design.md` — what was agreed and built.
2. `docs/reviews/2026-11-01-qol-validation.md` — evidence, including two defects found only by running the game.
3. `docs/superpowers/specs/2026-11-01-story-cutscenes-design.md` — the story draft with **four questions for you**.
4. `docs/superpowers/plans/2026-11-01-qol-camera-instrumentation-voice.md` — the plan, executed in full.

## What shipped

**Camera.** The camera now shortens its boom when a tree, hedge or bush prop sits between it and her (floor 2.8 m, pull-in fast, relax out slowly with 0.35 s hysteresis), and the fade samples three rays instead of one at 0.12 opacity instead of 0.22. The hedge joined the occluder set with per-blob materials; invisible hedge blobs (meadow gap) are ignored. Default framing is untouched when nothing blocks.

**Learning data.** Local-only recorder: blocked seconds and worst stretch, restarts by cause (caught/nightfall/web/manual), time to each landing, progress-based stalls, missions and gifts, plus the last 20 sittings. Pause menu has **Learning data: On/Off** and **Copy report**. `__bgStats()` in the console.

**Voice.** Every spoken line rewritten to 3–7 words (cards/facts ≤ 12), then re-recorded with **Kokoro** (`af_heart`, speed 0.95) — 145 clips, same manifest contract, no game-code change. The old `say` builder remains as an offline fallback. `voice/.kokoro/` (the 350 MB models) is git-ignored.

## What I changed from the plan, and why

- **Boom floor 1.6 m → 2.8 m.** The first headless screenshot at 1.6 m showed wings filling the frame; the fade does the visibility work, the boom should not become a close-up. Spec updated.
- **Stall tracker made lazy.** It crashed the whole game at boot in a browser (TDZ on the game clock). Unit tests missed it; the smoke caught it. Regression test added.
- `modeFloor` was added during Task 1 rather than Task 3 — same file, same commit range; no interface change.
- **An independent review pass found 8 Important + 2 Minor issues, all fixed** (hysteresis latch, stall resets, blocked-metric accuracy, Kokoro catalogue freshness, restored control words in the narration, per-mission stats, live sitting in the report, guarded `localStorage`, exact word limits, clipboard fallback). Details in the validation record. Suite is 140/140.

## Follow-up iteration (after her first play session)

Her first three observed frictions were all about comprehension, and were built the same day:

1. **Orientation** — a firefly guide now hovers ~4 m ahead along the path to the target, the dotted path is always on (no gift needed), and the target beam stays.
2. **Jarring blocking** — occluder opacity now eases over ~0.1 s instead of snapping, and the camera pull-in is gentler (rate 8 vs 14).
3. **"What do I do?"** — three petal pips fill as she drinks, the narrator counts each sip ("One!", "Two!", "Three! Fly home!"), the firefly is introduced on every card ("Follow the firefly!"), and rewards get a star burst. Counting is story-tier so it cannot be dropped; the story queue holds four.

Four new lines (`follow`, `count1`, `count2`, `count3`) were written and recorded; catalogue is 149 clips. Tests: 145/145.

## What needs you (in order)

1. **Watch her play once (~10 min).** Learning data is on by default. Pause → **Copy report**, paste it into the chat with anything you noticed (what frustrated her, what she ignored, what she asked you to do). That gives us the top-three polish items — the only part of Part 1 not done, because it is observation-dependent.
2. **Listen to a few clips.** Start the game with sound, or open `voice/intro_spring.m4a`. If Kokoro still sounds mechanical to you, say so and we escalate to a cloud voice (ElevenLabs) — the pipeline is identical; nothing else changes.
3. **Answer the four story questions** in `2026-11-01-story-cutscenes-design.md` (name, autumn ending, wasp as guardian, finale). Then the story phase goes to a plan and build.
4. **Launcher** remains a separate future session, as agreed, with the inventory: Butterfly Garden, Penelope Pangolin, Alphabet Game, Strawberry Catcher, Alligator Ice Cream.

## Commands

```sh
./serve.sh                     # play
npm test                       # 133 tests
node tools/export-lines.mjs    # after editing any spoken text
uv run --with kokoro-onnx --with soundfile tools/build-voice-kokoro.py
```

## Known limits

- No human listening check of the new voice (headless audio is muted).
- No child play session; the stats report has only synthetic smoke data.
- Performance of four raycasts/frame is unmeasured; R8's optimization deferral still stands.
- `main.js` display-only toasts were shortened, but some long display-only text remains (banners, discovery entries) — cosmetic, for the parent's eye.
