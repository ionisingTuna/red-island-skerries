import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Draw calls are the part of the frame cost that resolution scaling cannot
// touch: every separate mesh is a separate call. Static scenery that shares a
// material can be baked into one geometry without changing a pixel.
//
// Only plain position, normal and uv geometry is merged, all parts in a bucket
// must agree on being indexed, and anything instanced or skinned is left alone.
// A merged geometry whose bounds come out non-finite is thrown away, because a
// NaN bounding sphere makes the whole merged surface invisible.

const attrs = g => (g && g.attributes ? Object.keys(g.attributes).sort().join(',') : '');
const mergeable = g => {
  const set = attrs(g);
  return set === 'normal,position,uv' || set === 'position,uv';
};
const finite = g => {
  const p = g.attributes.position;
  if (!p) return false;
  for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) return false;
  return true;
};

export function mergeStaticGroup(root, { minCount = 4 } = {}) {
  if (!root) return { merged: 0, before: 0, after: 0, skipped: 0 };
  root.updateMatrixWorld(true);
  // Bake into the group's own space: the group carries a map offset, and baking
  // world transforms straight into a mesh parented to it would apply that offset
  // twice and put the merged surface somewhere else entirely.
  const toLocal = new T.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  let before = 0;
  const animated = o => {
    // Anything the game moves each frame has to stay its own object, or the bake
    // would freeze it in place.
    for (let p = o; p; p = p.parent) if (p.userData?.dynamic) return true;
    return false;
  };
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    if (Array.isArray(o.material) || animated(o)) return;
    if (!mergeable(o.geometry) || !finite(o.geometry)) return;
    before++;
    const key = `${o.material.uuid}|${Boolean(o.geometry.index)}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let merged = 0, skipped = 0;
  for (const list of buckets.values()) {
    if (list.length < minCount) continue;
    const parts = [];
    for (const mesh of list) {
      const g = mesh.geometry.clone();
      // A mirrored parent (the pub is built with a flipped X scale) turns the
      // winding inside out, so flip it back after baking the transform.
      const mirrored = mesh.matrixWorld.determinant() < 0;
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
      if (mirrored) {
        const idx = g.index?.array;
        if (idx) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      }
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!finite(g)) { parts.length = 0; break; }
      parts.push(g);
    }
    if (!parts.length) { skipped++; continue; }
    const combined = mergeGeometries(parts, false);
    if (!combined) { skipped++; continue; }
    combined.computeBoundingSphere();
    if (!Number.isFinite(combined.boundingSphere?.radius)) { skipped++; continue; }
    const mesh = new T.Mesh(combined, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    mesh.name = `merged ${list.length}`;
    root.add(mesh);
    for (const old of list) old.parent?.remove(old);
    merged += list.length;
  }
  let after = 0;
  root.traverse(o => { if (o.isMesh && !o.isInstancedMesh) after++; });
  return { merged, before, after, skipped };
}
