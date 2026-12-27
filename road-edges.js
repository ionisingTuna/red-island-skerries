// Kerbs, footway edges and carriageway markings for the town streets.
//
// The road surface itself is painted into the terrain mask, so it has no edge
// of its own: at eye level the carriageway and the footway read as one flat
// grey apron. These are thin ribbons laid along the same OSM centrelines that
// paint the surface, so the street gains a real kerb line without touching the
// terrain shader or any walking route.

const EPS = 1e-6;

function offsetPoints(line, offset, terrain, lift) {
  const out = [];
  for (let i = 0; i < line.length; i++) {
    const prev = line[Math.max(0, i - 1)];
    const next = line[Math.min(line.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const l = Math.hypot(dx, dz);
    if (l < EPS) continue;
    dx /= l;
    dz /= l;
    // Left-hand normal of the direction of travel.
    const nx = dz;
    const nz = -dx;
    const x = line[i][0] + nx * offset;
    const z = line[i][1] + nz * offset;
    out.push([x, terrain(x, z) + lift, z]);
  }
  return out;
}

// A flat strip between two offsets from the centreline, as a triangle list.
function strip(line, inner, outer, terrain, lift) {
  const a = offsetPoints(line, inner, terrain, lift);
  const b = offsetPoints(line, outer, terrain, lift);
  const positions = [];
  const n = Math.min(a.length, b.length);
  for (let i = 1; i < n; i++) {
    const p = a[i - 1];
    const q = b[i - 1];
    const r = a[i];
    const s = b[i];
    positions.push(...p, ...q, ...r, ...q, ...s, ...r);
  }
  return positions;
}

// The vertical face of a kerb, from the carriageway up to the kerb top.
function face(line, offset, terrain, bottom, top) {
  const a = offsetPoints(line, offset, terrain, bottom);
  const b = offsetPoints(line, offset, terrain, top);
  const positions = [];
  const n = Math.min(a.length, b.length);
  for (let i = 1; i < n; i++) {
    const p = a[i - 1];
    const q = b[i - 1];
    const r = a[i];
    const s = b[i];
    positions.push(...p, ...r, ...q, ...q, ...r, ...s);
  }
  return positions;
}

// Broken centre line: dashes laid out by arc length so they stay even through
// bends and do not bunch up at junctions.
function dashes(line, terrain, lift, dash = 3.0, gap = 5.0, width = 0.12) {
  const positions = [];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz);
    if (l < EPS) continue;
    const ux = dx / l;
    const uz = dz / l;
    const nx = uz;
    const nz = -ux;
    let t = carry;
    while (t < l) {
      const end = Math.min(l, t + dash);
      const x0 = a[0] + ux * t;
      const z0 = a[1] + uz * t;
      const x1 = a[0] + ux * end;
      const z1 = a[1] + uz * end;
      const y0 = terrain(x0, z0) + lift;
      const y1 = terrain(x1, z1) + lift;
      const p = [x0 + nx * width, y0, z0 + nz * width];
      const q = [x0 - nx * width, y0, z0 - nz * width];
      const r = [x1 + nx * width, y1, z1 + nz * width];
      const s = [x1 - nx * width, y1, z1 - nz * width];
      positions.push(...p, ...q, ...r, ...q, ...s, ...r);
      t = end + gap;
    }
    carry = Math.max(0, t - l);
  }
  return positions;
}

// Split a polyline into the runs that lie on passable town ground, so a kerb
// does not march out over the beach at the end of a street.
function townRuns(line, inside) {
  const runs = [];
  let run = [];
  for (const p of line) {
    if (inside(p[0], p[1])) run.push(p);
    else if (run.length > 1) { runs.push(run); run = []; }
    else run = [];
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

export const kerbHeight = 0.13;

// Builds the town street edge set: kerb top, kerb face, a paler footway edge
// band, and centre-line dashes on the wider roads.
export function roadEdges(roads, { terrain, halfWidth, inside, markings = true }) {
  const kerbTop = [];
  const kerbFace = [];
  const footway = [];
  const paint = [];
  for (const [id, line] of roads) {
    const half = halfWidth(id);
    if (!half) continue;
    for (const run of townRuns(line, inside)) {
      for (const side of [1, -1]) {
        const edge = half * side;
        // Kerb top: a 0.30 m band of pale stone, and the face below it.
        kerbTop.push(...strip(run, edge + 0.02 * side, edge + 0.32 * side, terrain, kerbHeight));
        kerbFace.push(...face(run, edge, terrain, -0.02, kerbHeight - 0.01));
        // Footway: a slightly paler band from the kerb back to the wall line,
        // which reads as pavement against the darker carriageway.
        footway.push(...strip(run, edge + 0.32 * side, edge + 2.6 * side, terrain, kerbHeight - 0.02));
      }
      if (markings && half > 3.0) paint.push(...dashes(run, terrain, 0.015));
    }
  }
  return { kerbTop, kerbFace, footway, paint };
}
