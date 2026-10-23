// Hazard geometry checks and the predator encounter timer. Pure: no DOM, no Three.js.

export const WEB_WIGGLES_TO_ESCAPE = 4;
export const ANNOUNCE_TIME = 1.5;   // seconds of shadow + music drop before the bird hunts
export const RESOLVE_TIME = 2.5;    // seconds the outcome animation plays

function branchEnds(h) {
  const dx = Math.sin(h.rot) * h.len / 2, dz = Math.cos(h.rot) * h.len / 2;
  return [{ x: h.x - dx, y: h.y, z: h.z - dz }, { x: h.x + dx, y: h.y, z: h.z + dz }];
}
function closestOnSegment(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz)));
  return { x: a.x + abx * t, y: a.y + aby * t, z: a.z + abz * t };
}

function hollowInside(b, h) {
  const f = { x: Math.sin(h.hole.rot), z: Math.cos(h.hole.rot) };
  const dx = b.x - h.x, dz = b.z - h.z;
  const lateral = dx * f.z - dz * f.x;
  return Math.abs(lateral) < h.hole.r && Math.abs(b.y - h.hole.y) < h.hole.r;
}

export function checkHazards(b, hazards) {
  let web = null, branch = null, rain = false, trunk = null;
  for (const h of hazards) {
    if (h.type === 'web') {
      if (Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) < h.r) web = h;
    } else if (h.type === 'branch') {
      const [a, c] = branchEnds(h);
      const q = closestOnSegment(b, a, c);
      if (Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) < h.r + 0.3) branch = h;
    } else if (h.type === 'rain') {
      if (Math.hypot(b.x - h.x, b.z - h.z) < h.r) rain = true;
    } else if (h.type === 'trunk' || h.type === 'hollow') {
      if (Math.hypot(b.x - h.x, b.z - h.z) < h.r + 0.3 && b.y < h.top && !(h.type === 'hollow' && hollowInside(b, h))) trunk = h;
    }
  }
  return { web, branch, rain, trunk };
}

export function trunkPushOut(b, h) {
  let nx = b.x - h.x, nz = b.z - h.z; let n = Math.hypot(nx, nz); if (n < 1e-6) { nx = 1; nz = 0; n = 1; }
  const d = h.r + 0.5; return { x: h.x + nx / n * d, z: h.z + nz / n * d };
}
/** True when the segment prev→b crosses the hole plane of a hollow tree inside the hole disc. */
export function crossedHole(prev, b, h) {
  const f = { x: Math.sin(h.hole.rot), z: Math.cos(h.hole.rot) };
  const s0 = (prev.x - h.x) * f.x + (prev.z - h.z) * f.z, s1 = (b.x - h.x) * f.x + (b.z - h.z) * f.z;
  if (s0 === s1 || (s0 > 0) === (s1 > 0)) return false;
  const u = s0 / (s0 - s1);
  const cx = prev.x + (b.x - prev.x) * u, cy = prev.y + (b.y - prev.y) * u, cz = prev.z + (b.z - prev.z) * u;
  const lateral = (cx - h.x) * f.z - (cz - h.z) * f.x;
  return Math.hypot(lateral, cy - h.hole.y) < h.hole.r;
}

// ---------- the kite chase: a scripted boss escaped by flying through hollow trees
export const CHASE_ANNOUNCE = 2.0, CHASE_RESOLVE = 3.0;
export function createChase({ gap = 12, kiteSpeed = 5.4, holes = [] } = {}) {
  return { phase: 'announce', t: 0, gap, kiteSpeed, holes, holeIndex: 0, result: null };
}
export function stepChase(c, dt, { butterflySpeed = 0, passedHole = null } = {}) {
  if (c.phase === 'done') return c;
  const t = c.t + dt;
  if (c.phase === 'announce') return t >= CHASE_ANNOUNCE ? { ...c, phase: 'chasing', t: 0 } : { ...c, t };
  if (c.phase === 'chasing') {
    let gap = Math.min(20, c.gap - (c.kiteSpeed - butterflySpeed) * dt), holeIndex = c.holeIndex;
    if (passedHole && passedHole === c.holes[holeIndex]) { holeIndex++; gap += 4; if (holeIndex >= c.holes.length) return { ...c, phase: 'resolved', result: 'escaped', t: 0, gap, holeIndex }; }
    if (gap <= 0.6) return { ...c, phase: 'resolved', result: 'caught', t: 0, gap: 0.6, holeIndex };
    return { ...c, t, gap, holeIndex };
  }
  if (c.phase === 'resolved') return t >= CHASE_RESOLVE ? { ...c, phase: 'done', t } : { ...c, t };
  return c;
}

export function branchPushOut(b, h) {
  const [a, c] = branchEnds(h);
  const q = closestOnSegment(b, a, c);
  let nx = b.x - q.x, ny = b.y - q.y, nz = b.z - q.z;
  let n = Math.hypot(nx, ny, nz);
  if (n < 1e-6) { nx = 0; ny = 1; nz = 0; n = 1; }
  const d = h.r + 0.5;
  return { x: q.x + nx / n * d, y: q.y + ny / n * d, z: q.z + nz / n * d };
}

export function inShade(b, trees) {
  return trees.some(t => Math.hypot(b.x - t.x, b.z - t.z) < t.h * 0.55 && b.y < t.h * 0.9);
}

export function nearestLeaf(b, leaves) {
  let best = null, bd = Infinity;
  for (const l of leaves) { const d = Math.hypot(b.x - l.x, b.z - l.z); if (d < bd) { bd = d; best = l; } }
  return best;
}
export function onLeaf(b, leaf, radius = 1.6, height = 2.2) { return !!leaf && Math.hypot(b.x - leaf.x, b.z - leaf.z) < radius && b.y < height; }

export function createWebTrap() { return { wiggles: 0, lastDir: 0 }; }
export function wiggle(trap, turn) {
  const dir = Math.sign(turn);
  if (dir === 0 || dir === trap.lastDir) return trap;
  return { wiggles: trap.wiggles + 1, lastDir: dir };
}
export function isFree(trap) { return trap.wiggles >= WEB_WIGGLES_TO_ESCAPE; }

export function createEncounter({ mode = 'pass', hideWindow = 4, hesitation = 0, hideType = 'leaf', announceTime = ANNOUNCE_TIME } = {}) {
  return { mode: mode === 'swoop' ? 'hunt' : mode, phase: 'announce', t: 0, window: hideWindow + hesitation, result: null, progress: 0, hideType, announceTime };
}
export function stepEncounter(enc, dt, { onLeaf = false, folded = false, high = false } = {}) {
  if (enc.phase === 'done') return enc;
  const t = enc.t + dt;
  if (enc.phase === 'announce') return t >= enc.announceTime ? { ...enc, phase: 'hunting', t: 0, progress: 0 } : { ...enc, t };
  if (enc.phase === 'hunting') {
    const hidden = enc.hideType === 'fold' ? folded : enc.hideType === 'climb' ? high : (onLeaf && folded);
    if (hidden) return { ...enc, phase: 'resolved', result: 'hidden', t: 0, progress: 1 };
    if (t >= enc.window) return { ...enc, phase: 'resolved', result: enc.mode === 'hunt' ? 'swooped' : 'passed', t: 0, progress: 1 };
    return { ...enc, t, progress: t / enc.window };
  }
  if (enc.phase === 'resolved') return t >= RESOLVE_TIME ? { ...enc, phase: 'done', t } : { ...enc, t };
  return enc;
}
