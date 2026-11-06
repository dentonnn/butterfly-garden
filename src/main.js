import * as THREE from '../vendor/three.module.js';
import { CHAPTERS, getChapter, isChapterUnlocked, nextChapterId } from './chapters/index.js';
import { TRACKS, getTrack } from './music/tracks.js';
import { createButterfly, step, forward, distanceXZ } from './flight.js';
import * as M from './missions.js';
import { checkHazards, branchPushOut, trunkPushOut, crossedHole, inShade, nearestLeaf, onLeaf, createWebTrap, wiggle, isFree, createEncounter, stepEncounter, RESOLVE_TIME, createChase, stepChase, CHASE_RESOLVE } from './hazards.js';
import { groundHeight } from './terrain.js';
import { createWeather, stepWeather, windVector, inShower, thermalLift, setBaseWind } from './weather.js';
import { createAudio } from './audio.js';
import { buildGarden } from './garden.js';
import { makeButterfly, makeBird, makeDragonfly, makeKite, makeWasp } from './butterfly.js';
import { createUI } from './ui.js';
import { generateLayout } from './layout.js';
import { createVoice } from './voice.js';
import { createPost } from './style.js';
import { normalizeSave } from './save.js';
import { createStats, makeStallTracker } from './stats.js';
import { cameraView, boomFactor, modeFloor, shouldRelease } from './camera.js';
import { guidePoint } from './guide.js';
import { SCENES } from './story.js';
import { createPlayer, cameraAt, shouldPlayOpen } from './cutscene.js';

// ---------- chapter and settings
const baseChapter = getChapter(new URLSearchParams(location.search).get('chapter') || 'spring');
const SAVE_KEY = `butterfly-garden.${baseChapter.id}`;
function savedSeed() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && !s.done && s.seed ? s.seed : null; } catch { return null; } }
const seed = savedSeed() ?? ((Date.now() % 1000000) + 1);
const chapter = generateLayout(baseChapter, seed);
const SETTINGS_KEY = 'butterfly-garden.settings';
const HIDE_FACT = 'Folded wings look just like a leaf.';
const HIDE_FACTS = { fold: 'She folded up like a leaf and the mantis lost sight of her.', climb: 'Lizards cannot jump. Up high she is safe.', leaf: HIDE_FACT };
const LEAF_TYPES = ['bulbul', 'dragonfly', 'sparrow', 'wasp'];
const HIDE_RADIUS = chapter.hideRadius ?? 1.6;
const HIDE_HEIGHT = chapter.hideHeight ?? 2.2;
const KITE_FACT = 'Kites are too big to follow her through the hollow tree.';
const gy = (x, z) => groundHeight(x, z, chapter.hills ?? []);
// hazards with heights lifted onto the terrain (data heights are relative to the ground)
const HZ = chapter.hazards.map(h => {
  if (h.type === 'hollow') return { ...h, hole: { ...h.hole, y: h.hole.y + gy(h.x, h.z) } };
  if (h.y != null) return { ...h, y: h.y + gy(h.x, h.z) };
  return h;
});
const hollowById = (id) => HZ.find(h => h.type === 'hollow' && h.id === id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function loadSettings() { try { return { helper: 1.2, volume: 0.7, muted: false, narration: true, shadows: true, learning: true, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { helper: 1.2, volume: 0.7, muted: false, narration: true, shadows: true, learning: true }; } }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }
const settings = loadSettings();
let helperK = settings.helper;
const stats = createStats({ chapter: chapter.id, seed, enabled: settings.learning !== false });
function chapterDone(id) { try { return !!JSON.parse(localStorage.getItem(`butterfly-garden.${id}`) || 'null')?.done; } catch { return false; } }
const doneMap = { spring: chapterDone('spring'), autumn: chapterDone('autumn'), winter: chapterDone('winter') };
const chapterList = CHAPTERS.map(c => ({ id: c.id, subtitle: c.subtitle ?? c.id, done: chapterDone(c.id), locked: !isChapterUnlocked(c.id, doneMap) }));
function gotoChapter(id) { location.href = `${location.pathname}?chapter=${id}`; }

// ---------- renderer, scene, camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = settings.shadows !== false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
document.body.prepend(renderer.domElement);
const post = createPost(renderer);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 260);
const camLook = new THREE.Vector3();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); });

const garden = buildGarden(scene, chapter);
garden.setShadows(settings.shadows !== false);
const audio = createAudio();
const voice = createVoice({ enabled: settings.narration !== false, onDuck: (on) => audio.setDuck(on) });
const L = (id) => voice.say(id);
const hero = makeButterfly({ colour: 0xf28c28, edge: 0x2b1d0e, scale: chapter.heroScale ?? 1 }); scene.add(hero.group);
const FRIEND_COLOURS = [0xff7bc1, 0x8ecae6, 0xffd166, 0xb5e48c, 0xf4a261];
const friends = []; let friendCount = 0;
function ensureFriends(n) { friendCount = Math.max(friendCount, n); while (friends.length < friendCount) { const f = makeButterfly({ colour: FRIEND_COLOURS[friends.length % FRIEND_COLOURS.length], edge: 0x3b1d3a, scale: 0.85 }); scene.add(f.group); friends.push(f); } }
const bird = makeBird(); bird.group.visible = false; scene.add(bird.group);
const wasp = makeWasp(); wasp.group.visible = false; scene.add(wasp.group);
const dragonfly = makeDragonfly(); scene.add(dragonfly.group);
// a firefly that always leads the way: a character to follow, not an arrow to read
const firefly = new THREE.Group();
const ffCore = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfffbe0 }));
const ffGlow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe680, transparent: true, opacity: 0.55, depthWrite: false }));
const ffHalo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.22, depthWrite: false }));
const ffLight = new THREE.PointLight(0xffe9a8, 0.9, 7, 2);
firefly.add(ffCore, ffGlow, ffHalo, ffLight); firefly.visible = false; scene.add(firefly);
const kite = makeKite(); kite.group.visible = false; scene.add(kite.group);
const allGifts = chapter.flowers.map(f => f.gift);

