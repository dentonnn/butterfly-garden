// Camera offsets per chapter. The ratios are the pre-bush values expressed against the
// 6 m / 2.6 m base, so a chapter that overrides nothing gets exactly the old camera back.
const BASE = { dist: 6, height: 2.6, look: 3 };
const RATIO = {
  hidden: { dist: 3 / 6, height: 1.2 / 2.6 },
  chase: { dist: 8 / 6, height: 3.5 / 2.6 },
};

export function cameraView(camera = {}, mode = 'normal') {
  const dist = camera.dist ?? BASE.dist;
  const height = camera.height ?? BASE.height;
  const look = camera.look ?? BASE.look;
  const r = RATIO[mode];
  if (!r) return { dist, height, look };
  return { dist: dist * r.dist, height: height * r.height, look };
}

// How much of the desired boom survives when something blocks the view.
// A factor scales dist, height and look together so the butterfly keeps its place in frame.
export function boomFactor(desiredLength, hitDistance, { floor = 2.8, margin = 0.6, minFactor = 0 } = {}) {
  if (!(desiredLength > 0)) return 1;
  if (!Number.isFinite(hitDistance) || hitDistance >= desiredLength) return 1;
  const clear = (hitDistance - margin) / desiredLength;
  const closest = floor / desiredLength;
  return Math.max(minFactor, Math.min(1, Math.max(clear, closest)));
}

// The shortest boom each camera mode may use when something blocks the view.
// `dist` is the mode's own desired distance (already scaled by cameraView).
export function modeFloor(mode, dist) {
  if (mode === 'chase') return 0.75 * dist;
  return 2.8;
}

// Hysteresis for leaving a shortened boom: the caller latches `releasing` once the
// candidate gains `gain` metres, then relaxes all the way out. Two blocked distances
// cannot alternate frame to frame, and relaxation never plateaus short of full.
export function shouldRelease(currentF, targetF, span, gain = 1.2) {
  return targetF > currentF && span * (targetF - currentF) >= gain;
}
