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

  // Ground floors. Every block gets a stone plinth and a glazed shopfront band,
  // slightly proud of the wall so the two surfaces do not fight, which is what
  // makes the street read as a street rather than a model.
  const grow = (ps, k) => {
    let cx = 0, cz = 0;
    for (const [x, z] of ps) { cx += x; cz += z; }
    cx /= ps.length; cz /= ps.length;
    return ps.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  };
  const plinthParts = [], shopParts = [];
  for (const [, ps] of data.buildings) {
    // Blocks are extruded from y=0, so the street-level bands have to be lifted
    // to the ground under each footprint or they sit underground.
    let cx = 0, cz = 0;
    for (const [x, z] of ps) { cx += x; cz += z; }
    const gy = height(cx / ps.length, cz / ps.length);
    const plinth = buildingGeometry(grow(ps, 1.008), 0.55);
    plinth.translate(0, gy, 0); plinthParts.push(plinth);
    const shop = buildingGeometry(grow(ps, 1.004), 2.7);
    shop.translate(0, gy + 0.55, 0);
    shopParts.push(shop);
  }
  for (const [parts, mat] of [
    [plinthParts, new T.MeshStandardMaterial({ color: 0x8b8478, roughness: 0.95 })],
    [shopParts, new T.MeshStandardMaterial({ color: 0x39434a, roughness: 0.42, metalness: 0.12 })],
  ]) {
    if (!parts.length) continue;
    const m = new T.Mesh(mergeGeometries(parts), mat);
    m.receiveShadow = true; root.add(m);
  }

  // Kerbside furniture along the quays: bollards between the lamps, and bins.
  const bollards = [], binParts = [];
  for (let x = x0 + 12; x < x1 - 12; x += 15) for (const side of [-1, 1]) {
    const z = dublinRiver.z + side * 16.4, y = height(x, z);
    const post = new T.CylinderGeometry(0.09, 0.11, 0.95, 8); post.translate(x, y + 0.48, z); bollards.push(post);
    const cap = new T.SphereGeometry(0.1, 8, 6); cap.translate(x, y + 0.98, z); bollards.push(cap);
  }
  for (let x = x0 + 40; x < x1 - 40; x += 62) for (const side of [-1, 1]) {
    const z = dublinRiver.z + side * 17.2, y = height(x, z);
    const bin = new T.CylinderGeometry(0.26, 0.22, 0.92, 10); bin.translate(x, y + 0.46, z); binParts.push(bin);
  }
  for (const [parts, mat] of [
    [bollards, new T.MeshStandardMaterial({ color: 0x2c3234, roughness: 0.6, metalness: 0.35 })],
    [binParts, new T.MeshStandardMaterial({ color: 0x35503c, roughness: 0.8 })],
  ]) {
    if (!parts.length) continue;
    const m = new T.Mesh(mergeGeometries(parts), mat);
    m.castShadow = quality; m.receiveShadow = true; root.add(m);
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

  // Landmarks, so the centre reads as Dublin rather than blocks. Positions are
  // the real ones, projected the same way as the rest of the extract.
  const stoneL = new T.MeshStandardMaterial({ color: 0xcdc4b0, roughness: 0.92 });
  const bronze = new T.MeshStandardMaterial({ color: 0x4d5b53, roughness: 0.52, metalness: 0.62 });
  const steel = new T.MeshStandardMaterial({ color: 0xb7c0c6, roughness: 0.34, metalness: 0.82 });
  const stoneParts = [], bronzeParts = [], steelParts = [];

  // O'Connell Bridge: corner piers on the parapets, and a lamp on each.
  for (const [px, pz] of [[-9, -13], [9, -13], [-9, 13], [9, 13]]) {
    const pier = new T.BoxGeometry(1.6, 2.6, 1.6); pier.translate(px, riverLevel + 3.1, pz); stoneParts.push(pier);
    const post = new T.CylinderGeometry(0.09, 0.13, 3.4, 8); post.translate(px, riverLevel + 5.9, pz); stoneParts.push(post);
    const lamp = new T.BoxGeometry(0.5, 0.5, 0.5); lamp.translate(px, riverLevel + 7.7, pz); stoneParts.push(lamp);
  }

  // O'Connell Monument: the stepped plinth with the four figures and the
  // standing figure above, on the south end of O'Connell Street.
  {
    const gx = -43, gz = -182, gy = height(gx, gz);
    for (const [w, h, y] of [[13, 1.2, 0.6], [10, 2.6, 2.5], [7.4, 3.2, 5.4]]) {
      const step = new T.BoxGeometry(w, h, w * 0.82); step.translate(gx, gy + y, gz); stoneParts.push(step);
    }
    const core = new T.CylinderGeometry(1.5, 1.9, 4.2, 10); core.translate(gx, gy + 9.1, gz); bronzeParts.push(core);
    const figure = new T.CapsuleGeometry(1.1, 3.4, 6, 10); figure.translate(gx, gy + 13.4, gz); bronzeParts.push(figure);
    for (const [dx, dz] of [[-4.2, -3.4], [4.2, -3.4], [-4.2, 3.4], [4.2, 3.4]]) {
      const small = new T.CapsuleGeometry(0.75, 2.2, 5, 8); small.translate(gx + dx, gy + 8.4, gz + dz); bronzeParts.push(small);
    }
  }

  // The Spire, up O'Connell Street, tall enough to steer by.
  {
    const gx = -46, gz = -226, gy = height(gx, gz);
    const needle = new T.CylinderGeometry(0.35, 1.7, 118, 12, 1, true); needle.translate(gx, gy + 59, gz); steelParts.push(needle);
    const tip = new T.CylinderGeometry(0.02, 0.4, 3.4, 10); tip.translate(gx, gy + 119.7, gz); steelParts.push(tip);
  }

  // The Larkin statue, arms raised over O'Connell Street.
  {
    const gx = 33, gz = -92, gy = height(gx, gz);
    const plinth = new T.BoxGeometry(2.6, 2.4, 2.6); plinth.translate(gx, gy + 1.2, gz); stoneParts.push(plinth);
    const body = new T.CapsuleGeometry(0.8, 2.6, 5, 8); body.translate(gx, gy + 4.4, gz); bronzeParts.push(body);
    for (const side of [-1, 1]) {
      const arm = new T.BoxGeometry(0.34, 2.1, 0.34);
      arm.rotateZ(side * 0.72); arm.translate(gx + side * 1.1, gy + 6.5, gz); bronzeParts.push(arm);
    }
  }

  // Trinity College's west front on College Green: the long facade, the
  // portico columns, the pediment and the dome behind it.
  {
    const gx = 350, gz = 426, gy = height(gx, gz);
    const front = new T.BoxGeometry(20, 16, 62); front.translate(gx, gy + 8, gz); stoneParts.push(front);
    const wings = new T.BoxGeometry(18, 12, 18);
    for (const side of [-1, 1]) { const w = wings.clone(); w.translate(gx + 2, gy + 6, gz + side * 40); stoneParts.push(w); }
    for (let i = 0; i < 6; i++) {
      const col = new T.CylinderGeometry(0.95, 1.05, 12.4, 10);
      col.translate(gx - 10.6, gy + 6.2, gz + (i - 2.5) * 3.1); stoneParts.push(col);
    }
    const portico = new T.BoxGeometry(4.2, 1.6, 19); portico.translate(gx - 10.4, gy + 13.2, gz); stoneParts.push(portico);
    // The pediment is two sloped slabs, so every stone part stays an indexed
    // box or cylinder and the merge stays valid.
    for (const side of [-1, 1]) {
      const slope = new T.BoxGeometry(3.4, 1.1, 11.4);
      slope.rotateX(side * 0.39); slope.translate(gx - 10.4, gy + 15.9, gz + side * 5.2); stoneParts.push(slope);
    }
    const drum = new T.CylinderGeometry(6.4, 6.4, 5, 16); drum.translate(gx + 4, gy + 18.4, gz); stoneParts.push(drum);
    const dome = new T.SphereGeometry(6.6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(gx + 4, gy + 20.9, gz); stoneParts.push(dome);
  }

  for (const [parts, mat, cast] of [[stoneParts, stoneL, true], [bronzeParts, bronze, true], [steelParts, steel, false]]) {
    if (!parts.length) continue;
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.castShadow = quality && cast; mesh.receiveShadow = true; root.add(mesh);
  }

  // The group sits at the region offset, so everything above stays in map-local
  // metres, the same convention the Courtlough scene uses.
  root.position.set(dublinOffset.x, 0, dublinOffset.z);
  return { root };
}
