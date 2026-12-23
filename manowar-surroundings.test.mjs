import test from 'node:test';
import assert from 'node:assert/strict';
import { SURROUNDINGS_POINTS } from './manowar-surroundings.js';
import { manowarBlocked, manowarSurface, manowarGarden, toManowar } from './manowar-layout.js';

test('Man O War surroundings sit off the road on passable ground', () => {
  const pts = [SURROUNDINGS_POINTS.fingerpost, SURROUNDINGS_POINTS.garden,
    ...SURROUNDINGS_POINTS.tables, SURROUNDINGS_POINTS.bikeRack, SURROUNDINGS_POINTS.laybyCar];
  for (const [x, z] of pts) {
    assert.equal(manowarBlocked(x, z), false, `${x},${z} blocked`);
    assert.notEqual(manowarSurface(x, z), 'asphalt', `${x},${z} on road`);
  }
  for (const [x, z] of SURROUNDINGS_POINTS.festoonPoles)
    assert.equal(manowarBlocked(x, z), false, `pole ${x},${z} blocked`);
});

test('pub garden waypoint stops on garden grass east of the pub', () => {
  const [x, z] = toManowar(manowarGarden.x, manowarGarden.z);
  assert.ok(x > 19 && Math.abs(z) < 20);
  assert.equal(manowarBlocked(x, z), false);
  assert.equal(manowarSurface(x, z), 'grass');
});
