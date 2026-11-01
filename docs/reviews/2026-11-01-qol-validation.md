# QoL Phase — Validation Record

**Date:** 2026-11-01
**Plan:** `docs/superpowers/plans/2026-11-01-qol-camera-instrumentation-voice.md`
**Spec:** `docs/superpowers/specs/2026-11-01-qol-camera-instrumentation-voice-design.md`

## Environment

| Item | Value |
|---|---|
| Machine | Apple M2, macOS |
| Browser | Google Chrome 156, headless (`--headless=new`), ANGLE Metal |
| Viewport | 1280 × 800 |
| Server | `node tools/serve.mjs 8941` (isolated port and profile; the user's `8940` origin untouched) |
| Driver | Chrome DevTools Protocol over Node's built-in WebSocket (no new dependencies) |
| Audio | Not listened to. Clips checked for duration and manifest hashes only. |

## Test results

| Command | Result |
|---|---|
| `npm test` | **133 pass, 0 fail** (was 107 before this phase) |
| `node --test tests/camera.test.js` | 9 pass |
| `node --test tests/garden-fade.test.js tests/bush-occluders.test.js` | 9 pass |
| `node --test tests/stats.test.js` | 11 pass |
| `node --test tests/narration-length.test.js` | 3 pass |
| `node --test tests/voice-clips.test.js` | 3 pass |

Every new test was watched fail first. Two defects were caught only by execution, not by the unit tests:

1. **Browser boot crash (Critical, fixed).** `makeStallTracker` called its injected `now()` at construction, but `main.js` created it before the game clock existed, so the page died on a TDZ `ReferenceError` and never booted (`window.__bg` undefined, zero canvases). Found by the first headless smoke. Fixed by making the tracker lazy; regression test: `the stall tracker does not call now() until its first update` (RED → GREEN).
2. **Boom floor too tight (design defect, fixed).** The spec's 1.6 m floor produced an unreadable close-up — wings filling the frame — in the first real screenshot. Ruling: floor raised to 2.8 m; the fade is what keeps her visible. Spec updated, camera tests updated.

## Browser checks

All runs used a throwaway Chrome profile; screenshots in `docs/reviews/qol-2026-11-01/`.

| ID | Check | Setup | Result |
|---|---|---|---|
| boot | Game boots and `__bg` exists | fresh profile, `?chapter=spring` | **pass** |
| camera/blocked | A canopy placed between camera and butterfly shortens the boom | teleport to canopy centre + 2 m along heading 0 (paused run) | **pass** — boom 0.245, horizontal distance 1.47 m, 3D boom 1.56 m ≈ floor |
| camera/floor | The boom never passes the 2.8 m floor in practice | same, with the raised floor | **pass** — boom 0.428, distance 2.81 m |
| camera/clear | The boom relaxes back to full when the view clears | teleport to open air at home | **pass** — boom 0.999, distance 5.95–5.99 m |
| fade/hit | An occluder between the shortened camera and her fades to 0.12 and its outline hides | direct `fadeOccluders` through a canopy | **pass** — opacity 0.12 |
| fade/restore | The same occluder returns to 1 when clear | clear ray | **pass** — opacity 1 |
| stats/record | A blocked stretch is recorded once, not per frame | blocked 4.9 s, then clear | **pass** — `blockedSeconds 4.95`, `blockedEvents 1`, `worstBlock 4.95` |
| stats/persist | The store survives a reload | `save(true)` then `Page.reload` | **pass** — `spring` chapter present after reload |
| visual | She is readable behind foliage | mid-flight screenshot, fresh save | **pass** — `camera-blocked.png`, `camera-clear.png` |
| voice/clips | All 145 clips match the catalogue | `voice-clips.test.js` | **pass** |
| voice/duration | A sample of clips is a sane length | `afinfo` | **pass** — intro 2.67 s, card 2.43 s, gift 2.86 s |

## What this record does not claim

- No human listening test of the Kokoro voice. The author must decide whether `af_heart` still sounds mechanical; if so, escalate to a cloud voice through the same pipeline.
- No child play session. The top-three polish items still require the author's observed session and the **Copy report** output.
- Performance was not measured beyond "the headless run stayed responsive". The three-ray fade plus one-ray boom is four raycasts per frame against the occluder list (hedge 60, trees, bush props); R8's deferral still stands.
- Autumn/winter/bush camera modes were covered by unit tests (mode floors) and not individually screenshot.
