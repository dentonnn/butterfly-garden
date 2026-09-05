# Butterfly Garden — Batch 2 Design: Pause Menu, Chapter Loader, Autumn, Winter, Music Tracks

**Date:** 2026-09-05
**Status:** Approved in chat by Denton; ready for planning
**Builds on:** `2026-09-05-butterfly-garden-design.md` (spring chapter, shipped on main @ fcb87cf)

## 1. Scope

1. Pause menu on Esc: resume, helper wings, sound, chapter select, restart chapter, next track.
2. Chapter loader: chapters listed in an index, chosen by URL, progress saved per chapter.
3. Autumn chapter (5 missions): wind, sunset timer, hunting dragonfly, praying mantis, migration finale.
4. Winter chapter (5 missions): pantry goal, fastest nectar drain, closed flowers, sparrow and lizard.
5. Music: six generated tracks, each layered, rotating per mission with a crossfade.

Summer (the caterpillar chapter) is NOT in this batch. Its slot in the chapter list is reserved.

## 2. Chapter loader and progress

- `src/chapters/index.js` exports `CHAPTERS = [spring, autumn, winter]` and `getChapter(id)`.
- `main.js` reads `?chapter=<id>` from the URL (default `spring`). Switching chapters navigates to a new URL; the page reloads cleanly.
- Progress is saved under `butterfly-garden.<chapterId>`; a chapter's completion is recorded there (`done: true`) and shown as a tick in chapter select. All chapters are selectable at any time (the parent chooses).
- Spring's end screen now says: "Next chapter: Autumn." with a small note that Summer, the caterpillar chapter, comes later. The spring reward card ("See you in summer, little one") stays, because the egg story is true.
- Settings persist under `butterfly-garden.settings`: `{ helper, volume, muted }`.

## 3. Pause menu

