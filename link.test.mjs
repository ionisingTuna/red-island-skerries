import assert from 'node:assert/strict';
import test from 'node:test';
import { linkRoute, linkLength, linkPoint, linkHeight, linkBlocked, linkSurface, inLink } from './link-layout.js';
import { manowarJunction, manowarMarker, inManowar } from './manowar-layout.js';

test('link road joins Strand Street to the Old Coach Road junction', () => {
  assert.ok(Math.hypot(linkRoute[0][0] + 250, linkRoute[0][1] - 467) < 1);
  const end = linkRoute[linkRoute.length - 1];
  assert.ok(Math.hypot(end[0] - manowarJunction.x, end[1] - manowarJunction.z) < 1.5);
  assert.ok(linkLength > 380 && linkLength < 460, `link length ${linkLength}`);
  assert.ok(inManowar(manowarMarker.x, manowarMarker.z));
});

test('link road centreline is continuous, passable and gently graded', () => {
  let previous = null;
  for (let along = 0; along <= linkLength; along += 2) {
    const p = linkPoint(along, 0);
    assert.ok(inLink(p.x, p.z), `in link at ${along}`);
    assert.equal(linkBlocked(p.x, p.z), false, `blocked at ${along}`);
    assert.equal(linkSurface(p.x, p.z), 'asphalt', `surface at ${along}`);
    const h = linkHeight(p.x, p.z);
    if (previous !== null) assert.ok(Math.abs(h - previous) < .12, `grade at ${along}`);
    previous = h;
  }
});

test('link cottages and hedgerows block, driveways stay open', () => {
  const cottage = linkPoint(52, -17);
  assert.equal(linkBlocked(cottage.x, cottage.z), true);
  const driveway = linkPoint(52, -6.4);
  assert.equal(linkBlocked(driveway.x, driveway.z), false);
  const hedge = linkPoint(90, 6.4);
  assert.equal(linkBlocked(hedge.x, hedge.z), true);
});
