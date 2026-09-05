// Rolling hills as a sum of gaussian bumps. Pure.
export function groundHeight(x, z, hills = []) {
  let y = 0;
  for (const h of hills) { const d2 = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r); y += h.h * Math.exp(-2 * d2); }
  return y;
}
