import { clamp, mix } from './geography.js';

export const DEFAULT_FOV = 56;
export const ZOOM_LEVELS = Object.freeze([DEFAULT_FOV, 32, 20]);

/**
 * Pure lookout / binoculars zoom state helper.
 */
export function createLookoutZoomState({ baseFov = DEFAULT_FOV, levels = ZOOM_LEVELS } = {}) {
  const validLevels = levels.length >= 2 ? levels : [baseFov, Math.max(15, baseFov * 0.5)];
  let index = 0;
  let currentFov = baseFov;

  return {
    get active() {
      return index > 0;
    },
    get targetFov() {
      return validLevels[index];
    },
    get fov() {
      return currentFov;
    },
    get levelIndex() {
      return index;
    },
    toggle() {
      index = index === 0 ? 1 : 0;
      return this.active;
    },
    cycle() {
      index = (index + 1) % validLevels.length;
      return this.targetFov;
    },
    cancel() {
      index = 0;
    },
    step(dt, { reduced = false, blocked = false } = {}) {
      if (blocked) index = 0;
      const target = validLevels[index];
      if (reduced) {
        currentFov = target;
        return currentFov;
      }
      const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
      const k = 1 - Math.exp(-safeDt * 9);
      currentFov = mix(currentFov, target, k);
      if (Math.abs(currentFov - target) < 0.05) currentFov = target;
      return currentFov;
    },
  };
}
