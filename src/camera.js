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
