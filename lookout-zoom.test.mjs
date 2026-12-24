import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FOV, createLookoutZoomState } from './lookout-zoom.js';

test('lookout zoom toggles, cycles levels, cancels when blocked, and snaps under reduced motion', () => {
  const zoom = createLookoutZoomState();
  assert.equal(zoom.active, false);
  assert.equal(zoom.fov, DEFAULT_FOV);

  assert.equal(zoom.toggle(), true);
  assert.equal(zoom.targetFov, 32);

  const mid = zoom.step(0.08, { reduced: false });
  assert.ok(mid < DEFAULT_FOV && mid > 32);

  assert.equal(zoom.cycle(), 20);
  const snapped = zoom.step(0.016, { reduced: true });
  assert.equal(snapped, 20);

  zoom.step(0.016, { blocked: true, reduced: true });
  assert.equal(zoom.active, false);
  assert.equal(zoom.fov, DEFAULT_FOV);
});
