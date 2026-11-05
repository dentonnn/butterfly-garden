import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUI } from '../src/ui.js';

class El {
  constructor(tag) { this.tagName = tag; this.children = []; this._class = new Set(); this.style = { setProperty() {} }; this.hidden = false; this._html = ''; this.textContent = ''; this.value = ''; }
  appendChild(c) { this.children.push(c); return c; }
  append(...cs) { for (const c of cs) this.children.push(c); }
  set className(v) { this._class = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._class].join(' '); }
  set innerHTML(v) { this._html = v; this.textContent = v; if (v === '') this.children = []; }
  get innerHTML() { return this._html; }
  get firstChild() { return this.children[0] ?? null; }
  get classList() { const s = this._class; return { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c), toggle: (c, on) => { const v = on ?? !s.has(c); v ? s.add(c) : s.delete(c); return v; } }; }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  addEventListener() {}
  get offsetWidth() { return 100; }
  setAttribute() {}
}

const overlay = new El('div');
globalThis.document = { getElementById: () => overlay, createElement: (t) => new El(t) };
globalThis.requestAnimationFrame = (fn) => fn();

const find = (pred, node = overlay) => {
  if (pred(node)) return node;
  for (const c of node.children) { const hit = find(pred, c); if (hit) return hit; }
  return null;
};
const byClass = (name) => find((n) => n.classList.contains(name));
const storyCard = () => find((n) => n.classList.contains('card') && n.children.some((c) => c.classList.contains('card-glyph')));

const make = (overrides = {}) => (overlay.children = [], overlay._class = new Set(), createUI({
  chapter: { id: 'spring', title: 'T', subtitle: 'S' }, chapters: [], settings: { helper: 1, volume: 0.5, muted: false, narration: true, shadows: true, learning: true }, ...overrides,
}));

test('a big story card shows the glyph and the accent colour', () => {
  const ui = make();
  ui.showCard('The flowers are shy.', 'Fly!', { glyph: '🌼', colour: 0xff8a3d, big: true });
  const card = storyCard();
  const glyph = byClass('card-glyph');
  assert.equal(card.hidden, false);
  assert.equal(card.classList.contains('big-story'), true);
  assert.equal(glyph.textContent, '🌼');
  assert.equal(glyph.hidden, false);
  assert.equal(find((n) => n.classList.contains('card-firefly')).hidden, false, 'the firefly should ride on the story card');
  ui.hideCard();
  assert.equal(card.hidden, true);
});

test('a plain card has no glyph and no big-story styling', () => {
  const ui = make();
  ui.showCard('Plain.', 'Next');
  assert.equal(byClass('card-glyph').hidden, true);
  assert.equal(storyCard().classList.contains('big-story'), false);
  assert.equal(find((n) => n.classList.contains('card-firefly')).hidden, true, 'a plain card has no firefly');
});

test('the story caption shows and hides', () => {
  const ui = make();
  ui.showStory('This is Butter.');
  const bar = byClass('storybar');
  assert.equal(bar.hidden, false);
  assert.equal(bar.children[0].textContent, 'This is Butter.');
  ui.hideStory();
  assert.equal(bar.hidden, true);
});

test('the pause menu has a replay-story button that calls back', () => {
  let calls = 0;
  const ui = make({ onReplayStory: () => calls++ });
  const btn = find((n) => n.tagName === 'button' && n.textContent === '▶ Watch story again');
  assert.ok(btn, 'no replay button');
  btn.onclick();
  assert.equal(calls, 1);
});
