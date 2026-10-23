import * as THREE from '../vendor/three.module.js';
import { toon, addOutline } from './style.js';

const lambert = (color, extra = {}) => toon(color, { side: THREE.DoubleSide, ...extra });
const shadowed = (m, t = 0.025) => { m.castShadow = true; addOutline(m, t); return m; };

function wingGeometry(mirror) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.1); s.lineTo(0.55, 0.62); s.lineTo(1.15, 0.5); s.lineTo(1.3, 0.2); s.lineTo(0.95, -0.05);
  s.lineTo(1.05, -0.5); s.lineTo(0.7, -0.78); s.lineTo(0.3, -0.55); s.lineTo(0.05, -0.2); s.lineTo(0, 0.1);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(Math.PI / 2);            // shape y -> world +z (forward)
  if (mirror) g.scale(-1, 1, 1);
  return g;
}

export function makeButterfly({ colour = 0xf28c28, edge = 0x2b1d0e, scale = 1 } = {}) {
  const group = new THREE.Group();
  const body = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.6, 3, 6), lambert(edge)), 0.015); body.rotation.x = Math.PI / 2; group.add(body);
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), lambert(edge)), 0.015); head.position.z = 0.4; group.add(head);
  for (const s of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), lambert(edge));
    ant.position.set(s * 0.08, 0.15, 0.5); ant.rotation.x = -0.9; ant.rotation.z = s * 0.35; group.add(ant);
  }
  const wingMat = lambert(colour);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); group.add(pivot);
    const w = new THREE.Mesh(wingGeometry(s < 0), wingMat); w.castShadow = true; pivot.add(w);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(w.geometry), new THREE.LineBasicMaterial({ color: edge, linewidth: 2 })); pivot.add(outline);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), lambert(edge)); spot.rotation.x = -Math.PI / 2; spot.position.set(s * 0.9, 0.005, 0.25); pivot.add(spot);
    wings.push({ pivot, side: s });
  }
  group.scale.setScalar(scale);
  return {
    group,
    update(t, { folded = false, landed = false, tumble = 0, bank = 0 } = {}) {
      let a;
      if (folded) a = 1.45;
      else if (landed) a = 0.9 + 0.45 * Math.sin(t * 3.5);
      else a = 0.15 + 0.8 * Math.sin(t * 2 * Math.PI * 4.5);
      for (const w of wings) w.pivot.rotation.z = -w.side * a;
      group.rotation.z = tumble > 0 ? tumble * Math.PI * 4 : (bank ?? 0);
    },
  };
}

export function makeBird() {
  const group = new THREE.Group();
  const dark = lambert(0x3a3a3a);
  const body = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), dark), 0.03); body.scale.set(0.8, 0.75, 1.5); group.add(body);
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), lambert(0x1e1e1e)), 0.03); head.position.set(0, 0.28, 0.55); group.add(head);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 5), lambert(0x1e1e1e)); crest.position.set(0, 0.55, 0.45); crest.rotation.x = -0.4; group.add(crest);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 5), lambert(0x333333)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.25, 0.85); group.add(beak);
  const vent = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), lambert(0xe0262b)); vent.position.set(0, -0.2, -0.45); group.add(vent);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.7), dark); tail.position.set(0, 0.05, -0.85); group.add(tail);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); group.add(pivot);
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.5), lambert(0x4a4a4a)); w.position.x = s * 0.6; pivot.add(w);
    wings.push({ pivot, side: s });
  }
  return {
    group,
    update(t) { const a = 0.6 * Math.sin(t * 2 * Math.PI * 3); for (const w of wings) w.pivot.rotation.z = -w.side * a; },
    setKind(k) { const sparrow = k === 'sparrow'; dark.color.setHex(sparrow ? 0x8a6a4a : 0x3a3a3a); head.material.color.setHex(sparrow ? 0x6e5238 : 0x1e1e1e); vent.visible = !sparrow; crest.visible = !sparrow; },
  };
}

export function makeDragonfly() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.7, 3, 6), lambert(0x2fa8d8)); body.rotation.x = Math.PI / 2; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), lambert(0x1f7fa8)); head.position.z = 0.42; group.add(head);
  const wings = [];
  const wmat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (const z of [0.12, -0.08]) {
    const pivot = new THREE.Group(); pivot.position.z = z; group.add(pivot);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.13), wmat); w.rotation.x = -Math.PI / 2; w.position.x = s * 0.32; pivot.add(w);
    wings.push({ pivot, side: s });
  }
  return { group, update(t) { const a = 0.35 * Math.sin(t * 2 * Math.PI * 12); for (const w of wings) w.pivot.rotation.z = -w.side * a; } };
}

export function makeWasp() {
  const group = new THREE.Group();
  const yellow = lambert(0xf2c23a), black = lambert(0x2a2415);
  const body = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 6), yellow), 0.03); body.rotation.x = Math.PI / 2; group.add(body);
  for (let i = 0; i < 4; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 5, 12), black); band.position.z = 0.3 - i * 0.22; group.add(band); }
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), black), 0.02); head.position.set(0, 0.05, 0.42); group.add(head);
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), lambert(0x1a1408)); eyes.scale.set(1.6, 0.8, 1); eyes.position.set(0, 0.1, 0.5); group.add(eyes);
  const sting = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 5), black); sting.rotation.x = -Math.PI / 2; sting.position.set(0, 0, -0.4); group.add(sting);
  const wings = [];
  const wmat = new THREE.MeshBasicMaterial({ color: 0xf8fcff, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.z = 0.05; group.add(pivot);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.16), wmat); w.rotation.x = -Math.PI / 2; w.position.x = s * 0.4; pivot.add(w);
    wings.push({ pivot, side: s });
  }
  return { group, update(t) { const a = 0.4 * Math.sin(t * 2 * Math.PI * 14); for (const w of wings) w.pivot.rotation.z = -w.side * a; } };
}

export function makeKite() {
  const group = new THREE.Group();
  const brown = lambert(0x4a3220);
  const body = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), brown), 0.04); body.scale.set(0.9, 0.7, 2.0); group.add(body);
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lambert(0x5a4030)), 0.03); head.position.set(0, 0.2, 0.95); group.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 5), lambert(0xe0b020)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.15, 1.3); group.add(beak);
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 1.1), brown); t.position.set(s * 0.25, 0, -1.3); t.rotation.y = -s * 0.35; group.add(t); }
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); group.add(pivot);
    const w = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.75), lambert(0x3c2818)), 0.03); w.position.x = s * 1.3; pivot.add(w);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.5), lambert(0x2a1c10)); tip.position.set(s * 2.7, 0, -0.1); tip.rotation.y = -s * 0.25; pivot.add(tip);
    wings.push({ pivot, side: s });
  }
  return { group, update(t) { const a = 0.18 * Math.sin(t * 2 * Math.PI * 1.2); for (const w of wings) w.pivot.rotation.z = -w.side * a; } };
}
