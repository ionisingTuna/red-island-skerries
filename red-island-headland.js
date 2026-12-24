import * as T from 'three';
import { BOUNDS, WATER, pointInPolygon, segmentDistance } from './geography.js';
import { pierSurface } from './harbour.js';

// Illustrative coastal props for the Red Island headland: safety life-ring posts,
// a Martello Tower heritage lectern, bathing-place benches and swim ladders, and
// a Coastal Walk fingerpost. Positions are derived and clearance-checked against
// mapped footprints rather than claimed as a fixture survey.

const TOWER_CENTRE = [8.14, -100.93];
const HARBOUR_TARGET = [-200, -180.4];
const BATHING_TARGET = [209.5, -209.0];

const CANDIDATES = [
  { id: 'pier-lifebuoy', kind: 'lifebuoy', surface: 'pier', x: -232.0, z: -173.8, yaw: Math.PI, radius: 0.24 },
  { id: 'captains-lifebuoy', kind: 'lifebuoy', surface: 'shore', x: 206.5, z: -203.0, yaw: -1.1, radius: 0.24 },
  { id: 'springers-lifebuoy', kind: 'lifebuoy', surface: 'shore', x: 159.0, z: -28.0, yaw: -0.6, radius: 0.24 },
  { id: 'captains-bench', kind: 'bench', surface: 'shore', x: 209.5, z: -209.0, yaw: Math.PI / 2, radius: 0.65 },
  { id: 'springers-bench', kind: 'bench', surface: 'shore', x: 166.5, z: -27.5, yaw: 1.35, radius: 0.65 },
  { id: 'captains-ladder', kind: 'ladder', surface: 'edge', x: 208.5, z: -199.2, yaw: 0.02, radius: 0.22, deckY: 1.16, site: 'captain' },
  { id: 'springers-ladder', kind: 'ladder', surface: 'edge', x: 152.0, z: -31.5, yaw: -1.85, radius: 0.22, deckY: 1.25, site: 'spring' },
  { id: 'tower-lectern', kind: 'lectern', surface: 'land', x: 15.8, z: -93.2, yaw: Math.PI / 4, radius: 0.42 },
  { id: 'headland-signpost', kind: 'signpost', surface: 'land', x: 16.5, z: -193.0, yaw: 0, radius: 0.22 },
];

const TOWER_STONES = [
  { dx: 1.15, dz: 0.42, sx: 0.36, sy: 0.22, sz: 0.30, yaw: 0.4 },
  { dx: -1.08, dz: 0.55, sx: 0.31, sy: 0.19, sz: 0.27, yaw: 1.2 },
  { dx: 0.92, dz: -0.78, sx: 0.28, sy: 0.17, sz: 0.25, yaw: 2.1 },
];

function minBuildingDistance(x, z, buildings) {
  let best = Infinity;
  for (const [, ring] of buildings) {
    if (pointInPolygon(x, z, ring)) return 0;
    const n = ring.length - 1;
    for (let i = 0; i < n; i++) {
      best = Math.min(best, segmentDistance(x, z, ring[i], ring[(i + 1) % n]));
    }
  }
  return best;
}

function minBarrierDistance(x, z, barriers) {
  let best = Infinity;
  for (const [, pts] of barriers) {
    for (let i = 1; i < pts.length; i++) {
      best = Math.min(best, segmentDistance(x, z, pts[i - 1], pts[i]));
    }
  }
  return best;
}

function minPropDistance(x, z, props) {
  let best = Infinity;
  for (const [, type, [px, pz]] of props) {
    if (type !== 'bench') continue;
    best = Math.min(best, Math.hypot(px - x, pz - z));
  }
  return best;
}

function minLightDistance(x, z, lights) {
  let best = Infinity;
  for (const f of lights) {
    best = Math.min(best, Math.hypot(f.x - x, f.z - z));
  }
  return best;
}

