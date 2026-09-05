import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spring } from '../src/chapters/spring.js';
import {
  createMissionState, currentTargetId, beginFlight, landOnFlower, arriveHome,
  drainTank, isTired, startle, markPredatorFired, addDiscovery,
  TANK_START, FILL_BASE, FILL_BIGSIP, STARTLE_LOSS, DRAIN_RATE,
} from '../src/missions.js';

const types = (events) => events.map(e => e.type);

test('chapter data is well formed', () => {
  assert.equal(spring.missions.length, 5);
  const ids = new Set(spring.flowers.map(f => f.id));
  for (const m of spring.missions) {
    assert.equal(m.flowers.length, 3);
    for (const id of m.flowers) assert.ok(ids.has(id), `unknown flower ${id}`);
  }
  assert.equal(spring.missions[0].predator, null);
  assert.equal(spring.missions[1].predator, null);
  assert.equal(spring.missions[2].predator, null);
  assert.equal(spring.missions[3].predator.mode, 'pass');
  assert.equal(spring.missions[4].predator.mode, 'swoop');
});

test('new state starts on mission 0 with a card and half a tank', () => {
  const s = createMissionState();
  assert.equal(s.missionIndex, 0); assert.equal(s.phase, 'card'); assert.equal(s.tank, TANK_START);
  assert.equal(currentTargetId(s, spring), 'lantana');
});

test('landing on the wrong flower drinks but does not advance', () => {
  let s = beginFlight(createMissionState());
  const r = landOnFlower(s, spring, 'hibiscus');
  assert.ok(types(r.events).includes('drink'));
  assert.ok(types(r.events).includes('wrong-flower'));
  assert.equal(currentTargetId(r.state, spring), 'lantana');
  assert.ok(r.state.tank > TANK_START);
});

test('three correct landings fill the tank and point home; gift/fact/music granted once', () => {
  let s = beginFlight(createMissionState());
  let r = landOnFlower(s, spring, 'lantana');
  assert.deepEqual(types(r.events).filter(t => ['gift', 'fact', 'music'].includes(t)), ['gift', 'fact', 'music']);
  assert.deepEqual(r.state.gifts, ['sunwings']);
  assert.deepEqual(r.state.layers, ['pluck']);
  assert.equal(currentTargetId(r.state, spring), 'hibiscus');
  r = landOnFlower(r.state, spring, 'hibiscus');
  assert.equal(currentTargetId(r.state, spring), 'lantana');
  r = landOnFlower(r.state, spring, 'lantana');
  assert.ok(!types(r.events).includes('gift'), 'no second gift for the same flower');
  assert.ok(types(r.events).includes('tank-full'));
  assert.equal(r.state.tank, 1);
  assert.equal(currentTargetId(r.state, spring), 'home');
  assert.equal(r.state.discoveries.length, 4); // 2 gifts + 2 facts
});

test('landing while not flying does nothing', () => {
  const s = createMissionState();
  const r = landOnFlower(s, spring, 'lantana');
  assert.equal(r.events.length, 0); assert.equal(r.state, s);
});

test('arriving home before the tank is full does nothing', () => {
  const s = beginFlight(createMissionState());
  const r = arriveHome(s, spring);
  assert.equal(r.events.length, 0);
});

test('arriving home with a full tank rewards, advances the mission, resets the tank to a sip', () => {
  let s = beginFlight(createMissionState());
  for (const id of spring.missions[0].flowers) s = landOnFlower(s, spring, id).state;
  const r = arriveHome(s, spring);
  assert.deepEqual(types(r.events), ['reward', 'card', 'mission-complete']);
  assert.equal(r.events[0].reward.effect, 'friend');
  assert.equal(r.state.missionIndex, 1); assert.equal(r.state.phase, 'card');
  assert.equal(r.state.tank, TANK_START); assert.equal(r.state.targetPos, 0);
  assert.equal(r.state.predatorFired, false);
});

test('finishing mission five ends the chapter', () => {
  let s = createMissionState();
  for (let i = 0; i < spring.missions.length; i++) {
    s = beginFlight(s);
    for (const id of spring.missions[i].flowers) s = landOnFlower(s, spring, id).state;
    const r = arriveHome(s, spring); s = r.state;
    if (i < 4) assert.equal(r.events.at(-1).type, 'mission-complete');
    else assert.equal(r.events.at(-1).type, 'chapter-done');
  }
  assert.equal(s.phase, 'chapter-done');
  assert.equal(currentTargetId(s, spring), null);
  assert.deepEqual([...s.gifts].sort(), ['badtaste', 'bigsip', 'eyespots', 'scent', 'sunwings']);
});

test('big sip fills more per landing', () => {
  let s = beginFlight(createMissionState()); s = { ...s, gifts: ['bigsip'], tank: 0 };
  const r = landOnFlower(s, spring, 'hibiscus'); // wrong flower still drinks
  assert.ok(Math.abs(r.state.tank - FILL_BIGSIP) < 1e-9);
  const base = landOnFlower({ ...beginFlight(createMissionState()), tank: 0 }, spring, 'hibiscus');
  assert.ok(Math.abs(base.state.tank - FILL_BASE) < 1e-9);
});

test('tank drains only while flying, and empty means tired', () => {
  const idle = drainTank(createMissionState(), 10);
  assert.equal(idle.tank, TANK_START);
  let s = beginFlight(createMissionState());
  s = drainTank(s, 1);
  assert.ok(Math.abs(s.tank - (TANK_START - DRAIN_RATE)) < 1e-9);
  s = drainTank(s, 1000);
  assert.equal(s.tank, 0); assert.ok(isTired(s));
});

test('startle loses one third and never goes negative', () => {
  let s = { ...createMissionState(), tank: 1 };
  s = startle(s); assert.ok(Math.abs(s.tank - (1 - STARTLE_LOSS)) < 1e-9);
  s = startle({ ...s, tank: 0.1 }); assert.equal(s.tank, 0);
});

test('predator fired flag and discoveries dedupe', () => {
  let s = markPredatorFired(createMissionState()); assert.equal(s.predatorFired, true);
  s = addDiscovery(s, { kind: 'fact', id: 'hide', title: 'Hiding', text: 'x' });
  s = addDiscovery(s, { kind: 'fact', id: 'hide', title: 'Hiding', text: 'x' });
  assert.equal(s.discoveries.length, 1);
});
