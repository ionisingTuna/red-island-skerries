import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { manowarHeight as height } from './manowar-layout.js';

// Courtlough shooting grounds, north-west of the pub along the lane. The real
// place is a clay target ground with covered layouts, trap houses, a high tower
// and a clubhouse, so the mapped tracks and sheds get that furniture. Visual
// only: collision stays with the surveyed manowar data.
export function addManowarRange(root, quality = true, lit = { value: 0 }) {
  const g = new T.Group(); g.name = 'Courtlough shooting grounds'; root.add(g);
  const bins = new Map();
  const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    disc = new T.CylinderGeometry(0.5, 0.5, 1, 14);
  const piece = (geo, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    if (!bins.has(m)) bins.set(m, []);
    bins.get(m).push(geo.clone().scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  };
  const B = (m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => piece(box, m, x, y, z, w, h, d, rx, ry, rz);
  const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.92, ...opts });
  const gravel = mat(0x9a9484), timber = mat(0x6f5439), darkTimber = mat(0x4a3826),
    iron = mat(0x33383a, { roughness: 0.55, metalness: 0.45 }),
    clayRed = mat(0xb4522f, { roughness: 0.75 }), signGreen = mat(0x2c4a35),
    cream = mat(0xe7dfc8), white = mat(0xf2efe6), felt = mat(0x394b41);
  const Y = (x, z) => height(x, z);

  // Gravel apron and car park in front of the clubhouse sheds.
  const pad = [[-500, -812, 17, 11], [-528, -820, 11, 8], [-548, -870, 9, 7]]
    .map(([x, z, sx, sz]) => new T.CircleGeometry(0.5, 24).scale(sx, sz, 1).rotateX(-Math.PI / 2).translate(x, Y(x, z) + 0.04, z));
  const apron = new T.Mesh(mergeGeometries(pad), gravel);
  apron.receiveShadow = true; apron.renderOrder = 1; g.add(apron);

  // Covered stands: four posts, a flat roof and a shooting rail, facing the
  // layouts to the north-west.
  const stands = [[-470, -872, 0.4], [-486, -886, 0.35], [-503, -897, 0.3], [-520, -905, 0.25], [-537, -908, 0.2]];
  for (const [x, z, ry] of stands) {
    const y = Y(x, z), w = 3.6, d = 2.7, h = 2.45;
    for (const [dx, dz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]])
      B(darkTimber, x + dx, y + h / 2, z + dz, 0.13, h, 0.13);
    B(timber, x, y + h + 0.09, z, w + 0.5, 0.16, d + 0.5, 0, ry);
    B(timber, x, y + h + 0.24, z, w + 0.2, 0.14, d + 0.2, 0, ry);
    B(timber, x, y + 1.02, z - d / 2 + 0.16, w - 0.2, 0.11, 0.16); // rail
    B(cream, x - 0.6, y + 1.85, z - d / 2 + 0.2, 0.5, 0.34, 0.05); // stand number board
  }
  // Trap houses in front of each stand, with a scatter of spent clays.
  for (const [x, z] of stands.map(([x, z]) => [x - 6, z - 25])) {
    const y = Y(x, z);
    B(felt, x, y + 0.55, z, 2.1, 1.1, 1.5);
    B(darkTimber, x, y + 1.16, z, 2.3, 0.12, 1.7);
  }
  // High tower for the driven targets.
  {
    const x = -546, z = -932, y = Y(x, z), h = 9.2;
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]])
      B(iron, x + dx, y + h / 2, z + dz, 0.16, h, 0.16);
    for (let i = 1; i <= 4; i++) {
      const y2 = y + i * (h / 5);
      B(iron, x, y2, z - 1.5, 3.2, 0.09, 0.09);
      B(iron, x, y2, z + 1.5, 3.2, 0.09, 0.09);
      B(iron, x - 1.5, y2, z, 0.09, 0.09, 3.2);
      B(iron, x + 1.5, y2, z, 0.09, 0.09, 3.2);
    }
    B(timber, x, y + h + 0.1, z, 3.6, 0.18, 3.6);
    B(cream, x, y + h + 1.1, z, 0.9, 1.6, 0.06);
  }
  // Safety fence along the lane side of the car park, kept clear of the stands
  // and of the lane itself, and the entrance sign.
  for (let x = -452; x >= -556; x -= 5.5) {
    const z = -798, y = Y(x, z);
    B(darkTimber, x, y + 0.62, z, 0.1, 1.24, 0.1);
    B(white, x - 2.7, y + 1.02, z, 5.5, 0.09, 0.06);
    B(white, x - 2.7, y + 0.58, z, 5.5, 0.09, 0.06);
  }
  {
    const x = -492, z = -806, y = Y(x, z);
    B(darkTimber, x - 1.4, y + 1.1, z, 0.14, 2.2, 0.14);
    B(darkTimber, x + 1.4, y + 1.1, z, 0.14, 2.2, 0.14);
    B(signGreen, x, y + 1.72, z + 0.02, 3.4, 0.9, 0.08);
    B(cream, x, y + 1.72, z + 0.07, 3.0, 0.16, 0.02);
  }
  // Spent clays and a few marker flags on the layouts.
  if (quality) for (let i = 0; i < 60; i++) {
    const x = -470 - (i % 12) * 6.4 - (i % 3) * 1.6, z = -895 - Math.floor(i / 12) * 7.5;
    piece(disc, clayRed, x, Y(x, z) + 0.03, z, 0.22, 0.03, 0.22, 0, i * 0.9);
  }
  for (const [m, gs] of bins) {
    const o = new T.Mesh(mergeGeometries(gs), m);
    o.castShadow = quality; o.receiveShadow = true; g.add(o);
  }
  // Two low lamps at the clubhouse, dark until the light presets lift them.
  const lampMat = new T.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc06a, emissiveIntensity: 0, roughness: 0.3 });
  for (const [x, z] of [[-494, -816], [-514, -822]]) {
    const y = Y(x, z);
    const post = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, 3.1, 8), iron);
    post.position.set(x, y + 1.55, z); g.add(post);
    const head = new T.Mesh(new T.BoxGeometry(0.44, 0.16, 0.3), lampMat);
    head.position.set(x, y + 3.1, z); g.add(head);
  }
  return { root: g, lamps: [lampMat] };
}
