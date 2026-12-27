import * as T from 'three';

// Sun shafts in the Man O'War grounds. A handful of additive quads hung in the
// gaps between the pub, the sheds and the trees, tilted along the real sun
// direction, so the low sun reads as light coming through the buildings rather
// than a flat haze. They only lift at golden hour and they fade out as the
// camera walks through them.

function shaftTexture() {
  if (typeof document === 'undefined') {
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.needsUpdate = true; return t;
  }
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const x = c.getContext('2d');
  const across = x.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, 'rgba(255,236,196,0)');
  across.addColorStop(0.42, 'rgba(255,240,205,0.62)');
  across.addColorStop(0.58, 'rgba(255,240,205,0.62)');
  across.addColorStop(1, 'rgba(255,236,196,0)');
  x.fillStyle = across; x.fillRect(0, 0, 64, 256);
  const along = x.createLinearGradient(0, 0, 0, 256);
  along.addColorStop(0, 'rgba(0,0,0,0)');
  along.addColorStop(0.2, 'rgba(0,0,0,1)');
  along.addColorStop(0.78, 'rgba(0,0,0,1)');
  along.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = along; x.fillRect(0, 0, 64, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// [x, y, z, width, length, brightness] in the pub house frame.
const SHAFTS = [
  [-15.2, 6.4, 4.6, 3.2, 17, 0.95],
  [-8.4, 7.2, 7.4, 2.6, 18, 0.8],
  [-1.6, 5.8, 4.0, 3.6, 16, 1.0],
  [4.6, 6.9, 8.2, 2.4, 17, 0.75],
  [11.4, 6.1, 5.0, 3.0, 16, 0.9],
  [16.8, 7.6, 7.2, 2.2, 15, 0.65],
  [21.5, 5.4, 3.6, 2.6, 14, 0.6],
];

export function addManowarLightShafts(root, quality = true, lowSun = { value: 0 }) {
  const g = new T.Group(); g.name = "Man O'War light shafts"; root.add(g);
  const tex = shaftTexture();
  const shafts = [];
  const use = quality ? SHAFTS : SHAFTS.filter((_, i) => i % 2 === 0);
  for (const [x, y, z, w, len, bright] of use) {
    const mat = new T.MeshBasicMaterial({
      map: tex, color: 0xffe9c4, transparent: true, opacity: 0, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
    });
    // Two crossed quads per shaft so it reads from any approach angle.
    for (const roll of [0, Math.PI / 2]) {
      const m = new T.Mesh(new T.PlaneGeometry(w, len), mat);
      m.position.set(x, y, z);
      m.rotation.order = 'YXZ';
      m.userData.roll = roll;
      m.userData.base = bright;
      m.userData.pivot = new T.Vector3(x, y, z);
      g.add(m); shafts.push(m);
    }
  }
  const axis = new T.Vector3(0, 1, 0), toSun = new T.Vector3(), view = new T.Vector3();
  return {
    root: g,
    update(clock, sunDir, camera) {
      const low = lowSun?.value ?? 0;
      const strength = Math.max(0, Math.min(1, (low - 0.18) / 0.5));
      g.visible = strength > 0.02;
      if (!g.visible) return;
      // Keep the beams slanted rather than flat when the sun is low, or they
      // read as haze on the ground instead of light coming down through gaps.
      toSun.copy(sunDir).normalize().add(new T.Vector3(0, 0.95, 0)).normalize();
      for (const m of shafts) {
        // Lay the quad along the sun axis, then roll it about that axis.
        m.quaternion.setFromUnitVectors(axis, toSun);
        const roll = new T.Quaternion().setFromAxisAngle(toSun, m.userData.roll);
        m.quaternion.premultiply(roll);
        if (camera) {
          view.set(m.position.x, m.position.y, m.position.z).sub(camera.position);
          const d = view.length();
          const near = Math.max(0, Math.min(1, (d - 2.5) / 7));
          m.material.opacity = strength * m.userData.base * 0.45 * near;
        } else {
          m.material.opacity = strength * m.userData.base * 0.45;
        }
      }
    },
  };
}
