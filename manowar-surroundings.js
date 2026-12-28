import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { manowarHeight, manowarBlocked, manowarSurface } from './manowar-layout.js';

// Man O'War surroundings improvement run. Everything sits on the public
// verge and grass opposite the facade or tight to the junction, so mapped
// footprints, road collision and the link layout stay exactly as they were.
// Local coordinates match manowar-scene.js: facade near x 10.4, Old Coach
// Road around x 12 to 17, east lane leaving at z 0, garden grass x 19 plus.
export const SURROUNDINGS_POINTS = {
  fingerpost: [19.3, -5.2],
  garden: [23.5, -11],
  tables: [[23.5, -16], [24, 10.5]],
  bikeRack: [20.2, 18],
  laybyCar: [26, 4.8],
  lamp: [18.4, -6.8],
  festoonPoles: [[17.9, -15], [17.9, 0], [17.9, 15]],
};
const rand = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
function canvasTex(w, h, draw) {
  if (typeof document === 'undefined') {
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const boardTex = (text, arrow) => canvasTex(512, 96, (c, w, h) => {
  c.fillStyle = '#f2ecd8'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#24382c'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
  c.fillStyle = '#16241b'; c.font = 'bold 52px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText((arrow === 'left' ? '<  ' : '') + text + (arrow === 'right' ? '  >' : ''), w / 2, h / 2 + 2);
});
const gravelTex = () => canvasTex(256, 256, (c, w, h) => {
  const r = rand(90210); c.fillStyle = '#8d8674'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const g = 105 + Math.floor(r() * 70);
    c.fillStyle = `rgb(${g + 12},${g + 4},${g - 12})`;
    c.beginPath(); c.ellipse(r() * w, r() * h, 1 + r() * 3.4, 1 + r() * 2.2, r() * 3, 0, 7); c.fill();
  }
});
const slowTex = () => canvasTex(256, 128, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(240,238,228,.88)';
  c.font = 'bold 72px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('SLOW', w / 2, h / 2);
});

