# Kids Game Launcher — Brief for the Next Agent

**Written:** 6 Nov 2026, by the agent that built the butterfly-garden QoL, story and bush-generator phases.
**For:** a fresh agent with no context on this work.
**Status:** Not started. Decisions below are the parent's; the launcher still needs its own grill → design → plan → build.

---

## 1. The product

One thing Charlotte (~4 years old) launches, which opens any of her games. She plays on a MacBook with the **keyboard only** (arrow keys, Enter, Space). She cannot read.

Done means: from a single icon or window she reaches any game in **at most two presses**, without a browser chrome, an address bar, or a URL; big targets; no dead ends; and a way back to the launcher. A parent must be able to quit or escape quickly.

## 2. Decisions already made (do not re-litigate; confirm only if something conflicts)

- The launcher is a **separate project**, not a mode inside butterfly-garden. It gets its own grill and design doc.
- Order: butterfly-garden's QoL and story phases shipped first (they are done). The launcher is next.
- **Each game may need its own revamp before it is launcher-worthy**; those are separate cycles, not part of the launcher build. The launcher must not paper over a broken game.
- Keyboard-first. Touch is a wishlist item, not scope.
- Local-first and offline where possible. Nothing is published or shared publicly.
- No new art assets unless a game already has them; the launcher should reuse each game's colours/title rather than invent a brand.

## 3. The games, as verified on disk (6 Nov 2026)

| Game | Location | Shape | Server needed | Notes |
|---|---|---|---|---|
| **Butterfly Garden** | `~/butterfly-garden` (git, GitHub `dentonnn/butterfly-garden`, pushed) | ES modules + vendored Three.js + 167 voice clips | **Yes** — `./serve.sh` (127.0.0.1:8940, no-cache) | The most developed: 174 tests, per-chapter localStorage saves, story cutscenes, procedural gardens. Keyboard only. |
| **Penelope Pangolin** | `~/penelope-pangolin/index.html` | Single self-contained HTML (~30 KB) | No — opens from `file://` | Keyboard **and** touch; speaks its story; child's name configurable in one line; README documents controls. |
| **Alphabet Game** ("Alphabet Voice Game for Toddlers") | `~/repos/Alphabet Game/alphabet game.html` | Single HTML (~48 KB), git repo with `.netlify` | Probably no, **verify offline** | Poe export: CSP allows CDNs and references one remote `puc.poecdn.net` script. Confirm it works with no network before including. |
| **Strawberry Catcher** ("Charlotte's Strawberry Farm") | `~/repos/Strawberry Catcher/strawberry catcher.html` | Single HTML (~88 KB) | No | Has an `AGENTS.md` describing it as static and offline-first; recommends `python3 -m http.server` only as a convenience. |
| **Alligator Ice Cream** ("Gator's Ice Cream Adventure") | `~/Desktop/Alligator Ice cream poe-preview.html` | Single HTML (~86 KB), untracked | No | Not in a repo or project folder. It needs a home (new folder/repo) as part of its revamp. |

Excluded by the parent: **HM_Simple** (not one of hers).

Only Butterfly Garden uses `localStorage` today: keys `butterfly-garden.spring|autumn|winter|bush`, plus `butterfly-garden.settings` and `butterfly-garden.stats`. Saves are origin-scoped — the launcher's choice of ports/origins affects whether her progress survives.

## 4. Open questions for the launcher's own grill

Bring these to the parent with recommendations; do not decide alone.

1. **Form.** A local hub page served on one port with big game buttons and a fullscreen Chrome app window; or an Electron/Tauri wrapper; or a macOS app that spawns the servers? Recommend the lightest thing that gives a chrome-less window and a quit shortcut.
2. **How games are served.** Butterfly needs a server and relative asset paths; the rest are single files. Options: separate ports (saves stay per-port), one origin with path prefixes (shared storage but butterfly's relative URLs break), or `file://` for the single-file games. This decision determines whether her saves survive.
3. **Returning.** None of the games has a "back to launcher" affordance. Decide: a global hotkey handled by the wrapper, a small injected back button, or per-game changes (a revamp task).
4. **Fullscreen and child-proofing.** Kiosk window, no tabs/address bar; what quits it; how a parent force-quits; what a second press of Esc does.
5. **Selection model.** One highlighted tile + Enter (best for a 4-year-old) vs a grid of clickable tiles; arrow keys to move; spoken game names?
6. **Order and prominence.** Which game comes first; whether to show a game that is "resting" (broken/revamping) or hide it.
7. **Audio.** Browsers require a gesture before sound; the launcher's Start press can unlock audio for the session if the same window plays the game.
8. **Naming.** "Charlotte's Games", "The Game Garden", something else; a simple icon.

## 5. Constraints and gotchas

- Chrome refuses ES modules over `file://`; that is the only reason butterfly needs a server.
- Butterfly's `serve.mjs` disables caching deliberately (stale modules and clips were a real bug).
- The games are separate projects with their own repos/AGENTS files. Do not restructure them from inside the launcher.
- `~/AGENTS.md` applies: local deliverables, no auto-publishing, docs to the Obsidian vault, code with the repo. No hosted artifacts.
- Trust the existing workflow: grill → written design (`docs/superpowers/specs/`) → builder check → plan → inline build with tests → a fresh-context review → browser evidence via headless Chrome + CDP screenshots.
- The parent values evidence over claims: run the thing, screenshot it, and state limits.

## 6. Suggested first moves

1. Read `~/butterfly-garden/README.md` and `docs/handovers/2026-11-06-*.md` for house style.
2. Open each of the five games once and record: does it start from `file://`, does it need a network, what are its controls, what does it save.
3. Grill the parent on section 4 (one round, numbered questions, recommendations).
4. Write the launcher design doc, get approval, then plan and build.
5. Definition of done: two presses from launch to playing any game; back to the launcher works; a broken game cannot hang the launcher; butterfly's saves still load; a parent can quit in one deliberate action.

## 7. What not to do

- Do not merge the games into one codebase or refactor them from the launcher.
- Do not invent a visual identity across the games; let each keep its own.
- Do not ship the launcher as a public web page or upload it anywhere.
- Do not include a game that has not been verified to run offline.
