function hashUnit(seed) {
  const x = Math.sin(seed * 91.3458 + 47.153) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Deterministic instanced prop cluster generator for piers/quays.
 * Enforces a minimum walkway clearance from the centerline so no prop blocks movement.
 */
export function generatePierClusterTransforms(anchors = [], {
  kinds = ['barrel', 'crate', 'bollard'],
  clearanceM = 2.0,
  seed = 1,
} = {}) {
  const items = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
    const count = 1 + Math.floor(hashUnit(seed + i * 7.3) * 3);
    for (let j = 0; j < count; j++) {
      const k = seed + i * 31.7 + j * 11.1;
      const side = hashUnit(k) > 0.5 ? 1 : -1;
      const dist = clearanceM + hashUnit(k + 1.9) * 1.1;
      const along = (hashUnit(k + 3.7) - 0.5) * 2.4;
      const yaw = a.yaw ?? 0;
      const nx = Math.cos(yaw);
      const nz = Math.sin(yaw);
      const tx = -nz;
      const tz = nx;
      items.push({
        kind: kinds[Math.floor(hashUnit(k + 5.1) * kinds.length)],
        x: a.x + nx * (side * dist) + tx * along,
        y: a.y ?? 0,
        z: a.z + nz * (side * dist) + tz * along,
        yaw: hashUnit(k + 7.9) * Math.PI * 2,
        scale: 0.9 + hashUnit(k + 9.3) * 0.22,
      });
    }
  }
  return items;
}
