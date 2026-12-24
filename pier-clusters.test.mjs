import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePierClusterTransforms } from './pier-clusters.js';

test('generatePierClusterTransforms is deterministic and respects walkway clearance', () => {
  const anchors = [
    { x: 0, y: 1.5, z: 0, yaw: 0 },
    { x: 0, y: 1.5, z: -20, yaw: 0 },
  ];
  const a = generatePierClusterTransforms(anchors, { clearanceM: 2.2, seed: 42 });
  const b = generatePierClusterTransforms(anchors, { clearanceM: 2.2, seed: 42 });
  assert.deepEqual(a, b);
  assert.ok(a.length >= 2);
  for (const item of a) {
    assert.ok(Math.abs(item.x) >= 2.2, `expected |x| >= 2.2, got ${item.x}`);
  }
});

test('verified outer pier anchors produce non-zero bollards clear of KayKit harbour props', async () => {
  const fs = await import('node:fs');
  const { pierSurface } = await import('./harbour.js');
  const { HARBOUR_PROP_PLACEMENTS } = await import('./harbour-props-layout.js');
  const data = JSON.parse(fs.readFileSync(new URL('./osm-red-island.json', import.meta.url), 'utf8'));
  const pier = pierSurface(data);
  const anchors = [
    { x: -288, y: 0, z: -176, yaw: 0.15 },
    { x: -300, y: 0, z: -172, yaw: 0.25 },
    { x: -304, y: 0, z: -156, yaw: 0.4 },
    { x: -312, y: 0, z: -160, yaw: 0.35 },
    { x: -316, y: 0, z: -152, yaw: 0.5 },
  ];
  const clusters = generatePierClusterTransforms(anchors, { kinds: ['bollard'], clearanceM: 2.2, seed: 19 });
  const valid = clusters.filter(c => Number.isFinite(pier.height(c.x, c.z)));
  assert.ok(valid.length >= 5, `expected >=5 bollards on pier surface, got ${valid.length}`);
  for (const c of valid) {
    const minDist = Math.min(...HARBOUR_PROP_PLACEMENTS.map(p => Math.hypot(p.x - c.x, p.z - c.z)));
    assert.ok(minDist >= 8, `bollard (${c.x},${c.z}) too close to KayKit prop (${minDist.toFixed(1)}m)`);
  }
});
