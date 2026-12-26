import { angleDifference } from './geography.js';

export const ARRIVAL_DISTANCE_M = 8;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const CARDINAL_NAMES = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];

function normalizeDegrees(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Format a compass bearing in degrees (0 = North, 90 = East) into an 8-point cardinal.
 */
export function formatCardinalBearing(deg) {
  const idx = Math.round(normalizeDegrees(deg) / 45) % 8;
  return CARDINALS[idx];
}

/**
 * Compute distance, world compass bearing, and screen-relative arrow rotation
 * for the active waypoint in the Red Island frame (+X east, -Z north).
 *
 * `viewYaw` matches main.js camera yaw (0 = looking north / -Z, +PI/2 = east / +X).
 * Returns `arrowDeg` where 0° points straight ahead, +90° right, -90° left, 180° behind.
 */
export function waypointBearing(from, target, viewYaw = 0) {
  if (!from || !target) return null;
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const distance = Math.hypot(dx, dz);
  const arrived = distance < ARRIVAL_DISTANCE_M;
  const worldRad = Math.atan2(dx, -dz);
  const worldBearingDeg = normalizeDegrees((worldRad * 180) / Math.PI);
  const relativeRad = angleDifference(viewYaw, worldRad);
  const relativeDeg = (relativeRad * 180) / Math.PI;
  const arrowDeg = arrived ? 0 : relativeDeg;

  return {
    distance,
    arrived,
    label: arrived ? 'Here' : `${Math.round(distance)} m`,
    worldBearingDeg,
    cardinal: formatCardinalBearing(worldBearingDeg),
    relativeDeg,
    arrowDeg,
  };
}

// Expand the abbreviated arrow tooltip for people who cannot see the arrow.
export function waypointDirectionText(info,translate=text=>text) {
  if (!info || info.arrived) return '';
  const name = CARDINAL_NAMES[CARDINALS.indexOf(info.cardinal)];
  return name ? `${translate('Direction')}: ${translate(name)}` : '';
}

/**
 * Pure toggle helper for setting or clearing a waypoint from map buttons or quick-clear.
 */
export function nextWaypointTarget(current, candidate) {
  if (!candidate) return null;
  return current?.id === candidate.id ? null : candidate;
}
