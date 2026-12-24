import test from 'node:test';
import assert from 'node:assert/strict';
import { createCameraFramingState } from './camera-framing.js';

test('camera framing swaps shoulders smoothly and snaps under reduced motion', () => {
  const cam = createCameraFramingState({ initialSide: 1, shoulderOffset: 0.5 });
  assert.equal(cam.side, 1);
  assert.equal(cam.offset, 0.5);

  assert.equal(cam.swapShoulder(), -1);
  const mid = cam.step(0.08, { reduced: false });
  assert.ok(mid < 0.5 && mid > -0.5);

  const snapped = cam.step(0.016, { reduced: true });
  assert.equal(snapped, -0.5);
});

test('camera framing pulls in cleanly before walls', () => {
  const cam = createCameraFramingState({ wallClearance: 0.35 });
  assert.equal(cam.clampDistance(4.5, Infinity), 4.5);
  assert.equal(cam.clampDistance(4.5, 2.2), 1.85);
  assert.equal(cam.clampDistance(4.5, 0.5, 0.65), 0.65);
});
