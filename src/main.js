import * as THREE from '../vendor/three.module.js';
import { spring } from './chapters/spring.js';
import { createButterfly, step, forward, distanceXZ } from './flight.js';
import * as M from './missions.js';
import { checkHazards, branchPushOut, inShade, nearestLeaf, onLeaf, createWebTrap, wiggle, isFree, createEncounter, stepEncounter, ANNOUNCE_TIME, RESOLVE_TIME } from './hazards.js';
import { createAudio } from './audio.js';
import { buildGarden } from './garden.js';
import { makeButterfly, makeBird, makeDragonfly } from './butterfly.js';
import { createUI } from './ui.js';

const chapter = spring;
const SAVE_KEY = 'butterfly-garden.spring';
const HIDE_FACT = 'Folded wings show the brown underside, so the bird thinks she is a leaf.';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------- renderer, scene, camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 220);
const camLook = new THREE.Vector3();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const garden = buildGarden(scene, chapter);
const audio = createAudio();
const hero = makeButterfly({ colour: 0xf28c28, edge: 0x2b1d0e }); scene.add(hero.group);
const friend = makeButterfly({ colour: 0xff7bc1, edge: 0x3b1d3a, scale: 0.85 }); friend.group.visible = false; scene.add(friend.group);
const bird = makeBird(); bird.group.visible = false; scene.add(bird.group);
const dragonfly = makeDragonfly(); scene.add(dragonfly.group);
const allGifts = chapter.flowers.map(f => f.gift);

// ---------- state
let b = createButterfly({ x: chapter.home.x, y: 2.8, z: chapter.home.z + 1, heading: 0 });
let ms = M.createMissionState();
let paused = true;
let cardStage = 'mission';       // 'reward' | 'mission'
let pendingCard = '';
let landing = null;              // { t, dur, kind: 'flower'|'home', id, pos }
let noLandUntil = 0;
let trap = null, webCooldownUntil = 0;
let enc = null, encLeaf = null, encHandled = false;
let birdPrev = new THREE.Vector3();
let tumble = 0;
let time = 0, last = performance.now();
let helperK = 1.2;
let lastShiver = -99, lastThud = -99, flightStart = 0;
let friendMode = 'home', friendT = 0;
let appliedRewards = [];
let lastBanner = '';
const toastQ = []; let toastBusyUntil = 0;
function say(title, text, ms = 4500) { toastQ.push({ title, text, ms }); }
function pumpToasts() { if (time < toastBusyUntil || !toastQ.length) return; const t = toastQ.shift(); ui.toast(t.title, t.text, t.ms); toastBusyUntil = time + t.ms / 1000 + 0.3; }

// ---------- input
const keys = new Set();
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code));
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });
addEventListener('pointermove', e => { if (drag) { drag.dx = (e.clientX - drag.x) / (innerWidth * 0.18); drag.dy = (e.clientY - drag.y) / (innerHeight * 0.18); } });
addEventListener('pointerup', () => { drag = null; });
const input = { turn: 0, climb: 0, fold: false };
function readInput() {
  let turn = 0, climb = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) turn += 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) turn -= 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) climb += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) climb -= 1;
  if (drag) { turn = clamp(-drag.dx, -1, 1); climb = clamp(-drag.dy, -1, 1); }
  input.turn = turn; input.climb = climb; input.fold = keys.has('Space');
}

// ---------- ui
const ui = createUI({
  onHelper: v => { helperK = v; },
  onStart: () => { audio.start(); audio.setLayers(ms.layers); ui.hideTitle(); ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries); showMissionCard(); },
  onNewGame: () => { try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); },
  onFly: () => {
    if (cardStage === 'reward') { if (ms.phase === 'chapter-done') { ui.hideCard(); ui.showEnd(pendingCard); return; } showMissionCard(); return; }
    ui.hideCard(); paused = false; ms = M.beginFlight(ms); flightStart = time; refreshTarget(); audio.sfx('takeoff');
  },
});
function showMissionCard() {
  cardStage = 'mission'; paused = true;
  const m = M.currentMission(ms, chapter); ui.showCard(m.card, 'Fly!'); refreshTarget();
}
function refreshTarget() {
  const id = M.currentTargetId(ms, chapter);
  garden.setTarget(id);
  const f = id && id !== 'home' ? chapter.flowers.find(x => x.id === id) : null;
  ui.setMission(ms.missionIndex, chapter.missions.length, f ? f.name : id === 'home' ? 'Home' : '—', f ? f.colour : 0xfff3a0);
}

