import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, isChapterUnlocked, nextChapterId } from '../src/chapters/index.js';

test('bush stays locked until all three seasons are done', () => {
  assert.equal(isChapterUnlocked('spring', {}), true);
  assert.equal(isChapterUnlocked('winter', {}), true);
  assert.equal(isChapterUnlocked('bush', {}), false);
  assert.equal(isChapterUnlocked('bush', { spring: true, autumn: true }), false);
  assert.equal(isChapterUnlocked('bush', { spring: true, autumn: true, winter: true }), true);
  assert.equal(isChapterUnlocked('bush', { spring: true, autumn: true, winter: true, bush: true }), true);
  for (const ch of CHAPTERS) assert.equal(typeof isChapterUnlocked(ch.id, {}), 'boolean');
});

test('the chapter order cycles ending with the bush, then spring', () => {
  assert.equal(nextChapterId('spring'), 'autumn');
  assert.equal(nextChapterId('autumn'), 'winter');
  assert.equal(nextChapterId('winter'), 'bush');
  assert.equal(nextChapterId('bush'), 'spring');
  assert.equal(nextChapterId('nope'), 'spring');
});
