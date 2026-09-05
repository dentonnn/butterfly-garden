# Batch 4 Implementation Plan: Procedural Layouts and Voice Narration

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seeded procedural placement of every garden element per chapter (kept per save, reshuffled on new game / switch / Shuffle), and pre-recorded voice narration driven by a pure line catalogue with a one-command recorder.

**Architecture:** `layout.js` (pure, seeded) transforms a chapter into a placed chapter; `main.js` applies it before `buildGarden`. `narration.js` (pure) derives the line catalogue from the chapters; `tools/build-voice.mjs` records it with macOS `say` into `voice/*.m4a`; `voice.js` plays clips with a small queue and ducks music.

**Spec:** `docs/superpowers/specs/2026-09-05-procedural-layouts-voice-design.md`

## Global Constraints
- Pure modules stay pure. Chapter data files unchanged except hedge-gap heading moving to `meadowHeading` (default π).
- Recorded clips live in `voice/` and are committed (small AAC). `voice/*.aiff` never committed.
- Real pointer clicks for UI checks. Port 8940.

## File Structure
| Path | Change |
|---|---|
| `src/layout.js` | create: `generateLayout(chapter, seed)`, `mulberry32` |
| `src/narration.js` | create: `buildLines(chapters) -> [{id, text}]`, `LINES`, `lineText(id)` |
| `src/voice.js` | create: `createVoice({ enabled, onDuck })` |
| `tools/build-voice.mjs` | create: recorder |
| `voice/lines.json`, `voice/manifest.json`, `voice/*.m4a` | generated |
| `src/audio.js` | `setDuck(bool)` |
| `src/garden.js` | hedge gap uses `chapter.meadowHeading` |
| `src/ui.js` | pause: Shuffle garden, Narration toggle |
| `src/main.js` | seed lifecycle, apply layout, voice triggers |
| `tests/layout.test.js`, `tests/narration.test.js` | create |

### Task 1: layout.js + tests
Rules in the spec §1. Implementation sketch:
```js
export function mulberry32(a) { ... }
export function generateLayout(chapter, seed) {
  const rng = mulberry32(seed), rand = (a, b) => a + rng() * (b - a), ang = () => rand(0, Math.PI * 2);
  const home = chapter.home, R = chapter.fenceRadius;
  const pa = ang(), pond = { x: home.x + Math.cos(pa) * 14, z: home.z + Math.sin(pa) * 14, r: chapter.pond.r };
  const hills = []; for (n = 3 + (rng() < 0.5)) { a = ang(); d = rand(8, 24); hills.push({ x, z, r: rand(6, 10), h: rand(1.2, 2.6) }); }
  // flowers: even angles + jitter, radius 11–22, retry until ≥ 8 apart and ≥ pond.r + 6 from the pond
  // meadow flowers along meadowHeading ± 0.25 at 54–60 m
  // leaves 6–8 at 5–18 m, ≥ 3 m from flowers
  // legs from missions (home→f1→f2→f3→home) using new positions; web/branch/rain hazards at leg midpoints ± 2 m, y 1.3–1.7
  // trunks (inner trees) 2–3 at 6–16 m, ≥ 4 m from flowers, ≥ 2.5 m from legs (point–segment)
  // hollows per kite predator at 25–60 % along the chase leg, rot = leg heading, ids kept
  // trees: ring trees (dist > 21 and ≤ R + 5) rotated by pa; meadow trees regenerated near meadowHeading; inner trees from trunks (h 6–9)
  // thermals 2–3 at 6–20 m, ≥ 5 m from trees
  return { ...chapter, seed, pond, hills, trees, flowers, leaves, hazards, weather: { ...chapter.weather, thermals }, meadowHeading };
}
```
Tests: 20 seeds × 3 chapters: every rule; `generateLayout(c, 5)` deep-equals itself; seeds 1 and 2 differ in flower positions; generated chapters pass the chapter validator (import and reuse its checks by exporting `validateChapter` from the test helper or duplicating the key asserts).

### Task 2: narration.js + tests
`GOTO` map (flower id → phrase), `SYSTEM` lines, `INTRO`/`END` per chapter id; `buildLines(CHAPTERS)` assembles. Tests: unique ids; every mission card and reward has a line; every flower has goto+fact; every gift; each text 3–160 chars ending in `.`, `!` or `?`.

### Task 3: recorder `tools/build-voice.mjs`
`node tools/build-voice.mjs [--voice "Name"] [--list] [--force]`. Writes `voice/lines.json` (id→text) and `voice/manifest.json` `{ voice, lines: { id: sha1(text) } }`; records only changed lines; prints a summary. Uses `execFileSync('say', ['-v', voice, '-r', '165', '-o', aiff, text])` then `afconvert -f m4af -d aac -b 48000 aiff m4a`, then unlink aiff. `--list`: `say -v ?` filtered to English, premium marked when the name contains `(Premium)` or `(Enhanced)`.

### Task 4: voice.js + audio duck + UI
`createVoice({ enabled, onDuck })`: one `Audio` element; `say(id, { interrupt = false })` → if !enabled return; if interrupt: stop current, clear queue; else if playing: push (max 3); `play(id)`: `audio.src = voice/${id}.m4a`; `onplay → onDuck(true)`; `onended/onerror → onDuck(false)`, next in queue. `audio.setDuck(on)`: music bus gain to 0.35 / back (respecting danger level). UI: pause menu row `Narration [on/off]` and `Shuffle garden` button; `onNarration(bool)`, `onShuffle()`.

### Task 5: main.js
- Seed: save carries `seed`; `load()` returns it; if none → `seed = Date.now() % 1e6 + 1`; `const chapter = generateLayout(getChapter(id), seed)` BEFORE `buildGarden`. `onNewGame`/`onRestart` clear the save (new seed on reload). `onShuffle`: `save({ ...progress, seed: newSeed, missionIndex same, targetPos 0 })` then reload.
- Voice triggers per spec §2; `settings.narration` (default true).
- garden hedge gap: `garden.setFenceRadius` hides bushes near `chapter.meadowHeading` (angle of bush `a` is atan2-style around +x; convert heading → bush angle: bushAngle = Math.atan2(sin(h), cos(h)) where bush positions use cos(a), sin(a) on (x, z), and heading h maps to (sin h, cos h), so bushAngle = π/2 − h).

### Task 6: record, play test, README
`node tools/build-voice.mjs` (falls back to Samantha today); check `voice/` count = catalogue size; headless: two seeds give different flower positions in `__bg().chapter` (expose `flowers` in the hook); Continue keeps the seed; Shuffle changes it; narration toggle persists; `say('goto:lantana')` sets `Audio.src`. README: voice download instructions and the recorder command.
