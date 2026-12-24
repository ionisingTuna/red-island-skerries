import test from 'node:test';
import assert from 'node:assert/strict';
import { ROCKABILL_PERIOD_SEC, rockabillBeaconState } from './rockabill-beacon.js';

test('rockabillBeaconState is hidden in clear daylight, flashes at night, steady under reduced motion', () => {
  assert.equal(rockabillBeaconState(0.45, { night: 0, overcast: 0 }).visible, false);

  const peak = rockabillBeaconState(0.45, { night: 1, overcast: 0 });
  const quiet = rockabillBeaconState(7.0, { night: 1, overcast: 0 });
  assert.ok(peak.intensity > 0.9);
  assert.ok(quiet.intensity < 0.2);

  // Period wraps seamlessly
  const wrapped = rockabillBeaconState(0.45 + ROCKABILL_PERIOD_SEC, { night: 1, overcast: 0 });
  assert.ok(Math.abs(wrapped.intensity - peak.intensity) < 1e-6);

  // Reduced motion stays steady
  const r1 = rockabillBeaconState(0.45, { night: 1, reduced: true });
  const r2 = rockabillBeaconState(7.0, { night: 1, reduced: true });
  assert.equal(r1.intensity, r2.intensity);
});
