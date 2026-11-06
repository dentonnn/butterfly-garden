# Bush Structure Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the bush 1.6× bigger and give it a seeded zone generator: stem forests, cathedrals, petal plateaux, leaf bridges and dew marshes — always navigable, always clear of mission legs and flowers.

**Architecture:** A new pure module `src/bush-zones.js` produces zones, structural stems and structure descriptors from the seed. `src/layout.js` places them (stems become trees and trunk hazards), `src/bush.js` builds their meshes from the existing primitive kit. `src/chapters/bush.js` grows the fence and slows the drain.

**Tech Stack:** Native ES modules, vendored Three.js r170, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-06-bush-structure-generator-design.md` (builder-check resolutions are binding).

## Global Constraints

- Bush only; seasons untouched.
- No new art assets; no new flowers, gifts, missions or predators.
- Structural stems are the only new colliders; decorative shapes never push her.
- Heights above local ground: decorative structures ≤ 5.5 m; canopy ceiling unchanged.
- Deterministic per seed.
- Existing tests keep passing (bush occluders, hide marker, corridor).

## Review Focus

1. A mission leg crossing a zone: every stem stays ≥3 m from the leg, so she can always fly it.
2. A flower inside a dense zone: no stem within 4 m, and the flower stays visible.
3. The rim at 0.97R: it must not trap her between the fence at 0.8R and the rim.
4. 100 seeds: no zone outside the fence, no zone overlap, no seed without an `open` zone.
5. Frame budget: bounded prop counts; no unbounded loops.

---

### Task 1: Pure zone generator

**Files:** Create `src/rng.js` (move `mulberry32`), modify `src/layout.js` (re-export), create `src/bush-zones.js`, `tests/bush-zones.test.js`.

**Interfaces:** `bushZones(chapter, seed)` → `{ zones: [{x,z,r,kind,landmark}], stems: [{x,z,h}], structures: { petals, leaves, bridges, canopy, mist } }`.

- [ ] **Step 1: failing tests** — determinism; 4–6 zones; kinds from the table; one `open`; centres in the disc with `r` 6–12; centres ≥10 m apart; stems ≥3 m from every mission leg and ≥4 m from every flower; every stem inside `R − 2`; petals/leaves/bridges ≤ 5.5 m above local ground; 100 seeds all pass.
- [ ] **Step 2: run, watch fail.**
- [ ] **Step 3: implement** the generator with rejection sampling and the exclusion list from the spec.
- [ ] **Step 4: run the test file** — pass.
- [ ] **Step 5: commit** `feat(bush): seeded zone generator`.

### Task 2: Layout integration and bush sizing

**Files:** Modify `src/layout.js`, `src/chapters/bush.js`; test `tests/layout.test.js`, `tests/bush-zones.test.js`.

**Interfaces:** layout attaches `zones` to the returned chapter; bush flowers at 0.38R–0.72R; hide leaves 0.25R–0.6R (8–10); thermals 0.3R–0.6R; authored trees at 0.95R; stems become trees + trunk hazards.

- [ ] **Step 1: failing tests** — across 100 bush seeds, flower radii within 0.38R–0.72R; ≥8 hide leaves; every stem has a matching trunk hazard with `r = max(0.4, h*0.16)` and `top = h*2.2`; the chapter carries `zones`.
- [ ] **Step 2: run, watch fail.**
- [ ] **Step 3: implement** the bush branch; set `fenceRadius: 48`, `drainRate: 0.010`.
- [ ] **Step 4: `npm test`** — pass.
- [ ] **Step 5: commit** `feat(bush): bigger stage, scaled leaves and thermals, generated stems`.

### Task 3: Build zone meshes

**Files:** Modify `src/bush.js`, `src/garden.js` (pass `chapter.zones` to `bushProps`); tests `tests/bush-occluders.test.js`, `tests/bush-zones.test.js`.

**Interfaces:** `bushProps(chapter)` skips the `open` zone; `buildBush` adds zone structures under a `zonesG` group, with petals/leaves/bridges as non-colliding decoration, canopy as non-occluder.

- [ ] **Step 1: failing tests** — for a bush chapter, the built scene contains zone meshes (count matches the descriptor count); near props avoid the open zone's disc; no zone mesh is added to `occluders` except stems (which come via trees).
- [ ] **Step 2: run, watch fail.**
- [ ] **Step 3: implement** the mesh builders.
- [ ] **Step 4: `npm test`** — pass.
- [ ] **Step 5: commit** `feat(bush): draw zones — plateaux, bridges, cathedral, dew marsh`.

### Task 4: Browser evidence and docs

**Files:** Create `docs/reviews/2026-11-06-bush-structure-validation.md`; update README/handover.

- [ ] **Step 1: headless smoke** — load `?chapter=bush`; confirm the garden builds with zones; fly a mission leg with `__bgJump`/teleport; screenshots showing ≥3 distinct zones; no console errors; record occluder/zone counts.
- [ ] **Step 2: full `npm test`.**
- [ ] **Step 3: validation record + README + handover; commit.**
