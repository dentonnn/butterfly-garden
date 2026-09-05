# Butterfly Garden — Batch 5 Design: Breath of the Wild Art Overhaul

**Date:** 2026-09-06
**Status:** Denton's goal ("complete overhaul of the graphic style, Breath of the Wild as reference: mood, colouring, palette"); proceeding without a separate approval gate as instructed by the goal.
**Builds on:** batch 4 (main @ 14e8dd8)

## 1. Look

| Element | Now | Target (BotW-inspired) |
|---|---|---|
| Lighting | flat-shaded Lambert | cel shading: `MeshToonMaterial` with a 3-band gradient ramp, warm key light, cool fill; thin dark outlines (inverted hull) on trees, flowers, creatures |
| Sky | flat colour | sky dome shader: zenith → horizon gradient, sun glow, per-chapter colours; drifting soft clouds |
| Atmosphere | linear fog | exponential blue-grey haze that desaturates with distance |
| Ground | flat green plane | toon-shaded terrain with subtle colour noise + **instanced grass blades** (≈8000) that sway with the live wind, dark base → light tip |
| Trees | cone canopies | rounded blob canopies (2–3 icospheres) in two greens, tapered trunks; winter stays bare |
| Water | flat disc | ripple shader: two-tone bands moving slowly, light rim |
| Post | none | full-screen grading pass: lifted shadows, warm highlights, slight teal in shadows, soft vignette |
| Shadows | none | directional soft shadows (PCF), toggle in pause menu (default on) |
| UI | cream cards, orange | translucent dark glass panels, cream text, amber accent line, thin sans; buttons stay big |

## 2. Palettes (`src/palette.js`, pure)

```
spring: sky { zenith 0x5aa7c9, horizon 0xf3e4c3 }, sun 0xffe9c6, ground 0x8fae6a, grassTip 0xc9d97a, grassBase 0x4f7a3c, canopy [0x5f9a4f, 0x8bbf63], trunk 0x6f4d33, haze 0xb9cfd9, water 0x4d93b3
autumn: sky { zenith 0x6a9ab8, horizon 0xf7d6a1 }, sun 0xffd9a0, ground 0xb0a35a, grassTip 0xe0c26a, grassBase 0x7d6a34, canopy [0xd0742f, 0xe9a33a], trunk 0x5e4028, haze 0xd9c7ad, water 0x5e8fa3
winter: sky { zenith 0x8fb3cc, horizon 0xeef2f5 }, sun 0xfff2dc, ground 0xdde5ea, grassTip 0xeaf0f2, grassBase 0xa7b6bd, canopy [0x7d6a58, 0x9a8a78], trunk 0x4f4036, haze 0xdfe8ee, water 0xcfe0ea
```
Exported as `PALETTES[id]` and `paletteFor(chapter)`; chapter `look` blocks are replaced by these (the old `look` fields `bare`, `frost`, `groundLeaves`, `pondFrozen` remain as flags).

## 3. Implementation units

- `src/style.js`: `toon(color, opts)` material factory (shared gradient ramp), `outline(mesh, thickness)` inverted hull, `makeSky(palette)`, `makeGrass(count, radius, gy, palette)` with `setWind({x,z}, t)`, `makeWater(r, palette)` with `update(t)`, `createPost(renderer, scene, camera, palette)` with `render()` and `setSize()`.
- `garden.js` uses `toon` everywhere `lambert` was used, blob trees, sky dome, grass, water, palette colours; keeps all behaviour and the API.
- `butterfly.js` uses `toon` + outlines.
- `main.js` renders through `post.render()`; passes wind to grass; shadows toggle; `settings.shadows`.
- `index.html`/`ui.js`: restyled panels and HUD.

## 4. Verification

- `npm test` unchanged plus `tests/palette.test.js` (every chapter has a palette, colours are 24-bit ints).
- Screenshots of the three chapters in headless Chrome, judged against the target look; no console errors; frame time sanity (render a few seconds, no GPU errors).
