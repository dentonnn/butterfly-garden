# Batch 5 Implementation Plan: BotW Art Overhaul

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-render the whole game in a Breath of the Wild-inspired look: cel shading with outlines, sky dome, haze, swaying grass, blob trees, rippling water, grading post pass, soft shadows, glass UI. No gameplay changes.

**Spec:** `docs/superpowers/specs/2026-09-06-botw-art-overhaul-design.md`

## Tasks
1. `src/palette.js` + `tests/palette.test.js`: `PALETTES` for spring/autumn/winter, `paletteFor(chapter)` (falls back to spring). Every colour a 24-bit int; keys: sky.zenith, sky.horizon, sun, ground, groundDark, grassTip, grassBase, canopy[2], trunk, haze, water, waterLight, hemiSky, hemiGround.
2. `src/style.js`: `toon(color, extra)`, `addOutline(mesh, thickness, color)`, `makeSky(palette, sunDir)`, `makeGrass({ count, radius, gy, palette, hills })` → `{ mesh, setWind(v), update(t) }`, `makeWater(r, palette)` → `{ mesh, update(t) }`, `createPost(renderer)` → `{ render(scene, camera), setSize(w, h) }` with the grading shader (`#include <colorspace_fragment>` at the end).
3. `garden.js`: import `toon`/`addOutline`/`makeSky`/`makeGrass`/`makeWater`/`paletteFor`; replace `lambert` with `toon` (drop `flatShading`); palette colours for ground/hedge/pond/trees; blob canopies; sky dome added and followed by the camera (`garden.update` receives camera position via `garden.setViewer(pos)`); `FogExp2(haze, 0.011)`; grass and water updates; shadows: `castShadow` on tree/flower/creature meshes, `receiveShadow` on ground; `garden.setWindVisual(v)` also feeds the grass.
4. `butterfly.js`: `toon` + outlines on bodies and wings.
5. `main.js`: shadow map setup + `settings.shadows` toggle (pause menu "Shadows"), `post.render(scene, camera)`, `garden.setViewer(camera.position)`, grass wind = `windVec`.
6. `index.html` + `ui.js`: glass panels, amber accents, cream text; HUD tank/gauge restyled; keep sizes.
7. Screenshots of all three chapters; console clean; commit.
