// Procedural garden layout. Pure and seeded: the same chapter + seed always gives the same garden.
// Keeps every identity (flowers, gifts, missions, predators, look, weather) and re-places everything.
import { bushZones } from './bush-zones.js';
import { mulberry32 } from './rng.js';
export { mulberry32 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

export function generateLayout(chapter, seed) {
  const rng = mulberry32(seed);
  const rand = (a, b) => a + rng() * (b - a), ang = () => rand(0, Math.PI * 2);
  const home = chapter.home, R = chapter.fenceRadius, bushWorld = chapter.biome === 'bush';
  const ringDist = () => bushWorld ? rand(0.38 * R, 0.72 * R) : rand(11, 22);
  const polar = (a, d) => ({ x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d });
  const tryPlace = (make, ok, tries = 60) => { for (let i = 0; i < tries; i++) { const p = make(); if (ok(p)) return p; } return null; };

  // pond and hills
  const pa = ang();
  const pond = { ...polar(pa, 14), r: chapter.pond.r };
  const hills = [];
  const nHills = 3 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < nHills; i++) { const p = polar(ang(), rand(8, 24)); hills.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), r: +rand(6, 10).toFixed(1), h: +rand(1.2, 2.6).toFixed(2) }); }

  // flowers
  const garden = chapter.flowers.filter(f => !f.meadow), meadow = chapter.flowers.filter(f => f.meadow);
  const placedGarden = [];
  const base = ang();
  garden.forEach((f, i) => {
    const slot = base + i * Math.PI * 2 / garden.length;
    const p = tryPlace(() => polar(slot + rand(-0.3, 0.3), ringDist()),
      p => dist(p, home) >= 9 && dist(p, pond) >= pond.r + 3 && placedGarden.every(q => dist(p, q) >= 8), 120)
      ?? tryPlace(() => polar(slot + rand(-0.6, 0.6), ringDist()), p => dist(p, pond) >= pond.r + 3 && placedGarden.every(q => dist(p, q) >= 8), 200)
      ?? polar(slot, 22);
    placedGarden.push({ ...f, x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
  });
  const meadowHeading = ang();
  const placedMeadow = meadow.map((f, i) => { const a = Math.PI / 2 - meadowHeading + (i - (meadow.length - 1) / 2) * 0.22; const p = polar(a, rand(54, 60)); return { ...f, x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; });
  const flowers = [...placedGarden, ...placedMeadow];
  const byId = Object.fromEntries(flowers.map(f => [f.id, f]));

  // hide leaves
  const leaves = [];
  const nLeaves = bushWorld ? 8 + Math.floor(rng() * 3) : 6 + Math.floor(rng() * 3);
  for (let i = 0; i < nLeaves; i++) { const p = tryPlace(() => polar(ang(), bushWorld ? rand(0.25 * R, 0.6 * R) : rand(5, 18)), p => flowers.every(f => dist(p, f) >= 3) && leaves.every(l => dist(p, l) >= 3)); if (p) leaves.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1) }); }

  // mission legs (home → f1 → f2 → f3 → home), with meadow legs kept separate
  const legs = [], gardenLegs = [];
  for (const m of chapter.missions) {
    const pts = [home, ...m.flowers.map(id => byId[id]), home];
    for (let i = 0; i < pts.length - 1; i++) { const leg = { a: pts[i], b: pts[i + 1], mission: m, index: i }; legs.push(leg); if (!pts[i].meadow && !pts[i + 1].meadow) gardenLegs.push(leg); }
  }
  const pickLeg = () => gardenLegs[Math.floor(rng() * gardenLegs.length)];
  // the wasp gives 4 s to reach a leaf; at the bigger size every hunt leg needs one nearby
  if (bushWorld) {
    for (const m of chapter.missions) {
      const pts = [home, ...m.flowers.map(id => byId[id]), home];
      for (const pr of m.predators ?? []) {
        if (pr.type !== 'wasp' || pr.mode !== 'hunt') continue;
        const a = pts[pr.leg], b = pts[pr.leg + 1];
        for (const t of [0.3, 0.65]) {
          const q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
          if (leaves.some(l => dist(l, q) <= 10)) continue;
          const cand = tryPlace(() => ({ x: q.x + rand(-7, 7), z: q.z + rand(-7, 7) }),
            p => flowers.every(f => dist(p, f) >= 3) && leaves.every(l => dist(p, l) >= 3) && dist(p, home) <= R - 3, 80);
          if (cand) leaves.push({ x: +cand.x.toFixed(1), z: +cand.z.toFixed(1) });
        }
      }
    }
  }
  const onLeg = (leg, t, jitter = 2) => ({ x: +(leg.a.x + (leg.b.x - leg.a.x) * t + rand(-jitter, jitter)).toFixed(1), z: +(leg.a.z + (leg.b.z - leg.a.z) * t + rand(-jitter, jitter)).toFixed(1) });

  // hazards
  const bush = bushWorld;
  const hw = bush ? [2.2, 3.4] : [1.3, 1.7];
  const hazards = [];
  for (const h of chapter.hazards) {
    if (h.type === 'web') { const p = onLeg(pickLeg(), rand(0.35, 0.65)); hazards.push({ ...h, ...p, y: +rand(hw[0], hw[1]).toFixed(2), rot: +rand(-Math.PI, Math.PI).toFixed(2) }); }
    else if (h.type === 'branch') { const p = onLeg(pickLeg(), rand(0.35, 0.65)); hazards.push({ ...h, ...p, y: +rand(hw[0], hw[1]).toFixed(2), rot: +rand(-Math.PI, Math.PI).toFixed(2) }); }
    else if (h.type === 'rain') { const p = onLeg(pickLeg(), rand(0.4, 0.6), 1); hazards.push({ ...h, ...p }); }
  }
  const trunks = [];
  const nTrunks = 2 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < nTrunks; i++) {
    const p = tryPlace(() => polar(ang(), rand(6, 16)), p => flowers.every(f => dist(p, f) >= 4) && gardenLegs.every(l => segDist(p, l.a, l.b) >= 2.5) && dist(p, pond) >= pond.r + 2 && trunks.every(t => dist(p, t) >= 5));
    if (p) trunks.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), h: +rand(6, 9).toFixed(1) });
  }
  for (const t of trunks) hazards.push({ type: 'trunk', x: t.x, z: t.z, r: +(t.h * (bush ? 0.16 : 0.06)).toFixed(2), top: +(t.h * (bush ? 2.2 : 0.5)).toFixed(1) });
  const hollowProto = chapter.hazards.filter(h => h.type === 'hollow');
  const hollowPositions = [];
  for (const m of chapter.missions) for (const p of m.predators) {
    if (p.type !== 'kite') continue;
    const pts = [home, ...m.flowers.map(id => byId[id]), home];
    const a = pts[p.leg], b = pts[p.leg + 1];
    p.holes.forEach((id, k) => {
      const proto = hollowProto.find(h => h.id === id) ?? { type: 'hollow', id, r: 1.6, top: 8, hole: { y: 2.5, r: 1.0 } };
      const t = p.holes.length === 1 ? rand(0.3, 0.6) : k === 0 ? rand(0.25, 0.4) : rand(0.6, 0.78);
      const pos = { x: +(a.x + (b.x - a.x) * t).toFixed(1), z: +(a.z + (b.z - a.z) * t).toFixed(1) };
      const rot = +Math.atan2(b.x - a.x, b.z - a.z).toFixed(2);
      hazards.push({ ...proto, x: pos.x, z: pos.z, hole: { ...proto.hole, rot } });
      hollowPositions.push(pos);
    });
  }

  // trees: rotate the ring, regenerate meadow trees, inner trees = trunks
  const trees = [];
  for (const t of chapter.trees) {
    const d = dist(t, home);
    if (d > 21 && d <= R + 5) { const a0 = Math.atan2(t.z - home.z, t.x - home.x) + pa; const p = polar(a0, bush ? 0.95 * R : d); trees.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), h: t.h }); }
  }
  if (meadow.length) for (const s of [-1, 1]) { const p = polar(Math.PI / 2 - meadowHeading + s * 0.42, rand(50, 62)); if (placedMeadow.every(f => dist(p, f) >= 6)) trees.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), h: +rand(7, 9).toFixed(1) }); }
  for (const t of trunks) trees.push(t);

  // bush structure: zones, and their stems become trees plus real trunk hazards
  let zones = null;
  if (bush) {
    zones = bushZones({ ...chapter, home, flowers, leaves, pond, trees }, seed);
    for (const st of zones.stems) {
      trees.push({ x: st.x, z: st.z, h: st.h });
      hazards.push({ type: 'trunk', x: st.x, z: st.z, r: Math.max(0.4, +(st.h * 0.16).toFixed(2)), top: +(st.h * 2.2).toFixed(1) });
    }
  }

  // the rim: a visible, solid wall of giant stems at 0.97R (resolution 5)
  if (bush) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      const p = polar(a, 0.97 * R), h = +rand(6, 8).toFixed(1);
      trees.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), h });
      hazards.push({ type: 'trunk', x: +p.x.toFixed(1), z: +p.z.toFixed(1), r: Math.max(0.4, +(h * 0.16).toFixed(2)), top: +(h * 2.2).toFixed(1) });
    }
  }

  // thermals
  const thermals = [];
  const nTh = 2 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < nTh; i++) { const p = tryPlace(() => polar(ang(), bush ? rand(0.3 * R, 0.6 * R) : rand(6, 20)), p => trees.every(t => dist(p, t) >= 5) && hollowPositions.every(h => dist(p, h) >= 4)); if (p) thermals.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), r: +rand(3, 4.5).toFixed(1), lift: chapter.weather?.thermals?.[0]?.lift ?? 1.2 }); }

  return { ...chapter, seed, pond, hills, trees, flowers, leaves, hazards, zones, weather: { ...chapter.weather, thermals }, meadowHeading: +meadowHeading.toFixed(3) };
}
