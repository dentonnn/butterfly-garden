import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES } from '../src/narration.js';

const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const limitFor = (id) => id.startsWith('card:') || id.startsWith('fact:') || id.startsWith('reward:') ? 12 : id.startsWith('gift:') ? 12 : id.startsWith('intro:') || id.startsWith('end:') || id.startsWith('scene:') ? 10 : 8;

test('every spoken line is short enough for a three-year-old', () => {
  const long = LINES.map(({ id, text }) => ({ id, text, n: words(text), max: limitFor(id) })).filter(l => l.n > l.max);
  assert.deepEqual(long.map(l => `${l.id} (${l.n}/${l.max}): ${l.text}`), [], 'lines over their word limit');
});

test('no line leans on a long question', () => {
  const bad = LINES.filter(({ text }) => text.trim().endsWith('?') && words(text) > 5);
  assert.deepEqual(bad.map(l => `${l.id}: ${l.text}`), []);
});

test('ids and texts are non-empty and unique per id', () => {
  const seen = new Set();
  for (const { id, text } of LINES) {
    assert.ok(id && text.trim(), `empty line ${id}`);
    assert.ok(!seen.has(id), `duplicate id ${id}`);
    seen.add(id);
  }
  assert.equal(LINES.length, 167, `catalogue size changed: ${LINES.length}`);
});
