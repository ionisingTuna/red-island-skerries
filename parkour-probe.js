import * as T from 'three';

// Read the built geometry instead of a table of heights: drop a ray onto the
// surface above a point and report how high it is. Jump planning only, so the
// cost is paid on a jump press rather than every frame.
export function makeTopProbe(root, reach = 9, camera = null) {
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), origin = new T.Vector3();
  ray.far = reach;
  // Sprites throw without a camera, and only solid surfaces are useful here.
  if (camera) ray.camera = camera;
  // minY is the lowest surface to accept, so a caller can ask for a wall top
  // above the player or for the ground a little below the player's feet.
  return (x, z, minY) => {
    origin.set(x, minY + reach, z);
    ray.set(origin, down);
    let hit = null;
    // A scene can hold sprites and helpers with no surface; only meshes count.
    try { hit = ray.intersectObject(root, true).find(h => h.object.isMesh || h.object.isInstancedMesh) ?? null; } catch { return null; }
    if (!hit) return null;
    return hit.point.y > minY ? hit.point.y : null;
  };
}

// A climb that reads the world: find the face the player is facing, ask the
// geometry for its top, then take whichever move the far side supports. A top
// at the far side's height is a climb onto it; ground back at the player's own
// height is a vault over a thin wall.
export function planProbeClimb(x, z, yaw, feetY, { top, blocks, passable, maxTop = 3.4, maxSpan = 1.5 }) {
  const vx = Math.sin(yaw), vz = -Math.cos(yaw);
  let entry = 0;
  for (let d = .45; d <= 2.2; d += .15) { if (blocks(x + vx * d, z + vz * d)) { entry = d; break; } }
  if (!entry) return null;
  const px = x + vx * entry, pz = z + vz * entry;
  const height = top(px, pz, feetY + .4);
  if (height === null) return null;
  const rise = height - feetY;
  if (rise < .55 || rise > maxTop) return null;
  // How thick is the thing we are facing? A thin wall can be cleared, a building cannot.
  let span = 0;
  while (span < maxSpan && blocks(x + vx * (entry + span), z + vz * (entry + span))) span += .15;
  if (blocks(x + vx * (entry + span), z + vz * (entry + span))) return null;
  for (let e = span + .3; e <= span + 1.7; e += .2) {
    const lx = x + vx * (entry + e), lz = z + vz * (entry + e);
    if (blocks(lx, lz) || !passable(lx, lz)) continue;
    const ground = top(lx, lz, feetY - 3);
    if (ground === null) continue;
    const ontoLedge = Math.abs(ground - height) <= .45;
    const overWall = ground - feetY >= -1.1 && ground - feetY <= .6;
    if (!ontoLedge && !overWall) continue;
    return {
      kind: 'mantle', x: lx, z: lz, y: ground, top: height, ledge: ontoLedge,
      gripX: px - vx * .35, gripZ: pz - vz * .35, yaw,
      duration: 1.13 + Math.max(0, rise - 2) * .28
    };
  }
  return null;
}
