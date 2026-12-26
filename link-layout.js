import { BOUNDS, clamp, mix, segmentDistance, smooth } from './geography.js';

// OSM way 6167651 runs southeast from the Little Strand Street junction.
// Follow the mapped road in the coastal terrain, then blend west toward
// Courtlough outside that terrain. The long rural middle stays compressed.
const junction=[-250.48,467.19],townBend=[-243.86,495.02],nextOsmNode=[-232.21,544.14];
const coastSlope=(nextOsmNode[0]-townBend[0])/(nextOsmNode[1]-townBend[1]);
export const linkTownLimit=BOUNDS.z1;
const townEnd=[townBend[0]+(linkTownLimit-townBend[1])*coastSlope,linkTownLimit];
const ruralBend=[-326,640],ruralAfter=[-382,700];
const rise=ruralBend[1]-townEnd[1];
const ruralSlope=(ruralAfter[0]-ruralBend[0])/(ruralAfter[1]-ruralBend[1]);
function blendTurn(t){
 const t2=t*t,t3=t2*t;
 return [(2*t3-3*t2+1)*townEnd[0]+(t3-2*t2+t)*rise*coastSlope+(-2*t3+3*t2)*ruralBend[0]+(t3-t2)*rise*ruralSlope,
  townEnd[1]+rise*t];
}
export const linkRoute=Object.freeze([
 junction,townBend,townEnd,...Array.from({length:15},(_,i)=>blendTurn((i+1)/16)),
 ruralBend,ruralAfter,[-448,752],[-501,798],
]);
export const linkTownLength=Math.hypot(townBend[0]-junction[0],townBend[1]-junction[1])+Math.hypot(townEnd[0]-townBend[0],townEnd[1]-townBend[1]);
export const linkSceneryStart=linkTownLength+10;
// Preserve coastal heights up to the actual edge of the mapped terrain.
// Past the edge, extend the last elevation row briefly so the step into
// the procedurally graded countryside does not introduce a cliff.
export function linkDepartureHeight(x,z,coastal,graded){
 if(x<BOUNDS.x0||x>BOUNDS.x1||z>=linkTownLimit+32)return graded;
 if(z<=linkTownLimit)return coastal(x,z);
 return mix(coastal(x,linkTownLimit),graded,smooth(linkTownLimit,linkTownLimit+32,z));
}
export const linkBounds = Object.freeze({ x0: -590, x1: -185, z0: 430, z1: 835 });
// Field gates are real openings in both the rendered hedgerows and
// collision, so a visible gap never behaves like an invisible wall.
export const linkGateAlong = Object.freeze([86, 154, 224, 294, 364]);

const segments = linkRoute.slice(1).map((b, i) => {
  const a = linkRoute[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, b, length };
});
export const linkLength = segments.reduce((sum, s) => sum + s.length, 0);

// Nearest point on the route, with distance along the road and signed
// side offset. Positive side is west of the direction of travel south.
export function linkNearest(x, z) {
  let best = null, travelled = 0;
  for (const { a, b, length } of segments) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (length * length), 0, 1);
    const px = a[0] + dx * t, pz = a[1] + dz * t;
    const distance = Math.hypot(x - px, z - pz);
    if (!best || distance < best.distance) {
      best = {
        x: px, z: pz, distance, along: travelled + length * t,
        side: ((x - px) * dz - (z - pz) * dx) / length,
        ux: dx / length, uz: dz / length,
      };
    }
    travelled += length;
  }
  return best;
}
export const linkDistance = (x, z) => linkNearest(x, z).distance;
export function inLink(x, z, pad = 0) {
  return x > linkBounds.x0 + pad && x < linkBounds.x1 - pad &&
    z > linkBounds.z0 + pad && z < linkBounds.z1 - pad &&
    (z >= linkTownLimit || x > BOUNDS.x0 + pad) &&
    linkDistance(x, z) < 96 - pad;
}