// ---------- state
let b = createButterfly({ x: chapter.home.x, y: gy(chapter.home.x, chapter.home.z) + 2.8, z: chapter.home.z + 1, heading: 0 });
let prevB = b;
let weather = createWeather(chapter.weather, (Date.now() % 100000) + 1);
let chase = null, chaseHandled = false, chaseHoleSide = 'in', lastGust = 0, lastThermal = -99, wheelBias = 0, onLeafSaid = false, tiredSaid = false, sunsetSaid = false;
let ms = M.createMissionState();
let paused = true, menuOpen = false;
let cardStage = 'mission';       // 'reward' | 'mission'
let pendingCard = '';
let landing = null;              // { t, dur, kind: 'flower'|'home', id, pos }
let noLandUntil = 0;
let trap = null, webCooldownUntil = 0;
let enc = null, encLeaf = null, encHandled = false, encType = null;
let birdPrev = new THREE.Vector3();
let tumble = 0;
let time = 0, last = performance.now();
const stallTracker = makeStallTracker();
let lastShiver = -99, lastThud = -99, flightStart = 0;
let friendMode = 'home', friendT = 0;
let appliedRewards = [];
let lastBanner = '';
let fenceRadius = chapter.fenceRadius, windVec = null, sunsetLeft = null, sunsetTotal = null;
let boomF = 1, boomClear = 0, boomReleasing = false, camBlockedT = 0;
let cut = null, pendingAfterStory = null, finaleShown = false, introShown = false;
const toastQ = []; let toastBusyUntil = 0;
function say(title, text, ms = 4500) { toastQ.push({ title, text, ms }); }
function pumpToasts() { if (time < toastBusyUntil || !toastQ.length) return; const t = toastQ.shift(); ui.toast(t.title, t.text, t.ms); toastBusyUntil = time + t.ms / 1000 + 0.3; }
function missionNow() { return M.currentMission(ms, chapter); }
function clearToasts() { toastQ.length = 0; toastBusyUntil = 0; ui.hideToast(); }

// ---------- story scenes
function storyAnchor(scene) {
  const a = scene.anchor ?? 'home';
  if (a === 'pond') return { x: chapter.pond.x, y: gy(chapter.pond.x, chapter.pond.z) + 1, z: chapter.pond.z };
  if (a.startsWith('flower:')) { const st = garden.flowers.get(a.slice(7)); return st ? { x: st.data.x, y: st.data.gy + 0.8, z: st.data.z } : null; }
  if (a.startsWith('hazard:')) { const h = HZ.find(x => x.id === a.slice(7)); return h ? { x: h.x, y: gy(h.x, h.z), z: h.z } : null; }
  return { x: chapter.home.x, y: gy(chapter.home.x, chapter.home.z), z: chapter.home.z };
}
function startScene(id, after = null) {
  const scene = SCENES[id];
  if (!scene || cut) return false;
  const anchor = storyAnchor(scene);
  if (!anchor) { console.warn(`[story] ${id} has no anchor in ${chapter.id}; scene skipped`); return false; }
  const wasPaused = paused;
  pendingAfterStory = after;
  ui.setHudVisible(false);
  paused = true;
  garden.resetFade();
  voice.stop();
  cut = { scene, anchor, wasPaused, savedB: b, stage: garden.snapshotStage(), player: null };
  cut.player = createPlayer(scene, {
    onBeat: (i) => {
      const beat = scene.beats[i];
      if (beat.stage && beat.stage !== 'none') garden.storyStage(beat.stage, true);
      const face = Math.atan2(anchor.x - (anchor.x + 1.8), anchor.z - (anchor.z + 1.8));
      b = { ...b, x: anchor.x + 1.8, y: anchor.y + 2.2, z: anchor.z + 1.8, heading: face, vy: 0, turnRate: 0 };
      if (scene.id === 'finale' && i === 2) ensureFriends(1);
      ui.showStory(beat.text);
      L(`scene:${scene.id}:${i}`);
    },
    onEnd: () => endScene(),
  });
  cut.player.tick(0);
  return true;
}
function endScene() {
  if (!cut) return;
  const wasPaused = cut.wasPaused;
  if (cut.savedB) b = cut.savedB;   // a replay must not move her mid-flight
  garden.restoreStage(cut.stage);   // skipping must not leave the garden staged
  cut = null;
  voice.stop();
  ui.hideStory();
  ui.setHudVisible(true);
  paused = wasPaused;
  const after = pendingAfterStory; pendingAfterStory = null;
  if (after) after();
}

// ---------- input
const keys = new Set();
addEventListener('keydown', e => {
  if (cut) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { cut.player.skip(); e.preventDefault(); }
    return;
  }
  if (e.code === 'Escape') { togglePause(!menuOpen); e.preventDefault(); return; }
  if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') && !e.repeat) {
    // a visible card, menu or end screen: Enter/Space presses its main button (Start, Fly!, Next, Morning, Resume, next chapter)
    const btn = document.querySelector('.card:not([hidden]) button.big, .card:not([hidden]) button');
    if (btn) { btn.click(); e.preventDefault(); return; }
  }
  keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });
addEventListener('pointermove', e => { if (drag) { drag.dx = (e.clientX - drag.x) / (innerWidth * 0.18); drag.dy = (e.clientY - drag.y) / (innerHeight * 0.18); } });
addEventListener('pointerup', () => { drag = null; });
addEventListener('wheel', e => { wheelBias = clamp(wheelBias - e.deltaY / 600, -1, 1); }, { passive: true });
const input = { turn: 0, climb: 0, fold: false, speed: 0 };
function readInput() {
  let turn = 0, climb = 0;
  input.speed = (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 1 : keys.has('KeyZ') ? -1 : wheelBias;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) turn += 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) turn -= 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) climb += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) climb -= 1;
  if (drag) { turn = clamp(-drag.dx, -1, 1); climb = clamp(-drag.dy, -1, 1); }
  input.turn = turn; input.climb = climb; input.fold = keys.has('Space');
}

