import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScheduler, priorityOf, GAP, HOLD, AMBIENT_SPACING } from '../src/speech.js';

function rig() { let t = 0; const played = []; const s = createScheduler({ now: () => t, play: (id) => played.push([id, +t.toFixed(2)]) }); return { s, played, at: (x) => { t = x; s.tick(); }, get t() { return t; } }; }

test('priorities', () => {
  assert.equal(priorityOf('bird'), 0); assert.equal(priorityOf('card:spring:0'), 1); assert.equal(priorityOf('goto:spring:lantana'), 1);
  assert.equal(priorityOf('fact:spring:lantana'), 2); assert.equal(priorityOf('gust'), 3); assert.equal(priorityOf('unknown'), 2);
});

test('the wasp warning and its outcome are urgent, like the bird', () => {
  assert.equal(priorityOf('wasp'), 0);
  assert.equal(priorityOf('oof-wasp'), 0);
  assert.equal(priorityOf('unknown'), 2, 'unknown ids still default to teaching');
});

test('a wasp warning waits for the current sentence, drops a held hint, and precedes queued story', () => {
  const r = rig();
  r.s.request('card:bush:1');
  r.s.request('goto:bush:salvia');
  r.s.request('fact:bush:salvia');
  r.s.request('wasp');
  assert.equal(r.played.length, 1, 'the current story line keeps playing');
  assert.equal(r.played[0][0], 'card:bush:1');
  assert.equal(r.s.state.held, null, 'the waiting hint is dropped');
  assert.deepEqual(r.s.state.queue, ['wasp', 'goto:bush:salvia']);
  r.at(4); r.s.ended(); r.at(4 + GAP);
  assert.equal(r.played.at(-1)[0], 'wasp', 'the warning plays first, after the sentence and the gap');
  r.at(6); r.s.ended(); r.at(6 + GAP);
  assert.equal(r.played.at(-1)[0], 'goto:bush:salvia', 'the queued story line still plays afterwards');
});

test('one line at a time: a story line waits for the current one to end plus a gap', () => {
  const r = rig(); r.s.request('intro:spring'); r.s.request('card:spring:0');
  assert.deepEqual(r.played.map(p => p[0]), ['intro:spring']);
  r.at(5); r.s.ended(); r.at(5.2); assert.equal(r.played.length, 1, 'still in the gap');
  r.at(5 + GAP); assert.deepEqual(r.played.map(p => p[0]), ['intro:spring', 'card:spring:0']);
});

test('urgent lines jump ahead of story lines, drop waiting hints, and never cut the sentence', () => {
  const r = rig(); r.s.request('intro:spring'); r.s.request('goto:spring:lantana'); r.s.request('fact:spring:lantana');
  r.s.request('bird');
  assert.deepEqual(r.s.state.queue, ['bird', 'goto:spring:lantana']); assert.equal(r.s.state.held, null);
  assert.equal(r.played.length, 1, 'intro keeps playing');
  r.at(4); r.s.ended(); r.at(4 + GAP);
  assert.equal(r.played.at(-1)[0], 'bird');
  r.at(6); r.s.ended(); r.at(6 + GAP);
  assert.equal(r.played.at(-1)[0], 'goto:spring:lantana', 'the story line still plays afterwards');
});

test('a newer goto replaces an older queued goto; the story queue holds four', () => {
  const r = rig(); r.s.request('reward:spring:0'); r.s.request('goto:spring:lantana'); r.s.request('goto:spring:hibiscus');
  assert.deepEqual(r.s.state.queue, ['goto:spring:hibiscus']);
  r.s.request('card:spring:1'); r.s.request('home'); r.s.request('gift:sunwings');
  assert.equal(r.s.state.queue.length, 4);
});

test('teaching lines play into silence, are held while busy, and expire', () => {
  const r = rig(); r.s.request('fact:spring:lantana'); assert.equal(r.played[0][0], 'fact:spring:lantana');
  r.at(3); r.s.ended(); r.at(3 + GAP);
  r.s.request('intro:spring'); r.s.request('wrong'); assert.equal(r.s.state.held, 'wrong');
  r.at(6); r.s.ended(); r.at(6 + GAP); assert.equal(r.played.at(-1)[0], 'wrong', 'held line plays when silence returns');
  r.at(8); r.s.ended(); r.s.request('intro:autumn'); r.s.request('closed'); r.at(8 + HOLD + 5); r.s.ended(); r.at(8 + HOLD + 5 + GAP);
  assert.ok(!r.played.some(p => p[0] === 'closed'), 'expired hint is dropped');
});

test('ambient remarks only into silence and spaced out', () => {
  const r = rig(); r.s.request('gust'); assert.equal(r.played.length, 1);
  r.at(2); r.s.ended(); r.at(3); r.s.request('thermal'); assert.equal(r.played.length, 1, 'too soon after the last line');
  r.at(2 + AMBIENT_SPACING); r.s.request('thermal'); assert.equal(r.played.length, 2);
  r.s.request('rain'); assert.equal(r.played.length, 2, 'never queued');
});

test('counting and the follow cue always play as story, never as droppable hints', () => {
  for (const id of ['follow', 'count1', 'count2', 'count3']) assert.equal(priorityOf(id), 1, id);
});

test('scene beats queue as story and never replace each other', () => {
  const r = rig(); r.s.request('card:spring:0'); r.s.request('scene:intro:0'); r.s.request('scene:intro:1'); r.s.request('scene:intro:2');
  assert.deepEqual(r.s.state.queue, ['scene:intro:0', 'scene:intro:1', 'scene:intro:2'], 'scene beats must not replace one another');
  assert.equal(priorityOf('scene:intro:1'), 1);
});
