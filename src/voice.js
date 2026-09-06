// Voice narration player: pre-recorded clips in voice/<id>.m4a, one at a time, scheduled by priority (see speech.js), ducks the music.
import { createScheduler } from './speech.js';
const fileFor = (id) => `voice/${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`;

export function createVoice({ enabled = true, onDuck = () => {} } = {}) {
  const el = typeof Audio !== 'undefined' ? new Audio() : null;
  let on = enabled, warned = false, playing = false;
  const sched = createScheduler({
    now: () => performance.now() / 1000,
    play: (id) => {
      if (!el) { sched.ended(); return; }
      playing = true; onDuck(true); el.src = fileFor(id);
      el.play().catch(() => { if (!warned) { warned = true; console.warn(`[voice] missing or blocked clip: ${id} — run: node tools/build-voice.mjs`); } finish(); });
    },
  });
  function finish() { playing = false; sched.ended(); onDuck(false); }
  if (el) {
    el.addEventListener('ended', finish);
    el.addEventListener('error', () => { if (!warned) { warned = true; console.warn('[voice] clip failed to load — run: node tools/build-voice.mjs'); } finish(); });
  }
  return {
    get enabled() { return on; },
    setEnabled(v) { on = !!v; if (!on) this.stop(); },
    say(id) { if (!on || !el) return; sched.request(id); },
    tick() { if (on) sched.tick(); },
    stop() { sched.clear(); if (el && playing) { el.pause(); finish(); } },
    get speaking() { return playing; },
    get state() { return sched.state; },
    get element() { return el; },
  };
}
