import assert from 'node:assert/strict';
import test from 'node:test';
import { planProbeClimb } from './parkour-probe.js';

const flat = (h) => (x, z, minY) => (h > minY ? h : null);

test('a climb over a wall the tables never flagged is planned from its measured top', () => {
  // Wall across x = 1, ground at 2, top measured at 3.4.
  const blocks = (x) => x > .9 && x < 1.5;
  const passable = () => true;
  const top = (x, z, minY) => flat(x > .9 && x < 1.5 ? 3.4 : 2)(x, z, minY);
  const plan = planProbeClimb(0, 0, Math.PI / 2, 2, { top, blocks, passable });
  assert.ok(plan, 'expected a climb over the wall');
  assert.equal(plan.kind, 'mantle');
  assert.ok(plan.x > 1.5, 'lands past the wall');
  assert.equal(plan.top, 3.4);
  assert.ok(plan.y > 1.9 && plan.y < 2.1, 'lands back on ground level');
});

test('too high, too low, blocked landing and no surface all refuse', () => {
  const blocks = (x) => x > .9 && x < 1.5;
  const high = (x, z, minY) => flat(x > .9 && x < 1.5 ? 6 : 2)(x, z, minY);
  assert.equal(planProbeClimb(0, 0, Math.PI / 2, 2, { top: high, blocks, passable: () => true }), null);
  const low = (x, z, minY) => flat(x > .9 && x < 1.5 ? 2.4 : 2)(x, z, minY);
  assert.equal(planProbeClimb(0, 0, Math.PI / 2, 2, { top: low, blocks, passable: () => true }), null);
  const ok = (x, z, minY) => flat(x > .9 && x < 1.5 ? 3.4 : 2)(x, z, minY);
  assert.equal(planProbeClimb(0, 0, Math.PI / 2, 2, { top: ok, blocks, passable: () => false }), null);
  assert.equal(planProbeClimb(0, 0, Math.PI / 2, 2, { top: () => null, blocks, passable: () => true }), null);
});

test('a clear path plans nothing', () => {
  assert.equal(planProbeClimb(0, 0, Math.PI / 2, 2, { top: flat(3), blocks: () => false, passable: () => true }), null);
});
