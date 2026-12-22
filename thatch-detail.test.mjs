import test from 'node:test';
import assert from 'node:assert/strict';
import { thatchEaveTufts } from './thatch-detail.js';
test('thatched eaves are deterministic, bounded and vary naturally', () => {
  const a = thatchEaveTufts();
  assert.deepEqual(a, thatchEaveTufts());
  assert.equal(a.length, 108);
  assert.ok(a.every(t => t.x >= -19.12 && t.x <= 2.42 && t.width >= .12 && t.width < .28 && t.drop >= .055 && t.drop < .16 && t.z >= .25 && t.z < .275));
  assert.ok(new Set(a.map(t => t.drop)).size > 80);
});
