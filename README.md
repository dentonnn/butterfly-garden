# Butterfly Garden

A gentle 3D butterfly flight game for small pilots. Chapter one: a spring afternoon.

## Run

    ./serve.sh        # serves on http://127.0.0.1:8940 and opens the browser

No install, no build. Chrome refuses ES modules over `file://`, which is the only reason a server is needed.

## Play

- Arrows ← → turn, ↑ ↓ climb and dive. Or hold the mouse and drag.
- SPACE folds wings and holds still. Use it on a glowing leaf when a bird comes.
- Follow the dotted path to the lit flower. Drink from three flowers, fly home.
- "Helper wings" on the title screen sets how much the butterfly flies itself.

## Test

    npm test          # node --test (discovers tests/*.test.js)

The simulation modules (`src/flight.js`, `src/missions.js`, `src/hazards.js`) are pure and unit-tested.
Rendering, sound and UI are checked by playing. In the browser console, `__bg()` returns the live game
state and `__bgJump(n)` skips to mission `n` (0-based) for play-testing.

## Add a chapter

Copy `src/chapters/spring.js`, change flowers, missions and hazards, and import it in `src/main.js`.
Positions are metres from the centre of the garden; colours are hex numbers.

## Design

- Spec: `docs/superpowers/specs/2026-09-05-butterfly-garden-design.md`
- Plan: `docs/superpowers/plans/2026-09-05-butterfly-garden-spring.md`
