import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStats, makeStallTracker, summary } from '../src/stats.js';

function fakeStorage(initial = null) {
  const data = new Map();
  if (initial != null) data.set('butterfly-garden.stats', JSON.stringify(initial));
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), raw: () => data.get('butterfly-garden.stats') };
}

function clock(start = 1000) { const c = { t: start }; return { now: () => c.t, advance: (s) => { c.t += s; } }; }

test('camera blocks accumulate seconds and the worst stretch', () => {
  const c = clock(); const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: fakeStorage() });
  s.cameraBlocked(0.5); s.cameraBlocked(1.25); s.cameraBlocked(0.2);
  const st = JSON.parse(JSON.stringify(s.store())).chapters.spring;
  assert.ok(Math.abs(st.blockedSeconds - 1.95) < 1e-9, `seconds ${st.blockedSeconds}`);
  assert.equal(st.blockedEvents, 3);
  assert.ok(Math.abs(st.worstBlock - 1.25) < 1e-9, `worst ${st.worstBlock}`);
});

test('restarts bucket by cause and keep the mission index', () => {
  const c = clock(); const s = createStats({ chapter: 'winter', seed: 3, now: c.now, storage: fakeStorage() });
  s.restart('caught', 2); s.restart('caught', 2); s.restart('nightfall', 4); s.restart('web', 1); s.restart('manual', 0);
  const st = s.store().chapters.winter;
  assert.deepEqual(st.restarts, { caught: 2, nightfall: 1, web: 1, manual: 1 });
  assert.equal(s.store().events.filter(e => e.kind === 'restart').length, 5);
});

test('landings record the seconds since the flight began', () => {
  const c = clock(); const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: fakeStorage() });
  s.land('flower', 12.5); s.land('home', 9);
  const st = s.store().chapters.spring;
  assert.equal(st.lands, 2);
  assert.ok(Math.abs(st.landSeconds - 21.5) < 1e-9);
});

test('the event list is capped and never grows without bound', () => {
  const c = clock(); const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: fakeStorage() });
  for (let i = 0; i < 260; i++) { c.advance(1); s.stall(0, 'lantana'); }
  assert.equal(s.store().events.length, 200);
  assert.equal(s.store().chapters.spring.stalls, 260);
});

test('turning learning data off clears the store', () => {
  const storage = fakeStorage(); const c = clock();
  const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage });
  s.land('flower', 4); s.save();
  assert.ok(storage.getItem('butterfly-garden.stats'));
  s.setEnabled(false);
  assert.equal(storage.getItem('butterfly-garden.stats'), null);
  assert.equal(s.store().chapters.spring, undefined);
});

test('two browser sessions share one aggregate and each adds a session record', () => {
  const storage = fakeStorage(); const c = clock();
  const a = createStats({ chapter: 'spring', seed: 7, now: c.now, storage });
  a.land('flower', 5); a.session(); a.save();
  const b = createStats({ chapter: 'spring', seed: 7, now: c.now, storage });
  b.land('home', 6); b.session(); b.save();
  assert.equal(b.store().chapters.spring.lands, 2);
  assert.equal(b.store().sessions.length, 2);
});

test('save is throttled to once per fifteen seconds', () => {
  const storage = fakeStorage(); const c = clock(); let writes = 0;
  const spy = { getItem: storage.getItem, removeItem: storage.removeItem, setItem: (k, v) => { writes++; storage.setItem(k, v); } };
  const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: spy });
  s.save(); assert.equal(writes, 1, 'the first save writes');
  c.advance(5); s.save(); assert.equal(writes, 1, 'five seconds later it does not');
  c.advance(11); s.save(); assert.equal(writes, 2, 'after fifteen seconds it does');
});

