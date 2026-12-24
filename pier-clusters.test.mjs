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