// ---------- ui
const ui = createUI({
  chapter, chapters: chapterList, settings,
  onHelper: v => { helperK = v; settings.helper = v; saveSettings(); },
  onVolume: v => { audio.setVolume(v); settings.volume = v; saveSettings(); },
  onMute: m => { audio.setMuted(m); settings.muted = m; saveSettings(); },
  onNextTrack: () => { const i = TRACKS.findIndex(t => t.id === audio.currentTrack); const t = TRACKS[(i + 1) % TRACKS.length]; audio.setTrack(t); ui.setTrackName(t.name); },
  onChapter: id => gotoChapter(id),
  onRestart: () => { stats.restart('manual', ms.missionIndex); stats.session(); stats.save(true); try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); },
  onPause: () => togglePause(true),
  onResume: () => togglePause(false),
  onNarration: v => { voice.setEnabled(v); settings.narration = v; saveSettings(); },
  onLearning: v => { stats.setEnabled(v); settings.learning = v; saveSettings(); },
  onReplayStory: () => { if (cut) return; const id = SCENES[`${chapter.id}-open`] ? `${chapter.id}-open` : 'intro'; togglePause(false); startScene(id, () => { if (!ui.cardOpen()) paused = false; }); },
  onCopyStats: () => { flushBlock(); const text = stats.report(); const done = () => say('Report copied', 'Paste it anywhere to see where she got stuck.', 4000); const fail = () => { console.log(text); say('Report ready', 'Clipboard blocked — the report is in the browser console.', 5000); }; try { const clip = navigator.clipboard; if (clip && clip.writeText) clip.writeText(text).then(done, fail); else fail(); } catch { fail(); } },
  onShadows: v => { renderer.shadowMap.enabled = v; garden.setShadows(v); settings.shadows = v; saveSettings(); scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); },
  onShuffle: () => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); localStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, seed: (Date.now() % 1000000) + 1, done: false })); } catch {} location.reload(); },
  onStart: () => {
    audio.start(); audio.setVolume(settings.volume); audio.setMuted(settings.muted); audio.setLayers(ms.layers); if (chapter.biome === 'bush') audio.setAmbience('leaves');
    ui.hideTitle(); ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries);
    const play = () => { if (ms.missionIndex === 0) L(`intro:${chapter.id}`); showMissionCard(); save(); };
    const open = SCENES[`${chapter.id}-open`];
    const afterIntro = () => {
      if (!canContinue && shouldPlayOpen(open, { missionIndex: ms.missionIndex, gifts: ms.gifts, discoveries: ms.discoveries }) && startScene(open.id, play)) return;
      play();
    };
    if (!canContinue && !introShown) { introShown = true; if (startScene('intro', afterIntro)) return; }
    afterIntro();
  },
  onNewGame: () => { try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); },
  onFly: () => {
    if (cardStage === 'reward') {
      if (ms.phase === 'chapter-done') {
        ui.hideCard(); const next = getChapter(nextChapterId(chapter.id));
        const finish = () => { ui.showEnd(pendingCard, { nextId: next.id, nextLabel: next.id === 'spring' ? 'Play spring again' : `Next: ${next.subtitle}` }); L(`end:${chapter.id}`, { interrupt: true }); };
        if (chapter.id === 'bush' && !finaleShown && SCENES.finale) { finaleShown = true; startScene('finale', finish); return; }
        finish(); return;
      }
      showMissionCard(); return;
    }
    ui.hideCard(); paused = false; ms = M.beginFlight(ms); flightStart = time; stats.missionStart(ms.missionIndex); setupMission(); audio.sfx('takeoff'); save();
    const first = M.currentTargetId(ms, chapter); if (first && first !== 'home') L(`goto:${chapter.id}:${first}`); if (ms.missionIndex === 0 && !ms.gifts.length) L('boost');
  },
});
function togglePause(open) {
  if (open && (ui.cardOpen() || menuOpen)) return;
  if (!open && !menuOpen) return;
  menuOpen = open;
  if (open) ui.showPause(getTrack(audio.currentTrack).name); else ui.hidePause();
}
function showMissionCard() {
  cardStage = 'mission'; paused = true;
  const m = missionNow(); refreshTarget();
  const tf = chapter.flowers.find(f => f.id === M.currentTargetId(ms, chapter));
  ui.showCard(m.card, 'Fly!', { glyph: tf ? '🌼' : '🏡', colour: tf?.colour, big: true });
  L(`card:${chapter.id}:${ms.missionIndex}`);
  L('follow');
  const tr = getTrack(chapter.tracks[ms.missionIndex % chapter.tracks.length]); audio.setTrack(tr); ui.setTrackName(tr.name);
}
function refreshTarget() {
  const id = M.currentTargetId(ms, chapter);
  garden.setTarget(id);
  const f = id && id !== 'home' ? chapter.flowers.find(x => x.id === id) : null;
  const legs = missionNow()?.flowers.length ?? 3;
  ui.setMission(ms.missionIndex, chapter.missions.length, f ? f.name : id === 'home' ? 'Home' : '—', f ? f.colour : 0xfff3a0, Math.min(ms.targetPos, legs), legs);
  const m = missionNow(); const legTarget = f ? id : null;
  const mant = m?.predators.find(p => p.type === 'mantis' && p.leg === ms.targetPos);
  const liz = m?.predators.find(p => p.type === 'lizard' && p.leg === ms.targetPos);
  garden.placeMantis(mant && legTarget ? legTarget : null);
  garden.placeLizard(liz && legTarget ? legTarget : null);
}
function setupMission() {
  const m = missionNow();
  fenceRadius = m.fenceRadius ?? chapter.fenceRadius; garden.setFenceRadius(fenceRadius);
  garden.setOpen(m.open ?? null);
  weather = setBaseWind(weather, m.wind ? { heading: m.wind.heading, strength: m.wind.strength } : null);
  windVec = windVector(weather); garden.setWind(windVec);
  sunsetTotal = m.sunset ? m.sunset + (ms.gifts.includes('nightsight') ? 20 : 0) : null; sunsetLeft = sunsetTotal; sunsetSaid = false; tiredSaid = false;
  ui.setSunset(sunsetLeft); garden.setDusk(0);
  refreshTarget();
}

