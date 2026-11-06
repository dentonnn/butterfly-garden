# Butterfly Garden

A gentle 3D butterfly flight game for small pilots. Every season — Spring, Autumn, Winter — plus a bonus chapter: Inside the Butterfly Bush.

## Run

    ./serve.sh        # serves on http://127.0.0.1:8940 and opens the browser

No install, no build. Chrome refuses ES modules over `file://`, which is the only reason a server is needed. The server (`tools/serve.mjs`) disables caching, so edited code, story text and re-recorded voice clips always load fresh. If a browser tab was opened against an older server, hard-reload it once (Cmd-Shift-R).

## Play

- Arrows ← → turn, ↑ ↓ climb and dive. Or hold the mouse and drag. Flight has inertia: she banks into turns and coasts.
- Enter or Space presses the button on any card (Start, Fly!, Next, Resume), so the whole game can be played from the keyboard.
- SHIFT flies faster (drains nectar faster), Z flies slower, the mouse wheel sets a cruising speed. The blue/orange gauge shows speed.
- SPACE folds wings and holds still. Use it on a glowing leaf when a bird comes.
- A firefly always leads the way along the dotted path to the next flower. Drink from three flowers, then fly home.
- "Helper wings" on the title screen sets how much the butterfly flies itself.
- ESC (or the ⏸ button) pauses: helper wings, sound volume and mute, next music track, chapter select, restart chapter.
- The camera shortens its boom when a leaf or tree gets between you and her, and eases whatever still blocks the view out of the way, so she is never hidden for long.
- Three big pips in the HUD fill one by one as she drinks, and the narrator counts aloud: "One… two… three! Fly home!"
- Chapters: `?chapter=spring|autumn|winter|bush` in the URL, or the chapter buttons on the title and pause screens. Progress is saved per chapter. The bonus chapter unlocks after all three seasons are done (the 🔒 button still lets you in).

## Chapters

| Chapter | New rules |
|---|---|
| Spring | the basics: three flowers, home, webs, rain, one gentle bird |
| Autumn | wind pushes her sideways; some missions end at sunset (restart at dawn, nothing lost); dragonfly hunts over the pond; a mantis sits on a flower (fold up with SPACE); the last mission flies out through the hedge to a far meadow |
| Winter | fill the pantry with five deliveries; nectar drains twice as fast; most flowers are closed (follow the beam); sparrow (short hide window) and a lizard in the grass (fly UP) |
| The Bush (bonus) | a big macro world (48 m across) inside a giant buddleia: the whole garden shrinks around her. Generated zones — petal plateaux, leaf bridges, stem forests, cathedral canopies and dew marshes — change every seed, and every giant stem is a real obstacle. Three drinks per flight, nectar drains slower, but a wasp orbits her — it hunts in short bursts, so only the glowing leaf is safe (the roof of leaves hides her longer). Finish Spring, Autumn and Winter to unlock it; the menu shows it as 🔒 until then, but the button always works |

Being caught in autumn and winter sends her back to the start of that flight minus a third of the tank; the bush's wasp costs a third, like spring. Every new predator gets one free pass before it can touch her.

## Weather and terrain

Every chapter has live weather: wind that shifts and gusts (the HUD arrow points where the wind blows relative to her nose), spring showers that drift across the garden, winter snow that slows her, and warm thermals (faint golden patches) that lift her for free. The garden has hills (some flowers sit on hilltops, the Bauhinia blooms at the top of a tree), trees to dodge, and hollow trees with a hole to fly through.

## Story

Butter lives in this garden. On a new game each chapter opens with a short in-engine storybook scene (title intro, spring, autumn, winter, the bush door, and a finale after the bush), and every mission card is a story beat rather than an errand. Scenes are at most 20 seconds, narrated, advance on their own, and skip with Enter or Space — nothing else skips. Pause → **▶ Watch story again** replays the current chapter's scene. All scene text lives in `src/story.js`.

## The kite

Autumn mission 5 and winter mission 6: a black kite chases her and the hide leaf is no use. Fly through the glowing hollow tree (hold SHIFT to stay ahead); the kite cannot follow. Winter has two hollow trees to thread.

## Look

