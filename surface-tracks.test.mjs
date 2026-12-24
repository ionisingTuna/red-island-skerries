import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurfaceTracksPool } from './surface-tracks.js';

test('surface tracks only stamp on sand or wet wheel surfaces and expire cleanly', () => {
  const pool = createSurfaceTracksPool({ maxTracks: 12 });

  assert.equal(pool.recordStep(0, 1, 0, 0, { kind: 'foot', surface: 'grass' }), false);
  assert.equal(pool.recordStep(0, 1, 0, 0, { kind: 'foot', surface: 'sand' }), true);
  // Too close: skipped
  assert.equal(pool.recordStep(0.2, 1, 0, 0, { kind: 'foot', surface: 'sand' }), false);
  // Sufficient spacing: stamped
  assert.equal(pool.recordStep(1.0, 1, 0, 0, { kind: 'foot', surface: 'sand' }), true);
  // Wet skateboard tracks allowed on concrete
  assert.equal(pool.recordStep(2.0, 1, 0, 0, { kind: 'wheel', surface: 'concrete', wet: true }), true);
  assert.equal(pool.countActive(), 3);

  for (let i = 0; i < 40; i++) pool.step(0.25);
  assert.equal(pool.countActive(), 0);
});