export function headlandDirections(originX, originZ) {
  const dir = (label, [tx, tz]) => ({
    label,
    angle: Math.atan2(tx - originX, tz - originZ),
    distance: Math.round(Math.hypot(tx - originX, tz - originZ)),
  });
  return [
    dir('Harbour', HARBOUR_TARGET),
    dir('Martello Tower', TOWER_CENTRE),
    dir('Bathing Places', BATHING_TARGET),
  ];
}

export function headlandLayout(data, grid, sites, pier, lights = []) {
  const out = [];
  for (const c of CANDIDATES) {
    if (c.x < BOUNDS.x0 + 2 || c.x > BOUNDS.x1 - 2 || c.z < BOUNDS.z0 + 2 || c.z > BOUNDS.z1 - 2) continue;
    let y = null;
    if (c.surface === 'pier') {
      y = pier.height(c.x, c.z);
    } else if (c.surface === 'shore') {
      y = sites.surfaces(c.x, c.z);
    } else if (c.surface === 'edge') {
      y = c.deckY;
    } else {
      y = grid.terrain(c.x, c.z);
    }
    if (y === null || !Number.isFinite(y) || y < WATER + 0.25) continue;
    const dBldg = minBuildingDistance(c.x, c.z, data.buildings);
    const dBar = minBarrierDistance(c.x, c.z, data.barriers);
    const dBench = minPropDistance(c.x, c.z, data.props);
    const dLight = lights.length ? minLightDistance(c.x, c.z, lights) : Infinity;
    if (dBldg < 1.8 || dBar < 1.2 || dBench < 2.0 || dLight < 2.0) continue;
    out.push({ ...c, y, dBldg, dBar, dBench, dLight });
  }
  return out;
}

function makeCanvasTexture(width, height, draw) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, width, height);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeLecternTexture() {
  return makeCanvasTexture(512, 320, (ctx, w, h) => {
    // Deep slate coastal plaque background
    ctx.fillStyle = '#243137';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9aa6a2';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    // Header band
    ctx.fillStyle = '#d8b26e';
    ctx.fillRect(32, 32, w - 64, 5);

    ctx.fillStyle = '#f2ede2';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('Martello Tower', 36, 86);
    ctx.fillStyle = '#c8d2ce';
    ctx.font = '20px sans-serif';
    ctx.fillText('Red Island Headland · Skerries', 36, 118);

    // Minimalist tower silhouette illustration
    ctx.fillStyle = '#536266';
    ctx.beginPath();
    ctx.moveTo(395, 250);
    ctx.lineTo(410, 152);
    ctx.lineTo(466, 152);
    ctx.lineTo(481, 250);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8b26e';
    ctx.fillRect(408, 144, 60, 8);
    ctx.fillStyle = '#1b2429';
    ctx.fillRect(431, 206, 14, 24);

    // Short readable body lines
    ctx.fillStyle = '#e5e0d4';
    ctx.font = '18px sans-serif';
    ctx.fillText('Stone coastal tower overlooking', 36, 168);
    ctx.fillText('the harbour and Irish Sea.', 36, 194);
    ctx.fillText('Follow the headland walk east', 36, 232);
    ctx.fillText('to the bathing places.', 36, 258);

    ctx.fillStyle = '#98a6a4';
    ctx.font = '13px sans-serif';
    ctx.fillText('Illustrative marker · not a survey plaque', 36, 290);
  });
}

