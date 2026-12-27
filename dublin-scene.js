import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dublinData as data, dublinHeight as height, dublinRiver, riverLevel, dublinOffset } from './dublin-layout.js';

// Dublin city centre, built from the same extract the layout module uses. The
// region hangs off its own group at the map offset, so every coordinate here is
// map-local metres like the Courtlough scene.
const rand = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Ground: paving everywhere, asphalt on the streets, a darker channel under the
// river, drawn once from the mapped geometry.
function groundMap(quality) {
  const [x0, z0, x1, z1] = data.bounds;
  return canvasTex(quality ? 2048 : 1024, quality ? 2048 : 1024, (c, w, h) => {
    const s = w / (x1 - x0), t = h / (z1 - z0);
    c.fillStyle = '#b3aea2'; c.fillRect(0, 0, w, h);
    // Pavement blocks get a light grain so the ground is not one flat tone.
    const r = rand(4412);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(120,118,110,.16)' : 'rgba(212,208,196,.16)';
      c.fillRect(r() * w, r() * h, 6 + r() * 26, 5 + r() * 20);
    }
    c.save(); c.scale(s, t); c.translate(-x0, -z0);
    c.lineJoin = c.lineCap = 'round';
    // Blocks of pavement between the streets, then the streets themselves.
    const width = kind => (kind === 'motorway' || kind === 'trunk' || kind === 'primary' ? 9 : kind === 'secondary' ? 7.5 : kind === 'tertiary' ? 6.5 : kind === 'pedestrian' ? 7 : kind === 'footway' ? 2.2 : kind === 'service' ? 4 : 5.5);
    // A pale kerb band first, so each street reads as a road between pavements
    // even when the texture is stretched at eye level.
    for (const [, ps, kind] of data.paths) {
      if (kind === 'footway') continue;
      c.beginPath(); ps.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.strokeStyle = '#d5d0c0'; c.lineWidth = width(kind) * 2 + 2.4; c.stroke();
    }
    for (const [, ps, kind] of data.paths) {
      if (kind === 'footway') continue;
      c.beginPath(); ps.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.strokeStyle = '#3a3d42'; c.lineWidth = width(kind) * 2; c.stroke();
    }
    for (const [, ps, kind] of data.paths) {
      if (kind === 'footway') continue;
      c.beginPath(); ps.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.strokeStyle = '#4e5257'; c.lineWidth = width(kind) * 1.5; c.stroke();
    }
    // Quays and the channel.
    c.fillStyle = '#3f5d63'; c.fillRect(x0, dublinRiver.z - 11, x1 - x0, 22);
    c.fillStyle = '#6f6f68'; c.fillRect(x0, dublinRiver.z - 15, x1 - x0, 4); c.fillRect(x0, dublinRiver.z + 11, x1 - x0, 4);
    c.restore();
  });
}

