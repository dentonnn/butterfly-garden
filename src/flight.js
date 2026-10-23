// Pure flight maths. No Three.js, no DOM.
// Convention: y up, heading 0 faces +z, forward(h) = (sin h, 0, cos h), metres and seconds.

export const LIMITS = { floor: 0.6, ceiling: 6.0, minY: 0.3, maxY: 8.0 };
export const RATES = {
  speed: 4.0,          // m/s cruise
  playerTurn: 2.2,     // rad/s desired while a turn key is held
  magnetTurnMax: 2.0,  // rad/s cap on the magnet's turning
  climb: 2.0,          // m/s desired while a climb key is held
  magnetClimbMax: 1.2, // m/s cap on the magnet's vertical pull
  assist: 6.0,         // spring strength of the floor and ceiling
  fenceTurn: 3.0,      // rad/s the fence may use to bring her home
  tauSpeed: 0.7,       // s, inertia of forward speed
  tauTurn: 0.35,       // s, inertia of turning
  tauV: 0.5,           // s, inertia of climbing
  boostMax: 1.8,       // × cruise with the boost key held
  slowMin: 0.5,        // × cruise with the slow key held
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
/** Speed multiplier asked for by input.speed in -1..1: +1 → boostMax, -1 → slowMin, 0 → cruise. */
export function speedTarget(s) { s = clamp(s ?? 0, -1, 1); return s > 0 ? 1 + (RATES.boostMax - 1) * s : 1 + (1 - RATES.slowMin) * s; }

export function wrapAngle(a) {
  a = a % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}
export function headingTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }
export function distanceXZ(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
export function forward(heading) { return { x: Math.sin(heading), z: Math.cos(heading) }; }

export function createButterfly(o = {}) {
  return {
    x: o.x ?? 0, y: o.y ?? 1.5, z: o.z ?? 0,
    heading: o.heading ?? 0,
    folded: false, tired: false, speedMul: 1,
    vy: 0, turnRate: 0, turnVel: 0, speed: RATES.speed, mul: 1,
  };
}

/**
 * Advance the butterfly by dt seconds. Inputs set DESIRED values; the state eases toward them (inertia).
 * input:  { turn: -1..1 (+1 = left: heading increases toward +x), climb: -1..1, fold: bool, speed: -1..1 (boost/slow) }
 * target: { x, y, z } the magnet pulls toward, or null
 * opts:   { k: magnet gain 1/s (0 = free flight), fence: { x, z, radius } | null, wind: { x, z } m/s | null, windMul: 1,
 *           ground: (x, z) => height | undefined, lift: m/s of thermal lift (applied when no climb key is held) }
 */
export function step(b, input, target, dt, opts = {}) {
  const k = opts.k ?? 1.0, fence = opts.fence ?? null;
  const g = opts.ground ? opts.ground(b.x, b.z) : 0;
  const turnIn = clamp(input?.turn ?? 0, -1, 1), climbIn = clamp(input?.climb ?? 0, -1, 1), folded = !!input?.fold;

  // --- desired turn rate: player wins, else magnet; the fence blends toward the centre near the edge
  let want = 0;
  if (turnIn !== 0) want = turnIn * RATES.playerTurn;
  else if (target) want = clamp(k * wrapAngle(headingTo(b, target) - b.heading), -RATES.magnetTurnMax, RATES.magnetTurnMax);
  if (fence) {
    const d = distanceXZ(b, fence), start = fence.radius * 0.8;
    if (d > start) {
      const w = clamp((d - start) / (fence.radius - start), 0, 1);
      const err = wrapAngle(headingTo(b, fence) - b.heading);
      const homeTurn = clamp(RATES.fenceTurn * Math.sign(err) * Math.max(Math.abs(err), 0.5), -RATES.fenceTurn, RATES.fenceTurn);
      want = want * (1 - w) + homeTurn * w;
    }
  }
  const turnVel = ease(b.turnVel ?? 0, want, dt, RATES.tauTurn);
  const heading = wrapAngle(b.heading + turnVel * dt);

  // --- desired vertical velocity, eased; floor and ceiling springs are relative to the ground
  let wantV = 0;
  if (climbIn !== 0) wantV = climbIn * RATES.climb;
  else if (target && target.y != null) wantV = clamp(k * (target.y - b.y), -RATES.magnetClimbMax, RATES.magnetClimbMax);
  if (climbIn === 0 && opts.lift) wantV += opts.lift;
  if (b.tired) wantV -= 0.5;
  let vy = ease(b.vy ?? 0, wantV, dt, RATES.tauV);
  if (b.y < g + LIMITS.floor) vy += (g + LIMITS.floor - b.y) * RATES.assist * dt * 10;
  if (b.y > g + LIMITS.ceiling) vy += (g + LIMITS.ceiling - b.y) * RATES.assist * dt * 10;
  const y = clamp(b.y + vy * dt, g + LIMITS.minY, g + LIMITS.maxY);

  // --- forward speed eases toward cruise × input × environment; folding stops instantly (she has landed)
  const mul = speedTarget(input?.speed) * (b.speedMul ?? 1) * (b.tired ? 0.6 : 1);
  const cruise = opts.cruise ?? RATES.speed;
  const speed = folded ? 0 : ease(b.speed ?? cruise, cruise * mul, dt, RATES.tauSpeed);
  const f = forward(heading);
  let x = b.x + f.x * speed * dt, z = b.z + f.z * speed * dt;
  if (opts.wind && !folded) { const wm = opts.windMul ?? 1; x += opts.wind.x * wm * dt; z += opts.wind.z * wm * dt; }
  if (fence) {
    const d = distanceXZ({ x, z }, fence);
    if (d > fence.radius) { x = fence.x + (x - fence.x) * fence.radius / d; z = fence.z + (z - fence.z) * fence.radius / d; }
  }
  return { ...b, x, y, z, heading, folded, vy, turnVel, turnRate: turnVel, speed, mul };
}
