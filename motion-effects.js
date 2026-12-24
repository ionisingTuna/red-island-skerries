import { WATER, clamp } from './geography.js';

export const DEFAULT_MAX_RIPPLES = 20;
export const DEFAULT_MAX_DUST = 24;

export const DUST_COLOURS = Object.freeze({
  concrete: 0xd4cfc4,
  rock: 0xc2beb2,
  gravel: 0xb9aa8c,
  grass: 0x9da27c,
});

function createRippleSlot() {
  return {
    active: false,
    x: 0,
    y: WATER + 0.025,
    z: 0,
    age: 0,
    life: 1.4,
    startScale: 0.45,
    endScale: 2.35,
    baseOpacity: 0.42,
  };
}

function createDustSlot() {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.6,
    startSize: 0.08,
    endSize: 0.28,
    color: DUST_COLOURS.concrete,
    baseOpacity: 0.42,
  };
}

function seededUnit(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Pure fixed-size pooled particle engine for swimmer wakes/ripples and skate-landing dust.
 * Allocates all slots up front; frame updates mutate slots in place.
 * Respects `lite` (fast graphics / adaptive step) and `reduced` (prefers-reduced-motion).
 */
export function createMotionEffectsPool({
  maxRipples = DEFAULT_MAX_RIPPLES,
  maxDust = DEFAULT_MAX_DUST,
} = {}) {
  const ripples = Array.from({ length: maxRipples }, createRippleSlot);
  const dust = Array.from({ length: maxDust }, createDustSlot);
  let rippleCursor = 0;
  let dustCursor = 0;
  let rippleCooldown = 0;
  let burstSeed = 1;

  function activeLimits(lite, reduced) {
    if (reduced) return { rippleCap: Math.min(4, maxRipples), dustCap: 0, rippleGap: 0.85, opacityScale: 0.55 };
    if (lite) return { rippleCap: Math.min(8, maxRipples), dustCap: Math.min(8, maxDust), rippleGap: 0.52, opacityScale: 0.72 };
    return { rippleCap: maxRipples, dustCap: maxDust, rippleGap: 0.28, opacityScale: 1.0 };
  }

  function countActive(list) {
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].active) n++;
    return n;
  }

  function emitRipple(x, z, speed = 0, { waterY = WATER + 0.025, lite = false, reduced = false } = {}) {
    const limits = activeLimits(lite, reduced);
    if (limits.rippleCap <= 0) return false;
    if (rippleCooldown > 0) return false;
    const active = countActive(ripples);
    if (active >= limits.rippleCap) return false;

    const slot = ripples[rippleCursor];
    rippleCursor = (rippleCursor + 1) % maxRipples;
    const moveBoost = clamp(speed / 3.0, 0, 1);
    slot.active = true;
    slot.x = x;
    slot.y = waterY;
    slot.z = z;
    slot.age = 0;
    slot.life = reduced ? 1.0 : 1.35 + moveBoost * 0.55;
    slot.startScale = 0.38 + moveBoost * 0.14;
    slot.endScale = (reduced ? 1.45 : 2.15) + moveBoost * 0.95;
    slot.baseOpacity = (0.28 + moveBoost * 0.18) * limits.opacityScale;
    rippleCooldown = limits.rippleGap / (0.85 + moveBoost * 0.45);
    return true;
  }

  function emitLandingDust(x, y, z, surface = 'concrete', intensity = 1, { lite = false, reduced = false } = {}) {
    const limits = activeLimits(lite, reduced);
    if (limits.dustCap <= 0) return 0;

    const desired = Math.round(clamp(intensity, 0.3, 1.6) * (lite ? 4 : 8));
    const color = Object.hasOwn(DUST_COLOURS, surface) ? DUST_COLOURS[surface] : DUST_COLOURS.concrete;
    let spawned = 0;
    let active = countActive(dust);

    for (let i = 0; i < desired && active < limits.dustCap; i++) {
      const slot = dust[dustCursor];
      dustCursor = (dustCursor + 1) % maxDust;
      const angle = ((i + seededUnit(burstSeed + i) * 0.7) / Math.max(1, desired)) * Math.PI * 2;
      const outward = 0.55 + seededUnit(burstSeed + i * 3.1) * 0.95;
      const wasActive = slot.active;
      slot.active = true;
      slot.x = x + Math.cos(angle) * 0.14;
      slot.y = y + 0.05;
      slot.z = z + Math.sin(angle) * 0.14;
      slot.vx = Math.cos(angle) * outward;
      slot.vy = 0.42 + seededUnit(burstSeed + i * 5.7) * 0.55;
      slot.vz = Math.sin(angle) * outward;
      slot.age = 0;
      slot.life = 0.42 + seededUnit(burstSeed + i * 7.3) * 0.34;
      slot.startSize = 0.07;
      slot.endSize = 0.24 + seededUnit(burstSeed + i * 9.1) * 0.1;
      slot.color = color;
      slot.baseOpacity = (0.34 + clamp(intensity, 0, 1) * 0.16) * limits.opacityScale;
      if (!wasActive) active++;
      spawned++;
    }
    burstSeed = (burstSeed + 17) % 10000;
    return spawned;
  }

  function step(dt, { swimming = false, speed = 0, x = 0, z = 0, waterY = WATER + 0.025, lite = false, reduced = false } = {}) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    if (rippleCooldown > 0) rippleCooldown = Math.max(0, rippleCooldown - safeDt);

    if (swimming) {
      // Emit a gentle idle ring occasionally, or faster wake rings while swimming.
      emitRipple(x, z, speed, { waterY, lite, reduced });
    }

    let activeRipples = 0;
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      if (!r.active) continue;
      r.age += safeDt;
      if (r.age >= r.life) {
        r.active = false;
        continue;
      }
      activeRipples++;
    }

    let activeDust = 0;
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i];
      if (!d.active) continue;
      d.age += safeDt;
      if (d.age >= d.life) {
        d.active = false;
        continue;
      }
      d.x += d.vx * safeDt;
      d.y += d.vy * safeDt;
      d.z += d.vz * safeDt;
      d.vx *= 1 - clamp(safeDt * 2.8, 0, 0.5);
      d.vz *= 1 - clamp(safeDt * 2.8, 0, 0.5);
      d.vy -= 1.25 * safeDt;
      activeDust++;
    }

    return { activeRipples, activeDust };
  }

  function clear() {
    for (let i = 0; i < ripples.length; i++) ripples[i].active = false;
    for (let i = 0; i < dust.length; i++) dust[i].active = false;
    rippleCooldown = 0;
  }

  return {
    ripples,
    dust,
    emitRipple,
    emitLandingDust,
    step,
    clear,
    counts: () => ({ ripples: countActive(ripples), dust: countActive(dust) }),
  };
}

