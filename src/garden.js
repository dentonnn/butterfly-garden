import * as THREE from '../vendor/three.module.js';
import { groundHeight } from './terrain.js';
import { toon, addOutline, makeSky, makeGrass, makeWater, leafTexture } from './style.js';
import { paletteFor } from './palette.js';
import { bushProps, buildBush } from './bush.js';

const lambert = (color, extra = {}) => toon(color, extra);
const GREEN = 0x6fae52, DARK_GREEN = 0x4a8a3e, WOOD = 0x6f4d33, SKY = 0xbfe6ff;
function blob(r, colour) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), lambert(colour)); m.castShadow = true; addOutline(m, 0.05); return m; }

function makeFlowerStalk(colour, h, scale = 1) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, h, 6), lambert(DARK_GREEN));
  stem.position.y = h / 2; g.add(stem);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3 * scale, 6, 4), lambert(GREEN));
    leaf.scale.set(1, 0.15, 2); leaf.position.set(0.35 * s * scale, h * 0.45, 0); leaf.rotation.z = -0.5 * s; g.add(leaf);
  }
  const head = new THREE.Group(); head.position.y = h;
  const centre = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 8, 6), lambert(0xffe066, { emissive: 0x000000 })); centre.castShadow = true;
  head.add(centre); addOutline(centre, 0.02);
  const petalMat = lambert(colour, { emissive: 0x000000 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 6, 4), petalMat);
    p.scale.set(1, 0.3, 1.7); const a = (i / n) * Math.PI * 2; p.castShadow = true;
    p.position.set(Math.sin(a) * 0.42 * scale, 0, Math.cos(a) * 0.42 * scale); p.rotation.y = a; head.add(p);
  }
  g.add(head);
  return { group: g, head, petalMat, centreMat: centre.material };
}

function makeFlowerStation(f, gy, sc = 1) {
  const group = new THREE.Group(); group.position.set(f.x, gy, f.z);
  const main = makeFlowerStalk(f.colour, f.h, f.id === 'hibiscus' ? 1.5 * sc : sc);
  group.add(main.group);
  if (f.tree) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, f.h - 0.6, 7), lambert(WOOD)); trunk.position.y = (f.h - 0.6) / 2; group.add(trunk);
    for (const [dx, dz, dy] of [[0.9, 0.3, -0.5], [-0.8, 0.5, -0.9], [0.1, -0.9, -0.7]]) { const side = makeFlowerStalk(f.colour, 0.9, 0.7); side.group.position.set(dx, f.h + dy - 0.9, dz); group.add(side.group); }
  } else {
    const sideS = 0.7 * sc;
    for (const [dx, dz, s] of [[0.9 * sc, 0.4 * sc, 0.7], [-0.7 * sc, 0.8 * sc, 0.6], [0.2 * sc, -1.0 * sc, 0.65]]) {
      const side = makeFlowerStalk(f.colour, f.h * s, sideS); side.group.position.set(dx, 0, dz); group.add(side.group);
    }
  }
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.28 * sc, 7, 5), lambert(0x6a9a4a)); bud.scale.set(1, 1.5, 1); bud.position.y = f.h; bud.visible = false; group.add(bud);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * sc, 0.7 * sc, 14, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = f.h + 7; beam.visible = false; group.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3 * sc, 1.7 * sc, 32), new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.visible = false; group.add(ring);
  return { group, head: main.head, petalMat: main.petalMat, beam, ring, bud, data: { ...f, open: true, gy, pos: { x: f.x, y: gy + f.h, z: f.z } } };
}

function makeTree(t, look, gy = 0) {
  const g = new THREE.Group(); g.position.set(t.x, gy, t.z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, t.h * 0.5, 7), lambert(look.trunk)); trunk.position.y = t.h * 0.25; g.add(trunk);
  if (look.bare) {
    for (let i = 0; i < 4; i++) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, t.h * 0.45, 5), lambert(look.trunk));
      br.position.set(Math.cos(i * Math.PI / 2) * t.h * 0.12, t.h * 0.55, Math.sin(i * Math.PI / 2) * t.h * 0.12);
      br.rotation.z = 0.7; br.rotation.y = i * Math.PI / 2; g.add(br);
    }
    const c = blob(t.h * 0.22, look.canopy[0]); c.position.y = t.h * 0.72; g.add(c);
  } else {
    const R = t.h * 0.42;
    const c0 = blob(R, look.canopy[0]); c0.position.y = t.h * 0.62; g.add(c0);
    const c1 = blob(R * 0.75, look.canopy[1]); c1.position.set(R * 0.55, t.h * 0.75, R * 0.2); g.add(c1);
    const c2 = blob(R * 0.7, look.canopy[1]); c2.position.set(-R * 0.5, t.h * 0.7, -R * 0.3); g.add(c2);
    const c3 = blob(R * 0.6, look.canopy[0]); c3.position.set(0.1 * R, t.h * 0.92, 0); g.add(c3);
  }
  trunk.castShadow = true; addOutline(trunk, 0.04);
  return g;
}