- Esc toggles pause (also a ⏸ button top-right). Pausing sets `paused = true` exactly like a story card; the world keeps animating, the simulation stops. Esc while a story card or the title is shown does nothing.
- Contents: **Resume**, **Helper wings** slider (same as title, applies immediately), **Sound**: volume slider 0–100 and Mute toggle, **Music**: track name and a "Next track" button, **Chapter**: buttons Spring / Autumn / Winter with ✓ for completed, **Restart chapter** (clears that chapter's save and reloads).

## 4. Shared new mechanics (data-driven; chapters switch them on)

| Mechanic | Data | Rule |
|---|---|---|
| Wind | `mission.wind = { heading, strength }` (m/s) | `flight.step` accepts `opts.wind = {x, z}`; position drifts by wind each second. Gift `steady` halves it. Visual: streaming leaf particles in the wind direction. |
| Sunset | `mission.sunset = seconds` | Countdown shown as a small sun icon draining. Sky background lerps to dusk over the window. On expiry: she lands where she is, card "The night turned cold. Let's try again in the morning.", mission restarts (tank to start, target 0, position home). Gift `nightsight` adds 20 s. |
| Fence override | `mission.fenceRadius` | Overrides `chapter.fenceRadius` for that mission (migration). Hedge shows a gap on that side. |
| Predator cost | `chapter.predatorCost: 'third' | 'restart-leg'` | `third`: lose 1/3 tank (spring). `restart-leg`: lose 1/3 tank AND return to the start of the current leg (last flower or home). |
| Predator modes | `mission.predators = [{ type, mode, leg, hideWindow? }]` | Array (winter can have two per mission). Types: `bulbul`, `dragonfly` (circles low over the pond), `sparrow` (fast, default window 3 s), `mantis` (mode `lunge`: sits on the leg's target flower; announced at 6 m; hide = fold wings anywhere within the window, no leaf needed, then it drops off and the flower is safe), `lizard` (mode `ground`: triggers if she flies below 1.2 m within 6 m of it on its leg; hide = climb above 2 m within the window). |
| Closed flowers | `mission.open = [flowerIds]` | Only listed stations are open (heads shown); others show as closed buds and cannot be landed on. Omitted = all open. |
| Pantry goal | `chapter.goal = { type: 'pantry', deliveries: 5 }` | A pantry meter at home fills by 1/5 per delivery; the chapter ends when full. Missions still list flowers; a delivery is a home arrival with a full tank. |
| Drain rate | `chapter.drainRate` | Overrides `DRAIN_RATE` (spring 0.012, autumn 0.016, winter 0.024). Gift `fur` multiplies by 0.7. |

## 5. Autumn chapter ("When the Leaves Turn")

- Look: sky 0xf6c98a, ground 0x9db85a, trees orange/brown (0xd9772e, 0xb3541e), fallen leaves scattered on the ground, drifting leaf particles when windy. Pond unchanged.
- Predator cost `restart-leg`. Drain 0.016.
- Flowers (HK autumn bloomers) and gifts:

| Flower | Colour | Gift | Trait |
|---|---|---|---|
| Bidens 鬼針草 | white/yellow 0xfff1b0 | `steady` Steady wings: wind pushes half as much | migrating butterflies fly low and hug hedges |
| Eupatorium 泽兰 | pink 0xf2a1c9 | `nightsight` Night sight: 20 s more before sunset | Danaids gather on Eupatorium before roosting |
| Duranta | blue 0x6f8be8 | `glide` Glide: nectar drains 20% slower | gliding between flaps saves energy |
| Chrysanthemum | gold 0xffb000 | `compass` Compass: beam visible from anywhere, path brighter | butterflies use the sun as a compass |
| Cosmos | rose 0xff6f91 | `brave` Brave: hide window +2 s | resting with wings closed conserves heat |

- Missions:

| # | Card | Flowers | Conditions | Predators | Reward |
|---|---|---|---|---|---|
| 1 | "The leaves are turning. The wind is waking up." | bidens, cosmos, bidens | wind 1.2 m/s | none | leaves swirl at home |
| 2 | "Fly early. The sun goes down sooner now." | eupatorium, duranta, chrysanthemum | sunset 120 s | dragonfly pass (leg 1) | lanterns hang on the arch |
| 3 | "The dragonfly is hungry today. Watch the pond." | eupatorium, bidens, cosmos | wind 1.8 | dragonfly hunt (leg 0) | a roosting branch appears at home |
| 4 | "Something is sitting very still on the cosmos." | duranta, cosmos, chrysanthemum | sunset 110 s | mantis lunge (leg 1), dragonfly hunt (leg 2) | friends gather at the roost |
| 5 | "Time to fly with the others, to the far meadow and back." | meadow-eupatorium, meadow-bidens, chrysanthemum | wind 2.2 (headwind out), sunset 150 s, fenceRadius 70 | sparrow pass (leg 2) | the flock takes off together |

- Meadow: two stations at ~55 m beyond the hedge gap (the gap faces -x). Hedge gap only rendered when the mission overrides the fence.

## 6. Winter chapter ("Food for the Winter")

- Look: sky 0xe8f0f7, ground 0xc9d3c2 with frost sparkle, bare trees (trunk + a few brown cones), closed buds on stations not in `mission.open`. Pond frozen (pale disc).
- Goal `pantry`, 5 deliveries. Predator cost `restart-leg`. Drain 0.024. Sparrow hide window 3 s.
- Flowers (HK winter bloomers) and gifts:

| Flower | Colour | Gift | Trait |
|---|---|---|---|
| Camellia 山茶 | red 0xd7263d | `fur` Fur coat: nectar drains 30% slower | hairy bodies hold heat |
| Bauhinia 洋紫荊 | purple 0xb04fb0 | `sunseeker` Sun seeker: sun patches glow, faster in sun | basking in winter sun |
| Aloe | orange 0xff7a1a | `quick` Quick wings: 15% faster | short bursts between shelters |
| Winter lantana | orange 0xff8a3d | `store` Big delivery: a delivery fills the pantry by 2/5 | some butterflies overwinter as adults |
| Ivy | green-yellow 0xc8d84a | `sharp` Sharp eyes: predators announced earlier (+1 s) | eyes see ultraviolet |

- Missions (open sets differ each mission so she must find the beam):

| # | Card | Flowers | Open | Predators | Reward |
|---|---|---|---|---|---|
| 1 | "Frost! Only a few flowers are awake. Let's fill the pantry." | camellia, ivy, camellia | camellia, ivy | none | pantry 1/5 |
| 2 | "The sparrow is hungry too. Hide fast." | bauhinia, camellia, aloe | bauhinia, camellia, aloe | sparrow pass (leg 1) | pantry 2/5 |
| 3 | "Stay high. Something cold is waiting in the grass." | aloe, ivy, lantana | aloe, ivy, lantana | lizard ground pass (leg 0), sparrow hunt (leg 2) | pantry 3/5 |
| 4 | "The coldest day. Every sip counts." | lantana, bauhinia, camellia | lantana, bauhinia, camellia | sparrow hunt (leg 0), lizard ground hunt (leg 1) | pantry 4/5 |
| 5 | "One more delivery and we can sleep till spring." | camellia, aloe, bauhinia | all | sparrow hunt (leg 1), sparrow hunt (leg 2) | pantry full; end: "We made it. The first spring bud is opening." |

## 7. Music tracks

- `src/music/tracks.js` exports six tracks: `{ id, name, tempo, pad: [freqs], scale, patterns: { pluck, bass, chimes, melody2 }, shaker: 'eighths' | 'sparse' }`. Names: Morning Meadow (C major, 84), Lantana Waltz (F major, 96), Pond Reflections (A minor, 72), Autumn Wind (D dorian, 92), Migration (E minor, 100), Frost (A minor sparse, 66).
- Each chapter lists `tracks: [ids]`; mission `n` plays `tracks[n % tracks.length]`. Switching crossfades the music bus over 1.5 s; unlocked layers stay unlocked.
- `audio.setTrack(track)` replaces patterns and tempo and retunes the pad. Pause menu shows the track name and "Next track".

## 8. Testing

- Unit: wind drift and fence override in `flight.js`; sunset expiry, predator cost `restart-leg`, closed-flower landing refusal, pantry deliveries and chapter end, drain override and `fur`/`glide` in `missions.js`; mantis and lizard encounter rules in `hazards.js`; chapter data validation for all three chapters (flower ids, legs in range, open sets valid).
- Play: each chapter's five missions in headless Chrome with real pointer clicks; pause menu open/close; chapter switching; track switching audible in a real browser (Denton).
