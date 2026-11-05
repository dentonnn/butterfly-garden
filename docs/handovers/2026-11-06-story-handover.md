# Story Phase — Handover

**Written:** 2026-11-06
**State:** Story cutscenes, story-beat cards and Butter's name shipped. The wasp's territorial behaviour is the recorded hook and is **not** built.

## Start here

1. `docs/superpowers/specs/2026-11-01-story-cutscenes-design.md` — the spine and your decisions.
2. `docs/reviews/2026-11-06-story-validation.md` — browser evidence.
3. `docs/superpowers/plans/2026-11-06-story-cutscenes.md` — what was planned and executed.

## What shipped

- **Six scenes** in `src/story.js`: intro, spring-open, autumn-open, winter-open, bush-open, finale. Each ≤ 20 s, camera drifts around an anchor, narration auto-advances, Enter/Space skips, nothing else does.
- **Triggers:** pressing Start plays the intro first (a real gesture, so narration is allowed to speak), then the chapter's opening scene on a fresh run; the finale after the bush chapter, before its end screen; **Pause → Watch story again** replays the chapter scene.
- **Story-beat cards:** wide glass panel, flower glyph in the target's colour, one line, Fly!.
- **Every mission card reworded** as a plot event; same flowers, rules, and numbers.
- **Butter** named in intros, endings and scene text; 167 clips, Kokoro `af_heart`.
- **Garden stage cues** (`storyStage`): buds, leaves, frost, door, hatch — with a snapshot/restore so a skipped or replayed scene cannot leave the garden staged.

## What needs you

1. **Watch her with the story on.** Judge the pace: is 4.5 s per beat enough for her to look? Too slow? The beats are one number each in `src/story.js`.
2. **Listen to the 24 new lines** — especially the finale.
3. **The wasp hook** is next if you want it: trigger the encounter when she comes near the flower the wasp guards, instead of when she is far from her target. Small, testable, changes only the bush chapter.
4. **Launcher** remains a separate future session (Butterfly Garden, Penelope Pangolin, Alphabet Game, Strawberry Catcher, Alligator Ice Cream).

## Known limits

- No child play session; pacing unverified.
- The freeze-frame between scene end and the first Fly! is a short camera glide, not a snap.
- Two very long-lived visual quirks in the garden are unrelated to this phase: the decorative rain column reads as a pale slab in wide shots, and the hedge is still bare icosahedra.

## Commands

```sh
./serve.sh
npm test                       # 158 tests
node tools/export-lines.mjs    # after editing src/story.js or any card
uv run --with kokoro-onnx --with soundfile tools/build-voice-kokoro.py
```
