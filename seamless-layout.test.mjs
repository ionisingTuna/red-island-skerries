import assert from 'node:assert/strict';
import test from 'node:test';
import { areaVisibility, routeDistance, targetBearing } from './seamless-layout.js';
import { inLink, linkBlocked, linkGateAlong, linkLandmarks, linkLength, linkPoint } from './link-layout.js';
import { manowarJunction, manowarMarker } from './manowar-layout.js';

test('neighbouring areas overlap instead of switching at a seam', () => {
  const strand = areaVisibility(-279.35, 326.45);
  assert.equal(strand.coast, true);
  assert.equal(strand.link, true);
  assert.equal(strand.buildLink, true);

  const gerrys = areaVisibility(-250, 466.5);
  assert.deepEqual([gerrys.coast, gerrys.link, gerrys.pub], [true, true, true]);

  const midLink = areaVisibility(-360, 672);
  assert.deepEqual([midLink.coast, midLink.link, midLink.pub], [true, true, true]);

  const pub = areaVisibility(manowarMarker.x, manowarMarker.z);
  assert.equal(pub.link, true);
  assert.equal(pub.pub, true);

  const harbour = areaVisibility(-200, -180.41);
  assert.equal(harbour.coast, true);
  assert.equal(harbour.buildLink, false);
  assert.equal(harbour.buildPub, false);
});

test('waypoint distance follows the walkable route between areas', () => {
  const harbour = { x: -200, z: -180.41 };
  const strand = { x: -279.35, z: 326.45 };
  assert.ok(Math.abs(routeDistance(harbour, strand) - Math.hypot(harbour.x - strand.x, harbour.z - strand.z)) < 1e-9);

  const toPub = routeDistance(strand, manowarMarker);
  // routeSide checks the link corridor and the coastal map before the inland
  // one, because the wider Courtlough extract now reaches the strand. The walk
  // still finishes 120 to 190 m past the end of the link road.
  assert.ok(toPub > linkLength + 120 && toPub < linkLength + 190, `strand to pub ${toPub}`);
  assert.ok(Math.abs(routeDistance(manowarMarker, strand) - toPub) < 1);

  // Halfway along the link road the remaining walk to the pub is the rest of
  // the link plus a short step off it. The exact step depends on the mapped
  // lanes, so allow up to 40 m rather than pinning one extract.
  const mid = linkPoint(224, 0);
  const midToPub = routeDistance(mid, manowarMarker);
  assert.ok(midToPub >= linkLength - 224 && midToPub <= linkLength - 224 + 40, `mid link to pub ${midToPub}`);
  assert.ok(Math.abs(routeDistance(manowarMarker, mid) - midToPub) < 1);
});

test('target bearing is relative to the camera heading', () => {
  assert.ok(Math.abs(targetBearing({ x: 0, z: 0 }, { x: 0, z: -10 }, 0)) < 1e-9);
  assert.ok(Math.abs(targetBearing({ x: 0, z: 0 }, { x: 10, z: 0 }, 0) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(Math.abs(targetBearing({ x: 0, z: 0 }, { x: 0, z: 10 }, 0)) - Math.PI) < 1e-9);
});

test('field gates and the sign waypoint are genuinely passable', () => {
  for (const along of linkGateAlong) {
    for (const side of [-6.4, 6.4]) {
      const gate = linkPoint(along, side);
      assert.equal(linkBlocked(gate.x, gate.z), false, `gate ${along} side ${side}`);
    }
    const hedge = linkPoint(along + 18, 6.4);
    assert.equal(linkBlocked(hedge.x, hedge.z), true, `hedge after gate ${along}`);
  }
  const sign = linkLandmarks.find(place => place.id === 'link-sign');
  assert.ok(inLink(sign.x, sign.z));
  assert.equal(linkBlocked(sign.x, sign.z), false);
});
