// Mission state machine. Pure: no DOM, no Three.js. All functions return new objects.

export const TANK_START = 0.5;   // she keeps a sip for the next trip
export const FILL_BASE = 1 / 3;
export const FILL_BIGSIP = 0.5;
export const STARTLE_LOSS = 1 / 3;
export const DRAIN_RATE = 0.012; // tank units per second while flying (full tank ~ 83 s)

export function createMissionState() {
  return { missionIndex: 0, phase: 'card', targetPos: 0, tank: TANK_START, gifts: [], discoveries: [], layers: [], predatorFired: false };
}

export function currentMission(state, chapter) { return chapter.missions[state.missionIndex] ?? null; }

export function currentTargetId(state, chapter) {
  if (state.phase === 'chapter-done') return null;
  const m = currentMission(state, chapter);
  if (!m) return null;
  return state.targetPos >= m.flowers.length ? 'home' : m.flowers[state.targetPos];
}

export function beginFlight(state) { return { ...state, phase: 'flying' }; }
export function markPredatorFired(state) { return { ...state, predatorFired: true }; }
export function isTired(state) { return state.tank <= 0; }
export function startle(state) { return { ...state, tank: Math.max(0, state.tank - STARTLE_LOSS) }; }

export function drainTank(state, dt) {
  if (state.phase !== 'flying') return state;
  return { ...state, tank: Math.max(0, state.tank - DRAIN_RATE * dt) };
}

export function addDiscovery(state, d) {
  if (state.discoveries.some(x => x.kind === d.kind && x.id === d.id)) return state;
  return { ...state, discoveries: [...state.discoveries, d] };
}

export function landOnFlower(state, chapter, flowerId) {
  const events = [];
  if (state.phase !== 'flying') return { state, events };
  const flower = chapter.flowers.find(f => f.id === flowerId);
  if (!flower) return { state, events };
  const m = currentMission(state, chapter);
  const expected = currentTargetId(state, chapter);
  const fill = state.gifts.includes('bigsip') ? FILL_BIGSIP : FILL_BASE;
  let next = { ...state, tank: Math.min(1, state.tank + fill) };
  events.push({ type: 'drink', flowerId, tank: next.tank });
  if (flowerId !== expected) { events.push({ type: 'wrong-flower', flowerId }); return { state: next, events }; }

  if (flower.gift && !next.gifts.includes(flower.gift.id)) {
    next = { ...next, gifts: [...next.gifts, flower.gift.id] };
    next = addDiscovery(next, { kind: 'gift', id: flower.gift.id, title: flower.gift.name, text: flower.gift.desc, flowerId });
    events.push({ type: 'gift', gift: flower.gift });
  }
  if (flower.fact && !next.discoveries.some(d => d.kind === 'fact' && d.id === flowerId)) {
    next = addDiscovery(next, { kind: 'fact', id: flowerId, title: flower.name, text: flower.fact });
    events.push({ type: 'fact', title: flower.name, text: flower.fact });
  }
  if (flower.musicLayer && !next.layers.includes(flower.musicLayer)) {
    next = { ...next, layers: [...next.layers, flower.musicLayer] };
    events.push({ type: 'music', layer: flower.musicLayer });
  }
  next = { ...next, targetPos: state.targetPos + 1 };
  if (next.targetPos >= m.flowers.length) { next = { ...next, tank: 1 }; events.push({ type: 'tank-full' }); }
  events.push({ type: 'target', id: currentTargetId(next, chapter) });
  return { state: next, events };
}

export function arriveHome(state, chapter) {
  const events = [];
  if (state.phase !== 'flying' || currentTargetId(state, chapter) !== 'home') return { state, events };
  const m = currentMission(state, chapter);
  events.push({ type: 'reward', reward: m.reward });
  events.push({ type: 'card', text: m.reward.card });
  const last = state.missionIndex + 1 >= chapter.missions.length;
  const next = {
    ...state, tank: TANK_START, targetPos: 0, predatorFired: false,
    missionIndex: last ? state.missionIndex : state.missionIndex + 1,
    phase: last ? 'chapter-done' : 'card',
  };
  events.push({ type: last ? 'chapter-done' : 'mission-complete' });
  return { state: next, events };
}