export function addManowarSurroundings(root, quality = true, lit = { value: 0 }, wetness = { value: 0 }) {
  const g = new T.Group(); g.name = "Man O'War surroundings"; root.add(g);
  const bins = new Map();
  const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    sphere = new T.IcosahedronGeometry(1, 1), cone = new T.ConeGeometry(0.5, 1, 10),
    torus = new T.TorusGeometry(0.5, 0.035, 6, 18);
  function piece(geo, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    if (!bins.has(m)) bins.set(m, []);
    bins.get(m).push(geo.clone().scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  }
  const B = (m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => piece(box, m, x, y, z, w, h, d, rx, ry, rz);
  const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.94, ...opts });
  const wood = mat(0x7a5c3d), darkWood = mat(0x4c3a28), iron = mat(0x2e322e, { roughness: 0.55, metalness: 0.5 }),
    stone = mat(0x8a8578), stoneDark = mat(0x6d685c), hedge = mat(0x3f5a34), hedgeLight = mat(0x55703f),
    cream = mat(0xe9e1cb), greenPaint = mat(0x27473a, { roughness: 0.65 }), red = mat(0x9c3a30),
    white = mat(0xf0eee4), tyre = mat(0x1e201e, { roughness: 1 }),
    glass = mat(0x33454e, { roughness: 0.18, metalness: 0.25 }),
    carPaint = mat(0x5d7186, { roughness: 0.38, metalness: 0.35 }),
    skin = mat(0xd9a37e), coatA = mat(0x74563a), coatB = mat(0x37505e), trousers = mat(0x3a3f45);
  const bulbMat = new T.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45e, emissiveIntensity: 0.15, roughness: 0.3 });
  const lampMat = new T.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc06a, emissiveIntensity: 0.1, roughness: 0.25 });
  const Y = (x, z) => manowarHeight(x, z);

  // Gravel layby and garden pads, following the surveyed grade.
  const gravel = gravelTex(); gravel.wrapS = gravel.wrapT = T.RepeatWrapping;
  const gravelMat = mat(0xffffff, { map: gravel, polygonOffset: true, polygonOffsetFactor: -1 });
  {
    const pads = [[26, 4.8, 8.5, 4.6], [23.5, -16, 6.4, 5.2], [24, 10.5, 6.4, 5.2], [20.2, 18, 4.6, 3.4], [20.6, -2, 3.6, 7]]
      .map(([x, z, sx, sz]) => new T.CircleGeometry(0.5, 26).scale(sx, sz, 1).rotateX(-Math.PI / 2).translate(x, Y(x, z) + 0.035, z));
    const p = new T.Mesh(mergeGeometries(pads), gravelMat);
    p.receiveShadow = true; p.renderOrder = 1; g.add(p);
  }
  // Mown path from the junction into the garden: pale stepping slabs.
  for (let i = 0; i < 7; i++) {
    const x = 19.6 + i * 0.72, z = -2.4 - i * 1.05;
    B(stone, x, Y(x, z) + 0.045, z, 0.72, 0.07, 0.52, 0, 0.5 + (i % 2) * 0.12);
  }

  // Low dry stone wall and hedge along the opposite verge, gaps at the
  // junction, garden path and bike rack so nothing reads as a barrier.
  const r = rand(481516);
  for (const [z0, z1] of [[-24, -9], [7.5, 15.5], [20.5, 25]]) {
    for (let z = z0; z < z1; z += 0.62) {
      const x = 18.75 + Math.sin(z * 0.7) * 0.08, y = Y(x, z);
      for (let row = 0; row < 3; row++)
        B(row % 2 ? stoneDark : stone, x + (r() - 0.5) * 0.07, y + 0.14 + row * 0.21, z + (row % 2) * 0.3,
          0.42, 0.2, 0.56, 0, (r() - 0.5) * 0.14, (r() - 0.5) * 0.05);
      B(stone, x, y + 0.72, z + 0.28, 0.34, 0.13, 0.5, 0, (r() - 0.5) * 0.2, 0.1);
      if (quality && r() > 0.35)
        piece(sphere, r() > 0.5 ? hedge : hedgeLight, x + 0.62, y + 0.72, z + 0.3,
          0.62 + r() * 0.3, 0.62 + r() * 0.34, 0.72, 0, r() * 3);
    }
  }

  // Fingerpost at the junction: the navigation cue the corner was missing.
  {
    const [x, z] = SURROUNDINGS_POINTS.fingerpost, y = Y(x, z);
    piece(cyl, white, x, y + 1.35, z, 0.13, 2.7, 0.13);
    piece(sphere, iron, x, y + 2.78, z, 0.14, 0.14, 0.14);
    B(stoneDark, x, y + 0.12, z, 0.55, 0.24, 0.55);
    const signs = [
      ["MAN O'WAR", 'left', 2.42, Math.PI / 2],
      ['SKERRIES', 'right', 2.02, Math.PI / 2],
      ['OLD COACH RD', 'right', 1.62, 0],
    ];
    for (const [text, arrow, h, ry] of signs) {
      const board = new T.Mesh(new T.PlaneGeometry(2.15, 0.36),
        mat(0xffffff, { map: boardTex(text, arrow), side: T.DoubleSide, roughness: 0.75 }));
      board.position.set(x + (ry ? 0.045 : 0), y + h, z + (ry ? 0 : 0.045)); board.rotation.y = ry; board.castShadow = quality; g.add(board);
      B(darkWood, x, y + h, z, ry ? 0.04 : 1.9, 0.38, ry ? 1.9 : 0.04);
    }
  }

  // Junction lamp with a warm pool on the road at night.
  const glowTex = canvasTex(128, 128, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  let lampGlow, lampPool;
  {
    const [x, z] = SURROUNDINGS_POINTS.lamp, y = Y(x, z);
    piece(cyl, iron, x, y + 2.1, z, 0.11, 4.2, 0.11);
    B(iron, x - 0.85, y + 4.18, z, 1.8, 0.08, 0.08);
    B(iron, x - 1.65, y + 4.08, z, 0.62, 0.14, 0.3);
    piece(sphere, lampMat, x - 1.65, y + 3.98, z, 0.2, 0.13, 0.13);
    lampGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false }));
    lampGlow.position.set(x - 1.65, y + 3.98, z); lampGlow.scale.set(1.9, 1.9, 1); g.add(lampGlow);
    lampPool = new T.Mesh(new T.CircleGeometry(0.5, 26),
      new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false }));
    lampPool.rotation.x = -Math.PI / 2; lampPool.scale.set(9, 7, 1);
    lampPool.position.set(x - 1.8, Y(x - 1.8, z) + 0.06, z); lampPool.renderOrder = 2; g.add(lampPool);
  }

  // Festoon lights from the facade to verge poles, plus along the poles.
  const wirePts = [];
  const string = (a, b) => {
    const n = quality ? 13 : 8;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, sag = Math.sin(t * Math.PI) * 0.42;
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t];
      if (prev) wirePts.push(...prev, ...p);
      if (i > 0 && i < n) piece(sphere, bulbMat, p[0], p[1] - 0.09, p[2], 0.055, 0.075, 0.055);
      prev = p;
    }
  };
  for (const [x, z] of SURROUNDINGS_POINTS.festoonPoles) {
    const y = Y(x, z);
    piece(cyl, darkWood, x, y + 1.8, z, 0.1, 3.6, 0.1);
    B(darkWood, x, y + 3.58, z, 0.5, 0.07, 0.07);
    string([10.75, Y(10.75, z) + 3.05, z], [x, y + 3.58, z]);
  }
  string([17.9, Y(17.9, -15) + 3.58, -15], [17.9, Y(17.9, 0) + 3.58, 0]);
  string([17.9, Y(17.9, 0) + 3.58, 0], [17.9, Y(17.9, 15) + 3.58, 15]);
  const wireGeo = new T.BufferGeometry();
  wireGeo.setAttribute('position', new T.Float32BufferAttribute(wirePts, 3));
  g.add(new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x22261f })));

  // Picnic tables with parasols, mugs and seated patrons.
  const patrons = [], parasols = [];
  const person = (x, z, ry, coat, seated) => {
    const p = new T.Group(), y = Y(x, z);
    p.position.set(x, y, z); p.rotation.y = ry; g.add(p);
    const local = new Map();
    const add = (geo, m, px, py, pz, sx, sy, sz, rx = 0, rz = 0) => {
      if (!local.has(m)) local.set(m, []);
      local.get(m).push(geo.clone().scale(sx, sy, sz).rotateX(rx).rotateZ(rz).translate(px, py, pz));
      return null;
    };
    const addLive = (geo, m, px, py, pz, sx, sy, sz, rx = 0, rz = 0) => {
      const o = new T.Mesh(geo, m); o.position.set(px, py, pz); o.scale.set(sx, sy, sz);
      o.rotation.x = rx; o.rotation.z = rz; o.castShadow = quality; p.add(o); return o;
    };
    if (seated) {
      add(box, trousers, -0.14, 0.48, 0.22, 0.16, 0.14, 0.52); add(box, trousers, 0.14, 0.48, 0.22, 0.16, 0.14, 0.52);
      add(box, trousers, -0.14, 0.24, 0.46, 0.14, 0.48, 0.14); add(box, trousers, 0.14, 0.24, 0.46, 0.14, 0.48, 0.14);
      add(box, coat, 0, 0.86, 0, 0.46, 0.62, 0.28);
      add(sphere, skin, 0, 1.38, 0.02, 0.17, 0.19, 0.17);
      add(cyl, darkWood, 0, 1.53, 0.02, 0.36, 0.07, 0.36);
      const arm = addLive(box, coat, 0.3, 0.98, 0.3, 0.11, 0.11, 0.5, -0.5);
      addLive(cyl, cream, 0.3, 1.12, 0.52, 0.09, 0.12, 0.09);
      patrons.push({ group: p, arm, baseY: y, phase: r() * 6 });
    } else {
      add(box, trousers, -0.13, 0.45, 0, 0.16, 0.9, 0.18); add(box, trousers, 0.13, 0.45, 0, 0.16, 0.9, 0.18);
      add(box, coat, 0, 1.22, 0, 0.48, 0.68, 0.3);
      add(sphere, skin, 0, 1.78, 0, 0.17, 0.2, 0.17);
      add(box, coat, -0.32, 1.18, 0.05, 0.11, 0.58, 0.11, 0, 0.16);
      const arm = addLive(box, coat, 0.32, 1.2, 0.18, 0.11, 0.11, 0.52, -0.7);
      addLive(cyl, cream, 0.32, 1.36, 0.42, 0.09, 0.12, 0.09);
      patrons.push({ group: p, arm, baseY: y, phase: r() * 6 });
    }
    for (const [m, gs] of local) {
      const indexed = gs.every(geo => geo.index);
      const compat = indexed ? gs : gs.map(geo => geo.index ? geo.toNonIndexed() : geo);
      const o = new T.Mesh(mergeGeometries(compat), m);
      o.castShadow = quality; o.receiveShadow = true; p.add(o);
    }
    return p;
  };
  for (const [x, z] of SURROUNDINGS_POINTS.tables) {
    const y = Y(x, z);
    for (let i = -2; i <= 2; i++) B(wood, x + i * 0.34, y + 0.76, z, 0.3, 0.06, 1.9);
    for (const dx of [-1.05, 1.05]) {
      B(wood, x + dx, y + 0.46, z, 0.34, 0.06, 1.9);
      for (const dz of [-0.75, 0.75]) B(darkWood, x + dx * 0.72, y + 0.38, z + dz, 0.09, 0.76, 0.09, 0, 0, dx > 0 ? 0.5 : -0.5);
    }
    piece(cyl, iron, x, y + 1.55, z, 0.055, 2.3, 0.055);
    const shade = new T.Mesh(cone, greenPaint);
    shade.position.set(x, y + 2.62, z); shade.scale.set(3.1, 0.72, 3.1);
    shade.castShadow = quality; g.add(shade); parasols.push(shade);
    for (const [dx, dz] of [[-0.3, -0.5], [0.28, 0.42], [0.05, -0.05]])
      piece(cyl, cream, x + dx, y + 0.85, z + dz, 0.09, 0.12, 0.09);
  }
  person(22.45, -16.45, Math.PI / 2, coatA, true);
  person(24.55, -15.5, -Math.PI / 2, coatB, true);
  person(22.4, 9.2, 2.6, coatB, false);
  // A patient dog beside the standing patron.
  {
    const x = 23.1, z = 8.7, y = Y(x, z), dog = mat(0x6b5138);
    B(dog, x, y + 0.42, z, 0.62, 0.34, 0.3);
    piece(sphere, dog, x + 0.42, y + 0.58, z, 0.19, 0.17, 0.16);
    B(dog, x + 0.58, y + 0.5, z, 0.22, 0.13, 0.14);
    for (const [dx, dz] of [[-0.22, -0.1], [-0.22, 0.1], [0.22, -0.1], [0.22, 0.1]])
      B(dog, x + dx, y + 0.14, z + dz, 0.09, 0.3, 0.09);
    B(dog, x - 0.42, y + 0.58, z, 0.3, 0.07, 0.07, 0, 0, 0.7);
  }

  // Bike rack with three bikes on the south verge.
  {
    const [x, z] = SURROUNDINGS_POINTS.bikeRack, y = Y(x, z);
    for (let i = 0; i < 4; i++) {
      piece(torus, iron, x, y + 0.42, z - 1.2 + i * 0.8, 0.85, 0.85, 0.85, 0, Math.PI / 2);
    }
    const frameCols = [red, greenPaint, mat(0x2e4a6b)];
    for (let i = 0; i < 3; i++) {
      const bx = x + 0.55, bz = z - 0.8 + i * 0.8, by = Y(bx, bz), m = frameCols[i];
      for (const dz of [-0.42, 0.42]) piece(torus, tyre, bx, by + 0.34, bz + dz, 0.68, 0.68, 0.68, 0, Math.PI / 2);
      B(m, bx, by + 0.62, bz, 0.05, 0.05, 0.78, 0.18);
      B(m, bx, by + 0.5, bz + 0.18, 0.05, 0.05, 0.62, -0.62);
      B(m, bx, by + 0.52, bz - 0.2, 0.05, 0.05, 0.55, 0.72);
      B(darkWood, bx, by + 0.82, bz - 0.34, 0.2, 0.05, 0.26);
      B(iron, bx, by + 0.84, bz + 0.44, 0.44, 0.04, 0.05);
    }
  }

  // One parked hatchback in the gravel layby, lights warm at night.
  let carLights;
  {
    const [x, z] = SURROUNDINGS_POINTS.laybyCar, y = Y(x, z);
    B(carPaint, x, y + 0.55, z, 4.1, 0.62, 1.78);
    B(carPaint, x - 0.15, y + 1.08, z, 2.15, 0.58, 1.62);
    B(glass, x - 0.15, y + 1.12, z, 2.0, 0.42, 1.66);
    B(carPaint, x - 0.15, y + 1.4, z, 2.2, 0.09, 1.68);
    for (const [dx, dz] of [[-1.35, -0.82], [-1.35, 0.82], [1.35, -0.82], [1.35, 0.82]]) {
      piece(cyl, tyre, x + dx, y + 0.34, z + dz, 0.68, 0.24, 0.68, Math.PI / 2);
      piece(cyl, cream, x + dx, y + 0.34, z + dz * 1.04, 0.34, 0.05, 0.34, Math.PI / 2);
    }
    carLights = new T.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd9a0, emissiveIntensity: 0.05, roughness: 0.3 });
    for (const dz of [-0.58, 0.58]) {
      piece(sphere, carLights, x + 2.06, y + 0.66, z + dz, 0.09, 0.13, 0.2);
      B(red, x - 2.06, y + 0.68, z + dz, 0.05, 0.14, 0.34);
    }
    B(white, x + 2.07, y + 0.42, z, 0.04, 0.16, 0.72);
    for (const dz of [-0.94, 0.94]) B(carPaint, x + 0.75, y + 1.02, z + dz, 0.3, 0.16, 0.08);
  }

  // Reflective delineator posts and a SLOW marking on the east approach.
  for (const z of [-30, -21, 21, 30]) {
    const x = 17.55, y = Y(x, z);
    B(white, x, y + 0.45, z, 0.13, 0.9, 0.13);
    B(red, x + 0.075, y + 0.72, z, 0.03, 0.16, 0.1);
  }
  {
    const slow = new T.Mesh(new T.PlaneGeometry(3.4, 1.7).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: slowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    slow.rotation.y = Math.PI / 2;
    slow.position.set(29, Y(29, 0.2) + 0.075, 0.2); slow.renderOrder = 2; g.add(slow);
  }

  // Drainage ditch with reeds behind the wall, wet sheen in rain.
  const ditchMat = mat(0x46523e, { roughness: 0.55 });
  for (let z = -26; z < 26; z += 2) {
    if (Math.abs(z) < 4) continue;
    const x = 20.9 + Math.sin(z * 0.35) * 0.3;
    B(ditchMat, x, Y(x, z) + 0.02, z + 1, 0.85, 0.05, 2.05, 0, Math.cos(z * 0.35) * 0.1);
    if (quality) for (let i = 0; i < 5; i++) {
      const rx = x + (r() - 0.5) * 0.7, rz = z + r() * 2;
      B(hedgeLight, rx, Y(rx, rz) + 0.32, rz, 0.035, 0.65 + r() * 0.4, 0.035, (r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.24);
    }
  }

  // Meadow detail: grass tufts and wildflowers on garden grass only.
  if (quality) {
    const petals = [mat(0xf2ead0), mat(0xe8c84a), mat(0xc46a8a)];
    for (let i = 0; i < 420; i++) {
      const x = 19 + r() * 13, z = -27 + r() * 54;
      if (manowarBlocked(x, z) || manowarSurface(x, z) !== 'grass') continue;
      const y = Y(x, z);
      B(r() > 0.5 ? hedge : hedgeLight, x, y + 0.09, z, 0.05, 0.18 + r() * 0.16, 0.05, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5);
      if (r() > 0.72) piece(sphere, petals[Math.floor(r() * 3)], x, y + 0.24, z, 0.045, 0.04, 0.045);
    }
  }

  // Two crows on the wall, hopping and turning their heads.
  const crows = [];
  for (const [x, z] of [[18.75, -14], [18.8, 11]]) {
    const crow = new T.Group(), y = Y(x, z);
    crow.position.set(x, y + 0.82, z); g.add(crow);
    const body = new T.Mesh(sphere, mat(0x1d1f22)); body.scale.set(0.3, 0.2, 0.17); crow.add(body);
    const head = new T.Mesh(sphere, mat(0x24262a)); head.position.set(0.24, 0.14, 0); head.scale.set(0.12, 0.11, 0.11); crow.add(head);
    const beak = new T.Mesh(cone, mat(0x3a3d40)); beak.position.set(0.4, 0.13, 0); beak.scale.set(0.07, 0.18, 0.07); beak.rotation.z = -Math.PI / 2; crow.add(beak);
    const tail = new T.Mesh(box, mat(0x1d1f22)); tail.position.set(-0.34, 0.02, 0); tail.scale.set(0.34, 0.04, 0.14); tail.rotation.z = 0.35; crow.add(tail);
    crows.push({ group: crow, head, baseY: y + 0.82, phase: r() * 6 });
  }

  for (const [m, gs] of bins) {
    const indexed = gs.every(geo => geo.index);
    const compat = indexed ? gs : gs.map(geo => geo.index ? geo.toNonIndexed() : geo);
    const o = new T.Mesh(mergeGeometries(compat), m);
    o.castShadow = quality; o.receiveShadow = true; g.add(o);
  }
  let detailCount = 0; g.traverse(o => { if (o.isMesh || o.isSprite || o.isLineSegments) detailCount++; });
  // Patrons, parasols and crows move every frame, so this group is never baked.
  g.userData.dynamic = true;
  return {
    group: g, detailCount,
    update(time = 0) {
      const glow = lit.value;
      bulbMat.emissiveIntensity = 0.12 + glow * 2.1;
      lampMat.emissiveIntensity = 0.08 + glow * 2.4;
      lampGlow.material.opacity = glow * 0.55;
      lampPool.material.opacity = glow * 0.34;
      carLights.emissiveIntensity = 0.05 + glow * 0.55;
      ditchMat.roughness = 0.55 - wetness.value * 0.38;
      for (const p of patrons) {
        p.group.position.y = p.baseY + Math.sin(time * 1.6 + p.phase) * 0.012;
        p.arm.rotation.x = -0.55 + Math.sin(time * 0.7 + p.phase) * 0.16;
      }
      parasols.forEach((s, i) => { s.rotation.z = Math.sin(time * 0.9 + i * 2.1) * 0.018; });
      for (const c of crows) {
        const hop = Math.max(0, Math.sin(time * 1.3 + c.phase)) ** 8;
        c.group.position.y = c.baseY + hop * 0.09;
        c.group.rotation.y = Math.sin(time * 0.45 + c.phase) * 0.8;
        c.head.rotation.z = Math.sin(time * 2.2 + c.phase) * 0.28;
      }
    },
  };
}
