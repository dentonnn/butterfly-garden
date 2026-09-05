import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeather, stepWeather, windVector, inShower, thermalLift, setBaseWind } from '../src/weather.js';
const spec = { wind: { heading: 0, strength: 1, variability: 0.8, gustiness: 1 }, showers: { every: [5, 6], duration: 4, radius: 5, speed: 3 }, snow: null, thermals: [{ x: 0, z: 0, r: 4, lift: 1.5 }] };
function run(w, s, seconds) { for (let i = 0; i < seconds * 20; i++) w = stepWeather(w, s, 0.05); return w; }

test('wind drifts within bounds and gusts happen', () => {
  let w = createWeather(spec, 7); let maxS = 0, minS = Infinity, maxH = 0, gusts = 0, prevGust = 0;
  for (let i = 0; i < 20 * 120; i++) { w = stepWeather(w, spec, 0.05); maxS = Math.max(maxS, w.strength); minS = Math.min(minS, w.strength); maxH = Math.max(maxH, Math.abs(w.heading)); if (w.gust > 0 && prevGust === 0) gusts++; prevGust = w.gust; }
  assert.ok(minS >= 0.5 && maxS <= 1 * 1.3 + 1.5 + 1e-9, `strength range ${minS}..${maxS}`);
  assert.ok(maxH <= 0.8 + 0.3 + 1e-9, `heading stays near base: ${maxH}`);
  assert.ok(gusts >= 3, `gusts in two minutes: ${gusts}`);
});
test('wind vector follows heading', () => {
  const w = { ...createWeather(spec, 1), heading: Math.PI / 2, strength: 2, gust: 0 };
  const v = windVector(w); assert.ok(Math.abs(v.x - 2) < 1e-9 && Math.abs(v.z) < 1e-9);
});
test('showers spawn, drift, expire', () => {
  let w = createWeather(spec, 3); let seen = false, gone = false, moved = 0;
  for (let i = 0; i < 20 * 30; i++) { const before = w.shower; w = stepWeather(w, spec, 0.05); if (w.shower) { seen = true; if (before) moved = Math.max(moved, Math.hypot(w.shower.x - before.x, w.shower.z - before.z)); } if (seen && !w.shower) gone = true; }
  assert.ok(seen && gone && moved > 0, `seen ${seen} gone ${gone} moved ${moved}`);
});
test('inShower and thermalLift', () => {
  const w = { ...createWeather(spec, 1), shower: { x: 10, z: 10, t: 0 } };
  assert.equal(inShower(w, { x: 12, z: 9 }), true); assert.equal(inShower(w, { x: 30, z: 0 }), false);
  assert.equal(thermalLift(spec, { x: 1, z: 1 }), 1.5); assert.equal(thermalLift(spec, { x: 10, z: 0 }), 0);
});
test('setBaseWind overrides the base for a mission and can be cleared', () => {
  let w = setBaseWind(createWeather(spec, 1), { heading: 1, strength: 3 });
  w = run(w, spec, 2); assert.ok(w.strength > 2, `strength ${w.strength}`);
  w = setBaseWind(w, null); w = run(w, spec, 30); assert.ok(w.strength < 2.9);
});
