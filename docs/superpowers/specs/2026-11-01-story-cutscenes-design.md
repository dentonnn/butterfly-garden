# Story Spine and Cutscenes — Design Draft

**Date:** 2026-11-01
**Status:** DRAFT for author approval. No cutscene code is written until this document is approved (agreed in conversation).
**Player:** the author's daughter, 3y10m. She cannot read. Every story beat must work as narration + picture.

## Intent

The game currently tells a story in fragments: mission cards, gift text, end notes. Give it a spine a three-year-old can follow: who she is, what she wants, what happens next. Cutscenes carry the plot between chapters; the missions become the plot's events rather than abstract errands.

## Goals

- A named heroine with one simple want that carries across all four chapters.
- One short in-engine cutscene before each chapter (≤ 20 s, narration-driven, skippable) and a finale.
- Chapter goals re-worded as story events, without changing any mission rule or number.
- A single, gentle emotional arc: curiosity → effort → courage → rest → return.

## Non-goals

- No new missions, flowers, predators or mechanics.
- No text the child must read; no branching choices.
- No villain. The wasp, kite and birds remain weather-like dangers, not characters with malice.
- No voice acting beyond the narrator (no character voices for now).

## Anti-goals

- A cutscene she cannot skip or that blocks play for more than 20 seconds.
- A story that contradicts the existing ending text (spring's egg, winter's first bud, the bush's secret world).
- Anything sad, frightening, or dependent on understanding death/loss.

## The spine

**Butter** is a small butterfly in a garden. (Named by the author, 2026-11-02.)

| Chapter | Butter's want | What the chapter is, in her words | How the missions dress it |
|---|---|---|---|
| Intro (title) | To meet the garden | "This is Butter. She lives in a garden under a big sky. The flowers are waking up." | Title card narration |
| Spring | To wake the flowers | "The flowers are shy. They need a sip to open." | Each flower visit is "wake a sleepy flower"; gifts are things the garden gives back. |
| Autumn | To fly with her friends | "The wind is taking the leaves. Butter's friends are flying to a far meadow." | Wind, sunset and kite missions become the journey; the meadow flight is the destination. |
| Winter | To fill the pantry | "The nights are long. Butter fills the pantry so the garden has food till spring." | Deliveries are jars for the pantry; the kite at the end is the last hard flight home. |
| The Bush | To find the secret world | "One day a buddleia flower opened like a door. Butter went inside." | The macro world is the secret; the wasp is its guardian hum. |
| Finale | To come home | "Spring came back. A tiny egg opened, and a new butterfly said hello." | Ties spring's egg, winter's bud, and the bush's party together. |

## Cutscene list

Each beat = one narration line + a staged picture. Lines are 4–8 words. Total per scene ≤ 20 s at narrator pace.

1. **intro (title screen, before Start)** — 4 beats. Camera drifts over the garden at dawn; flowers are closed buds; Butter flutters into frame; a bud opens as the last line lands.
2. **spring-open** — 3 beats. Butter lands on a bud; it opens; the garden brightens.
3. **autumn-open** — 3 beats. Leaves blow; friends gather at the hedge; the hedge gap glows.
4. **winter-open** — 3 beats. Frost; pantry jars empty; Butter tucks in; one camellia glows.
5. **bush-open (unlock)** — 3 beats. The buddleia spike opens like a door; the camera dives into the macro world; everything is enormous.
6. **finale (after the bush)** — 4 beats. Spring garden, the egg opens, a new butterfly, the friends gather, Butter leads them.

## Shipped scaffolding (2026-11-02)

Before the cutscenes, a counting layer went in from the first play session: three petal pips that fill as she drinks, the narrator counting each sip, and a firefly guide that always leads to the next flower. This gives the story something concrete to hang a plot on ("do three things, then go home") without any cutscene code.

## System shape (for the plan, not built yet)

- New `src/story.js`: `SCENES` data (beats: `{ text, seconds, camera: { from, to, look }, stage: 'bud-open' | 'leaves' | 'frost' | 'door' | 'hatch' }`).
- New `src/cutscene.js`: a tiny player that takes over the camera and hero position, advances beats with the narration scheduler, and ends on Enter/Space or after the last beat.
- Garden gains stage hooks: `storyStage(name, t)` — e.g. open a bud, blow leaves, show frost, open the buddleia door, hatch the egg. These are small, opt-in animations; no physics.
- Chapter data gains `story: { open: 'spring-open', goal: '...' }`; mission cards keep their current text but the goal line in the HUD can use the story wording.
- Pause menu gets **Watch story again** (replays the current chapter's opening scene).
- Cutscenes never run during a flight; they run from the title card and between chapters.

## Decisions (answered by the author, 2026-11-02)

1. **Name: Butter.**
2. **Autumn ends at home** after the meadow trip ("and back" stays in the story).
3. **The wasp is scary but neutral.** It does not hunt her. It guards the bush and gets angry if she comes too close to what it is guarding. Keep a hook for making it a character later; do not make it a villain.
4. **The finale is the egg hatching** into a new butterfly.
5. **Cutscenes:** ≤ 20 s, narration auto-advances, Enter/Space skips, nothing else skips.
6. **Mission cards are dressed as story beats and made front and centre:** a large panel with a big picture glyph, one short line, the target colour, and the firefly on the card. Text stays short enough to be read aloud.

### The wasp, precisely

The fiction: a cross, busy guardian. It does not seek Butter out; it reacts when she trespasses near the flower it guards. This phase changes **narration and framing only** ("A wasp! It is cross. Stay away and hide on the leaf."), because the current trigger fires when she is *far* from her target. The mechanical change — trigger the encounter by proximity to the guarded flower instead of by distance from the target — is the **hook**: a separate, testable change for the next cycle, not part of this phase.

### Cards, precisely

A mission card becomes a story beat: a wide glass panel, a large glyph of the target flower, one short sentence in big type, the target's colour as an accent, and the firefly drifting across the panel. Same button, same keyboard behaviour. This is a UI change only; no new art assets.

## Acceptance (when built)

- Every cutscene ≤ 20 s, skippable with Enter/Space, replayable from pause.
- Story lines are 4–8 words and covered by the voice catalogue (same recording pipeline).
- No mission rule, flower, hazard or number changes.
- The story text is one file (`src/story.js`), so it can be edited without touching game code.
