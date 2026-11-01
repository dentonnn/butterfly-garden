import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraView, boomFactor, modeFloor, shouldRelease } from '../src/camera.js';

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);
const LEGACY = { normal: { dist: 6, height: 2.6, look: 3 }, hidden: { dist: 3, height: 1.2, look: 3 }, chase: { dist: 8, height: 3.5, look: 3 } };

test('a chapter with no camera overrides keeps the legacy targets in every mode', () => {
  for (const mode of ['normal', 'hidden', 'chase']) {
    const v = cameraView({}, mode);
    near(v.dist, LEGACY[mode].dist, `${mode} dist`);
    near(v.height, LEGACY[mode].height, `${mode} height`);
    near(v.look, LEGACY[mode].look, `${mode} look`);
  }
});

test('no arguments means the normal default view', () => {
  const v = cameraView();
  assert.deepEqual(v, { dist: 6, height: 2.6, look: 3 });
});

test('the bush keeps its own normal view and scales the other modes from it', () => {
  const bush = { dist: 5.2, height: 2.2, look: 2.6 };
  assert.deepEqual(cameraView(bush, 'normal'), { dist: 5.2, height: 2.2, look: 2.6 });
  near(cameraView(bush, 'hidden').dist, 5.2 * 0.5, 'hidden dist');
  near(cameraView(bush, 'hidden').height, 2.2 * (1.2 / 2.6), 'hidden height');
  near(cameraView(bush, 'hidden').look, 2.6, 'hidden look');
  near(cameraView(bush, 'chase').dist, 5.2 * (8 / 6), 'chase dist');
  near(cameraView(bush, 'chase').height, 2.2 * (3.5 / 2.6), 'chase height');
  near(cameraView(bush, 'chase').look, 2.6, 'chase look');
});

test('partial overrides fall back to the legacy base for missing fields', () => {
  assert.deepEqual(cameraView({ dist: 7 }, 'normal'), { dist: 7, height: 2.6, look: 3 });
  near(cameraView({ dist: 7 }, 'chase').dist, 7 * (8 / 6), 'chase dist');
  near(cameraView({ height: 3.9 }, 'hidden').height, 3.9 * (1.2 / 2.6), 'hidden height');
  near(cameraView({ height: 3.9 }, 'hidden').dist, 3, 'hidden dist stays legacy');
  assert.equal(cameraView({}, 'nonsense').dist, 6, 'an unknown mode behaves like normal');
});

test('an unobstructed view keeps the full boom', () => {
  assert.equal(boomFactor(6, Infinity), 1);
  assert.equal(boomFactor(6, 10), 1, 'a hit beyond the desired distance does not shorten');
});

test('a blocker shortens the boom to just in front of it', () => {
  near(boomFactor(6, 4), (4 - 0.6) / 6, 'factor for a 4 m hit at 6 m desired');
  near(boomFactor(8, 5), (5 - 0.6) / 8, 'factor for a 5 m hit at 8 m desired');
});

test('the boom never comes closer than the floor', () => {
  near(boomFactor(6, 1), 2.8 / 6, 'floor at 2.8 m');
  near(boomFactor(6, 0.2), 2.8 / 6, 'a hit inside the floor still clamps');
});

test('a mode floor wins over a closer geometric clamp', () => {
  near(boomFactor(8, 2, { minFactor: 0.75 }), 0.75, 'chase mode keeps three quarters');
  assert.equal(boomFactor(6, 4, { margin: 0 }), 4 / 6);
});

test('mode floors: normal and hidden keep 2.8 m, chase may come to three quarters', () => {
  assert.equal(modeFloor('normal', 6), 2.8);
  assert.equal(modeFloor('hidden', 3), 2.8);
  near(modeFloor('chase', 8), 6, 'chase floor');
  near(modeFloor('chase', 5.2 * (8 / 6)), 0.75 * 5.2 * (8 / 6), 'bush chase floor');
});

test('relaxing the boom needs a real gain before the latch opens', () => {
  assert.equal(shouldRelease(0.5, 0.6, 6), false, '60 cm of gain is not enough');
  assert.equal(shouldRelease(0.5, 0.75, 6), true, '1.5 m of gain opens the latch');
  assert.equal(shouldRelease(0.5, 0.5, 6), false, 'no change holds');
  assert.equal(shouldRelease(0.5, 0.4, 6), false, 'a closer view never releases');
  assert.equal(shouldRelease(0.5, 1, 3), true, 'a fully clear view releases when the gain is real');
  assert.equal(shouldRelease(0.5, 1, 2), false, 'even a full release holds without enough gain');
});
