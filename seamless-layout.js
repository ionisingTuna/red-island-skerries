import { BOUNDS, smooth } from './geography.js';
import { inLink, linkLength, linkNearest, linkRoute } from './link-layout.js';
import { inManowar, manowarJunction, manowarMarker } from './manowar-layout.js';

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
  return {
    coast: coastDistance(x, z) <= 300,
    link: link.distance <= 310,
    pub: pubDistance <= 460,
    buildLink: link.distance <= 430 || z > 240,
    buildPub: pubDistance <= 630 || z > 400,
    linkDistance: link.distance,
    linkAlong: link.along,
    pubDistance,
  };
}

// Where the link fields overlap the mapped coast, fade the graded link
// height into the coastal terrain at the corridor edge. The road centre
// keeps the link height, so there is no terrain cliff or invisible step
// when leaving the road sideways near Strand Street.
export function linkCoastWeight(distance, along) {
  const edge = 1 - smooth(44, 92, distance);
  const fade = 1 - smooth(90, 170, along);
  return 1 - (1 - edge) * fade;
}

const linkStart = { x: linkRoute[0][0], z: linkRoute[0][1] };
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function routeSide(point) {
  if (inManowar(point.x, point.z) || (point.z > 760 && point.x < -430)) return 'manowar';
  if (inLink(point.x, point.z)) return 'link';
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
