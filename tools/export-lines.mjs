#!/usr/bin/env node
// Writes voice/lines.json from the narration catalogue. The Kokoro builder reads it.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LINES } from '../src/narration.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
writeFileSync(join(root, 'voice/lines.json'), JSON.stringify(Object.fromEntries(LINES.map(({ id, text }) => [id, text])), null, 2));
console.log(`${LINES.length} lines → voice/lines.json`);
