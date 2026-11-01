// Local-only friction recorder for play-testing. Nothing leaves the machine.
// Takes injected `now` (seconds) and `storage` so it is testable without a browser.
const KEY = 'butterfly-garden.stats';
const MAX_EVENTS = 200, MAX_SESSIONS = 20, SAVE_EVERY = 15;

const emptyStore = () => ({ chapters: {}, sessions: [], events: [], updatedAt: 0 });
const emptyChapter = () => ({
  blockedSeconds: 0, blockedEvents: 0, worstBlock: 0,
  restarts: { caught: 0, nightfall: 0, web: 0, manual: 0 },
  lands: 0, landSeconds: 0, stalls: 0, missions: 0, gifts: 0,
});

export function createStats({ chapter, seed = 0, now = () => Date.now() / 1000, storage = globalThis.localStorage, enabled = true } = {}) {
  const start = now();
  let on = enabled, lastSave = -Infinity, logged = false, store = load();

  function load() {
    try {
      const raw = JSON.parse(storage?.getItem(KEY) || 'null');
      if (!raw || typeof raw !== 'object') return emptyStore();
      return { chapters: raw.chapters && typeof raw.chapters === 'object' ? raw.chapters : {}, sessions: Array.isArray(raw.sessions) ? raw.sessions : [], events: Array.isArray(raw.events) ? raw.events : [], updatedAt: raw.updatedAt ?? 0 };
    } catch { return emptyStore(); }
  }
  function bucket() { if (!store.chapters[chapter]) store.chapters[chapter] = emptyChapter(); return store.chapters[chapter]; }
  function event(kind, extra = {}) {
    store.events.push({ t: +now().toFixed(2), kind, ...extra });
    if (store.events.length > MAX_EVENTS) store.events.splice(0, store.events.length - MAX_EVENTS);
  }
  function persist() {
    try { storage?.setItem(KEY, JSON.stringify(store)); } catch { /* private mode / quota: recording is best-effort */ }
  }

  return {
    get enabled() { return on; },
    store() { return store; },
    setEnabled(v) {
      on = !!v;
      if (!on) { store = emptyStore(); try { storage?.removeItem(KEY); } catch {} return; }
      persist();
    },
    cameraBlocked(seconds) {
      if (!on || !(seconds > 0)) return;
      const b = bucket(); b.blockedSeconds += seconds; b.blockedEvents += 1;
      if (seconds > b.worstBlock) b.worstBlock = seconds;
    },
    restart(cause, missionIndex) {
      if (!on) return;
      const b = bucket(); if (!(cause in b.restarts)) b.restarts[cause] = 0;
      b.restarts[cause] += 1; event('restart', { cause, missionIndex });
    },
    land(kind, seconds) {
      if (!on) return;
      const b = bucket(); b.lands += 1; b.landSeconds += Math.max(0, seconds); event('land', { kind });
    },
    stall(missionIndex, targetId) {
      if (!on) return;
      bucket().stalls += 1; event('stall', { missionIndex, targetId });
    },
    mission() { if (!on) return; bucket().missions += 1; event('mission'); },
    gift(id) { if (!on) return; bucket().gifts += 1; event('gift', { id }); },
    session() {
      if (!on || logged) return;
      logged = true;
      store.sessions.push({ chapter, seed, start: +start.toFixed(2), end: +now().toFixed(2), seconds: +(now() - start).toFixed(2) });
      if (store.sessions.length > MAX_SESSIONS) store.sessions.splice(0, store.sessions.length - MAX_SESSIONS);
    },
    report() { return summary(store); },
    save(force = false) {
      if (!on) return;
      const t = now();
      if (!force && t - lastSave < SAVE_EVERY) return;
      lastSave = t; store.updatedAt = +t.toFixed(2); persist();
    },
  };
}

// A stall is no progress toward the target, not hands off the keys: helper wings
// fly her forward on their own, so "no keydown" fires constantly and means nothing.
export function makeStallTracker({ window = 8, progress = 0.5 } = {}) {
  // lazy: main.js creates this before its game clock exists, so never read a clock at construction
  let best = Infinity, lastProgress = null, fired = -Infinity;
  return {
    update({ time, distance, flying }) {
      if (lastProgress === null) { lastProgress = time; fired = time; }
      if (!flying) { best = Infinity; lastProgress = time; return false; }
      if (distance < best - progress) { best = distance; lastProgress = time; return false; }
      if (time - lastProgress >= window && time - fired >= window) { fired = time; lastProgress = time; best = distance; return true; }
      return false;
    },
  };
}

export function summary(store) {
  const lines = ['Butterfly Garden — learning report'];
  const sessions = store.sessions ?? [];
  const last = sessions[sessions.length - 1];
  lines.push(last ? `This sitting: ${last.chapter} · ${Math.round(last.seconds)} s` : 'This sitting: not recorded yet');
  const ids = Object.keys(store.chapters ?? {});
  if (!ids.length) lines.push('All time: nothing recorded yet');
  else {
    lines.push(`All time (last ${Math.min(sessions.length, MAX_SESSIONS)} sittings):`);
    for (const id of ids) {
      const b = store.chapters[id];
      const r = b.restarts ?? {};
      const rs = Object.entries(r).map(([k, v]) => `${k} ${v}`).join(' · ') || 'none';
      lines.push(`- ${id}: blocked ${(+b.blockedSeconds).toFixed(1)} s (worst ${(+b.worstBlock).toFixed(1)} s) · restarts ${rs} · lands ${b.lands} (${(+b.landSeconds).toFixed(0)} s in the air) · stalls ${b.stalls} · missions ${b.missions} · gifts ${b.gifts}`);
    }
  }
  return lines.join('\n');
}