function makeWeb(h, gy = 0) {
  const g = new THREE.Group(); g.position.set(h.x, h.y + gy, h.z); g.rotation.y = h.rot;
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  for (const rr of [0.33, 0.66, 1.0]) {
    const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rr * h.r, Math.sin(a) * rr * h.r, 0)); }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  const spokes = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; spokes.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * h.r, Math.sin(a) * h.r, 0)); }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokes), mat));
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h.y + h.r, 5), lambert(DARK_GREEN));
    post.position.set(s * h.r, -(h.y - (h.y + h.r) / 2), 0); g.add(post);
  }
  const spider = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), lambert(0x222222)); spider.position.set(h.r * 0.5, h.r * 0.3, 0.02); g.add(spider);
  return g;
}

function makeBranch(h, gy = 0) {
  const g = new THREE.Group(); g.position.set(h.x, h.y + gy, h.z); g.rotation.y = h.rot;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r * 1.3, h.len, 7), lambert(WOOD)); m.rotation.x = Math.PI / 2; g.add(m);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), lambert(GREEN)); leaf.scale.set(1, 0.2, 1.6);
    leaf.position.set((i % 2 ? 0.3 : -0.3), 0.15, -h.len / 2 + (i + 0.5) * h.len / 5); g.add(leaf);
  }
  return g;
}

function makeRain(h, gy = 0) {
  const g = new THREE.Group(); g.position.set(h.x, gy, h.z);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fb8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  col.position.y = 4.5; g.add(col);
  const sprinkler = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 6), lambert(0x999999)); sprinkler.position.y = 0.25; g.add(sprinkler);
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * h.r; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.sin(a) * r; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfeeff, size: 0.1, transparent: true, opacity: 0.7 }));
  g.add(drops);
  return { group: g, drops };
}

function makeLeaf(l, gy = 0, sc = 1, hideRadius = null) {
  const g = new THREE.Group(); g.position.set(l.x, gy, l.z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * sc, 0.07 * sc, 0.9 * sc, 5), lambert(DARK_GREEN)); stem.position.y = 0.45 * sc; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.0 * sc, 8, 6), lambert(0x6fc25a)); leaf.scale.set(1.2, 0.08, 1.9); leaf.position.y = 0.95 * sc; g.add(leaf);
  // An explicit hide radius means the marker IS the safe boundary: inner ring just inside it,
  // outer ring exactly on it, and no scale pulse (a pulse would grow the safe-looking area).
  const glow = new THREE.Mesh(hideRadius
    ? new THREE.RingGeometry(0.85 * hideRadius, hideRadius, 32)
    : new THREE.RingGeometry(1.4 * sc, 1.9 * sc, 32),
  new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.visible = false; g.add(glow);
  if (hideRadius) glow.userData.fixedMarker = true;
  return { mesh: g, glow, data: l };
}

