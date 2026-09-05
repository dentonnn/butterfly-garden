import * as THREE from '../vendor/three.module.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const GREEN = 0x5fae4a, DARK_GREEN = 0x3f8a3a, WOOD = 0x8b5a2b, SKY = 0xbfe6ff;

function makeFlowerStalk(colour, h, scale = 1) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, h, 6), lambert(DARK_GREEN));
  stem.position.y = h / 2; g.add(stem);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3 * scale, 6, 4), lambert(GREEN));
    leaf.scale.set(1, 0.15, 2); leaf.position.set(0.35 * s * scale, h * 0.45, 0); leaf.rotation.z = -0.5 * s; g.add(leaf);
  }
  const head = new THREE.Group(); head.position.y = h;
  const centre = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 8, 6), lambert(0xffe066, { emissive: 0x000000 }));
  head.add(centre);
  const petalMat = lambert(colour, { emissive: 0x000000 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 6, 4), petalMat);
    p.scale.set(1, 0.3, 1.7); const a = (i / n) * Math.PI * 2;
    p.position.set(Math.sin(a) * 0.42 * scale, 0, Math.cos(a) * 0.42 * scale); p.rotation.y = a; head.add(p);
  }
  g.add(head);
  return { group: g, head, petalMat, centreMat: centre.material };
}

function makeFlowerStation(f) {
  const group = new THREE.Group(); group.position.set(f.x, 0, f.z);
  const main = makeFlowerStalk(f.colour, f.h, f.id === 'hibiscus' ? 1.5 : 1);
  group.add(main.group);
  for (const [dx, dz, s] of [[0.9, 0.4, 0.7], [-0.7, 0.8, 0.6], [0.2, -1.0, 0.65]]) {
    const side = makeFlowerStalk(f.colour, f.h * s, 0.7); side.group.position.set(dx, 0, dz); group.add(side.group);
  }
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), lambert(0x6a9a4a)); bud.scale.set(1, 1.5, 1); bud.position.y = f.h; bud.visible = false; group.add(bud);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 14, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = f.h + 7; beam.visible = false; group.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 32), new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.visible = false; group.add(ring);
  return { group, head: main.head, petalMat: main.petalMat, beam, ring, bud, data: { ...f, open: true, pos: { x: f.x, y: f.h, z: f.z } } };
}

function makeTree(t, look) {
  const g = new THREE.Group(); g.position.set(t.x, 0, t.z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, t.h * 0.5, 7), lambert(look.trunk)); trunk.position.y = t.h * 0.25; g.add(trunk);
  if (look.bare) {
    for (let i = 0; i < 4; i++) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, t.h * 0.45, 5), lambert(look.trunk));
      br.position.set(Math.cos(i * Math.PI / 2) * t.h * 0.12, t.h * 0.55, Math.sin(i * Math.PI / 2) * t.h * 0.12);
      br.rotation.z = 0.7; br.rotation.y = i * Math.PI / 2; g.add(br);
    }
    const c = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.3, t.h * 0.3, 7), lambert(look.canopy[0])); c.position.y = t.h * 0.7; g.add(c);
  } else {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.55, t.h * 0.55, 8), lambert(look.canopy[0])); c1.position.y = t.h * 0.55; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(t.h * 0.38, t.h * 0.45, 8), lambert(look.canopy[1])); c2.position.y = t.h * 0.82; g.add(c2);
  }
  return g;
}

function makeWeb(h) {
  const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.rotation.y = h.rot;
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

function makeBranch(h) {
  const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.rotation.y = h.rot;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r * 1.3, h.len, 7), lambert(WOOD)); m.rotation.x = Math.PI / 2; g.add(m);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), lambert(GREEN)); leaf.scale.set(1, 0.2, 1.6);
    leaf.position.set((i % 2 ? 0.3 : -0.3), 0.15, -h.len / 2 + (i + 0.5) * h.len / 5); g.add(leaf);
  }
  return g;
}

function makeRain(h) {
  const g = new THREE.Group(); g.position.set(h.x, 0, h.z);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fb8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  col.position.y = 4.5; g.add(col);
  const sprinkler = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 6), lambert(0x999999)); sprinkler.position.y = 0.25; g.add(sprinkler);
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * h.r; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.sin(a) * r; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 0.12, transparent: true, opacity: 0.8 }));
  g.add(drops);
  return { group: g, drops };
}

function makeLeaf(l) {
  const g = new THREE.Group(); g.position.set(l.x, 0, l.z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), lambert(DARK_GREEN)); stem.position.y = 0.45; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), lambert(0x6fc25a)); leaf.scale.set(1.2, 0.08, 1.9); leaf.position.y = 0.95; g.add(leaf);
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.visible = false; g.add(glow);
  return { mesh: g, glow, data: l };
}