Cel-shaded in the spirit of Breath of the Wild: three-band toon lighting with thin outlines, a sky dome with a sun glow, blue-grey distance haze, thousands of grass blades that lean with the live wind, blobby tree canopies, a rippling pond, soft shadows, and a painterly grading pass (teal shadows, warm highlights, soft vignette). Palettes per chapter live in `src/palette.js`; the rendering pieces in `src/style.js`. Shadows can be switched off in the pause menu on slower machines.

## Garden layouts

Every chapter's garden is generated from a seed: flowers, hills, pond, trees, webs, hollow trees and thermals move, while the flowers, missions and story stay. The bush goes further: its zones and landmark structures are generated too (`src/bush-zones.js`), and mission legs are kept clear by construction. The seed is saved with your progress, so Continue gives you the same garden. New game, Restart chapter, or **Shuffle garden** in the pause menu gives a new one.

## Voice narration

A narrator reads the story cards and tells her where to fly next, plus hints for webs, birds, the wasp, the mantis, the lizard and the kite. Lines are pre-recorded clips in `voice/`. The default recorder is Kokoro, a small open-source neural voice that runs locally:

    node tools/export-lines.mjs                                    # write voice/lines.json from the catalogue
    uv run --with kokoro-onnx --with soundfile tools/build-voice-kokoro.py
    ... --voice af_bella --speed 0.92 --force --list               # other voices, pace, force

The old Mac `say` recorder is still there as an offline fallback:

    node tools/build-voice.mjs --list          # which voices are installed (★ = natural sounding)
    node tools/build-voice.mjs                 # record every line with the best installed voice

Lines never overlap: a sentence always finishes, then a short pause. A priority hierarchy (`src/speech.js`) decides what plays: **urgent** (a bird, the mantis, the kite, caught, nightfall) jumps to the front; **story** (cards, rewards, where to fly next, gifts) always plays, in order; **teaching** (facts, hints) plays into silence or waits up to ten seconds; **ambient** (weather remarks, control tips) only into silence, and never more than one every eight seconds.

Only changed lines are re-recorded: the manifest stores a hash of each line's text. Toggle narration in the pause menu.

## Music

Seven generated tracks in `src/music/tracks.js` (note names, easy to change). Each chapter rotates through its list one track per mission; flower gifts add instrument layers on top of whichever track is playing.

## Learning data

The pause menu records where play gets stuck — camera-blocked seconds, restarts and their causes, time to each landing, stalls that are *no progress* rather than hands off the keys — into `butterfly-garden.stats` in this browser only. Nothing leaves the machine. **Copy report** puts a plain-text summary on the clipboard; **Learning data: Off** stops recording and clears it. In the console, `__bgStats().report()` shows the same thing.

## Test

    npm test          # node --test (discovers tests/*.test.js)

The simulation modules (`src/flight.js`, `src/missions.js`, `src/hazards.js`) are pure and unit-tested.
Rendering, sound and UI are checked by playing. In the browser console, `__bg()` returns the live game
state, `__bgJump(n)` skips to mission `n` (0-based), `__bgTeleport(x, y, z, heading)`, `__bgTank(v)`, `__bgSunset(seconds)` and `__bgWeather(patch)` set up situations for play-testing, and `__bgGarden()` returns the garden (fade list, occlusion) for measurements.

## Add a chapter

Copy `src/chapters/spring.js`, change flowers, missions and hazards, and add it to `src/chapters/index.js`.
Positions are metres from the centre of the garden; colours are hex numbers. `tests/chapters.test.js` validates every chapter.

## Design

- Spring spec: `docs/superpowers/specs/2026-09-05-butterfly-garden-design.md`
- Batch 2 spec (pause, chapters, autumn, winter, music): `docs/superpowers/specs/2026-09-05-autumn-winter-pause-music-design.md`
- Batch 3 spec (speed & inertia, weather, terrain, kite): `docs/superpowers/specs/2026-09-05-flight-weather-terrain-kite-design.md`
- Batch 4 spec (procedural layouts, voice narration): `docs/superpowers/specs/2026-09-05-procedural-layouts-voice-design.md`
- Batch 5 spec (BotW art overhaul): `docs/superpowers/specs/2026-09-06-botw-art-overhaul-design.md`
- Bush chapter spec: `docs/superpowers/specs/2026-10-22-bush-chapter-design.md`
- Plans: `docs/superpowers/plans/`