function makeBladeTexture(label, distMeters) {
  return makeCanvasTexture(384, 96, (ctx, w, h) => {
    ctx.fillStyle = '#2d4743';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d7dfd7';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#f4f0e6';
    ctx.font = 'bold 34px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 24, h * 0.48);
    ctx.fillStyle = '#d8b26e';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${distMeters} m`, w - 24, h * 0.50);
  });
}

function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, mat, x, y, z, segs = 10) {
  const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildLifebuoy(parent, f, mats) {
  const g = new T.Group();
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = f.yaw;
  parent.add(g);

  // Steel post + yellow safety backing box
  addCyl(g, 0.055, 0.062, 1.38, mats.iron, 0, 0.69, 0, 10);
  addCyl(g, 0.08, 0.08, 0.06, mats.iron, 0, 1.39, 0, 10);
  addBox(g, 0.72, 0.72, 0.14, mats.safetyYellow, 0, 1.02, 0.09);
  addBox(g, 0.64, 0.64, 0.06, mats.slate, 0, 1.02, 0.16);

  // Bright orange-red lifebuoy ring with 4 white reflective bands
  const ring = new T.Mesh(new T.TorusGeometry(0.27, 0.072, 10, 24), mats.buoyOrange);
  ring.position.set(0, 1.02, 0.24);
  ring.castShadow = true;
  ring.receiveShadow = true;
  g.add(ring);

  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const band = new T.Mesh(new T.TorusGeometry(0.27, 0.076, 8, 5, 0.28), mats.whiteBand);
    band.position.set(0, 1.02, 0.24);
    band.rotation.z = a - 0.14;
    g.add(band);
  }
}

function buildBench(parent, f, mats) {
  const g = new T.Group();
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = f.yaw;
  parent.add(g);

  for (const sx of [-0.66, 0.66]) {
    addBox(g, 0.065, 0.48, 0.07, mats.iron, sx, 0.24, -0.15);
    addBox(g, 0.065, 0.86, 0.07, mats.iron, sx, 0.43, 0.18);
    addBox(g, 0.055, 0.055, 0.42, mats.iron, sx, 0.44, 0.01);
  }
  for (const sz of [-0.15, -0.03, 0.09, 0.19]) {
    addBox(g, 1.66, 0.05, 0.092, mats.wood, 0, 0.465, sz);
  }
  for (const sy of [0.66, 0.79]) {
    addBox(g, 1.66, 0.095, 0.042, mats.wood, 0, sy, 0.205);
  }
}

function buildLadder(parent, f, mats) {
  const g = new T.Group();
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = f.yaw;
  parent.add(g);

  const depth = Math.max(0.85, f.y - WATER + 0.18);
  for (const sx of [-0.24, 0.24]) {
    // Vertical rails descending toward the sea
    addCyl(g, 0.026, 0.026, depth, mats.steel, sx, -depth / 2 + 0.04, 0.08, 8);
    // Above-deck grab handle posts
    addCyl(g, 0.026, 0.026, 0.72, mats.steel, sx, 0.36, 0.08, 8);
    addCyl(g, 0.026, 0.026, 0.56, mats.steel, sx, 0.28, -0.34, 8);
    addBox(g, 0.052, 0.052, 0.44, mats.steel, sx, 0.70, -0.13);
  }
  for (let i = 0; i < 5; i++) {
    const ry = -0.12 - i * (depth / 5.2);
    addBox(g, 0.48, 0.034, 0.042, mats.steel, 0, ry, 0.08);
  }
}

function buildLectern(parent, f, mats, grid) {
  const g = new T.Group();
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = f.yaw;
  parent.add(g);

  // Twin steel legs + angled slate plaque frame
  for (const sx of [-0.36, 0.36]) {
    addCyl(g, 0.042, 0.048, 0.94, mats.iron, sx, 0.47, 0, 8);
    addBox(g, 0.12, 0.04, 0.14, mats.slate, sx, 0.02, 0);
  }
  const board = new T.Group();
  board.position.set(0, 0.96, 0.02);
  board.rotation.x = -0.58;
  g.add(board);

  addBox(board, 1.06, 0.68, 0.06, mats.slate, 0, 0, 0);
  const plaqueTex = makeLecternTexture();
  const plaqueMat = plaqueTex
    ? new T.MeshStandardMaterial({ map: plaqueTex, roughness: 0.55, metalness: 0.08 })
    : new T.MeshStandardMaterial({ color: 0x243137, roughness: 0.6 });
  addBox(board, 0.98, 0.61, 0.015, plaqueMat, 0, 0, 0.034);

  // Low weathered granite kerb boulders framing the grassy edge
  for (const s of TOWER_STONES) {
    const wx = f.x + s.dx;
    const wz = f.z + s.dz;
    const wy = grid.terrain(wx, wz);
    const stone = new T.Mesh(new T.DodecahedronGeometry(0.55, 0), mats.granite);
    stone.position.set(wx, wy + s.sy * 0.35, wz);
    stone.scale.set(s.sx / 0.55, s.sy / 0.55, s.sz / 0.55);
    stone.rotation.set(0.1, s.yaw, 0.05);
    stone.castShadow = true;
    stone.receiveShadow = true;
    parent.add(stone);
  }
}

function buildSignpost(parent, f, mats) {
  const g = new T.Group();
  g.position.set(f.x, f.y, f.z);
  parent.add(g);

  // Timber post with sloped pyramidal cap
  addBox(g, 0.13, 2.38, 0.13, mats.timberPost, 0, 1.19, 0);
  addBox(g, 0.19, 0.07, 0.19, mats.slate, 0, 2.41, 0);

  const dirs = headlandDirections(f.x, f.z);
  dirs.forEach((d, idx) => {
    const blade = new T.Group();
    blade.position.set(0, 2.16 - idx * 0.28, 0);
    blade.rotation.y = d.angle - Math.PI / 2;
    g.add(blade);

    const tex = makeBladeTexture(d.label, d.distance);
    const faceMat = tex
      ? new T.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.04 })
      : mats.iron;
    addBox(blade, 0.92, 0.21, 0.045, faceMat, 0.48, 0, 0);
    // Pointed tip cap
    const tip = new T.Mesh(new T.ConeGeometry(0.135, 0.22, 4), mats.iron);
    tip.rotation.z = -Math.PI / 2;
    tip.rotation.x = Math.PI / 4;
    tip.scale.set(0.24, 1, 0.98);
    tip.position.set(1.03, 0, 0);
    tip.castShadow = true;
    blade.add(tip);
  });
}

export function makeHeadlandDetails(group, grid, data, sites, nightFeatures, blockers) {
  const pier = pierSurface(data);
  const items = headlandLayout(data, grid, sites, pier, nightFeatures?.lights ?? []);
  if (!items.length) return { count: 0, items: [] };

  const mats = {
    iron: new T.MeshStandardMaterial({ color: 0x2f4340, roughness: 0.68, metalness: 0.28 }),
    steel: new T.MeshStandardMaterial({ color: 0x8f9896, roughness: 0.42, metalness: 0.62 }),
    wood: new T.MeshStandardMaterial({ color: 0x9b7e54, roughness: 0.88 }),
    timberPost: new T.MeshStandardMaterial({ color: 0x5c4f3d, roughness: 0.92 }),
    slate: new T.MeshStandardMaterial({ color: 0x3b4445, roughness: 0.82 }),
    granite: new T.MeshStandardMaterial({ color: 0x8c8a82, roughness: 0.94 }),
    safetyYellow: new T.MeshStandardMaterial({ color: 0xd4a428, roughness: 0.56 }),
    buoyOrange: new T.MeshStandardMaterial({ color: 0xd84824, roughness: 0.48 }),
    whiteBand: new T.MeshStandardMaterial({ color: 0xeeece3, roughness: 0.40 }),
  };

  for (const f of items) {
    if (f.kind === 'lifebuoy') buildLifebuoy(group, f, mats);
    else if (f.kind === 'bench') buildBench(group, f, mats);
    else if (f.kind === 'ladder') buildLadder(group, f, mats);
    else if (f.kind === 'lectern') buildLectern(group, f, mats, grid);
    else if (f.kind === 'signpost') buildSignpost(group, f, mats);

    if (blockers && f.kind !== 'ladder') {
      const r = f.radius;
      blockers.push({
        minX: f.x - r,
        maxX: f.x + r,
        minZ: f.z - r,
        maxZ: f.z + r,
        test: (x, z) => Math.hypot(x - f.x, z - f.z) < r,
      });
    }
  }
  return { count: items.length, items };
}