// ---------- save / load
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ missionIndex: ms.missionIndex, gifts: ms.gifts, discoveries: ms.discoveries, layers: ms.layers, done: ms.phase === 'chapter-done', rewards: appliedRewards })); } catch {} }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!s || s.done) return false;
    ms = { ...M.createMissionState(), missionIndex: s.missionIndex, gifts: s.gifts, discoveries: s.discoveries, layers: s.layers };
    for (const r of s.rewards || []) applyReward(r, true);
    return true;
  } catch { return false; }
}
function applyReward(effect, silent = false) {
  if (!appliedRewards.includes(effect)) appliedRewards.push(effect);
  garden.applyReward(effect);
  if (effect === 'friend') friend.group.visible = true;
  if (effect === 'show-milkweed') { friend.group.visible = true; if (!silent) { friendMode = 'tour'; friendT = 0; } }
}

// ---------- targets
function flowerPoint(id) { const st = garden.flowers.get(id); return { x: st.data.x, y: st.data.h + 0.4, z: st.data.z }; }
function nearestFlowerId() { let best = null, bd = Infinity; for (const [id, st] of garden.flowers) { const d = distanceXZ(b, st.data); if (d < bd) { bd = d; best = id; } } return best; }
function targetPoint() {
  if (enc && enc.phase === 'hunting' && encLeaf) return { x: encLeaf.x, y: 1.3, z: encLeaf.z };
  if (M.isTired(ms)) return flowerPoint(nearestFlowerId());
  const id = M.currentTargetId(ms, chapter);
  if (!id) return null;
  return id === 'home' ? garden.homePos : flowerPoint(id);
}

// ---------- events from the mission machine
function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'drink': audio.sfx('drink'); break;
      case 'wrong-flower': say('Yum', 'A sip! But this is not the flower we need. Follow the light.'); break;
      case 'gift': audio.sfx('gift'); say(`Gift: ${e.gift.name}`, e.gift.desc, 6000); ui.setGifts(ms.gifts, allGifts); break;
      case 'fact': say(e.title, e.text, 5000); break;
      case 'music': audio.unlock(e.layer); break;
      case 'tank-full': say('Tank full!', 'Time to fly home.'); break;
      case 'target': refreshTarget(); break;
      case 'reward': applyReward(e.reward.effect); audio.sfx('fanfare'); break;
      case 'card': pendingCard = e.text; break;
      case 'mission-complete': save(); break;
      case 'chapter-done': save(); break;
    }
  }
  ui.setDiscoveries(ms.discoveries);
}

// ---------- landing
function startLanding(kind, id, pos) {
  landing = { t: 0, dur: kind === 'home' ? 2.2 : 1.6, kind, id, pos };
  b = { ...b, x: pos.x, y: pos.y + 0.3, z: pos.z, vy: 0, turnRate: 0 };
  const r = kind === 'flower' ? M.landOnFlower(ms, chapter, id) : M.arriveHome(ms, chapter);
  ms = r.state; handleEvents(r.events);
}
function finishLanding() {
  const l = landing; landing = null; noLandUntil = time + 2.5;
  b = { ...b, y: l.pos.y + 1.2 };
  if (l.kind === 'home') { cardStage = 'reward'; paused = true; ui.showCard(pendingCard, ms.phase === 'chapter-done' ? 'The end' : 'Next'); ui.showBanner(null); }
  else audio.sfx('takeoff');
}

// ---------- predator encounter
function maybeStartEncounter() {
  const m = M.currentMission(ms, chapter);
  if (!m || !m.predator || ms.predatorFired || ms.phase !== 'flying' || landing) return;
  if (ms.targetPos !== m.predator.leg || time - flightStart < 3) return;
  const tgt = targetPoint(); if (!tgt || distanceXZ(b, tgt) < 7) return;
  ms = M.markPredatorFired(ms);
  enc = createEncounter({ mode: m.predator.mode, hideWindow: 4 + (ms.gifts.includes('eyespots') ? 2 : 0), hesitation: ms.gifts.includes('badtaste') ? 1.5 : 0 });
  encHandled = false; encLeaf = nearestLeaf(b, chapter.leaves); garden.setLeafGlow(encLeaf);
  audio.setDanger(true); bird.group.visible = true; birdPrev.set(b.x - 14, b.y + 8, b.z + 6);
}
function resolveEncounter(result) {
  if (result === 'hidden') { audio.sfx('chime'); say('Hidden!', HIDE_FACT, 6000); ms = M.addDiscovery(ms, { kind: 'fact', id: 'hide', title: 'Hiding', text: HIDE_FACT }); ui.setDiscoveries(ms.discoveries); }
  else if (result === 'swooped') { ms = M.startle(ms); audio.sfx('squeak'); ui.flash(); tumble = 1; say('Oof!', 'The bird bumped you and spilled some nectar. Next time, hide on the leaf!', 5000); }
  else { audio.sfx('pass'); say('Phew', 'It flew right past. Next time, hide on the glowing leaf.', 5000); }
}
function birdPose() {
  const p = new THREE.Vector3();
  if (enc.phase === 'announce') { const u = enc.t / ANNOUNCE_TIME; p.set(b.x - 14 + 10 * u, b.y + 8 - 3 * u, b.z + 6 - 4 * u); }
  else if (enc.phase === 'hunting') { const a = enc.t * 1.6; p.set(b.x + Math.cos(a) * 5, b.y + 3, b.z + Math.sin(a) * 5); }
  else { const u = clamp(enc.t / RESOLVE_TIME, 0, 1);
    if (enc.result === 'swooped') { const dive = Math.min(1, u / 0.35), away = Math.max(0, (u - 0.35) / 0.65); p.set(b.x + (1 - dive) * 5 + away * 12, b.y + (1 - dive) * 3 + away * 8, b.z - (1 - dive) * 5 + away * 6); }
    else p.set(b.x + 5 + u * 16, b.y + 3 + u * 10, b.z + 5 + u * 8);
  }
  return p;
}

