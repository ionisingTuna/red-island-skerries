import test from 'node:test';
import assert from 'node:assert/strict';
import { seaMistParams } from './sea-mist.js';

test('seaMistParams peaks near water, fades with altitude, and stops drifting under reduced motion', () => {
  const low = seaMistParams({ cameraY: 2.5, mist: 0.8, overcast: 0.5, night: 0 });
  const high = seaMistParams({ cameraY: 60, mist: 0.8, overcast: 0.5, night: 0 });
  assert.equal(low.visible, true);
  assert.equal(high.visible, false);
  assert.equal(high.opacity, 0);

  const reduced = seaMistParams({ cameraY: 2.5, mist: 0.8, reduced: true });
  assert.equal(reduced.driftSpeed, 0);
  assert.ok(reduced.opacity < low.opacity);

  const night = seaMistParams({ cameraY: 2.5, mist: 0.5, night: 0.9 });
  assert.equal(night.color, 0x627386);
});
