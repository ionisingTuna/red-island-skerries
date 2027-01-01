import rawData from './dublin-data.json' with { type: 'json' };

/**
 * One OpenStreetMap feature: id, ring or line of local points, then the tag
 * values in source order (highway class, surface, name, ...).
 * @typedef {[id: number, points: number[][], ...tags: string[]]} DublinEntry
 */

/**
 * The baked Dublin / Skerries mapping data.
 * @typedef {{
 *   bounds: number[],
 *   paths: DublinEntry[],
 *   areas: DublinEntry[],
 *   buildings: DublinEntry[]
 * }} DublinData
 */

/** @type {DublinData} */
const data = /** @type {any} */ (rawData);
import { clamp, mix, pointInPolygon, segmentDistance } from './geography.js';

// Dublin city centre, around O'Connell Bridge. A separate map region from the
// Skerries coast, built the same way: an OSM extract plus the Copernicus
// GLO-30 tile, in Irish Transverse Mercator metres about a fixed centre.
export const dublinData = data;
export const dublinOffset = { x: -1580, z: 2880 }; // world placement of the region origin
const [x0, z0, x1, z1, step] = data.bounds;
const w = (x1 - x0) / step + 1, h = (z1 - z0) / step + 1;
export const dublinBounds = { x0: x0 + dublinOffset.x, x1: x1 + dublinOffset.x, z0: z0 + dublinOffset.z, z1: z1 + dublinOffset.z };
export const dublinMap = { x0: x0 - 120, x1: x1 + 120, z0: z0 - 120, z1: z1 + 120 };
export const toDublin = (x, z) => [x - dublinOffset.x, z - dublinOffset.z];
export const inDublin = (x, z, pad = 0) =>
  x >= x0 + dublinOffset.x + pad && x <= x1 + dublinOffset.x - pad && z >= z0 + dublinOffset.z + pad && z <= z1 + dublinOffset.z - pad;

// The Liffey splits the centre: everything north of the river is the northside.
export const dublinRiver = { z: 6 };

export function dublinHeight(x, z) {
  // The survey is a surface model, so in a dense city it reads roofs and the
  // river surface rather than the street. Hold the centre on a smooth profile
  // instead: quays about 4.4 m over the Liffey, rising gently away from it,
  // with the south-west shoulder up towards Christ Church.
  const dz = z - dublinRiver.z, near = Math.abs(dz);
  const rise = dz > 0 ? Math.min(8, near * 0.034) : Math.min(5, near * 0.019);
  const shoulder = dz > 0 ? Math.min(8, Math.max(0, -x - 140) * 0.016) : 0;
  const ground = 4.4 + rise + shoulder;
  // The channel is carved to a flat bed a few metres under the quay level.
  if (near > 18) return ground;
  const bed = riverLevel - 2.6;
  return near < 11 ? bed : mix(bed, ground, (near - 11) / 7);
}
export const riverLevel = 2.4;

const limits = (ps, pad = 0) => [Math.min(...ps.map(q => q[0])) - pad, Math.max(...ps.map(q => q[0])) + pad, Math.min(...ps.map(q => q[1])) - pad, Math.max(...ps.map(q => q[1])) + pad];
const inside = (b, x, z) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3];
const solids = data.buildings.map(([, ps]) => [limits(ps), ps]);

export function dublinBlocked(x, z) {
  for (const [b, ps] of solids) if (inside(b, x, z) && pointInPolygon(x, z, ps)) return true;
  return false;
}

const roadWidth = kind => (kind === 'motorway' || kind === 'trunk' || kind === 'primary' ? 9 : kind === 'secondary' ? 7.5 : kind === 'tertiary' ? 6.5 : kind === 'pedestrian' ? 7 : kind === 'footway' ? 2.2 : kind === 'service' ? 4 : 5.5);
const pathEdges = data.paths.map(([, ps, kind]) => [ps, roadWidth(kind) * 0.5, kind]);

export function dublinSurface(x, z) {
  if (Math.abs(z - dublinRiver.z) < 11) return 'water';
  for (const [ps, r, kind] of pathEdges) {
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1], b = ps[i];
      if (x < Math.min(a[0], b[0]) - r || x > Math.max(a[0], b[0]) + r || z < Math.min(a[1], b[1]) - r || z > Math.max(a[1], b[1]) + r) continue;
      if (segmentDistance(x, z, a, b) <= r) return kind === 'footway' ? 'pavement' : 'asphalt';
    }
  }
  return 'pavement';
}

// Where the walker lands when they travel in: the south end of O'Connell
// Bridge, looking north up O'Connell Street.
export const dublinStart = { x: dublinOffset.x, z: dublinOffset.z + 34, yaw: 0 };
export const dublinMarker = { id: 'dublin-centre', name: 'Dublin city centre', note: "O'Connell Bridge over the Liffey", x: dublinOffset.x - 4, z: dublinOffset.z + 14 };
export const dublinStops = [
  dublinStart,
  { x: dublinOffset.x + 60, z: dublinOffset.z - 120, yaw: 0.4 },
  { x: dublinOffset.x - 190, z: dublinOffset.z + 30, yaw: -1.5 }
];
