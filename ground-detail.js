import * as T from 'three';
import { manowarOffset, manowarHeight, manowarSurface } from './manowar-layout.js';

// Grass, fields and roads detail pass. Pure helpers first so the layout
// rules are unit testable without a renderer. Everything here is visual
// only: no collision, layout or surface classification changes.
export function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
// Courtlough farmland parcels cycle through pasture, crop rows, ploughed
// soil and rough grazing so neighbouring fields read as different uses.
export function parcelStyle(id) {
  const kinds = ['pasture', 'crop', 'plough', 'rough', 'pasture', 'crop'];
  return kinds[Math.abs(id) % kinds.length];
}
export function puddleOpacity(wetness) {
  return wetness <= .03 ? 0 : .14 + .52 * Math.min(1, wetness);
}
export function meadowCandidate(x, z, shore, hard) {
  return shore > 8 && !hard && x > -225 && x < 245 && z > -285 && z < 305;
}

function instanced(geo, mat, rows, name) {
  const mesh = new T.InstancedMesh(geo, mat, rows.length);
  const o = new T.Object3D(), colour = new T.Color();
  rows.forEach(([x, y, z, yaw, sx, sy, sz, hue, sat, light], i) => {
    o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.set(sx, sy, sz);
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    colour.setHSL(hue, sat, light); mesh.setColorAt(i, colour);
  });
  mesh.name = name; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

export function makeGroundDetail(scene, { quality, wetness, terrain, shore, hardSurface }) {
  const root = new T.Group(); root.name = 'Grass fields roads detail'; scene.add(root);
  const r = seeded(20261223);
  // Meadow tufts and wildflowers on coastal grass, away from paths and
  // hard surfaces. Two instanced draws total, phone counts roughly halved.
  const tufts = [], flowers = [];
  const tuftTarget = quality ? 950 : 380, flowerTarget = quality ? 520 : 200;
  let guard = 0;
  while ((tufts.length < tuftTarget || flowers.length < flowerTarget) && guard++ < 26000) {
    const x = -225 + r() * 470, z = -285 + r() * 590;
    if (!meadowCandidate(x, z, shore(x, z), hardSurface(x, z))) continue;
    // Cluster into drifts rather than an even sprinkle.
    const drift = Math.sin(x * .045 + z * .03) * Math.sin(z * .06 - x * .02);
    if (r() > .35 + drift * .45) continue;
    const y = terrain(x, z);
    if (tufts.length < tuftTarget) {
      const s = .5 + r() * .8;
      tufts.push([x, y - .006, z, r() * 6.28, s, .55 + r() * .75, s,
        .19 + r() * .07, .34 + r() * .3, .3 + r() * .2]);
    }
    if (flowers.length < flowerTarget && r() < .62) {
      const fx = x + (r() - .5) * 1.6, fz = z + (r() - .5) * 1.6;
      if (!meadowCandidate(fx, fz, shore(fx, fz), hardSurface(fx, fz))) continue;
      const s = .55 + r() * .7;
      // Buttercup yellow, clover pink-white and a little speedwell blue.
      const pick = r();
      const [hue, sat, light] = pick < .45 ? [.13, .82, .55] : pick < .8 ? [.93, .38, .78] : [.62, .5, .62];
      flowers.push([fx, terrain(fx, fz) + .16 * s, fz, r() * 6.28, s, s, s, hue, sat, light]);
    }
  }
  // A low group of separate blades breaks up the ground without making solid spikes.
  const tuftGeo = new T.BufferGeometry();
  tuftGeo.setAttribute('position', new T.Float32BufferAttribute([
    -.048, 0, .014, -.026, 0, .014, -.076, .14, .019,
    -.012, 0, -.011, .011, 0, -.019, .014, .20, -.046,
    .028, 0, .032, .031, 0, .009, .067, .16, .044,
  ], 3));
  tuftGeo.computeVertexNormals();
  root.add(instanced(tuftGeo,
    new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide }), tufts, 'Meadow grass tufts'));
  const flowerGeo = new T.IcosahedronGeometry(.055, 0); flowerGeo.scale(1, .72, 1);
  root.add(instanced(flowerGeo,
    new T.MeshStandardMaterial({ roughness: .85, flatShading: true }), flowers, 'Meadow wildflowers'));

  // Rain puddles: shallow reflective discs on hard coast surfaces and on
  // the Courtlough road edges. One instanced draw, opacity follows the
  // shared wetness uniform so they only appear in wet weather.
  const puddles = [];
  guard = 0;
  const coastTarget = quality ? 90 : 45;
  while (puddles.length < coastTarget && guard++ < 30000) {
    const x = -290 + r() * 540, z = -280 + r() * 790;
    if (!hardSurface(x, z) || shore(x, z) < 2) continue;
    const s = .5 + r() * 1.15;
    puddles.push([x, terrain(x, z) + .035, z, r() * 6.28, s, 1, s * (.55 + r() * .5), .58, .16, .62]);
  }
  // Courtlough road edges near the junction and along the lane north.
  for (let i = 0; i < (quality ? 46 : 24); i++) {
    const north = r() < .55;
    const lx = north ? 8.5 + r() * 7 : 8 + r() * 22;
    const lz = north ? -18 - r() * 95 : -16 + r() * 44;
    if (manowarSurface(lx, lz) !== 'asphalt') continue;
    const s = .45 + r() * 1.0;
    puddles.push([lx + manowarOffset.x, manowarHeight(lx, lz) + .06, lz + manowarOffset.z,
      r() * 6.28, s, 1, s * (.5 + r() * .5), .58, .16, .62]);
  }
  const puddleGeo = new T.CircleGeometry(.62, 14); puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new T.MeshStandardMaterial({
    color: 0x9db4bd, roughness: .06, metalness: .25,
    transparent: true, opacity: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2,
  });
  const puddleMesh = instanced(puddleGeo, puddleMat, puddles, 'Rain puddles');
  puddleMesh.visible = false; root.add(puddleMesh);

  let lastWet = -1;
  return {
    root,
    counts: { tufts: tufts.length, flowers: flowers.length, puddles: puddles.length },
    update() {
      if (Math.abs(wetness.value - lastWet) < .01) return;
      lastWet = wetness.value;
      puddleMat.opacity = puddleOpacity(lastWet);
      puddleMesh.visible = puddleMat.opacity > 0;
    },
  };
}
