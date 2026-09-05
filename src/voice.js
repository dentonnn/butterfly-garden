// Voice narration player: pre-recorded clips in voice/<id>.m4a, one at a time, small queue, ducks the music.
const fileFor = (id) => `voice/${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`;

export function createVoice({ enabled = true, onDuck = () => {} } = {}) {
  const el = typeof Audio !== 'undefined' ? new Audio() : null;
  const queue = [];
  let playing = false, on = enabled, warned = false;
  function next() {
    if (!el || playing) return;
    const id = queue.shift(); if (!id) { onDuck(false); return; }
    playing = true; onDuck(true);
    el.src = fileFor(id);
    el.play().catch(() => { playing = false; if (!warned) { warned = true; console.warn(`[voice] missing or blocked clip: ${id} — run: node tools/build-voice.mjs`); } next(); });
  }
  if (el) {
    el.addEventListener('ended', () => { playing = false; next(); });
    el.addEventListener('error', () => { playing = false; if (!warned) { warned = true; console.warn('[voice] clip failed to load — run: node tools/build-voice.mjs'); } next(); });
  }
  return {
    get enabled() { return on; },
    setEnabled(v) { on = !!v; if (!on) this.stop(); },
    say(id, { interrupt = false } = {}) {
      if (!on || !el) return;
      if (interrupt) { queue.length = 0; if (playing) { el.pause(); playing = false; } }
      if (queue.includes(id) || queue.length >= 3) return;
      queue.push(id); next();
    },
    stop() { queue.length = 0; if (el && playing) { el.pause(); playing = false; } onDuck(false); },
    get speaking() { return playing; },
  };
}