function buildingGeometry(ps, h) {
  const shape = new T.Shape(ps.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function makeDublin(scene, quality = true, lit = { value: 0 }, wetness = { value: 0 }) {
  const root = new T.Group(); root.name = 'Dublin city centre'; scene.add(root);
  const [x0, z0, x1, z1] = data.bounds;
  const rnd = rand(880123);

  // Ground mesh in 64 m patches, textured from the street map.
  const tex = groundMap(quality);
  const groundMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const patches = [];
  for (let z = z0; z < z1; z += 64) for (let x = x0; x < x1; x += 64) {
    const g = new T.PlaneGeometry(Math.min(x + 64, x1) - x, Math.min(z + 64, z1) - z, 8, 8);
    g.rotateX(-Math.PI / 2);
    g.translate((x + Math.min(x + 64, x1)) / 2, 0, (z + Math.min(z + 64, z1)) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), pz = p.getZ(i);
      p.setY(i, height(px, pz));
      uv.setXY(i, (px - x0) / (x1 - x0), 1 - (pz - z0) / (z1 - z0));
    }
    g.computeVertexNormals();
    patches.push(g);
  }
  const ground = new T.Mesh(mergeGeometries(patches), groundMat);
  ground.receiveShadow = true; root.add(ground);

  // Buildings: flat city blocks in a few stone and brick tones, heights keyed to
  // the footprint so the centre reads as a real skyline rather than a plateau.
  const facadeTex = canvasTex(64, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 6; y += 14) for (let x = 6; x < w - 6; x += 12) {
      c.fillStyle = 'rgba(38,44,50,.72)'; c.fillRect(x, y, 7, 9);
    }
  });
  facadeTex.wrapS = facadeTex.wrapT = T.RepeatWrapping;
  // Extruded sides take UVs in metres, so one texture tile covers about a
  // storey and a half of wall.
  facadeTex.repeat.set(0.3, 0.34);
  const tones = [0xb9b2a2, 0xa8a291, 0x9c9484, 0xc2b6a4, 0x8f8a80];
  const bins = new Map();
  for (const [, ps, kind] of data.buildings) {
    let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
    for (const [x, z] of ps) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
    const area = Math.max(1, (bx1 - bx0) * (bz1 - bz0));
    const centre = Math.hypot((bx0 + bx1) / 2, (bz0 + bz1) / 2);
    // Taller toward the middle of the extract, plus a deterministic wobble.
    const tall = 1 - Math.min(1, centre / 700);
    const h = Math.max(7, Math.min(26, 8 + tall * 13 * (0.5 + rnd() * 0.9) + Math.min(8, area / 400)));
    const tone = tones[Math.floor(rnd() * tones.length)];
    if (!bins.has(tone)) bins.set(tone, []);
    bins.get(tone).push(buildingGeometry(ps, h));
  }
  for (const [tone, gs] of bins) {
    const mat = new T.MeshStandardMaterial({ color: tone, map: facadeTex, roughness: 0.88 });
    const o = new T.Mesh(mergeGeometries(gs), mat);
    o.castShadow = quality; o.receiveShadow = true; root.add(o);
  }

  // The Liffey, the quay walls, and the three central bridges.
  const riverMat = new T.MeshStandardMaterial({ color: 0x3d5c63, roughness: 0.22, metalness: 0.15, transparent: true, opacity: 0.92 });
  const river = new T.Mesh(new T.PlaneGeometry(x1 - x0, 22), riverMat);
  river.rotation.x = -Math.PI / 2; river.position.set((x0 + x1) / 2, riverLevel, dublinRiver.z);
  river.receiveShadow = false; root.add(river);
  const stone = new T.MeshStandardMaterial({ color: 0x8b8779, roughness: 0.95 });
  const wallParts = [];
  for (const side of [-1, 1]) {
    const g = new T.BoxGeometry(x1 - x0, 3.2, 1.1);
    g.translate((x0 + x1) / 2, riverLevel + 0.4, dublinRiver.z + side * 12.6);
    wallParts.push(g);
  }
  const walls = new T.Mesh(mergeGeometries(wallParts), stone);
  walls.receiveShadow = true; root.add(walls);
  const bridgeParts = [];
  for (const [bx, wide] of [[0, 18], [-186, 12], [214, 13]]) {
    const deck = new T.BoxGeometry(wide, 0.9, 27);
    deck.translate(bx, riverLevel + 2.2, dublinRiver.z);
    bridgeParts.push(deck);
    for (const side of [-1, 1]) {
      const rail = new T.BoxGeometry(wide, 1.0, 0.6);
      rail.translate(bx, riverLevel + 3.1, dublinRiver.z + side * 13);
      bridgeParts.push(rail);
    }
  }
  const bridges = new T.Mesh(mergeGeometries(bridgeParts), stone);
  bridges.castShadow = quality; bridges.receiveShadow = true; root.add(bridges);

  // Quay lamps and bollards, thinned by the graphics setting.
  const lampParts = [];
  for (let x = x0 + 20; x < x1 - 20; x += 26) for (const side of [-1, 1]) {
    const z = dublinRiver.z + side * 14.5, y = height(x, z);
    const post = new T.CylinderGeometry(0.07, 0.1, 4.2, 7); post.translate(x, y + 2.1, z);
    lampParts.push(post);
    const head = new T.BoxGeometry(0.42, 0.16, 0.3); head.translate(x, y + 4.25, z);
    lampParts.push(head);
  }
  if (lampParts.length) {
    const lamps = new T.Mesh(mergeGeometries(lampParts), new T.MeshStandardMaterial({ color: 0x2f3438, roughness: 0.6, metalness: 0.4 }));
    lamps.castShadow = quality; root.add(lamps);
  }

  // The group sits at the region offset, so everything above stays in map-local
  // metres, the same convention the Courtlough scene uses.
  root.position.set(dublinOffset.x, 0, dublinOffset.z);
  return { root };
}
