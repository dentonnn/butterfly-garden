#!/usr/bin/env node
// Records every narration line with macOS `say` into voice/<id>.m4a.
// Usage: node tools/build-voice.mjs [--voice "Ava (Premium)"] [--list] [--force]
// Re-records only lines whose text (or the voice) changed since the last run.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LINES } from '../src/narration.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'voice');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const PREFERRED = ['Matilda (Enhanced)', 'Ava (Premium)', 'Zoe (Premium)', 'Samantha (Enhanced)', 'Serena (Premium)', 'Karen (Premium)', 'Samantha'];

function installedVoices() {
  const out = execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map(l => { const m = /^(.+?)\s{2,}([a-z]{2}_[A-Z]{2})/.exec(l); return m ? { name: m[1].trim(), lang: m[2] } : null; }).filter(Boolean);
}
const voices = installedVoices();
if (flag('--list')) {
  for (const v of voices.filter(v => v.lang.startsWith('en'))) console.log(`${/premium|enhanced/i.test(v.name) ? '★ ' : '  '}${v.name}  (${v.lang})`);
  console.log('\n★ = natural-sounding. Download more in System Settings › Accessibility › Spoken Content › System Voice › Manage Voices.');
  process.exit(0);
}
const wanted = opt('--voice');
const voice = wanted ?? PREFERRED.find(n => voices.some(v => v.name === n)) ?? 'Samantha';
if (wanted && !voices.some(v => v.name === wanted)) { console.error(`Voice "${wanted}" is not installed. Try --list.`); process.exit(1); }

mkdirSync(outDir, { recursive: true });
const manifestPath = join(outDir, 'manifest.json');
const prev = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { voice: null, lines: {} };
const sha = (t) => createHash('sha1').update(t).digest('hex');
let recorded = 0, kept = 0;
const manifest = { voice, rate: 165, lines: {} };
for (const { id, text } of LINES) {
  const file = join(outDir, `${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`);
  const h = sha(text);
  manifest.lines[id] = h;
  if (!flag('--force') && prev.voice === voice && prev.lines[id] === h && existsSync(file)) { kept++; continue; }
  const aiff = file.replace(/\.m4a$/, '.aiff');
  execFileSync('say', ['-v', voice, '-r', '165', '-o', aiff, text]);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', aiff, file]);
  unlinkSync(aiff);
  recorded++;
}
// remove clips that no line uses any more (old ids, old voices)
const keep = new Set(LINES.map(({ id }) => `${id.replace(/[^a-z0-9_-]/gi, '_')}.m4a`));
let removed = 0;
for (const f of readdirSync(outDir)) if ((f.endsWith('.m4a') || f.endsWith('.aiff')) && !keep.has(f)) { unlinkSync(join(outDir, f)); removed++; }
if (removed) console.log(`removed ${removed} orphaned clip(s)`);
writeFileSync(join(outDir, 'lines.json'), JSON.stringify(Object.fromEntries(LINES.map(l => [l.id, l.text])), null, 2));
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`voice: ${voice} · recorded ${recorded} · unchanged ${kept} · total ${LINES.length} → ${outDir}`);
if (!/premium|enhanced/i.test(voice)) console.log('Tip: install a Premium voice (Ava, Zoe, Samantha Enhanced) and re-run for a much more natural narrator.');
