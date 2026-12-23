import assert from 'node:assert/strict';
import test from 'node:test';
import { parcelStyle, puddleOpacity, meadowCandidate, seeded } from './ground-detail.js';

test('field parcels cycle through distinct uses deterministically', () => {
  const styles = new Set(Array.from({ length: 24 }, (_, i) => parcelStyle(i * 37 + 5)));
  assert.deepEqual([...styles].sort(), ['crop', 'pasture', 'plough', 'rough']);
  assert.equal(parcelStyle(123456), parcelStyle(123456));
  assert.equal(parcelStyle(-7), parcelStyle(7));
});

test('puddles only appear in wet weather and deepen with wetness', () => {
  assert.equal(puddleOpacity(0), 0);
  assert.equal(puddleOpacity(.03), 0);
  assert.ok(puddleOpacity(.82) > puddleOpacity(.3));
  assert.ok(puddleOpacity(2) <= .66);
});

test('meadow detail stays on inland grass, off hard surfaces', () => {
  assert.equal(meadowCandidate(0, -100, 20, false), true);
  assert.equal(meadowCandidate(0, -100, 4, false), false);
  assert.equal(meadowCandidate(0, -100, 20, true), false);
  assert.equal(meadowCandidate(400, -100, 20, false), false);
});

test('seeded layout is stable across runs', () => {
  const a = seeded(42), b = seeded(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});
