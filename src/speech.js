// Narration scheduler. Pure: decides which line plays now, waits, or is dropped. voice.js drives it with a clock and a player.
//
// Tiers (lower = more important):
//   0 urgent   — danger and outcomes she must hear now: jumps to the front (story lines stay behind it), never cuts a sentence.
//   1 story    — intro, story cards, rewards, endings, where to fly next, gifts, counting sips, going home: always kept (queue of four).
//   2 teaching — facts and hints: play when nothing else is waiting; otherwise held for up to 10 s, then dropped.
//   3 ambient  — weather remarks and control tips: only into silence, at most one every 8 s, never queued.
const TIER_BY_PREFIX = { intro: 1, card: 1, reward: 1, end: 1, goto: 1, gift: 1, home: 1, scene: 1, fact: 2 };
const TIER_BY_ID = { night: 0, caught: 0, escaped: 0, kite: 0, bird: 0, mantis: 0, lizard: 0, wasp: 0, web: 0, oof: 0, 'oof-wasp': 0, hidden: 1, phew: 1, tired: 1, pantry: 1,
  follow: 1, count1: 1, count2: 1, count3: 1,
  onleaf: 2, wrong: 2, closed: 2, free: 2, sunset30: 2, rain: 3, shade: 3, gust: 3, thermal: 3, boost: 3, start: 3 };
export const STORY_QUEUE = 4;    // a gift, a count, the next goto and a follow cue can arrive together
export function priorityOf(id) { if (id in TIER_BY_ID) return TIER_BY_ID[id]; const p = id.split(':')[0]; return TIER_BY_PREFIX[p] ?? 2; }
export const GAP = 0.6;          // seconds of silence between lines
export const HOLD = 10;          // seconds a teaching line may wait for silence
export const AMBIENT_SPACING = 8; // seconds since the last line before an ambient remark may play

export function createScheduler({ now, play }) {
  const st = { current: null, queue: [], held: null, lastEnd: -Infinity, gapUntil: -Infinity };
  function startNext() {
    const t = now();
    if (st.current || t < st.gapUntil) return;
    let id = null;
    if (st.queue.length) id = st.queue.shift().id;
    else if (st.held && t <= st.held.until) { id = st.held.id; st.held = null; }
    else st.held = null;
    if (id) { st.current = id; play(id); }
  }
  return {
    request(id) {
      const tier = priorityOf(id), t = now();
      const idle = !st.current && !st.queue.length;
      if (tier === 0) {
        // urgent goes to the front; story lines stay behind it; teaching/ambient waiting lines are dropped
        const urgent = st.queue.filter(q => q.tier === 0 && q.id !== id), story = st.queue.filter(q => q.tier === 1);
        st.queue = [...urgent, { id, tier }, ...story]; st.held = null;
      } else if (tier === 1) {
        const prefix = id.split(':')[0];
        // a newer goto replaces an older goto, but scene beats are a sequence and must not replace each other
        if (prefix !== 'scene') st.queue = st.queue.filter(q => !(q.tier === 1 && q.id.split(':')[0] === prefix));
        if (!st.queue.some(q => q.id === id) && st.queue.filter(q => q.tier === 1).length < STORY_QUEUE) st.queue.push({ id, tier });
      } else if (tier === 2) {
        if (idle && t >= st.gapUntil) { st.current = id; play(id); return; }
        st.held = { id, until: t + HOLD };
      } else {
        if (idle && t >= st.gapUntil && t - st.lastEnd >= AMBIENT_SPACING) { st.current = id; play(id); }
      }
      startNext();
    },
    ended() { st.current = null; st.lastEnd = now(); st.gapUntil = st.lastEnd + GAP; },
    tick() { startNext(); },
    clear() { st.queue = []; st.held = null; },
    get state() { return { current: st.current, queue: st.queue.map(q => q.id), held: st.held?.id ?? null }; },
  };
}
