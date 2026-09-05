// Layered generative music and sound effects, Web Audio only. No audio files.
// Every layer runs in sync from the first beat; "unlocking" a layer ramps its gain up, so nothing ever restarts.

const F = { C2: 65.41, F2: 87.31, G2: 98.0, A2: 110.0, C3: 130.81, G3: 196.0, E3: 164.81,
  C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99,
  C6: 1046.5, E6: 1318.5, G6: 1568.0, C7: 2093.0, E7: 2637.0 };
const TEMPO = 84;
const STEP = 60 / TEMPO / 2;   // one eighth note in seconds
const STEPS = 32;              // four bars of 4/4
const _ = null;

// Note per eighth-note step, null = rest. Written as note names so Charlotte can change the tune.
const PATTERNS = {
  pluck:   ['C5', _, 'E5', _, 'G4', _, 'A4', _, 'C5', _, _, 'D5', 'E5', _, _, _, 'G4', _, 'A4', _, 'C5', _, 'E5', _, 'D5', _, _, 'C5', _, _, 'A4', _],
  bass:    ['C2', _, _, _, _, _, _, _, 'G2', _, _, _, _, _, _, _, 'A2', _, _, _, _, _, _, _, 'F2', _, _, _, _, _, 'G2', _],
  chimes:  [_, _, 'E6', _, _, _, _, _, _, _, _, _, _, _, 'G6', _, _, _, _, _, 'C6', _, _, _, _, _, _, _, _, _, 'E6', _],
  melody2: ['E4', _, _, _, 'G4', _, 'A4', _, _, _, _, _, 'G4', _, _, _, 'E4', _, _, _, 'D4', _, _, _, 'C4', _, _, _, 'D4', _, _, _],
};
const LEVEL = { pluck: 0.9, bass: 0.9, shaker: 0.7, chimes: 0.8, melody2: 0.7 };

export function createAudio() {
  let ctx = null, master, music, danger, drone;
  const layers = {};
  const pending = new Set();
  let stepIdx = 0, nextTime = 0, timer = null, chirpTimer = null;
  const api = { started: false };

  function osc(type, freq, t0, dur, gain, dest, opts = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (opts.sweepTo) o.frequency.exponentialRampToValueAtTime(opts.sweepTo, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + (opts.attack ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = o;
    if (opts.lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lowpass; o.connect(f); node = f; }
    node.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(t0, dur, gain, dest, band = 6000) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0); s.stop(t0 + dur + 0.02);
  }

  const voices = {
    pluck:   (n, t, dest) => osc('triangle', F[n], t, 0.35, 0.22, dest),
    bass:    (n, t, dest) => { osc('sine', F[n], t, 0.9, 0.28, dest, { attack: 0.02 }); osc('triangle', F[n], t, 0.5, 0.05, dest, { lowpass: 300 }); },
    chimes:  (n, t, dest) => { osc('sine', F[n], t, 1.6, 0.12, dest); osc('sine', F[n] * 2, t, 0.8, 0.03, dest); },
    melody2: (n, t, dest) => osc('square', F[n], t, 0.45, 0.06, dest, { lowpass: 1400 }),
  };

  function scheduleStep(i, t) {
    for (const name of Object.keys(PATTERNS)) {
      const n = PATTERNS[name][i];
      if (n) voices[name](n, t, layers[name].gain);
    }
    if (i % 2 === 1) noise(t, 0.06, i % 4 === 3 ? 0.16 : 0.09, layers.shaker.gain, 6500);
  }
  function tick() {
    while (nextTime < ctx.currentTime + 0.15) { scheduleStep(stepIdx, nextTime); nextTime += STEP; stepIdx = (stepIdx + 1) % STEPS; }
  }
  function chirp() {
    const t = ctx.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) osc('sine', 2400 + Math.random() * 600, t + i * 0.16, 0.12, 0.05, music, { sweepTo: 3200 });
    chirpTimer = setTimeout(chirp, 2000 + Math.random() * 4000);
  }

  api.start = () => {
    if (api.started) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 1; music.connect(master);
    for (const name of ['pluck', 'bass', 'shaker', 'chimes', 'melody2']) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(music); layers[name] = { gain: g };
    }
    // pad: three soft detuned voices through a slowly breathing lowpass
    const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 520;
    const padG = ctx.createGain(); padG.gain.value = 0.055; padF.connect(padG); padG.connect(music);
    for (const [f, d] of [[F.C3, 0], [F.G3, 3], [F.E3, -4]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d; o.connect(padF); o.start(); }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08; const lfoG = ctx.createGain(); lfoG.gain.value = 220; lfo.connect(lfoG); lfoG.connect(padF.frequency); lfo.start();
    // danger drone, silent until a predator appears
    danger = ctx.createGain(); danger.gain.value = 0; danger.connect(master);
    const dF = ctx.createBiquadFilter(); dF.type = 'lowpass'; dF.frequency.value = 180; dF.connect(danger);
    drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 55; drone.connect(dF); drone.start();
    nextTime = ctx.currentTime + 0.1; stepIdx = 0;
    timer = setInterval(tick, 25);
    chirpTimer = setTimeout(chirp, 1500);
    api.started = true;
    for (const name of pending) api.unlock(name);
    pending.clear();
  };

  api.unlock = (name) => {
    if (!api.started) { pending.add(name); return; }
    const l = layers[name]; if (!l) return;
    const now = ctx.currentTime; l.gain.gain.cancelScheduledValues(now); l.gain.gain.setValueAtTime(l.gain.gain.value, now);
    l.gain.gain.linearRampToValueAtTime(LEVEL[name], now + 2.0);
  };
  api.setLayers = (names) => { for (const n of names) api.unlock(n); };
  api.setDanger = (on) => {
    if (!api.started) return;
    const now = ctx.currentTime;
    music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(on ? 0.22 : 1, now + 0.8);
    danger.gain.cancelScheduledValues(now); danger.gain.setValueAtTime(danger.gain.value, now); danger.gain.linearRampToValueAtTime(on ? 0.16 : 0, now + 0.8);
  };

  const SFX = {
    drink:   (t) => ['C5', 'E5', 'G5'].forEach((n, i) => osc('sine', F[n], t + i * 0.1, 0.18, 0.12, master)),
    gift:    (t) => ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => osc('sine', F[n], t + i * 0.07, 0.4, 0.08, master)),
    chime:   (t) => { osc('sine', F.E6, t, 1.4, 0.12, master); osc('sine', F.G6, t + 0.12, 1.4, 0.1, master); },
    squeak:  (t) => osc('sine', 1300, t, 0.28, 0.18, master, { sweepTo: 380 }),
    fanfare: (t) => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => osc('square', F[n], t + i * 0.15, i === 3 ? 0.7 : 0.2, 0.07, master, { lowpass: 1800 })),
    thud:    (t) => osc('sine', 130, t, 0.16, 0.22, master, { sweepTo: 55 }),
    web:     (t) => { noise(t, 0.3, 0.09, master, 2200); osc('sine', 220, t, 0.35, 0.1, master, { sweepTo: 330 }); },
    shiver:  (t) => { for (let i = 0; i < 6; i++) osc('sine', 620, t + i * 0.05, 0.04, 0.06, master); },
    takeoff: (t) => osc('sine', 320, t, 0.15, 0.08, master, { sweepTo: 640 }),
    pass:    (t) => osc('sine', 900, t, 0.5, 0.06, master, { sweepTo: 500 }),
  };
  api.sfx = (name) => { if (!api.started || !SFX[name]) return; SFX[name](ctx.currentTime + 0.01); };
  return api;
}
