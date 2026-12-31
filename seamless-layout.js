import { BOUNDS } from './geography.js';
import { inLink, linkLength, linkNearest, linkRoute } from './link-layout.js';
import { inManowar, manowarJunction, manowarMarker } from './manowar-layout.js';
import { dublinBounds } from './dublin-layout.js';

// The coast, Strand Street, link road and Courtlough are one walkable
// union. Visibility therefore uses broad overlapping ranges instead of
// hard region switches: a neighbouring area is built and shown well
// before the walker reaches the seam, and stays visible while it is
// still a plausible landmark behind them.
export function coastDistance(x, z) {
  const dx = Math.max(BOUNDS.x0 - x, 0, x - BOUNDS.x1);
  const dz = Math.max(BOUNDS.z0 - z, 0, z - BOUNDS.z1);
  return Math.hypot(dx, dz);
}

export function areaVisibility(x, z) {
  const link = linkNearest(x, z);
  const pubDistance = Math.hypot(x - manowarMarker.x, z - manowarMarker.z);
  // Dublin is its own region, reached by travel rather than on foot, so it is
  // only built and shown while the walker is inside it.
  const ddx = Math.max(dublinBounds.x0 - x, 0, x - dublinBounds.x1);
  const ddz = Math.max(dublinBounds.z0 - z, 0, z - dublinBounds.z1);
  const dublinDistance = Math.hypot(ddx, ddz);
  return {
    dublin: dublinDistance <= 40,
    buildDublin: dublinDistance <= 220,
    dublinDistance,
    coast: coastDistance(x, z) <= 300,
    link: link.distance <= 310,
    pub: (inManowar(x, z) && coastDistance(x, z) > 60) || pubDistance <= 460,
    buildLink: link.distance <= 430 || z > 240,
    buildPub: (inManowar(x, z) && coastDistance(x, z) > 60) || pubDistance <= 630 || z > 400,
    linkDistance: link.distance,
    linkAlong: link.along,
    pubDistance,
  };
}

const linkStart = { x: linkRoute[0][0], z: linkRoute[0][1] };
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function routeSide(point) {
  // The Courtlough data rectangle now reaches the strand, so the inland test
  // alone would claim coastal waypoints. Order the tests by how close each
  // area is to the point: the link corridor, then the coastal map, then the
  // inland map.
  if (inLink(point.x, point.z)) return 'link';
  const { x, z } = point;
  if (x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1) return 'coast';
  if (inManowar(x, z) || (z > 760 && x < -430)) return 'manowar';
  return 'coast';
}

// Waypoint distance follows the walkable route between areas instead of
// a straight line through fields, buildings or the sea. Within one area
// it stays the familiar straight-line distance.
export function routeDistance(from, to) {
  const a = routeSide(from), b = routeSide(to);
  if (a === b) return distance(from, to);
  const fromAlong = linkNearest(from.x, from.z).along;
  const toAlong = linkNearest(to.x, to.z).along;
  if (a === 'coast' && b === 'link') return distance(from, linkStart) + toAlong;
  if (a === 'link' && b === 'coast') return fromAlong + distance(linkStart, to);
  if (a === 'coast' && b === 'manowar') return distance(from, linkStart) + linkLength + distance(manowarJunction, to);
  if (a === 'manowar' && b === 'coast') return distance(from, manowarJunction) + linkLength + distance(linkStart, to);
  if (a === 'link' && b === 'manowar') return Math.max(0, linkLength - fromAlong) + distance(manowarJunction, to);
  if (a === 'manowar' && b === 'link') return distance(from, manowarJunction) + Math.max(0, linkLength - toAlong);
  return distance(from, to);
}

export function targetBearing(from, to, yaw) {
  const bearing = Math.atan2(to.x - from.x, -(to.z - from.z));
  return Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw));
}
