import { spring } from './spring.js';
import { autumn } from './autumn.js';
import { winter } from './winter.js';
import { bush } from './bush.js';
export const CHAPTERS = [spring, autumn, winter, bush];
export function getChapter(id) { return CHAPTERS.find(c => c.id === id) ?? spring; }
export function nextChapterId(id) { const i = CHAPTERS.findIndex(c => c.id === id); return CHAPTERS[(i + 1) % CHAPTERS.length].id; }
const BUSH_NEEDS = ['spring', 'autumn', 'winter'];
export function isChapterUnlocked(id, done = {}) { return id !== 'bush' || BUSH_NEEDS.every(k => !!done[k]); }