test('the report names the chapter, the sitting and the all-time numbers', () => {
  const c = clock(); const s = createStats({ chapter: 'autumn', seed: 42, now: c.now, storage: fakeStorage() });
  s.cameraBlocked(2.5); s.restart('caught', 1); s.land('flower', 20); s.stall(1, 'cosmos'); s.mission(); s.gift('steady');
  const text = s.report();
  assert.match(text, /autumn/);
  assert.match(text, /2\.5/);
  assert.match(text, /caught 1/);
  assert.match(text, /stalls 1/);
  assert.match(text, /missions 1/);
  assert.match(summary(s.store()), /autumn/);
});

test('a stall is no progress, not just no keys', () => {
  const c = clock(0); const tr = makeStallTracker({ now: c.now });
  const at = (distance, speed = 2) => { c.advance(1); return tr.update({ time: c.now(), distance, speed, flying: true }); };
  let fired = 0;
  for (let i = 0; i < 5; i++) fired += at(40 - i * 1.0) ? 1 : 0;
  assert.equal(fired, 0, 'closing in on the target is never a stall');
  for (let i = 0; i < 9; i++) fired += at(35) ? 1 : 0;
  assert.equal(fired, 1, 'nine seconds without progress is one stall');
  assert.equal(at(35, 0.2), false, 'a slow drift below half speed counts when progress has stopped');
});

test('cards and landings reset the stall clock', () => {
  const c = clock(0); const tr = makeStallTracker({ now: c.now });
  c.advance(1); tr.update({ time: c.now(), distance: 30, speed: 2, flying: true });
  for (let i = 0; i < 7; i++) { c.advance(1); tr.update({ time: c.now(), distance: 30, speed: 2, flying: true }); }
  c.advance(1); tr.update({ time: c.now(), distance: 30, speed: 2, flying: false });
  c.advance(1); assert.equal(tr.update({ time: c.now(), distance: 30, speed: 2, flying: true }), false, 'a pause resets the clock');
});

test('the stall tracker does not call now() until its first update', () => {
  const boom = () => { throw new Error('now() ran before the game clock existed'); };
  assert.doesNotThrow(() => makeStallTracker({ now: boom }), 'construction must be lazy');
});

test('per-mission buckets carry starts, landings, restarts and stalls', () => {
  const c = clock(); const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: fakeStorage() });
  s.missionStart(2); s.land('flower', 9, 2); s.restart('caught', 2); s.stall(2, 'cosmos'); s.mission(2);
  const m = s.store().chapters.spring.byMission[2];
  assert.deepEqual(m, { starts: 1, completed: 1, lands: 1, landSeconds: 9, restarts: 1, stalls: 1 });
  assert.match(s.report(), /mission 3: starts 1 · done 1 · lands 1 \(9 s\)/);
});

test('the report describes the sitting in progress before it is finalised', () => {
  const c = clock(); const s = createStats({ chapter: 'winter', seed: 9, now: c.now, storage: fakeStorage() });
  c.advance(90);
  assert.match(s.report(), /This sitting: winter · 90 s/);
  s.session();
  assert.match(s.report(), /This sitting: winter · 90 s/);
});

test('re-enabling learning data restarts the sitting clock', () => {
  const c = clock(); const s = createStats({ chapter: 'spring', seed: 7, now: c.now, storage: fakeStorage() });
  c.advance(60); s.setEnabled(false); s.setEnabled(true); c.advance(5); s.session();
  const last = s.store().sessions.at(-1);
  assert.ok(Math.abs(last.seconds - 5) < 1e-9, `seconds ${last.seconds}`);
});

test('a machine with no localStorage still records in memory', () => {
  const saved = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  try {
    let s;
    assert.doesNotThrow(() => { s = createStats({ chapter: 'spring', seed: 7 }); });
    assert.doesNotThrow(() => { s.land('flower', 3); s.save(true); });
    assert.equal(s.store().chapters.spring.lands, 1);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: saved, writable: true });
  }
});

test('discoveries are counted per chapter', () => {
  const c = clock(); const s = createStats({ chapter: 'autumn', seed: 1, now: c.now, storage: fakeStorage() });
  s.discovery('fact'); s.discovery('gift');
  assert.equal(s.store().chapters.autumn.discoveries, 2);
  assert.match(s.report(), /discoveries 2/);
});
