import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINES } from '../src/narration.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const voiceDir = join(root, 'voice');
const lines = JSON.parse(readFileSync(join(voiceDir, 'lines.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(voiceDir, 'manifest.json'), 'utf8'));
const fileOf = (id) => join(voiceDir, `${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`);
const sha = (t) => createHash('sha1').update(t).digest('hex');

test('voice/lines.json is the live catalogue, not a stale export', () => {
  assert.deepEqual(lines, Object.fromEntries(LINES.map(({ id, text }) => [id, text])), 'run: node tools/export-lines.mjs');
});

test('every catalogue line has a clip recorded from its current text', () => {
  const missing = [], stale = [];
  for (const [id, text] of Object.entries(lines)) {
    if (!existsSync(fileOf(id))) missing.push(id);
    else if (manifest.lines?.[id] !== sha(text)) stale.push(id);
  }
  assert.deepEqual(missing, [], 'lines with no clip');
  assert.deepEqual(stale, [], 'lines whose clip no longer matches the catalogue');
});

test('the manifest names the voice and the catalogue size', () => {
  assert.ok(manifest.voice, 'manifest.voice is empty');
  assert.equal(Object.keys(lines).length, 167);
  assert.equal(Object.keys(manifest.lines ?? {}).length, 167);
});

test('no orphan clips are left behind', () => {
  const keep = new Set(Object.keys(lines).map((id) => `${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`));
  const orphans = readdirSync(voiceDir).filter((f) => f.endsWith('.m4a') && !keep.has(f));
  assert.deepEqual(orphans, []);
});
