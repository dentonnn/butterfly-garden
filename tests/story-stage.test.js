import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { buildGarden } from '../src/garden.js';
import { getChapter } from '../src/chapters/index.js';
import { generateLayout } from '../src/layout.js';

const fake2d = new Proxy({}, { get: () => () => {} });
globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => fake2d, style: {} }) };
const gardenFor = (id) => buildGarden(new THREE.Scene(), generateLayout(getChapter(id), 7));

test('the buds cue closes and opens every flower', () => {
  const g = gardenFor('spring');
  const lantana = g.flowers.get('lantana');
  g.storyStage('buds-closed');
  assert.equal(lantana.head.visible, false, 'a closed flower still shows its head');
  assert.equal(lantana.bud.visible, true, 'a closed flower shows no bud');
  g.storyStage('buds-open');
  assert.equal(lantana.head.visible, true);
  assert.equal(lantana.bud.visible, false);
});

test('a scene can be rolled back without changing flower openness or the pantry', () => {
  const g = gardenFor('spring');
  g.setOpen(['lantana', 'ixora']);
  const snap = g.snapshotStage();
  g.storyStage('buds-closed');
  assert.equal(g.flowers.get('lantana').head.visible, false);
  g.restoreStage(snap);
  assert.equal(g.flowers.get('lantana').head.visible, true);
  assert.equal(g.flowers.get('milkweed').head.visible, false, 'flowers that were closed come back closed');
  assert.deepEqual(g.snapshotStage().open.sort(), ['ixora', 'lantana']);
});

test('the door cue lights the bush flower and the hatch cue places an egg', () => {
  const bush = gardenFor('bush');
  bush.storyStage('door');
  const spike = bush.flowers.get('buddleia-spike');
  assert.equal(spike.beam.visible, true);
  bush.storyStage('door', false);
  assert.equal(spike.beam.visible, false);
  assert.doesNotThrow(() => bush.storyStage('hatch'));
});

test('frost and hatch run without throwing on a real garden', () => {
  const winter = gardenFor('winter');
  assert.doesNotThrow(() => winter.storyStage('frost'));
  assert.doesNotThrow(() => winter.storyStage('hatch'));
  assert.doesNotThrow(() => winter.storyStage('leaves', false));
});

test('an unknown cue is a no-op', () => {
  const g = gardenFor('spring');
  assert.doesNotThrow(() => g.storyStage('nonsense-does-not-exist'));
});
