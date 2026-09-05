# Butterfly Garden — Batch 4 Design: Procedural Layouts and Voice Narration

**Date:** 2026-09-05
**Status:** Approved in chat by Denton (voice source: macOS premium voice, pre-recorded); ready for planning
**Builds on:** batch 3 (main @ bfef521)

## 1. Procedural garden layouts

Every chapter keeps its identity (flowers, gifts, facts, missions, predators, weather, look) but the **placement** is generated from a seed:

- `src/layout.js` (pure, seeded): `generateLayout(chapter, seed) -> chapter'` replacing `hills`, `pond`, `trees` (ring rotated, inner trees re-placed), `flowers[*].x/z`, `leaves`, `hazards` (webs, branches, rain, trunks, hollows re-placed; ids kept), `weather.thermals`, and adds `meadowHeading`.
- Rules (all tested):
  - Home stays at the centre; nothing within 7 m of it except leaves (≥ 5 m).
  - Garden flowers on a ring 11–22 m from home, evenly spaced angles with jitter, pairwise ≥ 8 m apart, ≥ 6 m from the pond edge. Meadow flowers (`meadow: true`) 54–60 m out along `meadowHeading` ± 0.25 rad.
  - Pond at a random angle, 14 m out. Hills: 3–4 bumps 8–24 m out, r 6–10, h 1.2–2.6, ≥ 7 m from home.
  - Hide leaves: 6–8, 5–18 m out, ≥ 3 m from any flower.
  - Webs and branches sit **on mission legs** (midpoint of a randomly chosen leg ± 2 m jitter, height 1.3–1.7 above ground) so they are met; rain patch (if the chapter had one) on a leg too.
  - Inner trees (trunks): 2–3, 6–16 m out, ≥ 4 m from flowers and ≥ 2.5 m from every leg line.
  - Hollow trees: for each kite predator, its hollows are placed on the chase leg (25–60 % along it), hole facing along the leg (`rot` = leg heading), ≥ 5 m from flowers; ids preserved.
  - Thermals: 2–3, 6–20 m out, ≥ 5 m from ring trees.
  - Deterministic: same seed → identical layout; different seeds → different flower positions.
- Seed lifecycle: stored with the chapter's save (`seed`). A chapter with saved progress keeps its garden on Continue. New game, Restart chapter, first visit, and switching to a chapter with no save → new seed. Pause menu gains **Shuffle garden** (new seed, progress kept for gifts/discoveries but the mission restarts at its card).
- The hedge gap for the migration opens on `meadowHeading`.

## 2. Voice narration

- `src/narration.js` (pure): the line catalogue built from the chapters. Ids: `intro:<ch>`, `card:<ch>:<i>`, `reward:<ch>:<i>`, `end:<ch>`, `goto:<flowerId>`, `fact:<flowerId>`, `gift:<giftId>`, and system lines: `home`, `wrong`, `closed`, `web`, `free`, `bird`, `onleaf`, `hidden`, `oof`, `phew`, `mantis`, `lizard`, `kite`, `escaped`, `caught`, `tired`, `rain`, `shade`, `gust`, `thermal`, `sunset30`, `night`, `pantry`, `boost`. Each `{ id, text }`. Tested: unique ids, every card/reward/flower/gift covered, text ends with punctuation, ≤ 160 chars.
- Script tone: warm second person, short, story first ("The lantana is glowing. Follow the light, little butterfly.").
- `tools/build-voice.mjs`: writes `voice/lines.json`, then for each line runs `say -v <voice> -r 165 -o voice/<id>.aiff` and `afconvert -f m4af -d aac -b 48000` → `voice/<id>.m4a`, deleting the aiff. Skips lines whose text hash matches `voice/manifest.json` (re-record only what changed or when `--voice` changes). Voice fallback order: `Ava (Premium)`, `Zoe (Premium)`, `Samantha (Enhanced)`, `Serena (Premium)`, `Karen (Premium)`, `Samantha`. `--voice "Name"` overrides. `--list` shows what is installed and marks premium ones.
- `src/voice.js` (browser): `createVoice({ enabled, onDuck })`: `say(id, { interrupt })` plays `voice/<id>.m4a` through one `HTMLAudioElement`; a queue of at most 3; `interrupt: true` (predators, caught, night) stops the current line. Ducks music via `onDuck(true/false)` (music bus to 0.35). Missing clip → no sound, a console warning once. `setEnabled(bool)` persisted in settings; pause menu toggle **Narration**.
- Triggers in `main.js`: Start → `intro`; mission card → `card`; Fly → `goto` first target; each target change → `goto` / `home`; gift → `gift` then `fact` queued; tank full → `home`; home arrival → `reward`; encounter announce → `bird`/`mantis`/`lizard`/`kite` (interrupt); on leaf → `onleaf` once per encounter; hidden/passed/swooped → `hidden`/`phew`/`oof`; escaped/caught; tired once; rain/shade with the shiver; gust; thermal; 30 s before sunset → `sunset30`; night; chapter end → `end`.

## 3. Tests

- `layout.js`: all rules above on the three chapters over 20 seeds; determinism; chapter validation (`tests/chapters.test.js`) also runs on generated layouts.
- `narration.js`: catalogue coverage and hygiene.
- Play: layouts differ after Shuffle; Continue keeps the garden; narration clips play (audible check by Denton), toggle persists, music ducks.
