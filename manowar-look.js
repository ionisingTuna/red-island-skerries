import * as T from 'three';
import { manowarOffset } from './manowar-layout.js';

// Surface relief and light for the Man O'War area. Everything here is visual
// only: no collision, no layout, no gameplay state.

const rnd = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// A tiling normal map built from value noise. Used to give flat painted
// surfaces a grain the eye reads as stone, gravel or plaster.
export function tilingNormal(size = 256, seed = 9137, strength = 2.2) {
  const r = rnd(seed), grid = 16, g = new Float32Array(grid * grid);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => {
    const fx = ((x / size) * grid) % grid, fy = ((y / size) * grid) % grid;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const s = (a, b) => g[((b % grid + grid) % grid) * grid + ((a % grid + grid) % grid)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (s(x0, y0) * (1 - sx) + s(x0 + 1, y0) * sx) * (1 - sy) + (s(x0, y0 + 1) * (1 - sx) + s(x0 + 1, y0 + 1) * sx) * sy;
  };
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    h[y * size + x] = at(x, y) * .62 + at(x * 2.7, y * 2.7) * .26 + at(x * 6.1, y * 6.1) * .12;
  }
  const data = new Uint8Array(size * size * 4);
  const H = (x, y) => h[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const nx = -dx, ny = -dy, nz = 1, len = Math.hypot(nx, ny, nz);
    const i = (y * size + x) * 4;
    data[i] = (nx / len * .5 + .5) * 255; data[i + 1] = (ny / len * .5 + .5) * 255;
    data[i + 2] = (nz / len * .5 + .5) * 255; data[i + 3] = 255;
  }
  const t = new T.DataTexture(data, size, size, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true;
  return t;
}

// Sun glare plus drifting pollen. The motes only exist over the inland fields,
// where the light reads as low and dusty; the coast keeps its own air.
export function manowarAir(scene) {
  const glow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,241,214,.95)'); g.addColorStop(.28, 'rgba(255,214,150,.42)');
    g.addColorStop(.62, 'rgba(255,190,120,.12)'); g.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false, opacity: .8 }));
    s.scale.setScalar(180); s.renderOrder = 5; scene.add(s);
    return s;
  })();

  const COUNT = 320, span = 26;
  const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT * 2);
  const r = rnd(60217);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (r() - .5) * span; pos[i * 3 + 1] = r() * 9; pos[i * 3 + 2] = (r() - .5) * span;
    seed[i * 2] = r() * 6.28; seed[i * 2 + 1] = .35 + r() * .8;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 2));
  const time = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
    uniforms: { uTime: time, uGain: { value: .55 } },
    vertexShader: `uniform float uTime;attribute vec2 aSeed;varying float vFade;
void main(){
 vec3 p=position;
 p.y=mod(p.y+uTime*aSeed.y*.32,9.);
 p.x+=sin(uTime*.5+aSeed.x)*.9+uTime*.24;
 p.z+=cos(uTime*.42+aSeed.x*1.7)*.9+uTime*.1;
 vec4 v=modelViewMatrix*vec4(p,1.);
 vFade=(1.-smoothstep(9.,15.,length(v.xyz)))*smoothstep(.6,2.2,length(v.xyz));
 gl_PointSize=(5.5+aSeed.y*4.)*(1./max(1.,-v.z*.09));
 gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float uGain;varying float vFade;
void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d);gl_FragColor=vec4(1.,.93,.76,a*vFade*uGain);}`
  });
  const motes = new T.Points(geo, mat);
  motes.frustumCulled = false; motes.renderOrder = 84; motes.visible = false;
  scene.add(motes);

  return {
    update(dt, { camera, sunDir, active = false, night = false, lite = false } = {}) {
      time.value += dt;
      motes.visible = active && !night && !lite;
      if (motes.visible) motes.position.set(camera.position.x, camera.position.y - 4.5, camera.position.z);
      glow.visible = !night;
      if (glow.visible && sunDir) {
        glow.position.copy(camera.position).addScaledVector(sunDir, 420);
        const lift = T.MathUtils.clamp(sunDir.y * 6, 0, 1);
        glow.material.opacity = .28 + lift * .5;
        glow.scale.setScalar(lite ? 120 : 200);
      }
    }
  };
}

// Distant hills beyond the inland survey edge. Without them the ground meets
// the sea plane at the horizon and the shooting grounds read as a coastal
// field; with them the map closes as farmland rising into the north.
export function inlandRidge(root) {
  const g = new T.Group(); g.name = 'Inland ridge'; root.add(g);
  const mat = new T.MeshStandardMaterial({ color: 0x6b7d5e, roughness: 1 });
  const far = new T.MeshStandardMaterial({ color: 0x77887a, roughness: 1 });
  const hills = [
    [-1240, -640, 340, 132, mat], [-980, -820, 300, 168, mat], [-640, -760, 260, 108, mat],
    [-320, -720, 240, 86, mat], [-1420, -220, 320, 140, far], [-1460, 200, 340, 152, far]
  ];
  for (const [wx, wz, r, h, m] of hills) {
    // The ridge hangs off the pub world group, which is placed at the map
    // offset, so the hill coordinates are map-local.
    const x = wx - manowarOffset.x, z = wz - manowarOffset.z;
    const geo = new T.IcosahedronGeometry(1, 1).scale(r, h, r * 0.82).translate(x, -h * 0.35, z);
    const o = new T.Mesh(geo, m);
    o.receiveShadow = false; o.castShadow = false; o.renderOrder = -1; g.add(o);
  }
  return g;
}
