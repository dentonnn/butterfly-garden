// Inside the butterfly bush: macro set dressing — big leaves, petals, stems, canopy, light shafts, dew. Pure props helper plus builder.
import * as THREE from '../vendor/three.module.js';
import { toon, addOutline } from './style.js';
import { paletteFor } from './palette.js';
import { mulberry32 } from './layout.js';
import { groundHeight } from './terrain.js';

const fadeable = (m) => { m.material.transparent = true; return m; };

function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

// Pure: same layout + seed always gives the same macro props. Each prop carries its
// horizontal support radius (`sup`), and placement keeps that whole footprint 0.9 m
// clear of every mission leg — a centre-only check would let giant leaves block the path.
export function bushProps(chapter) {
  const rng = mulberry32(((chapter.seed ?? 1) * 977 + 13) | 0);
  const rand = (a, b) => a + rng() * (b - a);
  const home = chapter.home ?? { x: 0, z: 0 };
  const byId = Object.fromEntries(chapter.flowers.map(f => [f.id, f]));
  const legs = [];
  for (const m of chapter.missions) {
    const pts = [home, ...m.flowers.map(id => byId[id]), home];
    for (let i = 0; i < pts.length - 1; i++) legs.push([pts[i], pts[i + 1]]);
  }
  const MARGIN = 0.9;
  const clear = (p, sup) => legs.every(([a, b]) => segDist(p, a, b) >= sup + MARGIN) && chapter.flowers.every(f => Math.hypot(p.x - f.x, p.z - f.z) >= sup + 2.2);
  const R = chapter.fenceRadius ?? 30;
  const openZones = (chapter.zones?.zones ?? []).filter(z => z.kind === 'open');
  const inOpen = (p) => openZones.some(z => Math.hypot(p.x - z.x, p.z - z.z) < z.r);
  const place = (sup) => { for (let i = 0; i < 240; i++) { const a = rand(0, Math.PI * 2), d = rand(4.5, R - 4); const p = { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d }; if (clear(p, sup) && !inOpen(p)) return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; } return null; };

  const petals = [], leaves = [], stems = [], canopy = [], shafts = [], dew = [], sparkles = [];
  for (let i = 0; i < 7; i++) {
    const r = +rand(0.9, 1.6).toFixed(2), sup = +(1.4 * r + 0.1).toFixed(2), p = place(sup);
    if (p) petals.push({ ...p, y: +rand(1.0, 3.0).toFixed(2), r, rot: +rand(-1.2, 1.2).toFixed(2), tilt: +rand(-0.35, 0.35).toFixed(2), sup });
  }
  for (let i = 0; i < 10; i++) {
    const r = +rand(1.4, 2.6).toFixed(2), sup = +(1.9 * r + 0.1).toFixed(2), p = place(sup);
    if (p) leaves.push({ ...p, y: +rand(1.2, 4.2).toFixed(2), r, rot: +rand(-1.4, 1.4).toFixed(2), tilt: +rand(-0.3, 0.3).toFixed(2), sup });
  }
  for (let i = 0; i < 6; i++) {
    const r = +rand(0.28, 0.48).toFixed(2), sup = +(7.4 * r + 0.15).toFixed(2), p = place(sup);
    if (p) stems.push({ ...p, y: +rand(2.5, 5.5).toFixed(2), r, sup });
  }
  for (let i = 0; i < 7; i++) { const a = rand(0, Math.PI * 2), d = rand(6, 24); canopy.push({ x: +(home.x + Math.cos(a) * d).toFixed(1), z: +(home.z + Math.sin(a) * d).toFixed(1), y: +rand(9, 14).toFixed(2), r: +rand(3.5, 6.5).toFixed(2) }); }
  for (let i = 0; i < 4; i++) { const p = place(1.6) ?? { x: home.x + 6, z: home.z - 6 }; shafts.push({ ...p, y: +rand(3, 5).toFixed(2), r: +rand(0.9, 1.5).toFixed(2) }); }
  for (let i = 0; i < 10; i++) { const p = place(0.3) ?? { x: home.x + 3, z: home.z + 3 }; dew.push({ ...p, y: +rand(1.0, 3.4).toFixed(2), r: +rand(0.14, 0.3).toFixed(2) }); }
  for (let i = 0; i < 40; i++) { const p = place(0) ?? { x: home.x + 3, z: home.z - 3 }; sparkles.push({ ...p, y: +rand(1.4, 4.6).toFixed(2) }); }
  return { near: [...petals, ...leaves, ...stems], petals, leaves, stems, canopy, shafts, dew, sparkles };
}

const PETAL_COLS = [0xe8a0c8, 0xf3c2dc, 0xd98fd0, 0xf0b4d6];
const LEAF_COLS = [0x2f7a3a, 0x63b554, 0x4a9648];

