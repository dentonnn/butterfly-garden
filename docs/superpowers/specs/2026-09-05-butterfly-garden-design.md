# Butterfly Garden — Design Spec

**Date:** 2026-09-05
**Status:** Approved in brainstorming with Denton; ready for implementation planning
**Players:** Charlotte (3.5, nearly 4) at the controls, Denton reading aloud beside her
**Platform:** Mac, in the browser, offline, single folder, no install

## 1. Concept

A 3D butterfly flight game set in one garden across four seasons. The player pilots a
butterfly out from the butterfly garden (home), collects nectar from real Hong Kong garden
flowers, avoids hazards, hides from gentle predators, and flies home. Each return home
enriches the garden and advances a story told in one-sentence cards read aloud by a parent.

Three goals, in priority order:

1. **Fun** — the feel of flying: flutter, wind, swooping around a web, a bird's shadow.
2. **Educational** — the rules ARE the biology. Butterflies need sun to fly, find flowers by
   scent, hide by folding wings, taste bad from milkweed, and lay eggs only on host plants.
3. **Story** — seasons in one garden. Spring ends with an egg; summer is the caterpillar's
   chapter; autumn the migration; winter the hunt for the last flowers.

Chapter one (this spec's build target) is **one spring afternoon**.

## 2. Flight model and controls

The butterfly flies forward at a constant gentle speed with a visible flutter (vertical bob
plus wing beat). There is no throttle. The player controls direction only.

| Input | Effect |
|---|---|
| Left / Right arrow, or horizontal mouse drag | turn (yaw) |
| Up / Down arrow, or vertical mouse drag | climb / dive (pitch, clamped) |
| Space, or click | fold wings and hold still (hide) |

Three assists keep a small child safe while preserving free flight:

1. **The magnet.** Each frame the heading blends toward the current target by a small
   proportional gain `k` (`heading += k * angleToTarget`). Player input is added on top and
   wins while held. Left alone the butterfly reaches the flower in roughly ten seconds with a
   natural wobble. `k` is exposed as a "helper wings" slider (0 = free flight, high = rail).
2. **Soft floor and ceiling.** Below ~0.5 m or above the tree tops the pitch assist pushes
   back into the cruise band. No ground crashes, no flying away.
3. **The fence.** Near the garden edge the magnet strengthens and points home, curving the
   butterfly back without an invisible wall.

**Camera:** chase, behind and slightly above, short lag, never rolls. Horizon stays level in
every turn.

**Flight path:** a dotted line of light from butterfly to target, recomputed each frame as a
gentle curve, plus a soft vertical beam rising from the target flower. It is a suggestion,
not a rail.

## 3. The garden

One garden, roughly football-pitch sized, seen from butterfly height. **Home** is at the
centre: a patch of tall flowers, a small arch, and a hollow log where nectar is stored.
Home is always safe: no hazards or predators inside the home patch.

All geometry is low-poly, flat-shaded and built in code (stems, petal shapes, cones,
spheres, discs). No image or audio assets.

Chapter one has five flower stations in a rough ring around home:

| Flower | Colour | Fact carried | Gift on first landing | Real trait |
|---|---|---|---|---|
| Lantana | orange and pink | favourite of most HK butterflies | **Sun wings** — faster in sunlight | basking to warm flight muscles |
| Ixora | red | clusters = many sips per landing | **Big sip** — each landing fills more | deep proboscis reach |
| Buddleia | purple | "butterfly bush" | **Sweet scent** — path brighter, beam visible further | antennae scent-finding |
| Milkweed | yellow | host plant, caterpillars live here | **Bad taste** — birds hesitate longer | stored milkweed toxins |
| Hibiscus | big red | bees compete for it | **Eye spots** — longer hide window | eyespots startle predators |

Gifts are permanent, purely helpful, never make the game harder, and show as small icons
beside the nectar tank. Later chapters add flowers with new gifts.

## 4. Mission loop

1. At home, one flower lights up, the path appears, and a one-line story card is shown for
   the parent to read.
2. Fly there. Hazards sit on or near the direct line (Section 6).
3. Landing is automatic on contact: a gentle snap onto the petals, a drinking animation,
   the nectar tank fills by one third (more with Big sip). First landing grants the gift.
4. The next flower lights. After three flowers the tank is full and home lights up.
5. Fly home. Landing pours nectar into the log and the garden changes as a reward.
6. The next mission begins from home.

**Nectar tank as fuel.** It drains slowly in flight. If it empties away from a flower the
butterfly does not crash: she tires, drifts lower, and the magnet strengthens toward the
nearest flower where she recovers. Teaches that butterflies must feed often, without
punishment.

**Spring chapter — five missions.**

| # | Opening card (read aloud) | Reward on returning home |
|---|---|---|
| 1 | "It's warm today. Let's see what's blooming." | a friend butterfly lands at home |
| 2 | "The lantana smells sweetest in the afternoon sun." | a new lantana blooms |
| 3 | "The dragonfly says there's ixora on the far side of the pond." | lily pads appear on the pond |
| 4 | "A shadow! Birds are hungry in spring. Remember the hiding leaf." | the friend shows her the milkweed |
| 5 | "Time to find the milkweed. Our caterpillars can only eat that one plant." | she lays an egg on the milkweed; card: "See you in summer, little one." |

## 5. Music and sound

All audio generated with the Web Audio API. The soundtrack is layered: every layer runs in
sync from the start and "unlocking" ramps its gain from 0 to 1, so nothing restarts.

| Moment | Sound |
|---|---|
| Garden base | soft pad plus bird chirps |
| Lantana reached | plucked melody layer |
| Ixora reached | gentle bass layer |
| Buddleia reached | shaker rhythm layer |
| Milkweed reached | chimes layer |
| Hibiscus reached | second melody layer |
| Flying home, tank full | all unlocked layers together |
| Arrival home | short fanfare |
| Predator appears | music drops to a low held note until resolved |
| Hide success | chime |
| Startle | squeak |

Layers unlocked in a chapter persist for the rest of the chapter. Music alone tells the
player where she is in a mission, without reading.

## 6. Hazards and predators

**Obstacles** (still, placed on or near the direct line so the magnet meets them unless
the player steers):

| Obstacle | Effect |
|---|---|
| Spider web between stems | caught in silk; wiggle free by tapping left/right a few times |
| Low branch | soft bounce, no cost |
| Rain patch (sprinkler) / shade | slows flight, butterfly shivers; fact: butterflies need sunshine to fly |

No obstacle ever loses nectar.

**Predators — chapter one (gentle, late, groundwork for escalation):**

- Missions 1–3: none.
- Mission 4: the bulbul appears once and only flies past. Shadow crosses the ground, music
  drops, a hide leaf glows. Whatever the player does, the bird leaves. Hiding earns the
  chime and the camouflage fact card. Not hiding costs nothing. This is a rehearsal.
- Mission 5: the bulbul appears once and may swoop. A swoop startles only: short tumble,
  squeak, loses one third of the tank. Then straight back to flying.
- The dragonfly is **friendly** in chapter one: it flies ahead over the pond and shows the
  way to the next flower.

**The hide moment.** When a predator is announced the player has ~4 s (6 s with Eye spots;
plus a hesitation with Bad taste) to fly to the glowing leaf and press Space. Camera moves
in close, wings fold, the predator circles and leaves. Fact card: "Folded wings show the
brown underside, so the bird thinks she's a leaf."

**Escalation ladder (later chapters, recorded for continuity):**

| Chapter | Predator | Cost of being caught |
|---|---|---|
| Spring | bulbul, one pass | at most a third of the tank |
| Summer | bulbul + lizard near the ground | a full tank |
| Autumn | dragonfly turns hunter over the pond; praying mantis on one flower | restart the flight from the last flower |
| Winter | sparrow, while flowers are rare | as autumn; stakes feel real because nectar is scarce |

Every new predator gets one free pass before it can touch the player.

## 7. Story and learning beats

- One sentence card at mission start and on arrival home, for the parent to read.
- Facts appear only at the moment the player just did the thing (fold wings, shiver in
  rain, land on ixora). Never a quiz, never a wall of text.
- A **Discoveries** page on the home screen collects every fact and gift found, with a
  picture, for parent and child to revisit.

## 8. Structure

One folder, one HTML entry file, plain JavaScript ES modules, Three.js vendored locally so
it runs offline over `file://` or a trivial static server.

| File | Responsibility | Depends on |
|---|---|---|
| `index.html` | entry, canvas, loads modules | — |
| `src/flight.js` | butterfly position, heading, magnet, floor/ceiling/fence assists. Pure maths, no rendering | nothing |
| `src/garden.js` | builds the world from a chapter data file | Three.js, chapter data |
| `src/missions.js` | mission state machine: lit flower, tank, gifts, arrival effects, rewards | chapter data |
| `src/hazards.js` | webs, branches, rain, predator encounter timer and hide logic | flight state |
| `src/audio.js` | layered music and sound effects | Web Audio API |
| `src/ui.js` | tank, gift icons, story cards, discoveries page, helper-wings slider | missions state |
| `src/chapters/spring.js` | data only: flowers (name, colour, position, fact, gift), hazards, missions, cards | nothing |
| `vendor/three.module.js` | pinned Three.js | — |

Summer is a new data file under `src/chapters/`, not new code. The chapter data file is
where Charlotte contributes: flower colours and positions are plain values.

## 9. Testing

- **Unit tests** (Node, no browser): `flight.js` (magnet converges on target, floor and
  ceiling clamp, fence turns home, input overrides magnet) and `missions.js` (three
  landings fill the tank, gifts granted once, mission sequence and rewards, tank-empty
  recovery, startle loses one third).
- **Play tests**: garden, audio, camera and UI are checked by playing, with Charlotte as
  the final judge of "fun".

## 10. Out of scope for chapter one

Summer, autumn and winter content; multiple butterfly species; touch or gamepad controls;
save games beyond a simple local progress flag; any networked feature.
