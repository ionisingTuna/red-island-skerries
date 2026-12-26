import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARRIVAL_DISTANCE_M,
  formatCardinalBearing,
  nextWaypointTarget,
  waypointBearing,
  waypointDirectionText,
} from './waypoint-hud.js';

const approx = (actual, expected, tol = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${actual} ≈ ${expected} (±${tol})`);

test('waypointBearing returns null when missing endpoints', () => {
  assert.equal(waypointBearing(null, { x: 0, z: 0 }, 0), null);
  assert.equal(waypointBearing({ x: 0, z: 0 }, null, 0), null);
});

test('waypointBearing aligns arrow straight ahead, right, left, and behind', () => {
  const origin = { x: 0, z: 0 };

  // Target due north (-Z), camera facing north (yaw = 0)
  const north = waypointBearing(origin, { x: 0, z: -50 }, 0);
  approx(north.distance, 50);
  assert.equal(north.arrived, false);
  assert.equal(north.label, '50 m');
  approx(north.worldBearingDeg, 0);
  assert.equal(north.cardinal, 'N');
  approx(north.arrowDeg, 0);

  // Target due east (+X), camera facing north (yaw = 0) -> arrow points right (+90)
  const east = waypointBearing(origin, { x: 40, z: 0 }, 0);
  approx(east.worldBearingDeg, 90);
  assert.equal(east.cardinal, 'E');
  approx(east.arrowDeg, 90);

  // Target due west (-X), camera facing north (yaw = 0) -> arrow points left (-90)
  const west = waypointBearing(origin, { x: -30, z: 0 }, 0);
  approx(west.worldBearingDeg, 270);
  assert.equal(west.cardinal, 'W');
  approx(west.arrowDeg, -90);

  // Target due south (+Z), camera facing north (yaw = 0) -> arrow points behind (~±180)
  const south = waypointBearing(origin, { x: 0, z: 25 }, 0);
  approx(south.worldBearingDeg, 180);
  assert.equal(south.cardinal, 'S');
  approx(Math.abs(south.arrowDeg), 180);

  // Same due-east target, camera turned to face east (yaw = +PI/2) -> straight ahead (0)
  const eastAligned = waypointBearing(origin, { x: 40, z: 0 }, Math.PI / 2);
  approx(eastAligned.arrowDeg, 0);
});

test('waypointBearing reports Here inside arrival radius and zeros arrow', () => {
  const near = waypointBearing({ x: 10, z: 20 }, { x: 10 + (ARRIVAL_DISTANCE_M - 1), z: 20 }, 1.2);
  assert.equal(near.arrived, true);
  assert.equal(near.label, 'Here');
  assert.equal(near.arrowDeg, 0);
});

test('formatCardinalBearing handles wraparound around 360', () => {
  assert.equal(formatCardinalBearing(-10), 'N');
  assert.equal(formatCardinalBearing(350), 'N');
  assert.equal(formatCardinalBearing(45), 'NE');
  assert.equal(formatCardinalBearing(135), 'SE');
  assert.equal(formatCardinalBearing(225), 'SW');
  assert.equal(formatCardinalBearing(315), 'NW');
});

test('nextWaypointTarget toggles off same id and clears on null', () => {
  const pier = { id: 'harbour', name: 'Harbour' };
  const tower = { id: 'tower', name: 'Martello Tower' };
  assert.deepEqual(nextWaypointTarget(null, pier), pier);
  assert.equal(nextWaypointTarget(pier, pier), null);
  assert.deepEqual(nextWaypointTarget(pier, tower), tower);
  assert.equal(nextWaypointTarget(tower, null), null);
});


test('screen-reader directions use full cardinal names and say no direction after arrival', () => {
  const from = { x: 0, z: 0 };
  assert.equal(waypointDirectionText(waypointBearing(from, { x: -50, z: 50 })), 'Direction: Southwest');
  assert.equal(waypointDirectionText(waypointBearing(from, { x: 0, z: -50 }, Math.PI)), 'Direction: North');
  assert.equal(waypointDirectionText(waypointBearing(from, { x: 0, z: 1 })), '');
  assert.equal(waypointDirectionText({ cardinal: 'N' }, key => ({ Direction: 'Treo', North: 'Tuaisceart' })[key]), 'Treo: Tuaisceart');
});
