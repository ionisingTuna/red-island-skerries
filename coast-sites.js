import { clamp, mix, pointInPolygon, segmentDistance, smooth } from './geography.js';

// Outline and north approach come from the OSM extract. Vertical details are reconstructions.
export function shoreSites(data, rawTerrain) {
  const get = id => data.areas.find(feature => feature[0] === id)?.[1] ?? [];
  const spring = get(299487739), captain = get(299487824);
  const trail = data.paths.find(feature => feature[0] === 299487825)?.[1];
  if (!spring.length || !captain.length || trail?.length !== 2) throw new Error('Bathing-place geometry is missing');
  const [b,a] = trail, dx = b[0]-a[0], dz = b[1]-a[1], len = Math.hypot(dx,dz);
  const capY = 1.16, sprY = 1.25, startY = rawTerrain(...a);
  const walkY = t => mix(startY,capY,smooth(0,.94,t));
  const approach = {a,b,len,half:1.22,walkY};
  function surfaces(x,z) {
    if (x<148||x>221||z< -221||z> -20) return null;
    const t=((x-a[0])*dx+(z-a[1])*dz)/(len*len);
    const walk=t>=0&&t<=1&&segmentDistance(x,z,a,b)<approach.half;
    if(walk) return walkY(t);
    if(pointInPolygon(x,z,captain)) return capY;
    if(pointInPolygon(x,z,spring)) return sprY;
    return null;
  }
  return {surfaces, spring, captain, approach, capY, sprY};
}