// ---------- banners
function updateBanner() {
  let kind = null, text = '';
  if (enc && enc.phase === 'hunting') { kind = 'encounter'; text = onLeaf(b, encLeaf) ? 'On the leaf! Hold SPACE to hide' : 'A bird! Fly to the glowing leaf'; ui.setBannerProgress(enc.progress); }
  else if (enc && enc.phase === 'announce') { kind = 'encounter'; text = 'A shadow…'; ui.setBannerProgress(0); }
  else if (trap) { kind = 'web'; text = 'Stuck in a web! Wiggle ← → to get free'; }
  else if (M.isTired(ms)) { kind = 'tired'; text = 'So sleepy… find any flower for a sip'; }
  const key = kind + '|' + text;
  if (key !== lastBanner) { lastBanner = key; ui.showBanner(kind, text); }
}

// ---------- simulation
function simulate(dt) {
  readInput();
  if (landing) { landing.t += dt; if (landing.t >= landing.dur) finishLanding(); return; }
  if (tumble > 0) tumble = Math.max(0, tumble - dt / 0.9);
  const hz = checkHazards(b, chapter.hazards);

  if (trap) {
    trap = wiggle(trap, input.turn);
    if (isFree(trap)) { trap = null; webCooldownUntil = time + 3; const f = forward(b.heading); b = { ...b, x: b.x + f.x * 1.8, z: b.z + f.z * 1.8 }; audio.sfx('takeoff'); }
    return;
  }
  if (hz.web && time > webCooldownUntil) { trap = createWebTrap(); audio.sfx('web'); return; }

  const cold = hz.rain || inShade(b, chapter.trees);
  let mul = 1;
  if (cold) { mul = 0.6; if (time - lastShiver > 8) { lastShiver = time; audio.sfx('shiver'); say('Brrr', hz.rain ? 'Rain! Butterflies need sunshine to fly.' : 'Shade is chilly. Butterflies need sunshine to fly.'); } }
  else if (ms.gifts.includes('sunwings')) mul = 1.25;
  b.speedMul = mul; b.tired = M.isTired(ms);

  const target = targetPoint();
  const assisted = (enc && enc.phase === 'hunting') || M.isTired(ms);
  const k = assisted ? Math.max(helperK, 1.5) : helperK;
  b = step(b, input, target, dt, { k, fence: { x: chapter.home.x, z: chapter.home.z, radius: chapter.fenceRadius } });
  if (hz.branch) { b = { ...b, ...branchPushOut(b, hz.branch) }; if (time - lastThud > 0.5) { lastThud = time; audio.sfx('thud'); } }

  if (enc) {
    enc = stepEncounter(enc, dt, { onLeaf: onLeaf(b, encLeaf), folded: b.folded });
    if (enc.phase === 'resolved' && !encHandled) { encHandled = true; resolveEncounter(enc.result); }
    if (enc.phase === 'done') { enc = null; encLeaf = null; garden.setLeafGlow(null); audio.setDanger(false); bird.group.visible = false; garden.setShadow(null); }
  } else maybeStartEncounter();

  ms = M.drainTank(ms, dt);
  ui.setTank(ms.tank);

  if (time > noLandUntil) {
    for (const [id, st] of garden.flowers) {
      if (distanceXZ(b, st.data) < 1.3 && Math.abs(b.y - st.data.h) < 1.6) { startLanding('flower', id, st.data.pos); return; }
    }
    if (M.currentTargetId(ms, chapter) === 'home' && distanceXZ(b, chapter.home) < 3.2) startLanding('home', null, garden.homePos);
  }
}