// ---------- save / load
function flushBlock() { if (camBlockedT > 0) { stats.cameraBlocked(camBlockedT); camBlockedT = 0; } }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ seed, missionIndex: ms.missionIndex, gifts: ms.gifts, discoveries: ms.discoveries, layers: ms.layers, pantry: ms.pantry, done: ms.phase === 'chapter-done', rewards: appliedRewards })); } catch {} }
function load() {
  try {
    const s = normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'), chapter.missions.length); if (!s) return false;
    // only mission progress becomes mission state; rewards are replay metadata, applied separately
    ms = { ...M.createMissionState(), missionIndex: s.missionIndex, gifts: s.gifts, discoveries: s.discoveries, layers: s.layers, pantry: s.pantry };
    for (const r of s.rewards) applyReward(r, true);
    return true;
  } catch { return false; }
}
function applyReward(effect, silent = false) {
  if (!appliedRewards.includes(effect)) appliedRewards.push(effect);
  garden.applyReward(effect);
  if (effect === 'friend') ensureFriends(1);
  if (effect === 'show-milkweed') { ensureFriends(1); if (!silent) { friendMode = 'tour'; friendT = 0; } }
  if (effect === 'gather') ensureFriends(3);
  if (effect === 'flock') ensureFriends(5);
  if (effect === 'pantry') { garden.setPantry(ms.pantry); ui.setPantry(ms.pantry, chapter.goal?.deliveries); }
}

// ---------- targets
function flowerPoint(id) { const st = garden.flowers.get(id); return { x: st.data.x, y: st.data.pos.y + 0.4, z: st.data.z }; }
function nearestOpenFlowerId() { let best = null, bd = Infinity; for (const [id, st] of garden.flowers) { if (st.data.open === false) continue; const d = distanceXZ(b, st.data); if (d < bd) { bd = d; best = id; } } return best; }
function holePoints(h) { const f = forward(h.hole.rot); return { entry: { x: h.x - f.x * 4, y: h.hole.y, z: h.z - f.z * 4 }, exit: { x: h.x + f.x * 4, y: h.hole.y, z: h.z + f.z * 4 }, f }; }
function targetPoint() {
  if (chase && chase.phase !== 'done' && chase.phase !== 'resolved') {
    const h = hollowById(chase.holes[chase.holeIndex]); if (h) {
      const { entry, exit, f } = holePoints(h);
      // approach from whichever side she is on, then aim for the far side
      const side = (b.x - h.x) * f.x + (b.z - h.z) * f.z;   // +: on the exit side
      const near = side > 0 ? exit : entry, far = side > 0 ? entry : exit;
      const dNear = distanceXZ(b, near);
      return chaseHoleSide === 'through' || dNear < 2.0 ? { x: far.x, y: far.y, z: far.z } : { x: near.x, y: near.y, z: near.z };
    }
  }
  if (enc && enc.phase === 'hunting' && enc.hideType === 'leaf' && encLeaf) return { x: encLeaf.x, y: gy(encLeaf.x, encLeaf.z) + 1.3, z: encLeaf.z };
  let p;
  if (M.isTired(ms)) { const id = nearestOpenFlowerId(); p = id ? flowerPoint(id) : garden.homePos; }
  else { const id = M.currentTargetId(ms, chapter); if (!id) return null; p = id === 'home' ? garden.homePos : flowerPoint(id); }
  if (enc && enc.phase === 'hunting' && enc.hideType === 'climb') return { ...p, y: gy(b.x, b.z) + 3.2 };
  if (enc && enc.phase !== 'done' && enc.hideType === 'fold') {
    // hover short of the flower until she has folded up and the mantis has lost her
    const d = Math.max(distanceXZ(b, p), 0.01), hold = 3.5;
    return { x: p.x + (b.x - p.x) / d * hold, y: p.y + 1.0, z: p.z + (b.z - p.z) / d * hold };
  }
  return p;
}
function landingBlocked() { return !!(enc && enc.hideType === 'fold' && enc.phase !== 'done') || !!(chase && chase.phase !== 'done'); }

