// Pure flight maths. No Three.js, no DOM.
// Convention: y up, heading 0 faces +z, forward(h) = (sin h, 0, cos h), metres and seconds.

export const LIMITS = { floor: 0.6, ceiling: 6.0, minY: 0.3, maxY: 8.0 };
export const RATES = {
  speed: 4.0,          // m/s cruise
  playerTurn: 2.2,     // rad/s while a turn key is held
  magnetTurnMax: 2.0,  // rad/s cap on the magnet's turning
  climb: 2.0,          // m/s while a climb key is held
  magnetClimbMax: 1.2, // m/s cap on the magnet's vertical pull
  assist: 6.0,         // 1/s spring strength of the floor and ceiling
  fenceTurn: 3.0,      // rad/s the fence may use to bring her home
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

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
    vy: 0, turnRate: 0,
  };
}

/**
 * Advance the butterfly by dt seconds.
 * input:  { turn: -1..1 (+1 = left: heading increases toward +x, screen-left for the chase camera), climb: -1..1, fold: bool }
 * target: { x, y, z } the magnet pulls toward, or null
 * opts:   { k: magnet gain 1/s (0 = free flight), fence: { x, z, radius } | null, wind: { x, z } m/s | null, windMul: 1 }
 */
export function step(b, input, target, dt, opts = {}) {
  const k = opts.k ?? 1.0;
  const fence = opts.fence ?? null;
  const turnIn = clamp(input?.turn ?? 0, -1, 1);
  const climbIn = clamp(input?.climb ?? 0, -1, 1);
  const folded = !!input?.fold;

  // --- heading: player wins while holding a key, otherwise the magnet steers
  let turnRate = 0;
  if (turnIn !== 0) turnRate = turnIn * RATES.playerTurn;
  else if (target) {
    const err = wrapAngle(headingTo(b, target) - b.heading);
    turnRate = clamp(k * err, -RATES.magnetTurnMax, RATES.magnetTurnMax);
  }
  // --- fence: blend toward the centre as she nears the edge, regardless of input
  if (fence) {
    const d = distanceXZ(b, fence);
    const start = fence.radius * 0.8;
    if (d > start) {
      const w = clamp((d - start) / (fence.radius - start), 0, 1);
      const err = wrapAngle(headingTo(b, fence) - b.heading);
      const homeTurn = clamp(RATES.fenceTurn * Math.sign(err) * Math.max(Math.abs(err), 0.5), -RATES.fenceTurn, RATES.fenceTurn);
      turnRate = turnRate * (1 - w) + homeTurn * w;
    }
  }
  const heading = wrapAngle(b.heading + turnRate * dt);

  // --- altitude: player, else magnet toward the target's height; tired sinks; floor/ceiling springs
  let vy = 0;
  if (climbIn !== 0) vy = climbIn * RATES.climb;
  else if (target && target.y != null) vy = clamp(k * (target.y - b.y), -RATES.magnetClimbMax, RATES.magnetClimbMax);
  if (b.tired) vy -= 0.5;
  if (b.y < LIMITS.floor) vy += (LIMITS.floor - b.y) * RATES.assist;
  if (b.y > LIMITS.ceiling) vy += (LIMITS.ceiling - b.y) * RATES.assist;
  const y = clamp(b.y + vy * dt, LIMITS.minY, LIMITS.maxY);

  // --- forward motion
  const speed = folded ? 0 : RATES.speed * (b.speedMul ?? 1) * (b.tired ? 0.6 : 1);
  const f = forward(heading);
  let x = b.x + f.x * speed * dt;
  let z = b.z + f.z * speed * dt;
  if (opts.wind && !folded) { const wm = opts.windMul ?? 1; x += opts.wind.x * wm * dt; z += opts.wind.z * wm * dt; }
  if (fence) {
    const d = distanceXZ({ x, z }, fence);
    if (d > fence.radius) { x = fence.x + (x - fence.x) * fence.radius / d; z = fence.z + (z - fence.z) * fence.radius / d; }
  }
  return { ...b, x, y, z, heading, folded, vy, turnRate };
}
