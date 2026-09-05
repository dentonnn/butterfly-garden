// Live weather: wind that drifts and gusts, drifting showers, snow flag, thermals. Pure and seeded.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const between = (rng, [a, b]) => a + rng() * (b - a);

export function createWeather(spec, seed = 1) {
  const rng = mulberry32(seed);
  const base = spec?.wind ?? { heading: 0, strength: 0, variability: 0, gustiness: 0 };
  return { t: 0, base: null, heading: base.heading, strength: base.strength, gust: 0, gustT: 0, nextGust: 6 + rng() * 10,
    shower: null, nextShower: spec?.showers ? between(rng, spec.showers.every) : Infinity, showerRadius: spec?.showers?.radius ?? 6, rng };
}
/** Override the base wind for a mission (null clears it). */
export function setBaseWind(state, base) { return { ...state, base }; }

export function stepWeather(state, spec, dt) {
  const w = spec?.wind ?? { heading: 0, strength: 0, variability: 0, gustiness: 0 };
  const base = state.base ?? w;
  const t = state.t + dt;
  const heading = base.heading + (w.variability ?? 0) * (0.7 * Math.sin(t * 0.13) + 0.3 * Math.sin(t * 0.31 + 1.7));
  let gust = state.gust, gustT = state.gustT, nextGust = state.nextGust;
  if (gust > 0) { gustT += dt; if (gustT > 2) { gust = 0; gustT = 0; } }
  else if (t >= nextGust) { gust = 1.5 * (w.gustiness ?? 0); gustT = 0; nextGust = t + 8 + state.rng() * 12; }
  const strength = Math.max(0, base.strength * (1 + 0.3 * Math.sin(t * 0.21)) + gust);
  let shower = state.shower, nextShower = state.nextShower;
  if (shower) {
    const v = windVector({ heading, strength: Math.max(spec.showers.speed, 0.5) });
    shower = { x: shower.x + v.x * dt, z: shower.z + v.z * dt, t: shower.t + dt };
    if (shower.t > spec.showers.duration) { shower = null; nextShower = t + between(state.rng, spec.showers.every); }
  } else if (spec?.showers && t >= nextShower) {
    const back = heading + Math.PI; shower = { x: Math.sin(back) * 25, z: Math.cos(back) * 25, t: 0 };
  }
  return { ...state, t, heading, strength, gust, gustT, nextGust, shower, nextShower };
}
export function windVector(state) { const s = state.strength; return { x: Math.sin(state.heading) * s, z: Math.cos(state.heading) * s }; }
export function inShower(state, p) { return !!state.shower && Math.hypot(p.x - state.shower.x, p.z - state.shower.z) < (state.showerRadius ?? 6); }
export function thermalLift(spec, p) { for (const th of spec?.thermals ?? []) if (Math.hypot(p.x - th.x, p.z - th.z) < th.r) return th.lift; return 0; }
