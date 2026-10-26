# Bush Chapter Design: "Inside the Butterfly Bush"

Bonus fourth chapter for the Butterfly Garden Three.js game. Completing all three
seasons (Spring, Autumn, Winter) unlocks a macro playground: the butterfly, shrunk
to ~0.85× scale, explores a giant flowering buddleia bush — open pockets and short
leaf tunnels, not tight corridors — with a new wasp predator and 5 new flowers,
missions, and rewards. Unlocked via the menu (soft lock) or `?chapter=bush`.

## Decisions (user-confirmed)
- **Unlock:** soft lock — UI shows `🔒 The Bush` until all three seasons are done,
  button stays clickable; `?chapter=bush` URL always works (dev escape hatch).
- **Structure:** macro playground, open pockets + short leaf tunnels.
- **Predator:** wasp (reuses existing leaf-hide encounter machinery).
- **All optional extras accepted:** hero scale 0.85×, slower bush cruise 3.4 m/s
  (`flight.cruise` via `opts.cruise`), dragonfly cameo at the dew pool (scenery),
  leaf-rustle ambience (`audio.setAmbience('leaves')`), winter-unlock note on the
  season end screens, friend-gathering finale (5 butterflies).

## Locked tuning
fence 30 · drainRate 0.014 · predatorCost 'third' · fogDensity 0.017 ·
camera {dist 5.2, height 2.2, look 2.6} · heroScale 0.85 · flight.cruise 3.4 ·
landingRadius 2.4 · floralScale 2.6 · leafScale ~3 · floraScale 2.6 ·
flowers h 2.2–3.6 · webs r≈1.8 · thorn-branches r≈0.5 ·
trunks r = h×0.16, top = h×2.2 (bush-aware) · outline thickness 0.08–0.1.

## Flowers & rewards (5)
| Flower id | Gift | Reward effect |
|---|---|---|
| buddleia-spike | feast | bigger fill |
| lantana-cluster | leafroof | longer hide |
| verbena | greenpath | brighter path |
| clover | pollen | sun speed |
| salvia | dew | slower drain (×0.75) |

## Missions (5)
1. Light shafts reward.
2. Wasp pass + dew-beads reward.
3. Wasp hunt + pollen reward.
4. Wasp hunt + lookout reward.
5. Wasp hunt + flock (friend-gathering finale).

## Rewards
`bush.reward(effect)` toggles groups hidden initially: light-shafts, dew-beads,
pollen sparkle, lookout perch glow. `flock` handled by main.js (`ensureFriends(5)`).

## Voice
`narration.js` INTRO.bush / END.bush / GOTO×5 / SYSTEM.wasp + 'oof-wasp'.
Build last: `node tools/build-voice.mjs` (macOS `say`, prefers "Matilda (Enhanced)";
records only new lines).

## Music
Track id `bush` — "Under the Leaves": tempo 78, steps 32, pad ['D3','A3','E4'],
shaker 'sparse'; needs pluck/bass/chimes/melody2 arrays of 32. Chapter tracks:
['bush','meadow','bush','waltz','bush'].

## Chapter data (`src/chapters/bush.js`)
- palette `bush` in `palette.js`: deep jade canopy 0x2f7a3a / 0x63b554, gold
  backlight, dark soil 0x5d4a33, green haze 0xa8c69a, dew water 0x9fd8c8.
- biome 'bush', fogDensity 0.017, heroScale 0.85, cruise 3.4, landingRadius 2.4,
  floraScale 2.6, leafScale ~3, shadecold disabled (`inShade` would chill
  everywhere under canopy).
- hazards: webs r≈1.8, thorn-branches r≈0.5.
- ring trees (decorative stems) at radius 31–35 (must be >21 and ≤ R+5=35 to
  survive layout band rule); inner stems come from auto-generated trunk hazards.
- pond {x:-9, z:12, r:3.5}; sunlight {x:16, y:26, z:-12}; wind heading 0.4,
  strength 0.35; fenceRadius 30.
- Chapter tracks ['bush','meadow','bush','waltz','bush']; endTitle
  "🌿 A world inside a bush"; title "Inside the Butterfly Bush";
  subtitle "The Bush".

## Pure props helper (`src/bush.js`)
`bushProps(chapter)` — seeded `mulberry32(chapter.seed*977+13)` — returns
`{near, canopy, shafts, dew}`. buildBush(chapter, props) returns
`{update(dt,t), reward(effect)}`. Corridor test over 50 seeds asserts near props
≥2.2 m from every mission leg, near y 1.0–6.0, canopy y ≥9. Canopy (≥8 m up)
NOT occluders; only near-field petals/leaves/stems join `fadeOccluders`. Sampled
camera views (2026-10-23 review, seeds 7 and 177, flower heights and a climb to the
6 m ceiling) found no reproducible canopy obstruction of the hero, so the exclusion
stands; see `docs/reviews/2026-10-23-bush-remediation-validation.md`.
Outlines on macro props use world-space thickness 0.08–0.1.

## garden.js gating (lines verified)
- Suppress: grass:167, sparkles (169, gate `!look.frost`), hedge 182-183,
  standard trees 185, clouds 196-201.
- `applyReward` bush cases:313 for the four toggle groups.
- Bush-aware scaling: target ring 1.3–1.7 m (48), hide-leaf glow ring (118),
  wind-leaf tint (238), flower station `makeFlowerStation(f, gy, floraScale)` ~242,
  fog density 151.
- `buildBush` called after occluders exist; `bushUs.update` hooked in garden.update.

## main.js wiring
- LEAF_TYPES:26 add wasp entry; hero scale:63; chapterList:42; end-screen next:145.
- Wasp reuses bird encounter machinery (`maybeStartEncounter`, `birdPose`,
  `audio.setDanger`) but has 3 hardcoded "bird" text paths (326, 343, 368) to
  make predator-aware.
- Gifts hooks: hide window 322 (+`leafroof` beside eyespots/brave); sun speed
  405-408 (+`pollen` beside sunwings/sunseeker); path brightness 456
  (+`greenpath` beside scent/compass); drain missions.js:31 (+`dew` ×0.75 beside
  `fur`); fill missions.js:49 (+`feast` beside `bigsip`).
- Camera view 492-499 from chapter; landing radius 439; wind heading.
- Ambience call after `audio.start()`; winter unlock note on end.

## butterfly.js / audio.js
- `makeWasp()` ~1.2 scale, yellow/black, translucent wings, `update(t)` flap.
- audio: `buzz` SFX (SFX map ~119-132) + `setAmbience('leaves')` loop.

## layout.js
- Bush-aware trunk hazards: r = h×(biome==='bush' ? 0.16 : 0.06),
  top = h×(bush ? 2.2 : 0.5). Trees band rule (89-92) keeps ring stems.

## layout / tests impact
- `generateLayout(chapter, seed)` covers the new chapter automatically (all
  CHAPTERS-loop tests). Exactly-count tests to update:
  chapters.test.js:6 (ids array + 'wasp' predator allowlist:26),
  tracks.test.js:17 (TRACKS.length 6→7).
- New: tests/unlock.test.js, tests/bush-corridor.test.js; missions.test.js
  dew/feast cases.

## Flight / missions hooks
- flight.js (~85): `opts.cruise` defaulting to RATES.speed.
- missions.js drain:31 `dew` ×0.75; fill:49 `feast`.
