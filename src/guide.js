// Where the firefly guide hovers: a few metres ahead along the line to the target,
// high enough to read against the ground. Pure so it is testable without WebGL.
export function guidePoint(from, to, { ahead = 4, lift = 1.0 } = {}) {
  if (!from || !to) return null;
  const dx = to.x - from.x, dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (!(dist > 0.001)) return null;
  const step = Math.min(ahead, dist * 0.6);
  return { x: from.x + (dx / dist) * step, y: to.y + lift, z: from.z + (dz / dist) * step, dist };
}
