import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { manowarHeight as height } from './manowar-layout.js';

// Man O'War photorealism overlay. Separate module so Sones keeps
// manowar-scene.js and manowar-layout.js in draft #30. Everything here is
// surface detail in the pub house frame: x along the frontage, y up,
// z out toward the road. Footprint, collision and mapped geometry untouched.
const rand = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
export const PHOTO_WINDOWS = [
  ...[-16.25, -12.32, -4.83, -0.92, 3.42].map(x => [x, 1.42, 0.56, 0.91]),
  [5.85, 1.34, 0.62, 1.04], [10.85, 1.34, 0.62, 1.04],
  [5.85, 2.82, 0.58, 0.71], [10.85, 2.82, 0.58, 0.71],
];
export const PHOTO_DOORS = [[-8.45, 0.91], [8.05, 1.03], [16.34, 1.18]];
const SECTIONS = [[-19.03, 2.33, 2.31], [2.34, 13.06, 3.54], [13.0, 20.03, 2.68]];

function canvasTex(w, h, draw) {
  if (typeof document === 'undefined') {
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.needsUpdate = true; return t;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Weathering alpha overlay: damp base, rain streaks under the eaves line,
// hairline cracks, patch repairs and algae in the shaded corners.
function weatheringTex(seed) {
  return canvasTex(1024, 256, (c, w, h) => {
    const r = rand(seed); c.clearRect(0, 0, w, h);
    const damp = c.createLinearGradient(0, h * 0.62, 0, h);
    damp.addColorStop(0, 'rgba(74,78,58,0)'); damp.addColorStop(1, 'rgba(58,64,46,.52)');
    c.fillStyle = damp; c.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 90; i++) { // streaks running down from the top
      const x = r() * w, len = 30 + r() * 150, wd = 1 + r() * 5;
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, `rgba(70,66,52,${0.10 + r() * 0.16})`); g.addColorStop(1, 'rgba(70,66,52,0)');
      c.fillStyle = g; c.fillRect(x, 0, wd, len);
    }
    for (let i = 0; i < 26; i++) { // patch repairs, slightly off-tone render
      c.fillStyle = `rgba(${196 + r() * 30},${190 + r() * 26},${168 + r() * 22},${0.10 + r() * 0.13})`;
      c.beginPath(); c.ellipse(r() * w, r() * h, 18 + r() * 70, 10 + r() * 34, r() * 3, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(60,56,44,.4)'; // hairline cracks
    for (let i = 0; i < 14; i++) {
      let x = r() * w, y = r() * h * 0.5; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 14; y += 8 + r() * 16; c.lineTo(x, y); } c.stroke();
    }
    for (let i = 0; i < 2600; i++) { // render grain and pitting
      c.fillStyle = r() < 0.5 ? 'rgba(90,84,66,.13)' : 'rgba(255,252,240,.12)';
      c.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
    for (let i = 0; i < 40; i++) { // algae flecks low down
      c.fillStyle = `rgba(70,96,52,${0.10 + r() * 0.2})`;
      c.beginPath(); c.ellipse(r() * w, h * (0.8 + r() * 0.2), 4 + r() * 16, 2 + r() * 6, 0, 0, 7); c.fill();
    }
  });
}
function stoneTex() {
  return canvasTex(512, 128, (c, w, h) => {
    const r = rand(90210); c.fillStyle = '#5d5a4e'; c.fillRect(0, 0, w, h);
    for (let row = 0; row < 3; row++) for (let i = -1; i < 9; i++) {
      const x = (i + (row % 2) * 0.5) * 64, y = row * 43, g = 96 + Math.floor(r() * 34);
      c.fillStyle = `rgb(${g + 14},${g + 8},${g - 6})`; c.fillRect(x + 2, y + 2, 60, 39);
      c.fillStyle = 'rgba(255,250,230,.16)'; c.fillRect(x + 2, y + 2, 60, 3);
      c.fillStyle = 'rgba(30,30,24,.28)'; c.fillRect(x + 2, y + 36, 60, 5);
      for (let j = 0; j < 26; j++) { c.fillStyle = r() < 0.5 ? 'rgba(40,40,32,.18)' : 'rgba(230,224,200,.14)'; c.fillRect(x + 3 + r() * 57, y + 3 + r() * 36, 2, 2); }
    }
  });
}
function woodTex(base = '#5d4630') {
  return canvasTex(256, 256, (c, w, h) => {
    const r = rand(4711); c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) {
      const v = Math.sin(x * 0.24 + Math.sin(x * 0.021) * 6) * 14 + (r() - 0.5) * 16;
      c.fillStyle = `rgba(${86 + v},${62 + v * 0.8},${40 + v * 0.6},.55)`; c.fillRect(x, 0, 2, h);
    }
    for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h; c.strokeStyle = 'rgba(42,28,16,.55)'; c.beginPath(); c.ellipse(x, y, 3 + r() * 5, 6 + r() * 9, 0, 0, 7); c.stroke(); }
    for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(30,20,12,.5)'; c.fillRect(i * 52 + 50, 0, 2, h); } // plank seams
    const g = c.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(40,44,30,0)'); g.addColorStop(1, 'rgba(40,44,30,.4)');
    c.fillStyle = g; c.fillRect(0, h * 0.7, w, h * 0.3);
  });
}
// Window glass: sky reflection diagonal, curtains, warm interior silhouettes.
function glassTex(seed) {
  return canvasTex(128, 192, (c, w, h) => {
    const r = rand(seed);
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#9fb4b8'); g.addColorStop(0.42, '#5d6d6e'); g.addColorStop(0.58, '#39423f'); g.addColorStop(1, '#232a26');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(238,230,205,.88)'; // curtains
    for (const side of [0, 1]) for (let i = 0; i < 6; i++) {
      const x = side ? w - 8 - i * 5 : 3 + i * 5;
      c.fillRect(x, 0, 3.4, h * (0.72 + Math.sin(i * 1.7) * 0.05));
    }
    c.fillStyle = 'rgba(238,230,205,.5)'; c.fillRect(0, 0, w, 10); // pelmet shadow line
    c.fillStyle = 'rgba(20,16,10,.55)'; // interior silhouettes: bottles, a lamp, heads
    for (let i = 0; i < 5; i++) { const x = 18 + i * 22 + r() * 6; c.fillRect(x, h * 0.66, 5, h * 0.2); c.fillRect(x + 1.4, h * 0.6, 2.2, h * 0.07); }
    c.beginPath(); c.ellipse(w * 0.68, h * 0.8, 9, 11, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(w * 0.3, h * 0.84, 8, 10, 0, 0, 7); c.fill();
    const sheen = c.createLinearGradient(0, 0, w, h * 0.7);
    sheen.addColorStop(0, 'rgba(255,255,255,.34)'); sheen.addColorStop(0.35, 'rgba(255,255,255,.05)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0)');
    c.fillStyle = sheen; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(r() * w, r() * h, 1.3, 2.6); } // rain flecks on glass
  });
}
function boardTex(lines, bg = '#22392e', fg = '#f0e2bc') {
  return canvasTex(1024, 160, (c, w, h) => {
    const r = rand(31337); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,244,210,.07)'; c.fillRect(r() * w, r() * h, 2, 2); }
    c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${lines.length > 1 ? 58 : 74}px Georgia`;
    lines.forEach((line, i) => c.fillText(line, w / 2, h * (lines.length > 1 ? 0.32 + i * 0.38 : 0.52)));
  });
}
function glowTex() {
  return canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,196,110,.95)'); g.addColorStop(0.35, 'rgba(255,166,77,.38)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}
function shadowTex() {
  return canvasTex(256, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(18,20,14,.55)'); g.addColorStop(1, 'rgba(18,20,14,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

export function addManowarPhotorealism(root, quality = true, lit = { value: 0 }, wetness = { value: 0 }) {
  const house = new T.Group(); house.name = "Man O'War photorealism";
  house.position.set(10.41, height(10.41, -0.15) - 0.15, -0.1);
  house.rotation.y = Math.PI / 2 + 0.013; house.scale.x = -1; root.add(house);
  const bins = new Map();
  const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    sphere = new T.IcosahedronGeometry(1, 1);
  function piece(g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    if (!bins.has(m)) bins.set(m, []);
    bins.get(m).push(g.clone().scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  }
  const B = (m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => piece(box, m, x, y, z, w, h, d, rx, ry, rz);
  const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.92, ...opts });
  const stone = mat(0xffffff, { map: stoneTex() }); stone.map.wrapS = T.RepeatWrapping;
  const wood = mat(0xffffff, { map: woodTex() });
  const darkWood = mat(0x8a7458, { map: woodTex('#463322') });
  const iron = mat(0x2c2e2a, { roughness: 0.55, metalness: 0.55 });
  const brass = mat(0xb08a3e, { roughness: 0.32, metalness: 0.85 });
  const lead = mat(0x596066, { roughness: 0.6, metalness: 0.3 });
  const cream = mat(0xe9e1cb), greenPaint = mat(0x27473a, { roughness: 0.62 });
  const moss = mat(0x55663c), leaf = mat(0x46583a), terra = mat(0x9a5a40);

  // Weathering overlays and stone plinth, split around the doors.
  SECTIONS.forEach(([a, b, h], i) => {
    const tex = weatheringTex(6000 + i * 977);
    const m = new T.Mesh(new T.PlaneGeometry(b - a, h),
      new T.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.position.set((a + b) / 2, h / 2 - 0.12, 0.018); m.renderOrder = 1; house.add(m);
  });
  const plinthSegs = [[-19.03, -9.0], [-7.9, 7.45], [8.65, 15.68], [17.0, 20.03]];
  for (const [a, b] of plinthSegs) {
    const p = new T.Mesh(new T.PlaneGeometry(b - a, 0.62), stone);
    p.position.set((a + b) / 2, 0.19, 0.028); p.receiveShadow = true; house.add(p);
    B(cream, (a + b) / 2, 0.53, 0.05, b - a, 0.07, 0.1); // plinth cap
  }
  // Quoins, string courses, gutters and downpipes.
  for (const x of [-18.9, 2.2, 12.93, 19.9]) for (let i = 0; i < 6; i++)
    B(i % 2 ? cream : stone, x, 0.55 + i * 0.42, 0.05, 0.34, 0.38, 0.1);
  B(cream, 7.7, 2.18, 0.05, 10.7, 0.09, 0.1); B(cream, 16.5, 2.02, 0.05, 7.0, 0.09, 0.1);
  for (const [a, b, y] of [[-19.1, 2.4, 2.28], [2.3, 13.1, 3.45], [13.0, 20.1, 2.6]]) {
    piece(cyl, iron, (a + b) / 2, y, 0.3, 0.11, b - a, 0.11, 0, 0, Math.PI / 2); // gutter
    B(darkWood, (a + b) / 2, y + 0.09, 0.16, b - a, 0.14, 0.05); // fascia
  }
  for (const [x, top] of [[-18.6, 2.28], [1.9, 2.28], [12.7, 3.45], [19.7, 2.6]]) {
    piece(cyl, iron, x, top / 2, 0.17, 0.09, top, 0.09);
    piece(cyl, iron, x, 0.16, 0.3, 0.09, 0.42, 0.09, 0.7); // shoe
    for (let i = 1; i < 4; i++) B(iron, x, top * i / 4, 0.12, 0.14, 0.04, 0.12);
  }
  // Ridge caps, chimney flashing and pots, moss on the front slopes.
  for (const [a, b, y, z] of [[-16.4, 0.1, 4.5, -3.18], [4.9, 10.5, 5.33, -4.62], [14.6, 18.4, 4.12, -5.4]])
    piece(cyl, lead, (a + b) / 2, y, z, 0.24, b - a, 0.24, 0, 0, Math.PI / 2);
  for (const [x, y, z] of [[-16.65, 3.74, -2.9], [0.18, 3.82, -2.9], [10.25, 4.53, -4.09]]) {
    B(lead, x, y - 0.32, z, 0.86, 0.16, 0.94);
    for (const dx of [-0.17, 0.17]) piece(cyl, terra, x + dx, y + 0.95, z, 0.2, 0.42, 0.2);
  }
  if (quality) {
    const r = rand(777);
    for (let i = 0; i < 26; i++) { // moss patches, slate sections only
      const tall = i % 2 === 0, x = tall ? 3.4 + r() * 9 : 13.6 + r() * 5.8;
      const y = tall ? 3.62 + r() * 1.2 : 2.78 + r() * 0.9, z = 0.1 - (y - (tall ? 3.54 : 2.68)) * 2.6;
      piece(sphere, moss, x, y, z, 0.3 + r() * 0.55, 0.05, 0.22 + r() * 0.3, tall ? 0.36 : 0.3);
    }
  }
  // Glass overlays with curtains and interior life. Emissive rises at night.
  const glassMats = [];
  PHOTO_WINDOWS.forEach(([x, y, w, h], i) => {
    const tex = glassTex(1200 + i * 331);
    const m = new T.MeshStandardMaterial({ map: tex, emissive: 0xffb45e, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.18, metalness: 0.1 });
    glassMats.push(m);
    const p = new T.Mesh(new T.PlaneGeometry(w, h), m);
    p.position.set(x, y, 0.165); p.scale.x = -1; house.add(p);
    B(iron, x, y + h / 2 + 0.09, 0.1, w + 0.24, 0.05, 0.16); // drip bar
  });
  // Doors: wood grain, brass, letterbox, kick plate, step wear.
  for (const [x, w] of PHOTO_DOORS) {
    const p = new T.Mesh(new T.PlaneGeometry(w - 0.06, 1.96), wood);
    p.position.set(x, 1.03, 0.205); house.add(p);
    B(brass, x, 0.92, 0.24, 0.34, 0.09, 0.03); B(brass, x + w / 2 - 0.16, 1.05, 0.25, 0.05, 0.16, 0.05);
    B(iron, x, 0.16, 0.22, w - 0.1, 0.22, 0.02);
    B(stone, x, 0.03, 0.55, w + 0.5, 0.07, 0.85);
  }
  // Signage: fascia board, hanging sign, menu board. Text planes flip back
  // against the mirrored house frame so lettering reads correctly.
  const fascia = new T.Mesh(new T.PlaneGeometry(11.5, 0.62),
    mat(0xffffff, { map: boardTex(["MAN O'WAR · COURTLOUGH"]), roughness: 0.7 }));
  fascia.position.set(-8.2, 2.02, 0.14); fascia.scale.x = -1; house.add(fascia);
  B(iron, 4.35, 2.62, 0.55, 0.05, 0.05, 1.1); B(iron, 4.35, 2.38, 1.02, 0.04, 0.42, 0.04);
  const hangTex = boardTex(["MAN O'WAR", 'EST. COURTLOUGH']);
  const hang = new T.Mesh(new T.PlaneGeometry(1.05, 0.66),
    mat(0xffffff, { map: hangTex, side: T.DoubleSide, roughness: 0.7 }));
  hang.position.set(4.35, 1.98, 1.02); hang.rotation.y = Math.PI / 2; house.add(hang);
  const menu = new T.Mesh(new T.PlaneGeometry(0.62, 0.92),
    mat(0xffffff, { map: boardTex(['FOOD', 'ALL DAY'], '#2b2b26', '#e8dcc0'), roughness: 0.8 }));
  menu.position.set(-6.9, 0.52, 0.85); menu.rotation.x = -0.16; menu.scale.x = -1; house.add(menu);
  B(darkWood, -6.9, 0.5, 0.78, 0.7, 1.0, 0.05, -0.16);
  // Foreground life tight to the wall: barrels, crates, bench, planters.
  for (const x of [-11.6, -10.85, 12.1]) {
    piece(cyl, wood, x, 0.42, 0.72, 0.62, 0.84, 0.62);
    for (const y of [0.14, 0.42, 0.7]) piece(cyl, iron, x, y, 0.72, 0.65, 0.05, 0.65);
  }
  for (const [x, y, ry] of [[14.6, 0.26, 0.1], [14.62, 0.78, -0.14], [15.35, 0.26, 0.3]])
    B(darkWood, x, y, 0.68, 0.66, 0.5, 0.55, 0, ry);
  B(wood, -1.9, 0.46, 0.78, 1.9, 0.07, 0.42); B(wood, -1.9, 0.82, 0.6, 1.9, 0.34, 0.06, -0.12);
  for (const dx of [-0.8, 0.8]) B(iron, -1.9 + dx, 0.22, 0.78, 0.07, 0.44, 0.4);
  for (const x of [-14.9, 6.4, 18.6]) {
    piece(cyl, terra, x, 0.3, 0.7, 0.56, 0.6, 0.56);
    piece(sphere, leaf, x, 0.82, 0.7, 0.42, 0.38, 0.42);
    if (quality) for (let i = 0; i < 5; i++)
      piece(sphere, mat(0xa8443a), x + Math.sin(i * 2.4) * 0.3, 0.92 + Math.cos(i * 1.9) * 0.14, 0.7 + Math.cos(i * 2.4) * 0.3, 0.07, 0.07, 0.07);
  }
  // Contact shadow along the facade, puddles on the paving, drain grate.
  const contact = new T.Mesh(new T.PlaneGeometry(39.5, 1.7),
    new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.rotation.z = Math.PI;
  contact.position.set(0.5, 0.025, 0.85); contact.renderOrder = 1; house.add(contact);
  const puddleMat = new T.MeshStandardMaterial({ color: 0x8fa5a8, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.35, depthWrite: false });
  const puddles = [];
  for (const [x, z, sx, sz] of [[-5.5, 1.7, 2.6, 0.9], [3.2, 2.1, 1.9, 0.7], [11.5, 1.6, 2.3, 0.8], [17.8, 2.0, 1.6, 0.6]]) {
    const p = new T.Mesh(new T.CircleGeometry(0.5, 24), puddleMat);
    p.rotation.x = -Math.PI / 2; p.scale.set(sx, sz, 1); p.position.set(x, 0.03, z);
    p.renderOrder = 2; house.add(p); puddles.push(p);
  }
  B(iron, 0.6, 0.035, 1.35, 0.7, 0.03, 0.4);
  for (let i = 0; i < 6; i++) B(lead, 0.35 + i * 0.1, 0.055, 1.35, 0.035, 0.012, 0.34);
  // Lantern glow sprites at the existing wall lamps, chimney smoke.
  const glow = glowTex(), lanterns = [];
  for (const [x, y] of [[-9.22, 1.95], [-7.69, 1.95], [7.3, 2.14], [8.78, 2.14]]) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, opacity: 0, depthWrite: false }));
    s.position.set(x, y, 0.42); s.scale.set(1.5, 1.5, 1); house.add(s); lanterns.push(s);
  }
  const smoke = [];
  if (quality) for (let i = 0; i < 7; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xcfd4d2, transparent: true, opacity: 0.1, depthWrite: false }));
    s.userData.phase = i / 7; house.add(s); smoke.push(s);
  }
  for (const [m, gs] of bins) {
    const indexed = gs.every(g => g.index);
    const compat = indexed ? gs : gs.map(g => g.index ? g.toNonIndexed() : g);
    const o = new T.Mesh(mergeGeometries(compat), m);
    o.castShadow = quality; o.receiveShadow = true; house.add(o);
  }
  let detailCount = 0; house.traverse(o => { if (o.isMesh || o.isSprite) detailCount++; });
  return {
    group: house, detailCount,
    update(time = 0) {
      const glowLevel = lit.value;
      for (const m of glassMats) m.emissiveIntensity = glowLevel * 0.85;
      for (const s of lanterns) s.material.opacity = glowLevel * 0.8;
      puddleMat.opacity = 0.2 + wetness.value * 0.5;
      for (const s of smoke) {
        const t = (time * 0.05 + s.userData.phase) % 1;
        s.position.set(0.18 + t * 2.6, 5.1 + t * 2.4, -2.9 - t * 0.7);
        const sc = 0.7 + t * 2.2; s.scale.set(sc, sc, 1);
        s.material.opacity = 0.13 * (1 - t) * Math.min(1, t * 6);
      }
    },
  };
}
