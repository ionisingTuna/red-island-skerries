import { clamp } from './geography.js';

export const DEFAULT_MAX_TRACKS = 36;

/**
 * Pure fixed-size ring buffer for transient sand footprints and wet skateboard tracks.
 */
export function createSurfaceTracksPool({ maxTracks = DEFAULT_MAX_TRACKS } = {}) {
  const slots = Array.from({ length: maxTracks }, () => ({
    active: false,
    kind: 'foot', // 'foot' | 'wheel'
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    age: 0,
    life: 6.0,
    baseOpacity: 0.32,
  }));

  let cursor = 0;
  let lastX = null;
  let lastZ = null;
  let stepIndex = 0;

  function cap(lite, reduced) {
    if (reduced) return Math.min(8, maxTracks);
    if (lite) return Math.min(16, maxTracks);
    return maxTracks;
  }

  function countActive() {
    let n = 0;
    for (let i = 0; i < slots.length; i++) if (slots[i].active) n++;
    return n;
  }

  function recordStep(x, y, z, yaw, {
    kind = 'foot',
    surface = 'sand',
    wet = false,
    lite = false,
    reduced = false,
  } = {}) {
    const allowedSurface = surface === 'sand' || (kind === 'wheel' && wet);
    if (!allowedSurface) return false;

    const minSpacing = kind === 'wheel' ? 0.55 : 0.68;
    if (lastX !== null && Math.hypot(x - lastX, z - lastZ) < minSpacing) return false;

    lastX = x;
    lastZ = z;
    stepIndex++;

    const activeCap = cap(lite, reduced);
    const slot = slots[cursor];
    cursor = (cursor + 1) % activeCap;

    const lateral = kind === 'foot' ? (stepIndex % 2 === 0 ? 0.12 : -0.12) : 0;
    slot.active = true;
    slot.kind = kind;
    slot.x = x + Math.cos(yaw) * lateral;
    slot.y = y + 0.015;
    slot.z = z + Math.sin(yaw) * lateral;
    slot.yaw = yaw;
    slot.age = 0;
    slot.life = wet ? 4.5 : 8.5;
    slot.baseOpacity = (wet ? 0.36 : 0.28) * (reduced ? 0.6 : 1);
    return true;
  }

  function step(dt) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    let active = 0;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      s.age += safeDt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      active++;
    }
    return active;
  }

  function clear() {
    for (let i = 0; i < slots.length; i++) slots[i].active = false;
    lastX = null;
    lastZ = null;
    cursor = 0;
  }

  return { slots, recordStep, step, clear, countActive };
}