function makeHollow(h, look, gy = 0) {
  const g = new THREE.Group(); g.position.set(h.x, gy, h.z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.85, h.r, h.top, 10), lambert(look.trunk)); trunk.position.y = h.top / 2; g.add(trunk);
  const c = new THREE.Mesh(new THREE.ConeGeometry(h.r * 3, h.top * 0.5, 9), lambert(look.canopy[0])); c.position.y = h.top + h.top * 0.2; g.add(c);
  const face = new THREE.Group(); face.position.y = h.hole.y; face.rotation.y = h.hole.rot;
  for (const zz of [-h.r * 1.02, h.r * 1.02]) { const d = new THREE.Mesh(new THREE.CircleGeometry(h.hole.r, 20), new THREE.MeshBasicMaterial({ color: 0x0b0704, side: THREE.DoubleSide })); d.position.z = zz; face.add(d); }
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(h.hole.r, h.hole.r, h.r * 2.1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x1a110a, side: THREE.BackSide })); tunnel.rotation.x = Math.PI / 2; face.add(tunnel);
  const glow = new THREE.Mesh(new THREE.RingGeometry(h.hole.r + 0.05, h.hole.r + 0.35, 24), new THREE.MeshBasicMaterial({ color: 0xfff3a0, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); glow.position.z = h.r * 1.05; glow.visible = false; face.add(glow);
  const glow2 = glow.clone(); glow2.position.z = -h.r * 1.05; face.add(glow2);
  g.add(face);
  return { group: g, glows: [glow, glow2], data: h };
}

function scatter(scene, geometry, material, count, radius, yFn, scaleFn) {
  const inst = new THREE.InstancedMesh(geometry, material, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r; p.set(px, yFn(px, pz), pz); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI); const sc = scaleFn(); s.set(sc, sc, sc);
    m.compose(p, q, s); inst.setMatrixAt(i, m);
  }
  scene.add(inst);
}

