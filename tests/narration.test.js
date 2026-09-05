import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/chapters/index.js';
import { LINES, lineText, buildLines } from '../src/narration.js';

test('catalogue ids are unique and texts are tidy', () => {
  const ids = new Set(LINES.map(l => l.id)); assert.equal(ids.size, LINES.length);
  for (const l of LINES) { assert.ok(l.text.length >= 3 && l.text.length <= 220, `${l.id} length ${l.text.length}`); assert.ok(/[.!?]$/.test(l.text.trim()), `${l.id} should end with punctuation: ${l.text}`); }
});
test('every card, reward, flower, gift and chapter intro/end has a line', () => {
  for (const ch of CHAPTERS) {
    assert.ok(lineText(`intro:${ch.id}`)); assert.ok(lineText(`end:${ch.id}`));
    ch.missions.forEach((m, i) => { assert.equal(lineText(`card:${ch.id}:${i}`), m.card); assert.equal(lineText(`reward:${ch.id}:${i}`), m.reward.card); });
    for (const f of ch.flowers) { assert.ok(lineText(`goto:${ch.id}:${f.id}`), `goto ${f.id}`); assert.equal(lineText(`fact:${ch.id}:${f.id}`), f.fact); assert.ok(lineText(`gift:${f.gift.id}`).includes(f.gift.name)); }
  }
  for (const id of ['home', 'bird', 'onleaf', 'hidden', 'kite', 'escaped', 'caught', 'night', 'start']) assert.ok(lineText(id), id);
  assert.equal(lineText('nope'), null);
  assert.deepEqual(buildLines(CHAPTERS), LINES);
});
