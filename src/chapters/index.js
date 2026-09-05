import { spring } from './spring.js';
import { autumn } from './autumn.js';
import { winter } from './winter.js';
export const CHAPTERS = [spring, autumn, winter];
export function getChapter(id) { return CHAPTERS.find(c => c.id === id) ?? spring; }