// ---------- events from the mission machine
function handleEvents(events) {
  // the count comes first: on a landing it is the clearest "you did one!" signal
  const landed = events.find(e => e.type === 'target');
  if (landed && landed.id && landed.id !== 'home') { if (ms.targetPos >= 1) L(`count${Math.min(ms.targetPos, 2)}`); }
  else if (landed && landed.id === 'home') L('count3');
  for (const e of events) {
    switch (e.type) {
      case 'drink': audio.sfx('drink'); break;
      case 'wrong-flower': say('Yum', 'A sip! But this is not the flower we need. Follow the light.'); L('wrong'); break;
      case 'closed-flower': say('Asleep', 'This flower is closed for the winter. Find one with a light beam.'); L('closed'); break;
      case 'gift': audio.sfx('gift'); stats.gift(e.gift.id); say(`Gift: ${e.gift.name}`, e.gift.desc, 6000); ui.setGifts(ms.gifts, allGifts); L(`gift:${e.gift.id}`); break;
      case 'fact': say(e.title, e.text, 5000); L(`fact:${chapter.id}:${e.flowerId ?? ''}`); break;
      case 'music': audio.unlock(e.layer); break;
      case 'tank-full': say('Tank full!', 'Time to fly home.'); break;
      case 'target':
        refreshTarget();
        if (e.id && e.id !== 'home') L(`goto:${chapter.id}:${e.id}`);
        break;
      case 'pantry': garden.setPantry(e.value); ui.setPantry(e.value, e.total); L('pantry'); break;
      case 'reward': applyReward(e.reward.effect); ui.celebrate(); audio.sfx('fanfare'); L(`reward:${chapter.id}:${ms.missionIndex - (ms.phase === 'chapter-done' ? 0 : 1)}`, { interrupt: true }); break;
      case 'card': pendingCard = e.text; break;
      case 'mission-complete': stats.mission(ms.missionIndex); save(); break;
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
  if (l.kind === 'home') {
    cardStage = 'reward'; paused = true; ui.showCard(pendingCard, ms.phase === 'chapter-done' ? 'The end' : 'Next', { glyph: '🎁', big: true }); ui.showBanner(null);
    sunsetLeft = null; ui.setSunset(null); garden.setDusk(0); garden.setFenceRadius(chapter.fenceRadius); weather = setBaseWind(weather, null);
  }
  else audio.sfx('takeoff');
  stats.land(l.kind, time - flightStart, ms.missionIndex);
}
function nightFall() {
  stats.restart('nightfall', ms.missionIndex);
  ms = M.restartMission(ms); clearEncounter();
  b = createButterfly({ x: chapter.home.x, y: gy(chapter.home.x, chapter.home.z) + 2.8, z: chapter.home.z + 1, heading: 0 });
  sunsetLeft = null; ui.setSunset(null); garden.setDusk(0); trap = null; clearChase(); weather = setBaseWind(weather, null);
  cardStage = 'reward'; paused = true; ui.showBanner(null); ui.showCard('Too cold! Let us sleep and try tomorrow.', 'Morning'); L('night', { interrupt: true });
}

// ---------- predator encounter
function clearChase() { chase = null; kite.group.visible = false; garden.setHollowGlow(null); }
function resolveChase(result) {
  if (result === 'escaped') { audio.sfx('chime'); say('Escaped!', KITE_FACT, 6000); L('escaped', { interrupt: true }); ms = M.addDiscovery(ms, { kind: 'fact', id: 'kite', title: 'The hollow tree', text: KITE_FACT }); stats.discovery('fact'); ui.setDiscoveries(ms.discoveries); }
  else { audio.sfx('squeak'); ui.flash(); tumble = 1; stats.restart('caught', ms.missionIndex); applyPredatorCost(); say('Caught!', 'The kite caught up! Hold shift and fly through the hole.', 5000); L('caught', { interrupt: true }); }
}
function stepChaseFrame(dt) {
  const holeId = chase.holes[chase.holeIndex];
  const h = holeId ? hollowById(holeId) : null;
  const passedHole = h && chase.phase === 'chasing' && crossedHole(prevB, b, h) ? holeId : null;
  const before = chase.holeIndex;
  chase = stepChase(chase, dt, { butterflySpeed: b.speed, passedHole });
  if (chase.holeIndex !== before) { audio.sfx('chime'); chaseHoleSide = 'in'; garden.setHollowGlow(chase.holes[chase.holeIndex] ?? null); if (chase.phase === 'chasing') say('Through!', 'One more hollow tree ahead.', 3000); }
  if (chase.phase === 'resolved' && !chaseHandled) { chaseHandled = true; resolveChase(chase.result); }
  if (chase.phase === 'done') { const tr = getTrack(chapter.tracks[ms.missionIndex % chapter.tracks.length]); audio.setTrack(tr); ui.setTrackName(tr.name); audio.setDanger(false); clearChase(); }
}
function clearEncounter() { enc = null; encLeaf = null; encType = null; garden.setLeafGlow(null); audio.setDanger(false); bird.group.visible = false; wasp.group.visible = false; garden.setShadow(null); }
function maybeStartEncounter() {
  const m = missionNow();
  if (!m || ms.phase !== 'flying' || landing || enc) return;
  const tgtId = M.currentTargetId(ms, chapter);
  for (const [i, p] of m.predators.entries()) {
    if (p.leg !== ms.targetPos || ms.firedPredators.includes(i) || time - flightStart < 2) continue;
    const tgt = targetPoint(); if (!tgt) continue;
    const d = distanceXZ(b, tgt);
    let go = false;
    if (p.type === 'kite') {
      if (chase || d < 8 || time - flightStart < 3) continue;
      ms = M.markPredatorFired(ms, i);
      clearToasts();
      chase = createChase({ holes: p.holes, kiteSpeed: p.kiteSpeed ?? 5.4 }); chaseHandled = false; chaseHoleSide = 'in';
      kite.group.visible = true; kite.group.position.set(b.x - 10, b.y + 8, b.z - 6);
      audio.setTrack(getTrack('migration')); ui.setTrackName('Migration'); audio.setDanger(true); audio.sfx('whoosh'); L('kite', { interrupt: true });
      garden.setHollowGlow(p.holes[0]);
      return;
    }
    if (LEAF_TYPES.includes(p.type)) go = d > 7 && time - flightStart >= 3;
    else if (p.type === 'mantis') go = d < 6 && tgtId !== 'home';
    else if (p.type === 'lizard') { const lp = garden.lizardPos(); go = !!lp && distanceXZ(b, lp) < 7; }
    if (!go) continue;
    ms = M.markPredatorFired(ms, i); clearToasts(); encType = p.type;
    const hideType = p.type === 'mantis' ? 'fold' : p.type === 'lizard' ? 'climb' : 'leaf';
    const base = p.hideWindow ?? (p.type === 'sparrow' ? 3 : 4);
    enc = createEncounter({ mode: p.mode, hideType, hideWindow: base + (ms.gifts.includes('eyespots') ? 2 : 0) + (ms.gifts.includes('brave') ? 2 : 0) + (ms.gifts.includes('leafroof') ? 4 : 0), hesitation: ms.gifts.includes('badtaste') ? 1.5 : 0, announceTime: 1.5 + (ms.gifts.includes('sharp') ? 1 : 0) });
    encHandled = false;
    if (hideType === 'leaf') { encLeaf = nearestLeaf(b, chapter.leaves); garden.setLeafGlow(encLeaf); } else encLeaf = null;
    audio.setDanger(true);
    L(p.type === 'mantis' ? 'mantis' : p.type === 'lizard' ? 'lizard' : p.type === 'wasp' ? 'wasp' : 'bird', { interrupt: true }); onLeafSaid = false;
    if (p.type === 'bulbul' || p.type === 'sparrow') { bird.setKind(p.type); bird.group.visible = true; birdPrev.set(b.x - 14, b.y + 8, b.z + 6); }
    else if (p.type === 'wasp') { wasp.group.visible = true; audio.sfx('buzz'); birdPrev.set(b.x - 7, b.y + 5, b.z + 4); }
    if (p.type === 'dragonfly') birdPrev.set(dragonfly.group.position.x, dragonfly.group.position.y, dragonfly.group.position.z);
    return;
  }
}
function applyPredatorCost() {
  ms = M.startle(ms);
  if (chapter.predatorCost === 'restart-leg') {
    const p = ms.legFrom === 'home' ? garden.homePos : flowerPoint(ms.legFrom);
    b = { ...b, x: p.x, y: p.y + 1.2, z: p.z }; noLandUntil = time + 2.5;
    say('Back to the start', 'You flew back to safety. Try that flight again.', 4000);
  }
}
function resolveEncounter(result) {
  const ht = enc.hideType;
  if (result === 'hidden') { audio.sfx('chime'); const fact = HIDE_FACTS[ht]; say('Hidden!', fact, 6000); L('hidden', { interrupt: true }); ms = M.addDiscovery(ms, { kind: 'fact', id: `hide-${ht}`, title: 'Hiding', text: fact }); stats.discovery('fact'); ui.setDiscoveries(ms.discoveries); }
  else if (result === 'swooped') { audio.sfx('squeak'); ui.flash(); tumble = 1; stats.restart('caught', ms.missionIndex); applyPredatorCost(); L(encType === 'wasp' ? 'oof-wasp' : 'oof', { interrupt: true }); say('Oof!', encType === 'mantis' ? 'The mantis grabbed at you. Fold up quicker!' : encType === 'lizard' ? 'The lizard snapped. Fly up high next time!' : encType === 'wasp' ? 'The wasp bumped you. Hide on the leaf next time!' : 'The bird bumped you. Hide on the leaf next time!', 5000); }
  else { audio.sfx('pass'); L('phew', { interrupt: true }); say('Phew', ht === 'fold' ? 'The mantis missed. Next time, press SPACE to fold up.' : ht === 'climb' ? 'The lizard missed. Next time, fly up above the grass.' : 'It flew right past. Next time, hide on the glowing leaf.', 5000); }
  if (encType === 'mantis') garden.placeMantis(null);
  if (encType === 'lizard') garden.placeLizard(null);
}
function birdPose() {
  const p = new THREE.Vector3();
  if (enc.phase === 'announce') { const u = enc.t / enc.announceTime; p.set(b.x - 14 + 10 * u, b.y + 8 - 3 * u, b.z + 6 - 4 * u); }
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
  if (chase && chase.phase === 'chasing') { kind = 'encounter'; text = '🦅 A kite! Fly through the hollow tree — hold SHIFT to go faster'; ui.setBannerProgress(1 - clamp(chase.gap / 12, 0, 1)); }
  else if (chase && chase.phase === 'announce') { kind = 'encounter'; text = 'A big shadow…'; ui.setBannerProgress(0); }
  else if (enc && enc.phase === 'hunting') {
    kind = 'encounter';
    if (enc.hideType === 'fold') text = 'A mantis! Press SPACE to fold up';
    else if (enc.hideType === 'climb') text = 'A lizard! Fly UP, above the grass';
    else { const on = onLeaf({ ...b, y: b.y - gy(b.x, b.z) }, encLeaf, HIDE_RADIUS, HIDE_HEIGHT); text = on ? 'On the leaf! Hold SPACE to hide' : encType === 'wasp' ? 'A wasp! Fly to the glowing leaf' : 'A bird! Fly to the glowing leaf'; if (on && !onLeafSaid) { onLeafSaid = true; L('onleaf'); } }
    ui.setBannerProgress(enc.progress);
  }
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
  if (sunsetLeft != null) {
    sunsetLeft -= dt; ui.setSunset(sunsetLeft); garden.setDusk(1 - Math.max(0, sunsetLeft) / sunsetTotal);
    if (sunsetLeft < 30 && !sunsetSaid) { sunsetSaid = true; L('sunset30'); }
    if (sunsetLeft <= 0) { nightFall(); return; }
  }
  // --- weather
  const gustBefore = weather.gust;
  weather = stepWeather(weather, chapter.weather, dt);
  windVec = windVector(weather); garden.setWind(weather.strength > 0.3 ? windVec : null);
  if (weather.gust > 0 && gustBefore === 0 && time - lastGust > 6) { lastGust = time; audio.sfx('gust'); say('Whoosh!', 'A gust of wind. Hold your course.', 2500); L('gust'); }
  garden.setShower(weather.shower ? { x: weather.shower.x, z: weather.shower.z } : null);
  if (chapter.weather?.snow) garden.setSnow(true);
  const hz = checkHazards(b, HZ);

  if (trap) {
    trap = wiggle(trap, input.turn);
    if (isFree(trap)) { trap = null; webCooldownUntil = time + 3; const f = forward(b.heading); b = { ...b, x: b.x + f.x * 1.8, z: b.z + f.z * 1.8 }; audio.sfx('takeoff'); L('free'); }
    return;
  }
  if (hz.web && time > webCooldownUntil) { trap = createWebTrap(); stats.restart('web', ms.missionIndex); audio.sfx('web'); L('web', { interrupt: true }); return; }

  const raining = hz.rain || inShower(weather, b);
  const cold = raining || (chapter.shadecold !== false && inShade(b, chapter.trees));
  let mul = 1;
  if (cold) { mul = 0.6; if (time - lastShiver > 8) { lastShiver = time; audio.sfx('shiver'); say('Brrr', raining ? 'Rain! Butterflies need sunshine to fly.' : 'Shade is chilly. Butterflies need sunshine to fly.'); L(raining ? 'rain' : 'shade'); } }
  else if (ms.gifts.includes('sunwings') || ms.gifts.includes('sunseeker') || ms.gifts.includes('pollen')) mul = 1.25;
  if (ms.gifts.includes('quick')) mul *= 1.15;
  if (chapter.weather?.snow) mul *= chapter.weather.snow.slow;
  b.speedMul = mul; b.tired = M.isTired(ms);
  const lift = cold ? 0 : thermalLift(chapter.weather, b);
  if (lift > 0 && time - lastThermal > 20) { lastThermal = time; say('Warm air!', 'A thermal lifts her for free. Butterflies ride rising warm air.', 4000); L('thermal'); }

  const target = targetPoint();
  const assisted = (enc && enc.phase === 'hunting') || M.isTired(ms) || (chase && chase.phase === 'chasing');
  const k = assisted ? Math.max(helperK, 1.5) : helperK;
  prevB = b;
  b = step(b, input, target, dt, { k, cruise: chapter.cruise, fence: { x: chapter.home.x, z: chapter.home.z, radius: fenceRadius }, wind: windVec, windMul: ms.gifts.includes('steady') ? 0.5 : 1, ground: gy, lift });
  if (hz.branch) { b = { ...b, ...branchPushOut(b, hz.branch) }; if (time - lastThud > 0.5) { lastThud = time; audio.sfx('thud'); } }
  if (hz.trunk) { const p = trunkPushOut(b, hz.trunk); b = { ...b, x: p.x, z: p.z }; if (time - lastThud > 0.5) { lastThud = time; audio.sfx('thud'); } }
  ui.setSpeed(b.mul); ui.setWind(weather.strength, weather.heading - b.heading);
  if (chase) stepChaseFrame(dt);

  if (enc) {
    const rel = { ...b, y: b.y - gy(b.x, b.z) };
    enc = stepEncounter(enc, dt, { onLeaf: onLeaf(rel, encLeaf, HIDE_RADIUS, HIDE_HEIGHT), folded: b.folded, high: rel.y > 2.0 });
    if (enc.phase === 'resolved' && !encHandled) { encHandled = true; resolveEncounter(enc.result); }
    if (enc.phase === 'done') clearEncounter();
  } else maybeStartEncounter();

  ms = M.drainTank(ms, dt * (0.6 + 0.4 * b.mul * b.mul), chapter);
  ui.setTank(ms.tank);
  if (M.isTired(ms) && !tiredSaid) { tiredSaid = true; L('tired'); } else if (!M.isTired(ms) && tiredSaid && ms.tank > 0.2) tiredSaid = false;

  if (time > noLandUntil && !landingBlocked()) {
    for (const [id, st] of garden.flowers) {
      if (st.data.open === false) continue;
      if (distanceXZ(b, st.data) < (chapter.landingRadius ?? 1.3) && Math.abs(b.y - st.data.pos.y) < 1.6) { startLanding('flower', id, st.data.pos); return; }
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
  // the dotted path is always on: orientation first, gifts make it brighter
  garden.updatePath(b, target, true);
  if (target && !landing && !paused) {
    const gp = guidePoint(b, target);
    if (gp) {
      firefly.visible = true;
      firefly.position.set(gp.x, gp.y + Math.sin(time * 2.2) * 0.12, gp.z);
      ffHalo.scale.setScalar(1 + 0.18 * Math.sin(time * 5));
    } else firefly.visible = false;
  } else firefly.visible = false;

  const hunterIsDragonfly = enc && encType === 'dragonfly';
  const hunterIsWasp = enc && encType === 'wasp';
  if (enc && (bird.group.visible || wasp.group.visible || hunterIsDragonfly)) {
    const p = birdPose(); const mesh = hunterIsDragonfly ? dragonfly.group : hunterIsWasp ? wasp.group : bird.group;
    mesh.position.copy(p); const dir = p.clone().sub(birdPrev); if (dir.lengthSq() > 1e-6) mesh.lookAt(p.clone().add(dir)); birdPrev.copy(p);
    if (hunterIsWasp) wasp.update(time * 1.5); else if (!hunterIsDragonfly) bird.update(time);
    garden.setShadow(enc.phase === 'done' ? null : p);
  }

  const m = missionNow();
  const migrating = !paused && m && m.fenceRadius && ms.phase === 'flying';
  friends.forEach((fr, i) => {
    let fp; const ph = i * 1.3;
    if (migrating && !landing) { const side = (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2)) * 1.2; fp = { x: b.x - f.x * 2.5 + f.z * side, y: b.y + 0.4 + Math.sin(time * 2 + ph) * 0.3, z: b.z - f.z * 2.5 - f.x * side }; }
    else if (i === 0 && friendMode === 'tour') { friendT += dt; const mw = garden.flowers.get('milkweed')?.data ?? chapter.home; const u = 0.5 - 0.5 * Math.cos(Math.min(friendT / 10, 1) * Math.PI * 2); fp = { x: chapter.home.x + (mw.x - chapter.home.x) * u, y: 2.2 + Math.sin(friendT * 2) * 0.4, z: chapter.home.z + (mw.z - chapter.home.z) * u }; if (friendT > 10) friendMode = 'home'; }
    else fp = { x: chapter.home.x + Math.cos(time * 0.5 + ph) * (4 + i * 0.6), y: 2.2 + Math.sin(time * 1.3 + ph) * 0.5 + (i > 0 ? 1 : 0), z: chapter.home.z + Math.sin(time * 0.7 + ph) * (4 + i * 0.6) };
    const prev = fr.group.position; const h = Math.atan2(fp.x - prev.x, fp.z - prev.z);
    if (Math.hypot(fp.x - prev.x, fp.z - prev.z) > 1e-4) fr.group.rotation.y = h;
    fr.group.position.set(fp.x, fp.y, fp.z); fr.update(time + ph, {});
  });

  const guiding = !paused && !landing && m && m.guide && ms.targetPos === m.guide.leg && ms.phase === 'flying';
  if (!hunterIsDragonfly) {
    if (guiding) { dragonfly.group.position.set(b.x + f.x * 5, b.y + 0.6 + Math.sin(time * 3) * 0.3, b.z + f.z * 5); dragonfly.group.rotation.y = b.heading; }
    else { const p = chapter.pond; dragonfly.group.position.set(p.x + Math.cos(time * 0.8) * 2, 1.8 + Math.sin(time * 2) * 0.3, p.z + Math.sin(time * 0.8) * 2); dragonfly.group.rotation.y = time * 0.8 + Math.PI / 2; }
  }
  dragonfly.update(time);

  if (chase) {
    let kp;
    if (chase.phase === 'announce') { const u = chase.t / 2; kp = new THREE.Vector3(b.x - f.x * 14 + 4 * u, b.y + 8 - 4 * u, b.z - f.z * 14); }
    else if (chase.phase === 'chasing') kp = new THREE.Vector3(b.x - f.x * chase.gap, b.y + 1.5 + Math.min(chase.gap, 6) * 0.3, b.z - f.z * chase.gap);
    else { const u = clamp(chase.t / CHASE_RESOLVE, 0, 1); kp = chase.result === 'escaped' ? new THREE.Vector3(b.x - f.x * (chase.gap + u * 10), b.y + 2 + u * 14, b.z - f.z * (chase.gap + u * 10)) : new THREE.Vector3(b.x + f.x * u * 12, b.y + 1 + u * 10, b.z + f.z * u * 12); }
    kite.group.position.copy(kp); kite.group.lookAt(new THREE.Vector3(b.x, b.y, b.z)); kite.update(time); garden.setShadow(chase.phase === 'done' ? null : kp);
  }
  if (cut) {
    const shot = cameraAt(cut.scene, cut.anchor, cut.player.t);
    const eye = { x: cut.anchor.x, y: cut.anchor.y + 2, z: cut.anchor.z };
    for (let i = 0; i < 5; i++) {
      if (!Number.isFinite(garden.occlusionDistance(eye, shot.position))) break;
      shot.position.y += 2.5;
    }
    camera.position.set(shot.position.x, shot.position.y, shot.position.z);
    camera.lookAt(shot.look.x, shot.look.y, shot.look.z);
    garden.setViewer(camera.position);
    return;
  }
  const close = enc && enc.phase === 'resolved' && enc.result === 'hidden';
  const chasing = chase && chase.phase === 'chasing';
  const mode = close ? 'hidden' : chasing ? 'chase' : 'normal';
  const view = cameraView(chapter.camera ?? {}, mode);
  const eye = new THREE.Vector3(b.x, b.y + 0.3, b.z);
  const fullOffset = new THREE.Vector3(-f.x * view.dist, view.height, -f.z * view.dist);
  const want = eye.clone().add(fullOffset);
  const span = fullOffset.length();
  const floor = modeFloor(mode, view.dist);
  const hit = garden.occlusionDistance(eye, want);
  let targetF = boomFactor(span, hit, { floor, minFactor: floor / span });
  // hysteresis: only relax the boom after a clear view has held for a moment, so it cannot pump
  if (targetF >= 1) { boomClear += dt; if (boomClear < 0.35) targetF = boomF; } else boomClear = 0;
  // latch: once a real gain opens the release, relax all the way out; a new blocker closes it
  if (targetF < boomF - 1e-4) boomReleasing = false;
  else if (!boomReleasing && shouldRelease(boomF, targetF, span)) boomReleasing = true;
  if (!boomReleasing && targetF > boomF) targetF = boomF;
  boomF += (targetF - boomF) * (1 - Math.exp(-dt * (targetF < boomF ? 8 : 3.5)));
  // count each blocked stretch once, not sixty times a second, and only while she is actually flying
  const active = !paused && !menuOpen;
  const dist = view.dist * boomF, height = view.height * boomF;
  const desired = new THREE.Vector3(b.x - f.x * dist, b.y + height, b.z - f.z * dist);
  const a = 1 - Math.exp(-dt * (desired.distanceTo(eye) < camera.position.distanceTo(eye) ? 12 : 3.5));
  camera.position.lerp(desired, a);
  camLook.lerp(new THREE.Vector3(b.x + f.x * view.look * boomF, b.y + 0.3, b.z + f.z * view.look * boomF), a);
  camera.lookAt(camLook);
  const faded = garden.fadeOccluders(camera.position, new THREE.Vector3(b.x, b.y, b.z), dt);
  if (active && (boomF < 0.999 || faded)) camBlockedT += dt;
  else if (camBlockedT > 0) { stats.cameraBlocked(camBlockedT); camBlockedT = 0; }
  garden.setViewer(camera.position);
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.5, Math.max(0, (now - last) / 1000));
  const dt = Math.min(0.05, rawDt); last = now; time += dt;
  if (cut) cut.player.tick(rawDt);
  if (!paused && !menuOpen) simulate(dt);
  {
    const goal = targetPoint();
    const flying = !paused && !menuOpen && !landing && !trap && tumble === 0 && ms.phase === 'flying';
    const gap = flying && goal ? Math.hypot(b.x - goal.x, b.z - goal.z) : Infinity;
    if (stallTracker.update({ time, distance: gap, speed: b.speed ?? 1, flying: !!goal && flying })) stats.stall(ms.missionIndex, M.currentTargetId(ms, chapter));
  }
  updateBanner(); pumpToasts(); voice.tick();
  animate(dt);
  stats.save();
  post.render(scene, camera);
}
addEventListener('pagehide', () => { flushBlock(); stats.session(); stats.save(true); });

// ---------- boot
camera.position.set(b.x, b.y + 3, b.z - 7); camLook.set(b.x, b.y, b.z + 3);
const canContinue = load();
ui.setGifts(ms.gifts, allGifts); ui.setDiscoveries(ms.discoveries); ui.setTank(ms.tank); refreshTarget();
if (chapter.goal) { ui.setPantry(ms.pantry, chapter.goal.deliveries); garden.setPantry(ms.pantry); }
ui.showTitle({ canContinue });
requestAnimationFrame(frame);

// Debug hooks for play tests.
window.__bgScene = () => scene; window.__bgCamera = () => camera; window.__bgKeys = () => [...keys]; window.__bgGarden = () => garden;
window.__bgHide = () => { const rel = { x: b.x, y: b.y - gy(b.x, b.z), z: b.z }; return { relY: +rel.y.toFixed(2), folded: !!b.folded, onLeaf: !!onLeaf(rel, encLeaf, HIDE_RADIUS, HIDE_HEIGHT), leaf: encLeaf ? { x: encLeaf.x, z: encLeaf.z, d: +Math.hypot(b.x - encLeaf.x, b.z - encLeaf.z).toFixed(2) } : null }; };
window.__bg = () => ({ seed, flowers: chapter.flowers.map(f => [f.id, f.x, f.z]), voiceOn: voice.enabled, speaking: voice.speaking, speech: voice.state, b, ms, enc, chase, landing, trap, paused, menuOpen, cardStage, chapter: chapter.id, track: audio.currentTrack, fenceRadius, windVec, sunsetLeft, weather: { heading: weather.heading, strength: weather.strength, gust: weather.gust, shower: weather.shower }, ground: gy(b.x, b.z), time: +time.toFixed(1) });
window.__bgWeather = (patch) => { weather = { ...weather, ...patch }; };
window.__bgVoice = voice;
window.__bgStats = () => ({ ...stats, report: () => { flushBlock(); return stats.report(); }, store: () => stats.store() });
window.__bgBoom = () => boomF;
window.__bgGuide = () => ({ visible: firefly.visible, pos: [ +firefly.position.x.toFixed(2), +firefly.position.y.toFixed(2), +firefly.position.z.toFixed(2) ] });
window.__bgZones = () => chapter.zones ?? null;
window.__bgStory = () => ({ id: cut?.scene.id ?? null, beat: cut?.player.index ?? -1, t: cut ? +cut.player.t.toFixed(2) : 0, active: !!cut });
window.__bgStartScene = (id) => startScene(id);
window.__bgAudio = audio;
window.__bgJump = (missionIndex) => { ms = { ...ms, missionIndex, phase: 'card', targetPos: 0, firedPredators: [], legFrom: 'home', tank: M.TANK_START }; clearEncounter(); clearChase(); showMissionCard(); };
window.__bgTeleport = (x, y, z, heading) => { b = { ...b, x, y, z, heading: heading ?? b.heading }; };
window.__bgTank = (v) => { ms = { ...ms, tank: v }; };
window.__bgSunset = (s) => { if (sunsetLeft != null) sunsetLeft = s; };