// Gentle climb from Strand Street height to Courtlough height. The road
// itself is graded smooth, fields either side undulate a little.
export function linkHeight(x, z) {
  const near = linkNearest(x, z);
  const t = smooth(0, linkLength, near.along);
  const base = mix(4.56, 8.25, t);
  const field = Math.sin(x * .021 + z * .013) * .55 + Math.sin(x * .008 - z * .017) * .8;
  return base + field * smooth(7, 42, near.distance) + smooth(30, 96, near.distance) * 1.1;
}
export function linkSurface(x, z) {
  const d = linkDistance(x, z);
  if (d < 3.1) return 'asphalt';
  if (d < 4.6) return 'concrete';
  return 'grass';
}

// Cottages and farm buildings beside the road. Each entry is distance
// along the route, side offset, footprint and height.
export const linkBuildings = Object.freeze([
  { along: 72, side: -17, w: 11, d: 7, h: 4.6, roof: 0x5d564c, wall: 0xe6ddca },
  { along: 118, side: 19, w: 9, d: 6.5, h: 4.2, roof: 0x6b4a3a, wall: 0xd9c9a8 },
  { along: 186, side: -21, w: 13, d: 8, h: 5.0, roof: 0x4f5a52, wall: 0xcfd4c8 },
  { along: 252, side: 18, w: 10, d: 7, h: 4.4, roof: 0x71584a, wall: 0xe9e2d2 },
  { along: 318, side: -19, w: 12, d: 7.5, h: 4.8, roof: 0x5a5148, wall: 0xded2ba },
  { along: 372, side: 17, w: 9, d: 6, h: 4.1, roof: 0x66503e, wall: 0xe3dbc6 },
]);
export function linkPoint(along, side) {
  let rest = clamp(along, 0, linkLength);
  for (const { a, b, length } of segments) {
    if (rest <= length || b === linkRoute[linkRoute.length - 1]) {
      const t = length ? clamp(rest / length, 0, 1) : 0;
      const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
      // West of southbound travel is the right hand side on screen.
      return { x: a[0] + (b[0] - a[0]) * t + uz * side, z: a[1] + (b[1] - a[1]) * t - ux * side, ux, uz, yaw: Math.atan2(ux, uz) };
    }
    rest -= length;
  }
}
export const linkSigns=Object.freeze({town:linkSceneryStart+4,middle:224});
const signPoint=linkPoint(linkSigns.town,5.6),farmPoint=linkPoint(linkSigns.middle,6.4);
export const linkLandmarks=Object.freeze([
 {id:'link-sign',name:'Road to Courtlough',note:'Game signpost on the compressed link',x:signPoint.x,z:signPoint.z},
 {id:'link-farm',name:'Link Road farm',note:'Farm gate on the road to Courtlough',x:farmPoint.x,z:farmPoint.z},
]);
export const linkBuildingSpots = linkBuildings.map(b => ({ ...b, ...linkPoint(b.along, b.side) }));

export function linkBlocked(x, z) {
  for (const b of linkBuildingSpots) {
    const dx = x - b.x, dz = z - b.z;
    const localX = dx * b.uz - dz * b.ux, localZ = dx * b.ux + dz * b.uz;
    if (Math.abs(localX) < b.w / 2 + .3 && Math.abs(localZ) < b.d / 2 + .3) return true;
  }
  // Hedgerows flank the road with gaps at driveways and field gates.
  const near = linkNearest(x, z);
  if (Math.abs(Math.abs(near.side) - 6.4) < .45) {
    const driveway = linkBuildings.some(b => Math.abs(b.along - near.along) < 5 && Math.sign(b.side) === Math.sign(near.side));
    const gate = linkGateAlong.some(along => Math.abs(along - near.along) < 3.4);
    if (!driveway && !gate && near.along > linkSceneryStart && near.along < linkLength - 12) return true;
  }
  return false;
}
export { segmentDistance };
