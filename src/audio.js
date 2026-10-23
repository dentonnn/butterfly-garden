// Layered generative music and sound effects, Web Audio only. No audio files.
// Every layer runs in sync from the first beat; "unlocking" a layer ramps its gain up, so nothing ever restarts.
// Tracks (tempo, pad chord, patterns) come from ./music/tracks.js and can be switched with a crossfade.
import { noteFreq, getTrack } from './music/tracks.js';

const LEVEL = { pluck: 0.9, bass: 0.9, shaker: 0.7, chimes: 0.8, melody2: 0.7 };

export function createAudio() {
  let ctx = null, master, music, danger, drone;
  const layers = {};
  const pending = new Set();
  const padOscs = [];
  let track = getTrack('meadow');
  let stepDur = 60 / track.tempo / 2;   // one eighth note in seconds
  let stepIdx = 0, nextTime = 0, timer = null, chirpTimer = null;
  let volume = 0.7, muted = false, dangerOn = false;
  const api = { started: false, currentTrack: track.id };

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
  function noiseBuffer() {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return noiseBuf;
  }
  function noise(t0, dur, gain, dest, band = 6000) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0); s.stop(t0 + dur + 0.02);
  }

  const voices = {
    pluck:   (f, t, dest) => osc('triangle', f, t, 0.35, 0.22, dest),
    bass:    (f, t, dest) => { osc('sine', f, t, 0.9, 0.28, dest, { attack: 0.02 }); osc('triangle', f, t, 0.5, 0.05, dest, { lowpass: 300 }); },
    chimes:  (f, t, dest) => { osc('sine', f, t, 1.6, 0.12, dest); osc('sine', f * 2, t, 0.8, 0.03, dest); },
    melody2: (f, t, dest) => osc('square', f, t, 0.45, 0.06, dest, { lowpass: 1400 }),
  };

  function scheduleStep(i, t) {
    for (const name of ['pluck', 'bass', 'chimes', 'melody2']) {
      const n = track.patterns[name][i];
      if (n) voices[name](noteFreq(n), t, layers[name].gain);
    }
    if (track.shaker === 'eighths' ? i % 2 === 1 : i % 8 === 4) noise(t, 0.06, i % 4 === 3 ? 0.16 : 0.09, layers.shaker.gain, 6500);
  }
  function tick() {
    while (nextTime < ctx.currentTime + 0.15) { scheduleStep(stepIdx, nextTime); nextTime += stepDur; stepIdx = (stepIdx + 1) % track.steps; }
  }
  const applyMaster = () => { if (api.started) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05); };
  function chirp() {
    const t = ctx.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) osc('sine', 2400 + Math.random() * 600, t + i * 0.16, 0.12, 0.05, music, { sweepTo: 3200 });
    chirpTimer = setTimeout(chirp, 2000 + Math.random() * 4000);
  }

  api.start = () => {
    if (api.started) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 1; music.connect(master);
    for (const name of ['pluck', 'bass', 'shaker', 'chimes', 'melody2']) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(music); layers[name] = { gain: g };
    }
    // pad: three soft detuned voices through a slowly breathing lowpass
    const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 520;
    const padG = ctx.createGain(); padG.gain.value = 0.055; padF.connect(padG); padG.connect(music);
    track.pad.forEach((n, i) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = noteFreq(n); o.detune.value = [0, 3, -4][i] ?? 0; o.connect(padF); o.start(); padOscs.push(o); });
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
  let ducked = false;
  const musicLevel = () => (dangerOn ? 0.22 : 1) * (ducked ? 0.35 : 1);
  api.setDuck = (on) => { ducked = !!on; if (!api.started) return; const now = ctx.currentTime; music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(musicLevel(), now + 0.3); };
  api.setDanger = (on) => {
    dangerOn = !!on;
    if (!api.started) return;
    const now = ctx.currentTime;
    music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(musicLevel(), now + 0.8);
    danger.gain.cancelScheduledValues(now); danger.gain.setValueAtTime(danger.gain.value, now); danger.gain.linearRampToValueAtTime(on ? 0.16 : 0, now + 0.8);
  };

  api.setTrack = (t) => {
    if (!t || t.id === track.id) return;
    track = t; stepDur = 60 / t.tempo / 2; api.currentTrack = t.id;
    if (!api.started) return;
    const now = ctx.currentTime;
    music.gain.cancelScheduledValues(now); music.gain.setValueAtTime(music.gain.value, now); music.gain.linearRampToValueAtTime(0.05, now + 0.7);
    setTimeout(() => {
      if (!api.started) return;
      stepIdx = 0; nextTime = ctx.currentTime + 0.05;
      padOscs.forEach((o, i) => o.frequency.setTargetAtTime(noteFreq(track.pad[i] ?? track.pad[0]), ctx.currentTime, 0.2));
      const n2 = ctx.currentTime; music.gain.cancelScheduledValues(n2); music.gain.setValueAtTime(music.gain.value, n2); music.gain.linearRampToValueAtTime(musicLevel(), n2 + 0.8);
    }, 750);
  };
  api.setVolume = (v) => { volume = Math.max(0, Math.min(1, v)); applyMaster(); };
  api.setMuted = (m) => { muted = !!m; applyMaster(); };

  const SFX = {
    drink:   (t) => ['C5', 'E5', 'G5'].forEach((n, i) => osc('sine', noteFreq(n), t + i * 0.1, 0.18, 0.12, master)),
    gift:    (t) => ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => osc('sine', noteFreq(n), t + i * 0.07, 0.4, 0.08, master)),
    chime:   (t) => { osc('sine', noteFreq('E6'), t, 1.4, 0.12, master); osc('sine', noteFreq('G6'), t + 0.12, 1.4, 0.1, master); },
    squeak:  (t) => osc('sine', 1300, t, 0.28, 0.18, master, { sweepTo: 380 }),
    fanfare: (t) => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => osc('square', noteFreq(n), t + i * 0.15, i === 3 ? 0.7 : 0.2, 0.07, master, { lowpass: 1800 })),
    thud:    (t) => osc('sine', 130, t, 0.16, 0.22, master, { sweepTo: 55 }),
    web:     (t) => { noise(t, 0.3, 0.09, master, 2200); osc('sine', 220, t, 0.35, 0.1, master, { sweepTo: 330 }); },
    shiver:  (t) => { for (let i = 0; i < 6; i++) osc('sine', 620, t + i * 0.05, 0.04, 0.06, master); },
    takeoff: (t) => osc('sine', 320, t, 0.15, 0.08, master, { sweepTo: 640 }),
    pass:    (t) => osc('sine', 900, t, 0.5, 0.06, master, { sweepTo: 500 }),
    gust:    (t) => { noise(t, 1.4, 0.12, master, 900); noise(t + 0.2, 1.0, 0.08, master, 1600); },
    whoosh:  (t) => { noise(t, 0.5, 0.14, master, 700); osc('sine', 200, t, 0.5, 0.06, master, { sweepTo: 90 }); },
    buzz:    (t) => { for (let i = 0; i < 3; i++) osc('sawtooth', 150 + i * 30, t + i * 0.25, 0.24, 0.07, master, { lowpass: 420 }); },
  };
  api.debug = () => ({ started: api.started, state: ctx?.state, master: master?.gain.value, music: music?.gain.value, danger: danger?.gain.value, track: track.id, ducked, layers: Object.fromEntries(Object.entries(layers).map(([k, l]) => [k, +l.gain.gain.value.toFixed(2)])) });
  api.sfx = (name) => { if (!api.started || !SFX[name]) return; SFX[name](ctx.currentTime + 0.01); };

  // ambience: a quiet bed under the music (e.g. 'leaves' rustle in the bush)
  let ambNodes = null;
  api.setAmbience = (kind) => {
    if (!api.started) return;
    if (ambNodes) {
      const old = ambNodes; ambNodes = null;
      old.out.gain.cancelScheduledValues(ctx.currentTime);
      old.out.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      setTimeout(() => { try { old.src.stop(); } catch {} try { old.lfo.stop(); } catch {} old.filter.disconnect(); old.out.disconnect(); }, 700);
    }
    if (kind !== 'leaves') return;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(music);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.45; const lfoG = ctx.createGain(); lfoG.gain.value = 0.03;
    lfo.connect(lfoG); lfoG.connect(out.gain);
    src.connect(f); f.connect(out); src.start(); lfo.start();
    out.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2.5);
    ambNodes = { out, src, filter: f, lfo };
  };
  return api;
}