function scatter(scene, geometry, material, count, radius, yFn, scaleFn) {
  const inst = new THREE.InstancedMesh(geometry, material, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    p.set(Math.cos(a) * r, yFn(), Math.sin(a) * r); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI); const sc = scaleFn(); s.set(sc, sc, sc);
    m.compose(p, q, s); inst.setMatrixAt(i, m);
  }
  scene.add(inst);
}

export function buildGarden(scene, chapter) {
  const look = chapter.look ?? { sky: SKY, ground: 0x7ccc5a, trunk: WOOD, canopy: [0x3e9a48, 0x55b45a], bare: false, frost: false, groundLeaves: false, pondFrozen: false };
  scene.background = new THREE.Color(look.sky);
  scene.fog = new THREE.Fog(look.sky, 45, 110);
  const hemi = new THREE.HemisphereLight(0xe8f6ff, 0x4f8a3a, 0.95); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4d6, 1.15); sun.position.set(chapter.sunlight.x, chapter.sunlight.y, chapter.sunlight.z); scene.add(sun);
  const skyDay = new THREE.Color(look.sky), skyDusk = new THREE.Color(0x5a4a7a);
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1a8 }));
  sunBall.position.set(chapter.sunlight.x * 2, chapter.sunlight.y * 1.6, chapter.sunlight.z * 2); scene.add(sunBall);

  const worldR = Math.max(chapter.fenceRadius, ...chapter.missions.map(m => m.fenceRadius ?? 0)) + 30;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(worldR, 64), lambert(look.ground)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  scatter(scene, new THREE.ConeGeometry(0.12, 0.5, 4), lambert(look.bare ? 0x9aa48a : 0x4fa83f), 500, worldR - 30, () => 0.25, () => 0.7 + Math.random() * 0.8);
  if (!look.frost) scatter(scene, new THREE.SphereGeometry(0.12, 5, 4), lambert(0xffffff), 180, chapter.fenceRadius, () => 0.2, () => 0.8 + Math.random() * 0.6);
  if (look.frost) scatter(scene, new THREE.CircleGeometry(0.25, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), 400, chapter.fenceRadius, () => 0.03, () => 0.6 + Math.random());
  if (look.groundLeaves) scatter(scene, new THREE.CircleGeometry(0.3, 5).rotateX(-Math.PI / 2), lambert(0xd9772e), 350, chapter.fenceRadius, () => 0.04, () => 0.6 + Math.random());
  // hedge marks the fence; bushes remember their angle so a gap can open for the migration
  const hedgeGeo = new THREE.SphereGeometry(1.6, 7, 5), hedgeMat = lambert(look.bare ? 0x5f6f4f : 0x3d8f3d);
  const hedge = [];
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; const b = new THREE.Mesh(hedgeGeo, hedgeMat); b.position.set(Math.cos(a) * (chapter.fenceRadius + 1.5), 0.9, Math.sin(a) * (chapter.fenceRadius + 1.5)); b.scale.y = 0.8; scene.add(b); hedge.push({ mesh: b, a }); }
  for (const t of chapter.trees) scene.add(makeTree(t, look));

  const pond = new THREE.Mesh(new THREE.CircleGeometry(chapter.pond.r, 32), lambert(look.pondFrozen ? 0xdfeaf2 : 0x4fa3e0)); pond.rotation.x = -Math.PI / 2; pond.position.set(chapter.pond.x, 0.03, chapter.pond.z); scene.add(pond);
  const lilypads = new THREE.Group(); lilypads.visible = false;
  for (let i = 0; i < 6; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lambert(0x4fbf5a)); pad.rotation.x = -Math.PI / 2; const a = i * 1.1; pad.position.set(chapter.pond.x + Math.cos(a) * chapter.pond.r * 0.55, 0.06, chapter.pond.z + Math.sin(a) * chapter.pond.r * 0.55); lilypads.add(pad); }
  scene.add(lilypads);

  // clouds
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group(); const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let j = 0; j < 4; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + Math.random() * 1.4, 8, 6), mat); s.position.set(j * 1.8 - 2.7, Math.random() * 0.6, Math.random() * 1.2); c.add(s); }
    c.position.set((Math.random() - 0.5) * 120, 20 + Math.random() * 10, (Math.random() - 0.5) * 120); scene.add(c); clouds.push(c);
  }

  // home: arch, log, tall flowers, glow ring
  const home = new THREE.Group(); home.position.set(chapter.home.x, 0, chapter.home.z);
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
  const swirl = new THREE.Group(); swirl.position.set(chapter.home.x, 0, chapter.home.z); swirl.visible = false;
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
  const windLeaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: 0xd9772e, size: 0.3 })); windLeaves.visible = false; scene.add(windLeaves);
  let wind = null;

  const flowers = new Map();
  for (const f of chapter.flowers) { const st = makeFlowerStation(f); scene.add(st.group); flowers.set(f.id, st); }
  const leafMeshes = chapter.leaves.map(l => { const m = makeLeaf(l); scene.add(m.mesh); return m; });
  const rains = [];
  const hazardMeshes = chapter.hazards.map(h => {
    let group;
    if (h.type === 'web') group = makeWeb(h);
    else if (h.type === 'branch') group = makeBranch(h);
    else { const r = makeRain(h); group = r.group; rains.push(r); }
    scene.add(group); return { group, data: h };
  });

  const pathGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
  const pathMat = new THREE.LineDashedMaterial({ color: 0xfff3a0, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.75 });
  const path = new THREE.Line(pathGeo, pathMat); path.frustumCulled = false; scene.add(path);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06; shadow.visible = false; scene.add(shadow);

  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lambert(0xfff8e1)); egg.visible = false; scene.add(egg);

  let target = null;
  const garden = {
    flowers, leafMeshes, hazardMeshes, homeGlow,
    homePos: { x: chapter.home.x, y: 2.6, z: chapter.home.z },
    setTarget(id) {
      target = id;
      for (const [fid, st] of flowers) { const on = fid === id; st.beam.visible = on; st.ring.visible = on; st.petalMat.emissive.setHex(on ? 0x553311 : 0x000000); }
      homeGlow.visible = id === 'home'; homeBeam.visible = id === 'home';
    },
    setLeafGlow(leaf) { for (const m of leafMeshes) m.glow.visible = m.data === leaf; },
    setOpen(ids) { for (const [fid, st] of flowers) { const open = !ids || ids.includes(fid); st.head.visible = open; st.bud.visible = !open; st.data.open = open; } },
    setFenceRadius(r) { const gap = r > chapter.fenceRadius; for (const h of hedge) { const d = Math.atan2(Math.sin(h.a - Math.PI), Math.cos(h.a - Math.PI)); h.mesh.visible = !(gap && Math.abs(d) < 0.35); } },
    setWind(v) { wind = v; windLeaves.visible = !!v; },
    setDusk(u) { const c = skyDay.clone().lerp(skyDusk, u); scene.background.copy(c); scene.fog.color.copy(c); hemi.intensity = 0.95 - 0.5 * u; sun.intensity = 1.15 - 0.7 * u; },
    setPantry(n) { jars.forEach((j, i) => { j.visible = i < n; }); },
    placeMantis(id) { mantis.visible = !!id; if (id) { const f = flowers.get(id).data; mantis.position.set(f.x + 0.35, f.h + 0.15, f.z); } },
    placeLizard(id) { lizard.visible = !!id; if (id) { const f = flowers.get(id).data; lizard.position.set(f.x + 1.2, 0.18, f.z + 0.8); lizard.rotation.y = -0.8; } },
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
      if (effect === 'lantana-bloom') { const s = makeFlowerStalk(0xff8a3d, 1.5, 1); s.group.position.set(chapter.home.x - 3.5, 0, chapter.home.z + 2.5); scene.add(s.group); }
      if (effect === 'lilypads') lilypads.visible = true;
      if (effect === 'egg') { const f = flowers.get('milkweed'); if (f) { egg.position.set(f.data.x + 0.35, f.data.h * 0.45 + 0.1, f.data.z); egg.visible = true; } }
      if (effect === 'leaves-swirl') swirl.visible = true;
      if (effect === 'lanterns') { for (const dx of [-1.6, 0, 1.6]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 })); l.position.set(chapter.home.x + dx, 2.2 - Math.abs(dx) * 0.25, chapter.home.z); scene.add(l); } }
      if (effect === 'roost') { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), lambert(look.trunk)); br.rotation.z = Math.PI / 2; br.position.set(chapter.home.x, 3.6, chapter.home.z - 2.5); scene.add(br); }
    },
    update(dt, t) {
      for (const r of rains) { const p = r.drops.geometry.attributes.position; for (let i = 1; i < p.count * 3; i += 3) { p.array[i] -= 7 * dt; if (p.array[i] < 0) p.array[i] += 9; } p.needsUpdate = true; }
      for (const [fid, st] of flowers) if (fid === target) { st.beam.material.opacity = 0.12 + 0.06 * Math.sin(t * 3); st.ring.scale.setScalar(1 + 0.08 * Math.sin(t * 4)); }
      if (homeGlow.visible) homeGlow.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
      for (const m of leafMeshes) if (m.glow.visible) m.glow.scale.setScalar(1 + 0.15 * Math.sin(t * 6));
      for (const c of clouds) { c.position.x += dt * 0.4; if (c.position.x > 70) c.position.x = -70; }
      if (swirl.visible) swirl.rotation.y += dt * 0.8;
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
