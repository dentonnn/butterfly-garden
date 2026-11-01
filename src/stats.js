// Local-only friction recorder for play-testing. Nothing leaves the machine.
// Takes injected `now` (seconds) and `storage` so it is testable without a browser.
const KEY = 'butterfly-garden.stats';
const MAX_EVENTS = 200, MAX_SESSIONS = 20, SAVE_EVERY = 15;

const emptyStore = () => ({ chapters: {}, sessions: [], events: [], updatedAt: 0 });
const emptyChapter = () => ({
  blockedSeconds: 0, blockedEvents: 0, worstBlock: 0,
  restarts: { caught: 0, nightfall: 0, web: 0, manual: 0 },
  lands: 0, landSeconds: 0, stalls: 0, missions: 0, gifts: 0, discoveries: 0,
  byMission: {},
});
const emptyMission = () => ({ starts: 0, completed: 0, lands: 0, landSeconds: 0, restarts: 0, stalls: 0 });

// accessing localStorage can itself throw (blocked cookies, sandboxed frames), so it is
// resolved defensively rather than as a default parameter that would run before the try
function browserStorage() { try { return globalThis.localStorage ?? null; } catch { return null; } }

export function createStats({ chapter, seed = 0, now = () => Date.now() / 1000, storage = null, enabled = true } = {}) {
  let start = now();
  const backend = storage ?? browserStorage();
  let on = enabled, lastSave = -Infinity, logged = false, store = load();

  function load() {
    try {
      const raw = JSON.parse(backend?.getItem(KEY) || 'null');
      if (!raw || typeof raw !== 'object') return emptyStore();
      return { chapters: raw.chapters && typeof raw.chapters === 'object' ? raw.chapters : {}, sessions: Array.isArray(raw.sessions) ? raw.sessions : [], events: Array.isArray(raw.events) ? raw.events : [], updatedAt: raw.updatedAt ?? 0 };
    } catch { return emptyStore(); }
  }
  function bucket() { if (!store.chapters[chapter]) store.chapters[chapter] = emptyChapter(); return store.chapters[chapter]; }
  function missionBucket(i) { const b = bucket(); (b.byMission ??= {})[i] ??= emptyMission(); return b.byMission[i]; }
  function event(kind, extra = {}) {
    store.events.push({ t: +now().toFixed(2), kind, ...extra });
    if (store.events.length > MAX_EVENTS) store.events.splice(0, store.events.length - MAX_EVENTS);
  }
  function persist() {
    try { backend?.setItem(KEY, JSON.stringify(store)); } catch { /* private mode / quota: recording is best-effort */ }
  }

  return {
    get enabled() { return on; },
    store() { return store; },
    setEnabled(v) {
      on = !!v;
      if (!on) { store = emptyStore(); try { backend?.removeItem(KEY); } catch {} return; }
      start = now(); logged = false; persist();
    },
    cameraBlocked(seconds) {
      if (!on || !(seconds > 0)) return;
      const b = bucket(); b.blockedSeconds += seconds; b.blockedEvents += 1;
      if (seconds > b.worstBlock) b.worstBlock = seconds;
    },
    restart(cause, missionIndex = 0) {
      if (!on) return;
      const b = bucket(); if (!(cause in b.restarts)) b.restarts[cause] = 0;
      b.restarts[cause] += 1;
      if (Number.isInteger(missionIndex)) missionBucket(missionIndex).restarts += 1;
      event('restart', { cause, missionIndex });
    },
    land(kind, seconds, missionIndex = 0) {
      if (!on) return;
      const b = bucket(), m = missionBucket(missionIndex), added = Math.max(0, seconds);
      b.lands += 1; b.landSeconds += added; m.lands += 1; m.landSeconds += added;
      event('land', { kind, missionIndex, seconds: +added.toFixed(2) });
    },
    stall(missionIndex = 0, targetId) {
      if (!on) return;
      bucket().stalls += 1; missionBucket(missionIndex).stalls += 1;
      event('stall', { missionIndex, targetId });
    },
    missionStart(missionIndex = 0) {
      if (!on) return;
      missionBucket(missionIndex).starts += 1;
      event('mission-start', { missionIndex });
    },
    mission(missionIndex = 0) {
      if (!on) return;
      bucket().missions += 1; missionBucket(missionIndex).completed += 1;
      event('mission', { missionIndex });
    },
    gift(id) { if (!on) return; bucket().gifts += 1; event('gift', { id }); },
    discovery(kind) { if (!on) return; bucket().discoveries += 1; event('discovery', { kind }); },
    session() {
      if (!on || logged) return;
      logged = true;
      store.sessions.push({ chapter, seed, start: +start.toFixed(2), end: +now().toFixed(2), seconds: +(now() - start).toFixed(2) });
      if (store.sessions.length > MAX_SESSIONS) store.sessions.splice(0, store.sessions.length - MAX_SESSIONS);
    },
    report() { return summary(store, on && !logged ? { chapter, seconds: Math.max(0, now() - start) } : null); },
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

export function summary(store, live = null) {
  const lines = ['Butterfly Garden — learning report'];
  const sessions = store.sessions ?? [];
  const sitting = live ?? sessions[sessions.length - 1];
  lines.push(sitting ? `This sitting: ${sitting.chapter} · ${Math.round(sitting.seconds)} s` : 'This sitting: not recorded yet');
  const ids = Object.keys(store.chapters ?? {});
  if (!ids.length) lines.push('All time: nothing recorded yet');
  else {
    lines.push(`All time (last ${Math.min(sessions.length, MAX_SESSIONS)} sittings):`);
    for (const id of ids) {
      const b = store.chapters[id];
      const r = b.restarts ?? {};
      const rs = Object.entries(r).map(([k, v]) => `${k} ${v}`).join(' · ') || 'none';
      lines.push(`- ${id}: blocked ${(+b.blockedSeconds).toFixed(1)} s (worst ${(+b.worstBlock).toFixed(1)} s) · restarts ${rs} · lands ${b.lands} (${(+b.landSeconds).toFixed(0)} s in the air) · stalls ${b.stalls} · missions ${b.missions} · gifts ${b.gifts} · discoveries ${b.discoveries ?? 0}`);
      for (const [index, m] of Object.entries(b.byMission ?? {})) {
        lines.push(`    mission ${+index + 1}: starts ${m.starts} · done ${m.completed} · lands ${m.lands} (${(+m.landSeconds).toFixed(0)} s) · restarts ${m.restarts} · stalls ${m.stalls}`);
      }
    }
  }
  return lines.join('\n');
}
