import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/chapters/index.js';
import { PALETTES, paletteFor } from '../src/palette.js';
const KEYS = ['sun', 'ground', 'groundDark', 'grassTip', 'grassBase', 'trunk', 'haze', 'water', 'waterLight', 'hemiSky', 'hemiGround', 'cloud'];
const is24 = (c) => Number.isInteger(c) && c >= 0 && c <= 0xffffff;
test('every chapter has a complete palette of 24-bit colours', () => {
  for (const ch of CHAPTERS) {
    const p = paletteFor(ch); assert.equal(p, PALETTES[ch.id]);
    for (const k of KEYS) assert.ok(is24(p[k]), `${ch.id}.${k}`);
    assert.ok(is24(p.sky.zenith) && is24(p.sky.horizon)); assert.equal(p.canopy.length, 2); p.canopy.forEach(c => assert.ok(is24(c)));
  }
  assert.equal(paletteFor({ id: 'nope' }), PALETTES.spring);
});
