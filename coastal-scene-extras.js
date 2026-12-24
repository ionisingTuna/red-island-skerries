import { ROCKABILL_POS, rockabillBeaconState } from './rockabill-beacon.js';
import { seaMistParams } from './sea-mist.js';
import { createSurfaceTracksPool } from './surface-tracks.js';
import { generatePierClusterTransforms } from './pier-clusters.js';
import { createRainRipplesPool, OFFSHORE_VESSELS, offshoreVesselPose } from './coast-life.js';

/**
 * Lightweight lazy-loaded scene adapter for coastal extras:
 * - #6 Rockabill offshore double-flash beacon (1 additive sprite)
 * - #9 Pooled rain ripples (1 InstancedMesh of expanding ring planes)
 * - #13 Coastal sea mist band (1 translucent cylinder shell)
 * - #14 Pooled sand footprints & wet skate wheel tracks (1 InstancedMesh)
 * - #16 Deterministic outer-pier bollard clusters (1 InstancedMesh, >=10m clear of KayKit harbour props)
 * - #18 Offshore moving boats (3 low-poly vessels on wide open-sea ellipses, separate from moored harbour boats)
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

  // #9 Pooled rain ripples (expanding translucent rings during rain)
  const ripplesPool = createRainRipplesPool({ maxRipples: 40 });
  const rippleGeo = new T.RingGeometry(0.14, 0.19, 16);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new T.MeshBasicMaterial({
    color: 0xdcebf2,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const rippleMesh = new T.InstancedMesh(rippleGeo, rippleMat, ripplesPool.slots.length);
  rippleMesh.count = 0;
  rippleMesh.frustumCulled = false;
  rippleMesh.renderOrder = 2;
  group.add(rippleMesh);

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

  // #16 Deterministic pier bollards placed strictly on verified outer-pier surface (>=10m clear of KayKit harbour props)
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

  // #18 Offshore moving boats (3 low-poly vessels out on the Irish Sea, distinct from moored harbour boats)
  const hullMatDark = new T.MeshStandardMaterial({ color: 0x2d4854, roughness: 0.75 });
  const hullMatRust = new T.MeshStandardMaterial({ color: 0x7c3e2e, roughness: 0.78 });
  const cabinMat = new T.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.8 });
  const sailMat = new T.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.85, side: T.DoubleSide });
  const portLightMat = new T.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
  const stbdLightMat = new T.MeshBasicMaterial({ color: 0x34c759, toneMapped: false });
  const mastLightMat = new T.MeshBasicMaterial({ color: 0xfff3cc, toneMapped: false });
  const navLightGeo = new T.SphereGeometry(0.28, 8, 6);
  const navLights = [];
  const offshoreBoats = OFFSHORE_VESSELS.map((v, i) => {
    const boat = new T.Group();
    boat.name = `offshore-${v.id}`;
    const hull = new T.Mesh(new T.BoxGeometry(v.kind === 'cruiser' ? 4.4 : 2.8, 1.3, v.kind === 'cruiser' ? 14 : 8.2), i === 1 ? hullMatDark : hullMatRust);
    hull.position.y = 0.3;
    boat.add(hull);
    const cabin = new T.Mesh(new T.BoxGeometry(v.kind === 'cruiser' ? 2.8 : 1.7, v.kind === 'cruiser' ? 2.0 : 1.3, v.kind === 'cruiser' ? 5.2 : 2.4), cabinMat);
    cabin.position.set(0, 1.5, v.kind === 'cruiser' ? 0.5 : -0.8);
    boat.add(cabin);
    if (v.kind === 'sailboat') {
      const sail = new T.Mesh(new T.ConeGeometry(1.9, 6.2, 3), sailMat);
      sail.position.set(0, 4.1, 0.2);
      sail.scale.set(0.18, 1, 1);
      boat.add(sail);
    }
    // Navigation lights: port (red), starboard (green), masthead & stern (warm white)
    const beamX = v.kind === 'cruiser' ? 2.3 : 1.5;
    const sternZ = v.kind === 'cruiser' ? -6.9 : -4.0;
    const mastY = v.kind === 'sailboat' ? 7.3 : (v.kind === 'cruiser' ? 3.9 : 3.0);
    const portL = new T.Mesh(navLightGeo, portLightMat); portL.position.set(-beamX, 1.5, 1.2);
    const stbdL = new T.Mesh(navLightGeo, stbdLightMat); stbdL.position.set(beamX, 1.5, 1.2);
    const mastL = new T.Mesh(navLightGeo, mastLightMat); mastL.position.set(0, mastY, 0.2);
    const sternL = new T.Mesh(navLightGeo, mastLightMat); sternL.position.set(0, 1.65, sternZ);
    boat.add(portL, stbdL, mastL, sternL);
    navLights.push(portL, stbdL, mastL, sternL);
    group.add(boat);
    return { meta: v, group: boat };
  });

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
    surfaceY = null,
    raining = false,
    waterLevel = 0,
    night = 0,
    overcast = 0,
    mist = 0.15,
    wetness = 0,
    coastVisible = true,
    lite = false,
    reduced = false,
  } = {}) {
    // #6 Beacon update
    beaconState = rockabillBeaconState(clock, { night, overcast, reduced });
    beacon.visible = coastVisible && beaconState.visible;
    if (beacon.visible) {
      beaconMat.opacity = beaconState.intensity;
      const s = 32 + beaconState.intensity * 26;
      beacon.scale.set(s, s, 1);
    }

    // #9 Rain ripples update
    const getY = typeof surfaceY === 'function' ? surfaceY : () => playerY;
    ripplesPool.step(dt, {
      raining: coastVisible && raining,
      centerX: playerX,
      centerZ: playerZ,
      surfaceY: (x, z) => Math.max(getY(x, z), waterLevel),
      radius: 13,
      lite,
      reduced,
    });
    let rIdx = 0;
    for (let i = 0; i < ripplesPool.slots.length; i++) {
      const s = ripplesPool.slots[i];
      if (!s.active) continue;
      const p = s.age / s.life;
      const sc = 0.35 + p * s.maxScale * 1.8;
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      rippleMesh.setMatrixAt(rIdx++, dummy.matrix);
    }
    rippleMesh.count = rIdx;
    if (rIdx > 0) rippleMesh.instanceMatrix.needsUpdate = true;

    // #13 Sea mist band update
    mistState = seaMistParams({ cameraY, mist, overcast, night, lite, reduced });
    mistBand.visible = coastVisible && mistState.visible;
    if (mistBand.visible) {
      mistMat.opacity = mistState.opacity;
      mistMat.color.setHex(mistState.color);
      mistBand.scale.set(1, mistState.bandHeight, 1);
      mistBand.position.set(cameraX, mistState.bandY + mistState.bandHeight * 0.5, cameraZ);
      mistBand.rotation.y = clock * mistState.driftSpeed * 0.04;
    }

    // #14 Surface tracks update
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

    // #16 Pier bollards visibility
    if (pierMesh) pierMesh.visible = coastVisible;

    // #18 Offshore moving boats
    const navVisible = night > 0.1 || overcast > 0.35 || raining;
    const navScale = navVisible ? 1.25 : 0.7;
    for (const l of navLights) { l.visible = coastVisible && (navVisible || night > 0.02 || overcast > 0.15); l.scale.setScalar(navScale); }
    for (const b of offshoreBoats) {
      b.group.visible = coastVisible;
      if (!coastVisible) continue;
      const pose = offshoreVesselPose(b.meta, clock, { reduced });
      b.group.position.set(pose.x, waterLevel + pose.y, pose.z);
      b.group.rotation.set(0, pose.yaw, pose.roll);
    }
  }

  function clear() {
    tracksPool.clear();
    trackMesh.count = 0;
    ripplesPool.clear();
    rippleMesh.count = 0;
  }

  function inspect() {
    return {
      beaconVisible: beacon.visible,
      beaconIntensity: beaconState.intensity,
      activeRipples: rippleMesh.count,
      mistVisible: mistBand.visible,
      mistOpacity: mistState.opacity,
      activeTracks: trackMesh.count,
      pierClusters: validClusters.length,
      offshoreBoats: offshoreBoats.length,
      navLights: navLights.length,
      navLightsVisible: navLights.filter(l => l.visible).length,
      offshoreSamplePos: offshoreBoats[0] ? [
        +offshoreBoats[0].group.position.x.toFixed(1),
        +offshoreBoats[0].group.position.z.toFixed(1),
      ] : null,
    };
  }

  return { group, update, clear, inspect };
}
