import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENCH_SPOTS,
  findNearestBench,
  createBenchRestState,
  createRainRipplesPool,
  OFFSHORE_VESSELS,
  offshoreVesselPose,
} from './coast-life.js';

test('findNearestBench returns closest bench within range and null outside', () => {
  const near = findNearestBench(-95, -183, { maxDist: 5 });
  assert.ok(near);
  assert.equal(near.id, 'harbour-view');
  assert.equal(findNearestBench(200, 200, { maxDist: 5 }), null);
});

test('createBenchRestState toggles sit/stand cleanly', () => {
  const rest = createBenchRestState();
  assert.equal(rest.active, false);
  assert.equal(rest.toggle(null), false);
  assert.equal(rest.toggle(BENCH_SPOTS[0]), true);
  assert.equal(rest.active, true);
  assert.equal(rest.bench.id, 'harbour-view');
  assert.equal(rest.toggle(BENCH_SPOTS[0]), false);
  assert.equal(rest.active, false);
});

test('createRainRipplesPool spawns expanding rings during rain and clears cleanly', () => {
  const pool = createRainRipplesPool({ maxRipples: 16 });
  assert.equal(pool.count(), 0);
  const n1 = pool.step(0.08, { raining: true, centerX: 0, centerZ: 0, surfaceY: () => 1.0 });
  assert.ok(n1 >= 1, 'should spawn ripples when raining');
  for (let i = 0; i < 20; i++) pool.step(0.1, { raining: false });
  assert.equal(pool.count(), 0, 'ripples should expire naturally when rain stops');
  pool.step(0.1, { raining: true, lite: true });
  pool.clear();
  assert.equal(pool.count(), 0);
});

test('offshoreVesselPose stays well offshore and respects reduced motion', () => {
  assert.equal(OFFSHORE_VESSELS.length, 3);
  for (const v of OFFSHORE_VESSELS) {
    const p0 = offshoreVesselPose(v, 0);
    const p1 = offshoreVesselPose(v, 10);
    const pRed = offshoreVesselPose(v, 10, { reduced: true });
    assert.ok(Math.hypot(p0.x, p0.z) > 180, `${v.id} must stay offshore`);
    assert.ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) > Math.hypot(pRed.x - p0.x, pRed.z - p0.z));
  }
});
