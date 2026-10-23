// Voice narration player: pre-recorded clips in voice/<id>.m4a, one at a time, scheduled by priority (see speech.js), ducks the music.
import { createScheduler } from './speech.js';
// Clip URLs carry the line's text hash from voice/manifest.json, so a re-recorded clip is never served from the browser cache.
let versions = {}, manifestReady = null;
function loadManifest() { if (!manifestReady) manifestReady = fetch(`voice/manifest.json?t=${Date.now()}`).then(r => r.json()).then(m => { versions = m.lines ?? {}; versions.__voice = m.voice ?? ''; }).catch(() => {}); return manifestReady; }
const fileFor = (id) => `voice/${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a?v=${((versions[id] ?? '') + (versions.__voice ?? '')).replace(/[^a-z0-9]/gi, '').slice(0, 24) || Date.now()}`;

export function createVoice({ enabled = true, onDuck = () => {} } = {}) {
  const el = typeof Audio !== 'undefined' ? new Audio() : null;
  let on = enabled, warned = false, playing = false;
  if (typeof fetch !== 'undefined') loadManifest();
  const sched = createScheduler({
    now: () => performance.now() / 1000,
    play: (id) => {
      if (!el) { sched.ended(); return; }
      playing = true; onDuck(true);
      loadManifest().then(() => { el.src = fileFor(id); return el.play(); }).catch((err) => {
        if (!warned) {
          warned = true;
          const why = err && err.name === 'NotAllowedError' ? 'autoplay blocked until the next click' : `cannot play ${id} — run: node tools/build-voice.mjs`;
          console.warn(`[voice] ${why}`);
        }
        finish();
      });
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