export function buildGarden(scene, chapter) {
  const pal = paletteFor(chapter);
  const look = { ...(chapter.look ?? {}), sky: pal.sky.horizon, ground: pal.ground, trunk: pal.trunk, canopy: pal.canopy };
  scene.background = new THREE.Color(pal.sky.horizon);
  scene.fog = new THREE.FogExp2(pal.haze, chapter.fogDensity ?? 0.011);
  const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(pal.sun, 1.35); sun.position.set(chapter.sunlight.x, chapter.sunlight.y, chapter.sunlight.z); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -60; sun.shadow.camera.right = 60; sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60; sun.shadow.camera.near = 1; sun.shadow.camera.far = 220; sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(new THREE.AmbientLight(pal.haze, 0.18));
  const skyDay = new THREE.Color(pal.haze), skyDusk = new THREE.Color(0x4a3a62);
  const sky = makeSky(pal, new THREE.Vector3(chapter.sunlight.x, chapter.sunlight.y, chapter.sunlight.z)); scene.add(sky.mesh);

  const worldR = Math.max(chapter.fenceRadius, ...chapter.missions.map(m => m.fenceRadius ?? 0)) + 30;
  const hills = chapter.hills ?? [];
  const gy = (x, z) => groundHeight(x, z, hills);
  const groundGeo = new THREE.PlaneGeometry(worldR * 2, worldR * 2, 96, 96); groundGeo.rotateX(-Math.PI / 2);
  { const pa = groundGeo.attributes.position; const cols = new Float32Array(pa.count * 3); const cA = new THREE.Color(pal.ground), cB = new THREE.Color(pal.groundDark);
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, gy(x, z)); const n = 0.5 + 0.5 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17 - 0.4) + 0.25 * Math.sin(x * 0.9) * Math.sin(z * 0.7); const c = cA.clone().lerp(cB, Math.min(1, Math.max(0, n * 0.7))); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    pa.needsUpdate = true; groundGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); groundGeo.computeVertexNormals(); }
  const ground = new THREE.Mesh(groundGeo, toon(0xffffff, { vertexColors: true })); ground.receiveShadow = true; scene.add(ground);
  const bushWorld = chapter.biome === 'bush';
  const floral = chapter.floraScale ?? 1;
  const grass = bushWorld ? null : makeGrass({ count: look.frost ? 3500 : 9000, radius: chapter.fenceRadius + 2, gy, palette: pal, avoid: [{ x: chapter.pond.x, z: chapter.pond.z, r: chapter.pond.r + 0.5 }, { x: chapter.home.x, z: chapter.home.z, r: 4.5 }] });
  if (grass) scene.add(grass.mesh);
  if (!look.frost && !bushWorld) scatter(scene, new THREE.SphereGeometry(0.12, 5, 4), lambert(0xffffff), 180, chapter.fenceRadius, (x, z) => gy(x, z) + 0.2, () => 0.8 + Math.random() * 0.6);
  if (look.frost) scatter(scene, new THREE.CircleGeometry(0.25, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), 400, chapter.fenceRadius, (x, z) => gy(x, z) + 0.03, () => 0.6 + Math.random());
  if (look.groundLeaves) scatter(scene, new THREE.CircleGeometry(bushWorld ? 0.55 : 0.3, 5).rotateX(-Math.PI / 2), lambert(bushWorld ? 0xe8a0c8 : 0xd9772e), bushWorld ? 220 : 350, chapter.fenceRadius, (x, z) => gy(x, z) + 0.04, () => 0.6 + Math.random());
  // thermals: faint warm discs with rising sparkles
  const thermalSparks = [];
  for (const th of chapter.weather?.thermals ?? []) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(th.r, 24), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.18, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(th.x, gy(th.x, th.z) + 0.06, th.z); scene.add(disc);
    const N = 14, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * th.r; pos[i * 3] = th.x + Math.cos(a) * r; pos[i * 3 + 1] = gy(th.x, th.z) + Math.random() * 5; pos[i * 3 + 2] = th.z + Math.sin(a) * r; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff7c0, size: 0.18, transparent: true, opacity: 0.9 })); scene.add(pts); thermalSparks.push({ pts, base: gy(th.x, th.z) });
  }
  // hedge marks the fence; bushes remember their angle so a gap can open for the migration
  const hedge = [];
  const occluders = [];
  const visible = (o) => { for (let m = o; m; m = m.parent) if (!m.visible) return false; return true; };
  if (!bushWorld) {
    const hedgeGeo = new THREE.IcosahedronGeometry(1.7, 1);
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; const b = new THREE.Mesh(hedgeGeo, lambert(look.bare ? 0x7d7a68 : pal.canopy[0])); b.material.transparent = true; const hx = Math.cos(a) * (chapter.fenceRadius + 1.5), hz = Math.sin(a) * (chapter.fenceRadius + 1.5); b.position.set(hx, gy(hx, hz) + 0.9, hz); b.scale.y = 0.8; scene.add(b); b.userData.hedge = true; occluders.push(b); hedge.push({ mesh: b, a }); }
  }
  const fadeable = (mesh) => { mesh.traverse(o => { if (o.isMesh && o.name !== 'outline' && !o.material.transparent) { o.material = o.material.clone(); o.material.transparent = true; occluders.push(o); } }); };
  for (const t of chapter.trees) { if (bushWorld) continue; const tree = makeTree(t, look, gy(t.x, t.z)); scene.add(tree); fadeable(tree); }
  const hollows = new Map();
  for (const h of chapter.hazards.filter(h => h.type === 'hollow')) { const m = makeHollow(h, look, gy(h.x, h.z)); scene.add(m.group); hollows.set(h.id, m); fadeable(m.group); }

  const water = makeWater(chapter.pond.r, pal); const pond = water.mesh; pond.position.set(chapter.pond.x, gy(chapter.pond.x, chapter.pond.z) + 0.05, chapter.pond.z); scene.add(pond);
  const pondRim = new THREE.Mesh(new THREE.RingGeometry(chapter.pond.r, chapter.pond.r + 0.7, 40), toon(pal.groundDark)); pondRim.rotation.x = -Math.PI / 2; pondRim.position.set(chapter.pond.x, gy(chapter.pond.x, chapter.pond.z) + 0.04, chapter.pond.z); scene.add(pondRim);
  const lilypads = new THREE.Group(); lilypads.visible = false;
  for (let i = 0; i < 6; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lambert(0x4fbf5a)); pad.rotation.x = -Math.PI / 2; const a = i * 1.1; pad.position.set(chapter.pond.x + Math.cos(a) * chapter.pond.r * 0.55, 0.06, chapter.pond.z + Math.sin(a) * chapter.pond.r * 0.55); lilypads.add(pad); }
  scene.add(lilypads);

  // clouds
  const clouds = [];
  if (!bushWorld) {
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Group(); const mat = toon(pal.cloud, { transparent: true, opacity: 0.92, fog: false });
      for (let j = 0; j < 4; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + Math.random() * 1.4, 8, 6), mat); s.position.set(j * 1.8 - 2.7, Math.random() * 0.6, Math.random() * 1.2); c.add(s); }
      c.position.set((Math.random() - 0.5) * 120, 20 + Math.random() * 10, (Math.random() - 0.5) * 120); scene.add(c); clouds.push(c);
    }
  }

  // home: arch, log, tall flowers, glow ring
  const home = new THREE.Group(); home.position.set(chapter.home.x, gy(chapter.home.x, chapter.home.z), chapter.home.z);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.16, 8, 28, Math.PI), lambert(WOOD)); arch.position.y = 0.2; home.add(arch);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 3.2, 9), lambert(0x7a4a22)); log.rotation.z = Math.PI / 2; log.position.set(3.2, 0.5, -1.6); home.add(log);
  const honey = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lambert(0xffb703)); honey.position.set(1.7, 0.6, -1.6); home.add(honey);
  const homeColours = [0xff8a3d, 0x9b5de5, 0xff2e63, 0xffd23f, 0xe8352b, 0xff8a3d];
  homeColours.forEach((c, i) => { const a = i / 6 * Math.PI * 2; const s = makeFlowerStalk(c, 1.6 + (i % 2) * 0.5, 0.9); s.group.position.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2); home.add(s.group); });
  const homeGlow = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 40), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  homeGlow.rotation.x = -Math.PI / 2; homeGlow.position.y = 0.05; homeGlow.visible = false; home.add(homeGlow);
  const homeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  homeBeam.position.y = 9; homeBeam.visible = false; home.add(homeBeam);
  const jars = []; for (let i = 0; i < 5; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lambert(0xffb703)); j.position.set(2.2 + i * 0.5, 1.15, -1.6); j.visible = false; home.add(j); jars.push(j); }
  scene.add(home);

  // leaf swirl (autumn reward), hidden until earned
  const swirl = new THREE.Group(); swirl.position.set(chapter.home.x, gy(chapter.home.x, chapter.home.z), chapter.home.z); swirl.visible = false;
  for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 5), lambert(0xd9772e)); const a = i / 12 * Math.PI * 2; l.position.set(Math.cos(a) * 3, 1 + (i % 3) * 0.5, Math.sin(a) * 3); swirl.add(l); }
  scene.add(swirl);

  // mantis and lizard, placed per leg by main.js
  const mantis = new THREE.Group();
  const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 6), lambert(0x4fbf3a)); mBody.rotation.z = 0.9; mantis.add(mBody);
  const mHead = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 3), lambert(0x3fa82f)); mHead.position.set(0.3, 0.32, 0); mHead.rotation.z = -1.2; mantis.add(mHead);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.35, 4), lambert(0x3fa82f)); arm.position.set(0.32, 0.12, s * 0.08); arm.rotation.z = 0.5; mantis.add(arm); }
  mantis.visible = false; scene.add(mantis);
  const lizard = new THREE.Group();
  const lBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.6, 3, 6), lambert(0x7a5a3a)); lBody.rotation.x = Math.PI / 2; lizard.add(lBody);
  const lTail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 5), lambert(0x7a5a3a)); lTail.rotation.x = -Math.PI / 2; lTail.position.z = -0.65; lizard.add(lTail);
  const lHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), lambert(0x8a6a4a)); lHead.position.z = 0.45; lizard.add(lHead);
  lizard.visible = false; scene.add(lizard);

  // wind-blown leaves
  const LN = 300, lpos = new Float32Array(LN * 3);
  for (let i = 0; i < LN; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * chapter.fenceRadius; lpos[i * 3] = Math.cos(a) * r; lpos[i * 3 + 1] = 0.5 + Math.random() * 5; lpos[i * 3 + 2] = Math.sin(a) * r; }
  const leafGeo = new THREE.BufferGeometry(); leafGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const windLeaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: bushWorld ? 0xb8e4a8 : look.bare ? 0xdfe8f0 : look.groundLeaves ? 0xd9772e : 0x9ad37a, size: bushWorld ? 0.3 : look.bare ? 0.22 : 0.42, map: leafTexture(), transparent: true, alphaTest: 0.4, depthWrite: false })); windLeaves.visible = false; scene.add(windLeaves);
  let wind = null;

  const flowers = new Map();
  for (const f of chapter.flowers) { const st = makeFlowerStation(f, gy(f.x, f.z), floral); scene.add(st.group); flowers.set(f.id, st); }
  const leafMeshes = chapter.leaves.map(l => { const m = makeLeaf(l, gy(l.x, l.z), chapter.leafScale ?? 1, chapter.hideRadius ?? null); scene.add(m.mesh); return m; });
  const rains = [];
  const hazardMeshes = [];
  for (const h of chapter.hazards) {
    let group = null;
    if (h.type === 'web') group = makeWeb(h, gy(h.x, h.z));
    else if (h.type === 'branch') group = makeBranch(h, gy(h.x, h.z));
    else if (h.type === 'rain') { const r = makeRain(h, gy(h.x, h.z)); group = r.group; rains.push(r); }
    if (group) { scene.add(group); hazardMeshes.push({ group, data: h }); }
  }
  // moving shower column and snow
  const shower = makeRain({ x: 0, z: 0, r: chapter.weather?.showers?.radius ?? 6 }, 0); shower.group.visible = false; scene.add(shower.group); rains.push(shower);
  let snow = null;
  if (chapter.weather?.snow) {
    const N = 600, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * chapter.fenceRadius; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = Math.sin(a) * r; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9 })); scene.add(snow);
  }

  const bushUs = bushWorld ? buildBush(scene, chapter, bushProps(chapter), pal) : null;
  if (bushUs) occluders.push(...bushUs.occluders);

  const pathGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
  const pathMat = new THREE.LineDashedMaterial({ color: 0xfff3a0, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.75 });
  const path = new THREE.Line(pathGeo, pathMat); path.frustumCulled = false; scene.add(path);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06; shadow.visible = false; scene.add(shadow);

  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lambert(0xfff8e1)); egg.visible = false; scene.add(egg);
  const feather = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.02), lambert(0x5a3a22)); feather.position.set(chapter.home.x + 4.6, gy(chapter.home.x, chapter.home.z) + 0.9, chapter.home.z - 1.2); feather.rotation.z = 0.5; feather.visible = false; scene.add(feather);

  let target = null;
  const ray = new THREE.Raycaster();
  const camBox = new THREE.Box3();
  const garden = {
    flowers, leafMeshes, hazardMeshes, homeGlow,
    homePos: { x: chapter.home.x, y: gy(chapter.home.x, chapter.home.z) + 2.6, z: chapter.home.z },
    gy, hollows, occluders,
    fadeOccluders(rayFrom, rayTo, dt = null) {
      // anything between the camera and the butterfly turns translucent for this frame.
      // Three parallel rays (centre plus a wingspan either side) catch a canopy that only
      // clips an edge of her, which a single centre ray would miss.
      const dir = new THREE.Vector3().subVectors(rayTo, rayFrom); const len = dir.length(); dir.normalize();
      const side = new THREE.Vector3(dir.z, 0, -dir.x);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); else side.normalize();
      const hits = new Set();
      for (const off of [0, 0.5, -0.5]) {
        const to = off ? new THREE.Vector3().copy(rayTo).addScaledVector(side, off) : rayTo;
        const d = new THREE.Vector3().subVectors(to, rayFrom); const l = d.length(); d.normalize();
        ray.set(rayFrom, d); ray.far = l;
        for (const h of ray.intersectObjects(occluders, false)) if (visible(h.object)) hits.add(h.object);
      }
      let any = false;
      for (const o of occluders) {
        // a ray starting inside a leaf only meets its back faces, which the raycaster ignores;
        // if the camera is buried in the geometry, fade it by containment instead
        const inside = !hits.has(o) && visible(o) && camBox.setFromObject(o).expandByScalar(0.05).containsPoint(rayFrom);
        const hit = hits.has(o) || inside, want = hit ? 0.12 : 1;
        if (hit) any = true;
        // ease, so foliage does not blink; a null dt (unit tests, tools) snaps
        const k = dt == null ? 1 : 1 - Math.exp(-dt / 0.10);
        const next = Math.abs(o.material.opacity - want) < 0.005 ? want : o.material.opacity + (want - o.material.opacity) * k;
        if (o.material.opacity !== next) o.material.opacity = next;
        for (const c of o.children) if (c.name === 'outline') c.visible = !hit;
      }
      return any;
    },
    snapshotStage() {
      return {
        open: [...flowers.values()].filter(st => st.data.open !== false).map(st => st.data.id),
        pantry: jars.filter(j => j.visible).length,
        snow: !!snow?.visible,
        wind,
      };
    },
    restoreStage(snap) {
      if (!snap) return;
      garden.setOpen(snap.open ?? null);
      garden.setPantry(snap.pantry ?? 0);
      garden.setSnow(!!snap.snow);
      garden.setWind(snap.wind ?? null);
    },
    resetFade() {
      for (const o of occluders) {
        o.material.opacity = 1;
        for (const c of o.children) if (c.name === 'outline') c.visible = true;
      }
    },
    occlusionDistance(rayFrom, rayTo) {
      // nearest visible blocker between the butterfly and the desired camera position
      const dir = new THREE.Vector3().subVectors(rayTo, rayFrom); const len = dir.length();
      if (len < 1e-6) return Infinity;
      dir.normalize(); ray.set(rayFrom, dir); ray.far = len;
      const hits = ray.intersectObjects(occluders, false).filter(h => visible(h.object));
      return hits.length ? hits[0].distance : Infinity;
    },
    setHollowGlow(id) { for (const [hid, m] of hollows) for (const g of m.glows) g.visible = hid === id; },
    setShower(pos) { shower.group.visible = !!pos; if (pos) shower.group.position.set(pos.x, gy(pos.x, pos.z), pos.z); },
    setSnow(on) { if (snow) snow.visible = !!on; },
    setTarget(id) {
      target = id;
      for (const [fid, st] of flowers) { const on = fid === id; st.beam.visible = on; st.ring.visible = on; st.petalMat.emissive.setHex(on ? 0x553311 : 0x000000); }
      homeGlow.visible = id === 'home'; homeBeam.visible = id === 'home';
    },
    setLeafGlow(leaf) { for (const m of leafMeshes) m.glow.visible = m.data === leaf; },
    setOpen(ids) { for (const [fid, st] of flowers) { const open = !ids || ids.includes(fid); st.head.visible = open; st.bud.visible = !open; st.data.open = open; } },
    setFenceRadius(r) { const gap = r > chapter.fenceRadius; const ga = Math.PI / 2 - (chapter.meadowHeading ?? Math.PI / 2 - Math.PI); for (const h of hedge) { const d = Math.atan2(Math.sin(h.a - ga), Math.cos(h.a - ga)); h.mesh.visible = !(gap && Math.abs(d) < 0.35); } },
    setWind(v) { wind = v; windLeaves.visible = !!v; if (grass) grass.setWind(v); },
    setDusk(u) { const c = skyDay.clone().lerp(skyDusk, u); scene.fog.color.copy(c); hemi.intensity = 0.75 - 0.4 * u; sun.intensity = 1.35 - 0.8 * u; sky.setDusk(u); if (grass) grass.mesh.material.uniforms.uFog.value.copy(c); },
    setViewer(p) { sky.follow(p); },
    setShadows(on) { sun.castShadow = !!on; },
    // story beats drive small, reversible staging cues; unknown names are ignored
    storyStage(name, on = true) {
      if (name === 'buds') garden.setOpen(on ? null : []);
      else if (name === 'buds-closed') garden.setOpen([]);
      else if (name === 'buds-open') garden.setOpen(null);
      else if (name === 'leaves') garden.setWind(on ? { x: 0.7, z: 0.3 } : null);
      else if (name === 'frost') { garden.setSnow(!!on); if (on) garden.setPantry(0); }
      else if (name === 'door') {
        const st = flowers.get('buddleia-spike');
        if (st) { st.beam.visible = !!on; st.ring.visible = !!on; st.petalMat.emissive.setHex(on ? 0x664488 : 0x000000); }
      }
      else if (name === 'hatch' && on) {
        // the finale runs inside the bush, where there is no milkweed: put the egg by home
        const mw = flowers.get('milkweed');
        if (mw) egg.position.set(mw.data.x + 0.35, mw.data.gy + mw.data.h * 0.45 + 0.1, mw.data.z);
        else egg.position.set(chapter.home.x + 1.2, gy(chapter.home.x + 1.2, chapter.home.z + 1) + 0.55, chapter.home.z + 1);
        egg.visible = true;
      }
    },
    setPantry(n) { jars.forEach((j, i) => { j.visible = i < n; }); },
    placeMantis(id) { mantis.visible = !!id; if (id) { const f = flowers.get(id).data; mantis.position.set(f.x + 0.35, f.gy + f.h + 0.15, f.z); } },
    placeLizard(id) { lizard.visible = !!id; if (id) { const f = flowers.get(id).data; lizard.position.set(f.x + 1.2, gy(f.x + 1.2, f.z + 0.8) + 0.18, f.z + 0.8); lizard.rotation.y = -0.8; } },
    lizardPos() { return lizard.visible ? { x: lizard.position.x, z: lizard.position.z } : null; },
    updatePath(from, to, bright) {
      path.visible = !!to; if (!to) return;
      const p = path.geometry.attributes.position; const lift = 1.5 + Math.hypot(to.x - from.x, to.z - from.z) * 0.12;
      const cx = (from.x + to.x) / 2, cy = Math.max(from.y, to.y) + lift, cz = (from.z + to.z) / 2;
      for (let i = 0; i < 24; i++) { const t = i / 23, u = 1 - t; p.setXYZ(i, u * u * from.x + 2 * u * t * cx + t * t * to.x, u * u * from.y + 2 * u * t * cy + t * t * to.y, u * u * from.z + 2 * u * t * cz + t * t * to.z); }
      p.needsUpdate = true; path.computeLineDistances(); pathMat.opacity = bright ? 1.0 : 0.65; pathMat.color.setHex(bright ? 0xffffff : 0xfff3a0);
    },
    setShadow(pos) { shadow.visible = !!pos; if (pos) shadow.position.set(pos.x, 0.06, pos.z); },
    applyReward(effect) {
      if (effect === 'lantana-bloom') { const s = makeFlowerStalk(0xff8a3d, 1.5, 1); s.group.position.set(chapter.home.x - 3.5, gy(chapter.home.x - 3.5, chapter.home.z + 2.5), chapter.home.z + 2.5); scene.add(s.group); }
      if (effect === 'lilypads') lilypads.visible = true;
      if (effect === 'egg') { const f = flowers.get('milkweed'); if (f) { egg.position.set(f.data.x + 0.35, f.data.gy + f.data.h * 0.45 + 0.1, f.data.z); egg.visible = true; } }
      if (effect === 'kite-feather') feather.visible = true;
      if (effect === 'leaves-swirl') swirl.visible = true;
      if (effect === 'lanterns') { for (const dx of [-1.6, 0, 1.6]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 })); l.position.set(chapter.home.x + dx, 2.2 - Math.abs(dx) * 0.25, chapter.home.z); scene.add(l); } }
      if (effect === 'roost') { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), lambert(look.trunk)); br.rotation.z = Math.PI / 2; br.position.set(chapter.home.x, 3.6, chapter.home.z - 2.5); scene.add(br); }
      if (bushUs) bushUs.reward(effect);
    },
    update(dt, t) {
      grass?.update(t); water.update(t); if (bushUs) bushUs.update(dt, t);
      for (const r of rains) { const p = r.drops.geometry.attributes.position; for (let i = 1; i < p.count * 3; i += 3) { p.array[i] -= 7 * dt; if (p.array[i] < 0) p.array[i] += 9; } p.needsUpdate = true; }
      for (const [fid, st] of flowers) if (fid === target) { st.beam.material.opacity = 0.12 + 0.06 * Math.sin(t * 3); st.ring.scale.setScalar(1 + 0.08 * Math.sin(t * 4)); }
      if (homeGlow.visible) homeGlow.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
      for (const m of leafMeshes) if (m.glow.visible) {
        if (m.glow.userData.fixedMarker) m.glow.material.opacity = 0.6 + 0.2 * Math.sin(t * 6);
        else m.glow.scale.setScalar(1 + 0.15 * Math.sin(t * 6));
      }
      for (const c of clouds) { c.position.x += dt * 0.4; if (c.position.x > 70) c.position.x = -70; }
      if (swirl.visible) swirl.rotation.y += dt * 0.8;
      for (const th of thermalSparks) { const p = th.pts.geometry.attributes.position; for (let i = 1; i < p.count * 3; i += 3) { p.array[i] += 1.2 * dt; if (p.array[i] > th.base + 5) p.array[i] = th.base; } p.needsUpdate = true; }
      if (snow && snow.visible) { const p = snow.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - 1.6 * dt; if (y < 0) y += 12; p.setXYZ(i, p.getX(i) + Math.sin(t + i) * 0.3 * dt, y, p.getZ(i)); } p.needsUpdate = true; }
      if (wind) {
        const p = windLeaves.geometry.attributes.position; const R = chapter.fenceRadius;
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i) + wind.x * 2.5 * dt, y = p.getY(i) + Math.sin(t * 3 + i) * 0.4 * dt, z = p.getZ(i) + wind.z * 2.5 * dt;
          if (Math.hypot(x, z) > R) { x = -x * 0.95; z = -z * 0.95; }
          p.setXYZ(i, x, Math.max(0.3, Math.min(6, y)), z);
        }
        p.needsUpdate = true;
      }
    },
  };
  return garden;
}
