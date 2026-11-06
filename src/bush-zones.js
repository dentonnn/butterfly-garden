// Seeded bush structure: zones with character, structural stems, and decorative shapes.
// Pure: no Three.js. Clearance is per prop (see the design's builder-check resolutions).
import { mulberry32 } from './rng.js';

export const ZONE_KINDS = ['stemforest', 'cathedral', 'petalplateau', 'leafbridge', 'dewmarsh', 'open'];
const LEG_CLEAR = 3.2, FLOWER_CLEAR = 4.2, LEAF_CLEAR = 3.2, STEM_GAP = 3.4;

function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

export function bushZones(chapter, seed = chapter.seed ?? 1) {
  const rng = mulberry32(((seed * 373 + 91) | 0));
  const rand = (a, b) => a + rng() * (b - a);
  const R = chapter.fenceRadius ?? 48, home = chapter.home ?? { x: 0, z: 0 };
  const flowers = chapter.flowers ?? [], leaves = chapter.leaves ?? [];
  const pond = chapter.pond ?? { x: 0, z: 0, r: 2 }, trees = chapter.trees ?? [];
  const byId = Object.fromEntries(flowers.map(f => [f.id, f]));
  const legs = [];
  for (const m of chapter.missions ?? []) {
    const pts = [home, ...m.flowers.map(id => byId[id]).filter(Boolean), home];
    for (let i = 0; i < pts.length - 1; i++) legs.push([pts[i], pts[i + 1]]);
  }

  const stemClear = (p) =>
    legs.every(([a, b]) => segDist(p, a, b) >= LEG_CLEAR) &&
    flowers.every(f => Math.hypot(p.x - f.x, p.z - f.z) >= FLOWER_CLEAR) &&
    leaves.every(l => Math.hypot(p.x - l.x, p.z - l.z) >= LEAF_CLEAR) &&
    trees.every(t => Math.hypot(p.x - t.x, p.z - t.z) >= 2.5) &&
    Math.hypot(p.x - pond.x, p.z - pond.z) >= pond.r + 2 &&
    Math.hypot(p.x - home.x, p.z - home.z) >= 10;

  // zone plan: 4–6 zones, always including one open breathing space
  const nZones = 4 + Math.floor(rng() * 3);
  const others = ZONE_KINDS.filter(k => k !== 'open');
  const kinds = [];
  for (let i = 0; i < nZones - 1 && others.length; i++) kinds.push(others.splice(Math.floor(rng() * others.length), 1)[0]);
  kinds.push('open');

  const zones = [];
  const tryZone = (kind) => {
    const r = kind === 'open' ? rand(6, 8) : rand(6, 12);
    for (let i = 0; i < 400; i++) {
      const a = rand(0, Math.PI * 2), d = rand(12, Math.max(14, R - r - 2));
      const p = { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d };
      if (Math.hypot(p.x - home.x, p.z - home.z) < 10 + r * 0.2) continue;
      if (Math.hypot(p.x - pond.x, p.z - pond.z) < pond.r + r) continue;
      // forests need elbow room from the legs, or their stems cannot be placed
      if ((kind === 'stemforest' || kind === 'cathedral') && !legs.every(([a, b]) => segDist(p, a, b) >= 6)) continue;
      if (zones.every(q => Math.hypot(p.x - q.x, p.z - q.z) >= Math.max(10, (r + q.r) * 0.55))) {
        return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), r: +r.toFixed(1), kind, landmark: false };
      }
    }
    return null;
  };
  for (const kind of kinds) { const z = tryZone(kind); if (z) zones.push(z); }
  // the open zone is a promise, not an accident
  if (!zones.some(z => z.kind === 'open')) { const z = tryZone('open'); if (z) zones.push(z); }

  const stems = [], petals = [], zoneLeaves = [], bridges = [], canopy = [], mist = [];
  const decoClear = (p, sup) =>
    flowers.every(f => Math.hypot(p.x - f.x, p.z - f.z) >= sup + 2.2) &&
    leaves.every(l => Math.hypot(p.x - l.x, p.z - l.z) >= sup + 1.0) &&
    trees.every(t => Math.hypot(p.x - t.x, p.z - t.z) >= sup + 1.5) &&
    Math.hypot(p.x - pond.x, p.z - pond.z) >= pond.r + sup;
  const placeStem = (zone) => {
    for (let i = 0; i < 60; i++) {
      const a = rand(0, Math.PI * 2), d = rng() * zone.r * 0.7;
      const p = { x: zone.x + Math.cos(a) * d, z: zone.z + Math.sin(a) * d };
      if (!stemClear(p)) continue;
      if (Math.hypot(p.x - home.x, p.z - home.z) > R - 2) continue;
      if (stems.some(s => Math.hypot(p.x - s.x, p.z - s.z) < STEM_GAP)) continue;
      return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), h: +rand(5.6, 7).toFixed(1), zone: zone.kind };
    }
    return null;
  };
  const addStem = (zone) => {
    const s = placeStem(zone); if (!s) return null;
    stems.push({ ...s, landmark: !zone.landmark, zoneIndex: zones.indexOf(zone) });
    zone.landmark = true; return s;
  };
  const inside = (zone, k = 0.7, sup = 1) => {
    for (let i = 0; i < 50; i++) {
      const a = rand(0, Math.PI * 2), d = rng() * zone.r * k;
      const p = { x: zone.x + Math.cos(a) * d, z: zone.z + Math.sin(a) * d };
      if (decoClear(p, sup)) return p;
    }
    return null;
  };

  for (const zone of zones) {
    if (zone.kind === 'stemforest') {
      const n = 4 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) addStem(zone);
      if (!stems.some(st => st.zoneIndex === zones.indexOf(zone))) zone.kind = 'open';
    } else if (zone.kind === 'cathedral') {
      for (let i = 0; i < 2 + Math.floor(rng() * 2); i++) addStem(zone);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        canopy.push({ x: +(zone.x + Math.cos(a) * zone.r * 0.5).toFixed(1), z: +(zone.z + Math.sin(a) * zone.r * 0.5).toFixed(1), y: +rand(9, 12).toFixed(1), r: +rand(3, 5).toFixed(1), zone: zone.kind, zoneIndex: zones.indexOf(zone), landmark: i === 0 });
      }
    } else if (zone.kind === 'petalplateau') {
      const n = 3 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const p = inside(zone, 0.6, 2.4);
        if (!p) continue;
        petals.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +Math.min(5.4, 2.5 + i * 0.7).toFixed(1), r: +rand(1.2, 2.4).toFixed(1), rot: +rand(-1.2, 1.2).toFixed(2), zone: zone.kind, landmark: i === 0 });
      }
      zone.landmark = true;
    } else if (zone.kind === 'leafbridge') {
      const a = rand(0, Math.PI * 2);
      for (let i = 0; i < 2 + Math.floor(rng() * 2); i++) {
        const bp = { x: zone.x + Math.cos(a) * (i - 0.5) * 3, z: zone.z + Math.sin(a) * (i - 0.5) * 3 };
        if (!decoClear(bp, 2.5)) continue;
        bridges.push({ x: +bp.x.toFixed(1), z: +bp.z.toFixed(1), y: +(2.5 + i * 0.9).toFixed(1), len: +rand(6, 10).toFixed(1), rot: +a.toFixed(2), zone: zone.kind, landmark: i === 0 });
      }
      zone.landmark = true;
    } else if (zone.kind === 'dewmarsh') {
      const n = 5 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) {
        const p = inside(zone, 0.85, 2.1);
        if (!p) continue;
        zoneLeaves.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +rand(0.8, 1.8).toFixed(1), r: +rand(1.2, 2.1).toFixed(1), rot: +rand(-1.4, 1.4).toFixed(2), zone: zone.kind, landmark: i === 0 });
      }
      mist.push({ x: zone.x, z: zone.z, r: zone.r, zone: zone.kind });
      zone.landmark = true;
    }
  }

  // never ship a bush with no structure at all: fall back to one clear rim stem
  if (!stems.length) {
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const p = { x: home.x + Math.cos(a) * 0.88 * R, z: home.z + Math.sin(a) * 0.88 * R };
      if (!stemClear(p)) continue;
      stems.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), h: 6.5, landmark: true, zoneIndex: -1 });
      break;
    }
  }
  const cathedral = new Set(zones.map((z, i) => (z.kind === 'cathedral' ? i : -1)).filter(i => i >= 0));
  return { zones, stems, structures: { petals, leaves: zoneLeaves, bridges, canopy: canopy.filter(c => cathedral.has(c.zoneIndex)), mist } };
}