/**
 * Thin Three.js adapter using two InstancedMeshes (1 draw for ripples, 1 for dust; 0 when idle).
 * Pass `THREE` explicitly or import lazily by caller so pure Node tests need no Three dependency.
 */
export function attachMotionEffects(THREE, scene, options = {}) {
  const pool = createMotionEffectsPool(options);
  const maxRipples = pool.ripples.length;
  const maxDust = pool.dust.length;

  const rippleGeo = new THREE.RingGeometry(0.72, 1.0, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xdcebf0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, maxRipples);
  rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rippleMesh.frustumCulled = false;
  rippleMesh.renderOrder = 41;
  rippleMesh.visible = false;
  rippleMesh.count = 0;
  scene.add(rippleMesh);

  const dustGeo = new THREE.IcosahedronGeometry(1, 0);
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, maxDust);
  dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dustMesh.frustumCulled = false;
  dustMesh.renderOrder = 42;
  dustMesh.visible = false;
  dustMesh.count = 0;
  scene.add(dustMesh);

  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const colour = new THREE.Color();

  function update(dt, state = {}) {
    const { activeRipples, activeDust } = pool.step(dt, state);

    let rIdx = 0;
    let rMaxOpacity = 0;
    for (let i = 0; i < maxRipples; i++) {
      const r = pool.ripples[i];
      if (!r.active) continue;
      const t = r.age / r.life;
      const easeOut = 1 - (1 - t) * (1 - t);
      const rad = r.startScale + (r.endScale - r.startScale) * easeOut;
      pos.set(r.x, r.y, r.z);
      scale.set(rad, 1, rad);
      matrix.compose(pos, quat, scale);
      rippleMesh.setMatrixAt(rIdx, matrix);
      const alpha = r.baseOpacity * (1 - t);
      if (alpha > rMaxOpacity) rMaxOpacity = alpha;
      rIdx++;
    }
    rippleMesh.count = rIdx;
    rippleMesh.visible = rIdx > 0;
    if (rIdx > 0) {
      rippleMat.opacity = rMaxOpacity;
      rippleMesh.instanceMatrix.needsUpdate = true;
    }

    let dIdx = 0;
    let dMaxOpacity = 0;
    for (let i = 0; i < maxDust; i++) {
      const d = pool.dust[i];
      if (!d.active) continue;
      const t = d.age / d.life;
      const sz = d.startSize + (d.endSize - d.startSize) * t;
      pos.set(d.x, d.y, d.z);
      scale.set(sz, sz * 0.72, sz);
      matrix.compose(pos, quat, scale);
      dustMesh.setMatrixAt(dIdx, matrix);
      colour.setHex(d.color);
      dustMesh.setColorAt(dIdx, colour);
      const alpha = d.baseOpacity * (1 - t);
      if (alpha > dMaxOpacity) dMaxOpacity = alpha;
      dIdx++;
    }
    dustMesh.count = dIdx;
    dustMesh.visible = dIdx > 0;
    if (dIdx > 0) {
      dustMat.opacity = dMaxOpacity;
      dustMesh.instanceMatrix.needsUpdate = true;
      if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
    }

    return { activeRipples, activeDust };
  }

  return {
    pool,
    rippleMesh,
    dustMesh,
    emitRipple: pool.emitRipple,
    emitLandingDust: pool.emitLandingDust,
    update,
    clear: pool.clear,
    counts: pool.counts,
  };
}
