import test from 'node:test';
import assert from 'node:assert/strict';
import { createLandmarkBannerTracker } from './landmark-banner.js';

test('landmark banner triggers once per cooldown, auto-expires, and dismisses cleanly', () => {
  const tracker = createLandmarkBannerTracker({
    zones: [{ id: 'tower', title: 'Martello Tower', subtitle: 'Red Island headland', x: 10, z: -20, radius: 15 }],
    cooldownSec: 60,
    displaySec: 3.0,
  });

  assert.equal(tracker.update(50, 50, 0), null);
  const entered = tracker.update(12, -18, 1.0);
  assert.equal(entered?.id, 'tower');

  // Auto-expires after displaySec
  assert.equal(tracker.update(12, -18, 4.5), null);
  // Cooldown prevents immediate re-trigger
  assert.equal(tracker.update(12, -18, 10.0), null);
  // Re-triggers after cooldown
  assert.equal(tracker.update(12, -18, 70.0)?.id, 'tower');
  tracker.dismiss();
  assert.equal(tracker.current, null);
});