export function buildBush(scene, chapter, props, pal = paletteFor(chapter)) {
  const occluders = [];
  const sway = []; // { mesh, base, phase, amp, axis }

  const nearG = new THREE.Group(); scene.add(nearG);
  props.petals.forEach((p, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 7, 5), toon(PETAL_COLS[i % PETAL_COLS.length]));
    m.scale.set(1, 0.13, 1.4); m.position.set(p.x, p.y, p.z); m.rotation.y = p.rot; m.rotation.z = p.tilt;
    addOutline(m, 0.09); nearG.add(m); occluders.push(fadeable(m));
    sway.push({ mesh: m, baseZ: m.rotation.z, phase: i * 1.7, amp: 0.06 });
  });
  props.leaves.forEach((p, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 7, 5), toon(LEAF_COLS[i % LEAF_COLS.length]));
    m.scale.set(1.1, 0.08, 1.9); m.position.set(p.x, p.y, p.z); m.rotation.y = p.rot; m.rotation.z = p.tilt;
    addOutline(m, 0.1); nearG.add(m); occluders.push(fadeable(m));
    sway.push({ mesh: m, baseZ: m.rotation.z, phase: i * 2.3, amp: 0.05 });
  });
  let tallest = null;
  props.stems.forEach((p, i) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.8, p.r, p.y, 7), toon(0x54683a));
    m.position.set(p.x, p.y / 2, p.z); addOutline(m, 0.1); g.add(m); occluders.push(fadeable(m));
    for (let k = 0; k < 3; k++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(p.r * 3.2, 6, 4), toon(LEAF_COLS[k % LEAF_COLS.length]));
      tuft.scale.set(1.1, 0.25, 1.6); tuft.position.set(p.x + Math.cos(k * 2.1) * p.r * 2.2, p.y * (0.75 + k * 0.1), p.z + Math.sin(k * 2.1) * p.r * 2.2);
      tuft.rotation.z = 0.35; addOutline(tuft, 0.09); g.add(tuft); occluders.push(fadeable(tuft));
    }
    nearG.add(g); if (!tallest || p.y > tallest.y) tallest = p;
    sway.push({ mesh: m, baseZ: 0, baseX: 0, phase: i * 1.3, amp: 0.02, wobble: true, base: m.position.clone() });
  });

  // every tree in the bush is a giant stem: visible trunks you can bump into, and a wall at the edge.
  // Radii/heights match the layout's trunk hazards (r = h*0.16, top = h*2.2) so nothing is invisible.
  const hills = chapter.hills ?? [];
  const stemsG = new THREE.Group(); scene.add(stemsG);
  for (const t of chapter.trees ?? []) {
    const h = t.h * 2.2, r = Math.max(0.4, t.h * 0.16), base = groundHeight(t.x, t.z, hills);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r, h, 8), toon(0x54683a));
    trunk.position.set(t.x, base + h / 2, t.z); addOutline(trunk, 0.1); stemsG.add(trunk); occluders.push(fadeable(trunk));
    for (let k = 0; k < 2; k++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(r * 3, 6, 4), toon(LEAF_COLS[k % LEAF_COLS.length]));
      tuft.scale.set(1.2, 0.3, 1.7); tuft.position.set(t.x + Math.cos(k * 2.6) * r * 1.6, base + h * (0.82 + k * 0.1), t.z + Math.sin(k * 2.6) * r * 1.6);
      tuft.rotation.z = 0.3; addOutline(tuft, 0.09); stemsG.add(tuft); occluders.push(fadeable(tuft));
    }
  }

  // canopy overhead: NOT occluders. Sampled views found no reproducible obstruction, so the
  // spec's exclusion stands (see docs/reviews/2026-10-23-bush-remediation-validation.md).
  const canopyG = new THREE.Group(); scene.add(canopyG);
  props.canopy.forEach((p, i) => {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), toon(i % 2 ? pal.canopy[1] : pal.canopy[0], { transparent: true, opacity: 0.94, fog: true }));
    c.position.set(p.x, p.y, p.z); addOutline(c, 0.1); canopyG.add(c);
    sway.push({ mesh: c, baseZ: 0, phase: i * 2.9, amp: 0.012, base: c.position.clone() });
  });

  // zone structures: plateaux, bridges, cathedral canopy and dew marsh mist (all decoration only)
  const zonesG = new THREE.Group(); zonesG.name = 'zones'; scene.add(zonesG);
  const zs = chapter.zones?.structures;
  if (zs) {
    zs.petals.forEach((p, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 7, 5), toon(PETAL_COLS[i % PETAL_COLS.length]));
      m.scale.set(1, 0.13, 1.4); m.position.set(p.x, p.y, p.z); m.rotation.y = p.rot; addOutline(m, 0.09); zonesG.add(m);
      occluders.push(fadeable(m));
    });
    zs.leaves.forEach((p, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 7, 5), toon(LEAF_COLS[i % LEAF_COLS.length]));
      m.scale.set(1.1, 0.08, 1.9); m.position.set(p.x, p.y, p.z); m.rotation.y = p.rot; addOutline(m, 0.1); zonesG.add(m);
      occluders.push(fadeable(m));
    });
    zs.bridges.forEach((b, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 7, 5), toon(LEAF_COLS[(i + 1) % LEAF_COLS.length]));
      m.scale.set(0.9, 0.06, b.len / 2.6); m.position.set(b.x, b.y, b.z); m.rotation.y = b.rot; addOutline(m, 0.09); zonesG.add(m);
      occluders.push(fadeable(m));
    });
    zs.canopy.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), toon(i % 2 ? pal.canopy[1] : pal.canopy[0], { transparent: true, opacity: 0.94 }));
      m.position.set(c.x, c.y, c.z); addOutline(m, 0.1); zonesG.add(m);
    });
    zs.mist.forEach((mz) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(mz.r, 28), new THREE.MeshBasicMaterial({ color: 0xdfeeff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.set(mz.x, 0.12, mz.z); zonesG.add(m);
    });
  }

  // light shafts (hidden until the light-shafts reward)
  const shaftsG = new THREE.Group(); shaftsG.visible = false; scene.add(shaftsG);
  props.shafts.forEach(p => {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.35, p.r, 12, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: pal.sun, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(p.x, p.y + 5, p.z); beam.rotation.z = 0.13; shaftsG.add(beam);
  });

  // dew beads (hidden until the dew-beads reward)
  const dewG = new THREE.Group(); dewG.visible = false; scene.add(dewG);
  props.dew.forEach(p => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(p.r, 8, 6), toon(pal.waterLight, { emissive: 0x0a2620 }));
    b.position.set(p.x, p.y, p.z); addOutline(b, 0.05, 0xffffff); dewG.add(b);
    sway.push({ mesh: b, baseZ: 0, phase: p.y * 3, amp: 0, pulse: true });
  });

  // pollen sparkles (hidden until the pollen reward)
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(props.sparkles.flatMap(p => [p.x, p.y, p.z])), 3));
  const pollenMat = new THREE.PointsMaterial({ color: 0xffd23f, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false });
  const pollen = new THREE.Points(pollenGeo, pollenMat);
  const pollenG = new THREE.Group(); pollenG.add(pollen); pollenG.visible = false; scene.add(pollenG);

  // lookout perch (hidden until the lookout reward): a glowing ring on the tallest stem
  const lookoutG = new THREE.Group(); lookoutG.visible = false; scene.add(lookoutG);
  if (tallest) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.9, 24), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(tallest.x, tallest.y + 0.15, tallest.z); lookoutG.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.6, 8, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(tallest.x, tallest.y + 4, tallest.z); lookoutG.add(beam);
    lookoutG.userData.perch = { x: tallest.x, y: tallest.y, z: tallest.z };
  }

  let shaftMatRefs = shaftsG.children.map(c => c.material);

  function update(dt, t) {
    for (const s of sway) {
      if (s.pulse) { const u = 1 + 0.12 * Math.sin(t * 2.2 + s.phase); if (s.mesh.scale.x !== u) s.mesh.scale.setScalar(u); }
      else { const r = s.baseZ + Math.sin(t * 0.9 + s.phase) * s.amp; s.mesh.rotation.z = r; if (s.wobble) s.mesh.rotation.x = Math.sin(t * 0.7 + s.phase) * s.amp; }
    }
    if (shaftsG.visible) { const o = 0.1 + 0.04 * Math.sin(t * 1.4); for (const m of shaftMatRefs) if (m.opacity !== o) m.opacity = o; }
    if (pollenG.visible) { const p = pollenGeo.attributes.position; for (let i = 0; i < p.count; i++) { const base = props.sparkles[i]?.y ?? p.getY(i); let y = p.getY(i) + 0.35 * dt; if (y > base + 1.2) y -= 1.2; p.setY(i, y); } p.needsUpdate = true; pollenMat.opacity = 0.7 + 0.25 * Math.sin(t * 3); }
    if (lookoutG.visible) lookoutG.children[0].scale.setScalar(1 + 0.1 * Math.sin(t * 4));
  }

  function reward(effect) {
    if (effect === 'light-shafts') shaftsG.visible = true;
    if (effect === 'dew-beads') dewG.visible = true;
    if (effect === 'pollen') pollenG.visible = true;
    if (effect === 'lookout') lookoutG.visible = true;
  }
  return { update, reward, occluders, lookoutG, zonesG };
}
