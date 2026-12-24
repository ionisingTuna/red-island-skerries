import { ROCKABILL_POS, rockabillBeaconState } from './rockabill-beacon.js';
import { seaMistParams } from './sea-mist.js';
import { createSurfaceTracksPool } from './surface-tracks.js';
import { generatePierClusterTransforms } from './pier-clusters.js';

/**
 * Lightweight scene adapter for Slice B/C extras:
 * - #6 Rockabill offshore double-flash beacon (1 additive sprite)
 * - #13 Coastal sea mist band (1 translucent cylinder shell)
 * - #14 Pooled sand footprints & wet skate wheel tracks (1 InstancedMesh)
 * - #16 Deterministic pier prop clusters off the walkway centerline (1 InstancedMesh)
 */
export function attachCoastalExtras(T, scene, { pierHeight } = {}) {
  const group = new T.Group();
  group.name = 'coastalExtras';
  scene.add(group);

  // #6 Rockabill beacon (illustrative offshore lighthouse glow)
  const beaconCanvas = document.createElement('canvas');
  beaconCanvas.width = 64;
  beaconCanvas.height = 64;
  const bCtx = beaconCanvas.getContext('2d');
  if (bCtx) {
    const g = bCtx.createRadialGradient(32, 32, 1, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,248,220,1)');
    g.addColorStop(0.28, 'rgba(255,222,150,0.65)');
    g.addColorStop(1, 'rgba(255,210,120,0)');
    bCtx.fillStyle = g;
    bCtx.fillRect(0, 0, 64, 64);
  }
  const beaconTex = new T.CanvasTexture(beaconCanvas);
  const beaconMat = new T.SpriteMaterial({
    map: beaconTex,
    color: 0xffe4ad,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const beacon = new T.Sprite(beaconMat);
  beacon.position.set(ROCKABILL_POS.x, ROCKABILL_POS.y, ROCKABILL_POS.z);
  beacon.scale.set(42, 42, 1);
  beacon.visible = false;
  group.add(beacon);

  // #13 Coastal sea mist band (low translucent rim over the sea)
  const mistGeo = new T.CylinderGeometry(360, 360, 1, 32, 1, true);
  const mistMat = new T.MeshBasicMaterial({
    color: 0xd7e3ea,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.BackSide,
  });
  const mistBand = new T.Mesh(mistGeo, mistMat);
  mistBand.visible = false;
  group.add(mistBand);

  // #14 Pooled sand footprints & wet skate wheel tracks
  const tracksPool = createSurfaceTracksPool({ maxTracks: 36 });
  const trackGeo = new T.PlaneGeometry(0.16, 0.34);
  trackGeo.rotateX(-Math.PI / 2);
  const trackMat = new T.MeshBasicMaterial({
    color: 0x26211a,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const trackMesh = new T.InstancedMesh(trackGeo, trackMat, tracksPool.slots.length);
  trackMesh.count = 0;
  trackMesh.frustumCulled = false;
  trackMesh.renderOrder = 1;
  group.add(trackMesh);

  // #16 Deterministic pier bollards placed strictly on verified pier surface off centerline
  // Verified on pierSurface(osm-red-island.json) at y=1.22, all >=10m clear of KayKit harbour-props (x:-230..-268).
  const pierAnchors = [
    { x: -288, y: 0, z: -176, yaw: 0.15 },
    { x: -300, y: 0, z: -172, yaw: 0.25 },
    { x: -304, y: 0, z: -156, yaw: 0.4 },
    { x: -312, y: 0, z: -160, yaw: 0.35 },
    { x: -316, y: 0, z: -152, yaw: 0.5 },
  ];
  const rawClusters = generatePierClusterTransforms(pierAnchors, {
    kinds: ['bollard'],
    clearanceM: 2.2,
    seed: 19,
  });
  const validClusters = [];
  if (typeof pierHeight === 'function') {
    for (const c of rawClusters) {
      const h = pierHeight(c.x, c.z);
      if (Number.isFinite(h)) validClusters.push({ ...c, y: h });
    }
  }
  let pierMesh = null;
  if (validClusters.length) {
    const pGeo = new T.CylinderGeometry(0.14, 0.17, 0.42, 8);
    pGeo.translate(0, 0.21, 0);
    const pMat = new T.MeshStandardMaterial({ color: 0x383e42, roughness: 0.78, metalness: 0.25 });
    pierMesh = new T.InstancedMesh(pGeo, pMat, validClusters.length);
    const d = new T.Object3D();
    validClusters.forEach((c, i) => {
      d.position.set(c.x, c.y, c.z);
      d.rotation.set(0, c.yaw, 0);
      d.scale.setScalar(c.scale);
      d.updateMatrix();
      pierMesh.setMatrixAt(i, d.matrix);
    });
    pierMesh.instanceMatrix.needsUpdate = true;
    group.add(pierMesh);
  }

  const dummy = new T.Object3D();
  let beaconState = { visible: false, intensity: 0, beamAngleRad: 0 };
  let mistState = { visible: false, opacity: 0 };

  function update(dt, {
    clock = 0,
    cameraX = 0,
    cameraY = 3,
    cameraZ = 0,
    playerX = 0,
    playerY = 0,
    playerZ = 0,
    playerYaw = 0,
    speed = 0,
    skating = false,
    swimming = false,
    flying = false,
    surface = 'grass',
    night = 0,
    overcast = 0,
    mist = 0.15,
    wetness = 0,
    coastVisible = true,
    lite = false,
    reduced = false,
  } = {}) {
    // Beacon update
    beaconState = rockabillBeaconState(clock, { night, overcast, reduced });
    beacon.visible = coastVisible && beaconState.visible;
    if (beacon.visible) {
      beaconMat.opacity = beaconState.intensity;
      const s = 32 + beaconState.intensity * 26;
      beacon.scale.set(s, s, 1);
    }

    // Sea mist band update
    mistState = seaMistParams({ cameraY, mist, overcast, night, lite, reduced });
    mistBand.visible = coastVisible && mistState.visible;
    if (mistBand.visible) {
      mistMat.opacity = mistState.opacity;
      mistMat.color.setHex(mistState.color);
      mistBand.scale.set(1, mistState.bandHeight, 1);
      mistBand.position.set(cameraX, mistState.bandY + mistState.bandHeight * 0.5, cameraZ);
      mistBand.rotation.y = clock * mistState.driftSpeed * 0.04;
    }

    // Surface tracks update
    if (!flying && !swimming && speed > 0.7) {
      tracksPool.recordStep(playerX, playerY, playerZ, playerYaw, {
        kind: skating ? 'wheel' : 'foot',
        surface,
        wet: wetness > 0.25,
        lite,
        reduced,
      });
    }
    tracksPool.step(dt);
    let idx = 0;
    for (let i = 0; i < tracksPool.slots.length; i++) {
      const s = tracksPool.slots[i];
      if (!s.active) continue;
      const lifeRatio = 1 - s.age / s.life;
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, -s.yaw, 0);
      dummy.scale.set(s.kind === 'wheel' ? 0.55 : 1, 1, Math.max(0.4, lifeRatio));
      dummy.updateMatrix();
      trackMesh.setMatrixAt(idx++, dummy.matrix);
    }
    trackMesh.count = idx;
    if (idx > 0) trackMesh.instanceMatrix.needsUpdate = true;

    if (pierMesh) pierMesh.visible = coastVisible;
  }

  function clear() {
    tracksPool.clear();
    trackMesh.count = 0;
  }

  function inspect() {
    return {
      beaconVisible: beacon.visible,
      beaconIntensity: beaconState.intensity,
      mistVisible: mistBand.visible,
      mistOpacity: mistState.opacity,
      activeTracks: trackMesh.count,
      pierClusters: validClusters.length,
    };
  }

  return { group, update, clear, inspect };
}
