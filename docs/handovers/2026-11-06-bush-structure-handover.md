# Bush Structure Generator — Handover

**Written:** 2026-11-06
**State:** The bush is 1.6× bigger and its structure is generated per seed. Seasons are unchanged.

## What shipped

- **Size:** bush fence 30 → 48 m; flowers spread 0.37R–0.73R; hide leaves 0.24R–0.61R (8–10 of them); thermals 0.3R–0.6R; the eight authored trees moved to 0.95R; nectar drain 0.014 → 0.010.
- **Zones:** `src/bush-zones.js` generates 4–6 zones per seed from {stemforest, cathedral, petalplateau, leafbridge, dewmarsh, open}, always with one open breathing space. Zones are ≥10 m apart and inside the fence.
- **Structure:** stem forests with 4–7 real colliders (at least one structural stem per bush, plus a 10-stem rim at 0.97R), petal plateaux at 2.5–5.4 m, leaf bridges, cathedral canopies, dew-marsh leaves and mist. Zone decorations fade when they block the camera.
- **Clearance is enforced by construction and tests:** stems ≥3.2 m from every mission leg, ≥4.2 m from every flower, ≥3.2 m from hide leaves; near props stay out of the open zone.
- **Budget:** ≤22 stems, ≤40 decorative shapes; 61 fps in headless Chrome.

## What needs you

1. **Fly the bush and judge the size.** Is 48 m right, or still small/large? `fenceRadius` in `src/chapters/bush.js` is the single number.
2. **Look for empty or crowded seeds.** The seed is per save; Pause → Shuffle garden gives a new one. Tell me which seeds feel wrong.
3. **The wasp** still uses its old trigger; the territorial hook remains open (trigger near the flower it guards).

## Next, if this works

Reuse the zone generator for the seasons: the same module can take a season chapter and place stem forests/plateaux around the flower ring — with different palettes and a smaller radius. That is a separate cycle.

## Commands

```sh
./serve.sh
npm test                                  # 169 tests
node -e "import('./src/layout.js').then(async m => { const {getChapter} = await import('./src/chapters/index.js'); console.log(m.generateLayout(getChapter('bush'), 7).zones.zones); })"
```
