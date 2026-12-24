/**
 * Pure helpers for remaining Red Island improvements:
 * - #9 Pooled rain ripples on ground / water surfaces
 * - #11 Bench rest proximity & state machine
 * - #18 Offshore moving boats on wide open-sea ellipses (distinct from moored harbour boats)
 */

export const BENCH_SPOTS = Object.freeze([
  Object.freeze({ id: 'harbour-view', name: 'Harbour viewpoint bench', x: -96, z: -184, viewYaw: 0.72 }),
  Object.freeze({ id: 'headland-east', name: 'East headland bench', x: 18, z: -64, viewYaw: -1.1 }),
  Object.freeze({ id: 'spawn-promenade', name: 'Promenade bench', x: 4, z: -14, viewYaw: 0.15 }),
]);

export function findNearestBench(x, z, { maxDist = 5.5, spots = BENCH_SPOTS } = {}) {
  let best = null;
  let bestD = Infinity;
  for (const s of spots) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d <= maxDist && d < bestD) {
      bestD = d;
      best = { ...s, distance: d };
    }
  }
  return best;
}

export function createBenchRestState() {
  let restingBench = null;
  return {
    get active() { return !!restingBench; },
    get bench() { return restingBench; },
    sit(bench) {
      if (!bench) return false;
      restingBench = { ...bench };
      return true;
    },
    stand() {
      const was = !!restingBench;
      restingBench = null;
      return was;
    },
    toggle(nearbyBench) {
      if (restingBench) {
        restingBench = null;
        return false;
      }
      if (!nearbyBench) return false;
      restingBench = { ...nearbyBench };
      return true;
    },
  };
}

export function createRainRipplesPool({ maxRipples = 40 } = {}) {
  const slots = Array.from({ length: maxRipples }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    age: 0,
    life: 0.9,
    maxScale: 1.4,
  }));
  let cursor = 0;
  let acc = 0;

  function spawn(x, y, z, { life = 0.85, maxScale = 1.35 } = {}) {
    const s = slots[cursor];
    cursor = (cursor + 1) % slots.length;
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.age = 0;
    s.life = life;
    s.maxScale = maxScale;
  }

  function step(dt, {
    raining = false,
    centerX = 0,
    centerZ = 0,
    surfaceY = () => 0.04,
    radius = 12,
    lite = false,
    reduced = false,
  } = {}) {
    const clamped = Math.max(0, Math.min(0.1, dt));
    for (const s of slots) {
      if (!s.active) continue;
      s.age += clamped * (reduced ? 0.5 : 1);
      if (s.age >= s.life) s.active = false;
    }
    if (raining && clamped > 0) {
      const rate = reduced ? 4 : lite ? 10 : 22; // ripples per second
      const cap = reduced ? Math.min(8, maxRipples) : lite ? Math.min(18, maxRipples) : maxRipples;
      let activeCount = 0;
      for (const s of slots) if (s.active) activeCount++;
      acc += clamped * rate;
      while (acc >= 1 && activeCount < cap) {
        acc -= 1;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * radius;
        const x = centerX + Math.cos(a) * r;
        const z = centerZ + Math.sin(a) * r;
        const y = surfaceY(x, z);
        if (Number.isFinite(y)) {
          spawn(x, y + 0.03, z, { life: 0.65 + Math.random() * 0.45, maxScale: 0.75 + Math.random() * 0.85 });
          activeCount++;
        }
      }
      if (acc > 3) acc = 0;
    } else {
      acc = 0;
    }
    return activeCountOf(slots);
  }

  function clear() {
    for (const s of slots) s.active = false;
    acc = 0;
  }

  return { slots, spawn, step, clear, count: () => activeCountOf(slots) };
}

function activeCountOf(slots) {
  let n = 0;
  for (const s of slots) if (s.active) n++;
  return n;
}

export const OFFSHORE_VESSELS = Object.freeze([
  Object.freeze({ id: 'trawler-north', kind: 'trawler', cx: 340, cz: -380, rx: 140, rz: 70, speed: 0.032, phase: 0.4 }),
  Object.freeze({ id: 'sail-east', kind: 'sailboat', cx: 470, cz: -140, rx: 110, rz: 165, speed: -0.026, phase: 2.1 }),
  Object.freeze({ id: 'ferry-far', kind: 'cruiser', cx: 610, cz: -520, rx: 190, rz: 95, speed: 0.018, phase: 4.0 }),
]);

export function offshoreVesselPose(vessel, clock = 0, { reduced = false } = {}) {
  const rate = reduced ? 0.25 : 1;
  const t = vessel.phase + clock * vessel.speed * rate;
  const x = vessel.cx + Math.cos(t) * vessel.rx;
  const z = vessel.cz + Math.sin(t) * vessel.rz;
  const dx = -Math.sin(t) * vessel.rx * vessel.speed;
  const dz = Math.cos(t) * vessel.rz * vessel.speed;
  const yaw = Math.atan2(dx, dz);
  const bob = Math.sin(clock * 1.1 * rate + vessel.phase) * (reduced ? 0.03 : 0.14);
  const roll = Math.sin(clock * 0.85 * rate + vessel.phase * 1.3) * (reduced ? 0.008 : 0.035);
  return { x, y: bob, z, yaw, roll };
}
