// Cutscene camera and beat player. Pure: no Three.js, no DOM.
import { sceneDuration } from './story.js';

const smooth = (u) => u * u * (3 - 2 * u);

// The camera drifts around the anchor on a shrinking arc, always looking at it.
export function cameraAt(scene, anchor, t) {
  const total = sceneDuration(scene);
  const u = total > 0 ? Math.min(1, Math.max(0, t / total)) : 1;
  const r = scene.radius[0] + (scene.radius[1] - scene.radius[0]) * smooth(u);
  const h = scene.height[0] + (scene.height[1] - scene.height[0]) * smooth(u);
  const a = scene.angle + scene.sweep * smooth(u);
  return {
    position: { x: anchor.x + Math.sin(a) * r, y: anchor.y + h, z: anchor.z + Math.cos(a) * r },
    look: { x: anchor.x, y: anchor.y + 2, z: anchor.z },
  };
}

// A chapter's opening scene plays on a fresh start, not on Continue, and never when
// the chapter has no scene. A deliberate replay bypasses the check.
export function shouldPlayOpen(scene, save = {}, replay = false) {
  if (!scene) return false;
  if (replay) return true;
  return (save.missionIndex ?? 0) === 0 && (save.gifts ?? []).length === 0 && (save.discoveries ?? []).length === 0;
}

// Fires onBeat(index) once per beat, in order, and onEnd() once at the end or on skip.
export function createPlayer(scene, { onBeat = () => {}, onEnd = () => {} } = {}) {
  const total = sceneDuration(scene);
  const starts = [];
  let acc = 0;
  for (const b of scene.beats) { starts.push(acc); acc += b.seconds; }
  let t = 0, index = -1, done = false;
  const enter = (i) => { index = i; onBeat(i); };
  return {
    get t() { return t; },
    get index() { return index; },
    get done() { return done; },
    tick(dt) {
      if (done) return;
      t += Math.max(0, dt);
      if (index < 0) enter(0);
      while (index + 1 < scene.beats.length && t >= starts[index + 1]) enter(index + 1);
      if (t >= total) { done = true; onEnd(); }
    },
    skip() { if (done) return; done = true; onEnd(); },
  };
}