// ---------- animation (runs even while paused)
function animate(dt) {
  garden.update(dt, time);
  const f = forward(b.heading);
  hero.group.position.set(b.x, b.y + (landing ? 0 : Math.sin(time * 9) * 0.06), b.z);
  hero.group.rotation.y = b.heading;
  hero.group.rotation.x = clamp(-(b.vy ?? 0) * 0.15, -0.4, 0.4);
  hero.update(time, { folded: b.folded, landed: !!landing, tumble, bank: clamp((b.turnRate ?? 0) * 0.25, -0.5, 0.5) });
  if (trap) hero.group.position.x += Math.sin(time * 30) * 0.05;

  const target = paused ? null : targetPoint();
  garden.updatePath(b, target, ms.gifts.includes('scent'));

  if (enc) { const p = birdPose(); bird.group.position.copy(p); const dir = p.clone().sub(birdPrev); if (dir.lengthSq() > 1e-6) bird.group.lookAt(p.clone().add(dir)); birdPrev.copy(p); bird.update(time); garden.setShadow(enc.phase === 'done' ? null : p); }

  if (friend.group.visible) {
    let fp;
    if (friendMode === 'tour') { friendT += dt; const mw = garden.flowers.get('milkweed').data; const u = 0.5 - 0.5 * Math.cos(Math.min(friendT / 10, 1) * Math.PI * 2); fp = { x: chapter.home.x + (mw.x - chapter.home.x) * u, y: 2.2 + Math.sin(friendT * 2) * 0.4, z: chapter.home.z + (mw.z - chapter.home.z) * u }; if (friendT > 10) friendMode = 'home'; }
    else fp = { x: chapter.home.x + Math.cos(time * 0.5) * 4, y: 2.2 + Math.sin(time * 1.3) * 0.5, z: chapter.home.z + Math.sin(time * 0.7) * 4 };
    const prev = friend.group.position; const h = Math.atan2(fp.x - prev.x, fp.z - prev.z);
    if (Math.hypot(fp.x - prev.x, fp.z - prev.z) > 1e-4) friend.group.rotation.y = h;
    friend.group.position.set(fp.x, fp.y, fp.z); friend.update(time, {});
  }

  const m = M.currentMission(ms, chapter);
  const guiding = !paused && !landing && m && m.guide && ms.targetPos === m.guide.leg && ms.phase === 'flying';
  if (guiding) { dragonfly.group.position.set(b.x + f.x * 5, b.y + 0.6 + Math.sin(time * 3) * 0.3, b.z + f.z * 5); dragonfly.group.rotation.y = b.heading; }
  else { const p = chapter.pond; dragonfly.group.position.set(p.x + Math.cos(time * 0.8) * 2, 1.8 + Math.sin(time * 2) * 0.3, p.z + Math.sin(time * 0.8) * 2); dragonfly.group.rotation.y = time * 0.8 + Math.PI / 2; }
  dragonfly.update(time);

  const close = enc && enc.phase === 'resolved' && enc.result === 'hidden';
  const dist = close ? 3 : 6, height = close ? 1.2 : 2.6;
  const desired = new THREE.Vector3(b.x - f.x * dist, b.y + height, b.z - f.z * dist);
  const a = 1 - Math.exp(-dt * 3.5);
  camera.position.lerp(desired, a);
  camLook.lerp(new THREE.Vector3(b.x + f.x * 3, b.y + 0.3, b.z + f.z * 3), a);
  camera.lookAt(camLook);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (!paused) simulate(dt);
  updateBanner(); pumpToasts();
  animate(dt);
  renderer.render(scene, camera);
}

// ---------- boot
camera.position.set(b.x, b.y + 3, b.z - 7); camLook.set(b.x, b.y, b.z + 3);
const canContinue = load();
ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries); ui.setTank(ms.tank); refreshTarget();
ui.showTitle({ canContinue });
requestAnimationFrame(frame);

// Debug hook for play tests: window.__bg() returns a snapshot of the game state.
window.__bg = () => ({ b, ms, enc, landing, trap, paused, cardStage, time: +time.toFixed(1) });
window.__bgJump = (missionIndex) => { ms = { ...ms, missionIndex, phase: 'card', targetPos: 0, predatorFired: false, tank: M.TANK_START }; showMissionCard(); };
window.__bgTeleport = (x, y, z, heading) => { b = { ...b, x, y, z, heading: heading ?? b.heading }; };
window.__bgTank = (v) => { ms = { ...ms, tank: v }; };
