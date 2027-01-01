import { clamp, mix } from './geography.js';

export const DEFAULT_SHOULDER_OFFSET = 0.48;
export const WALL_CLEARANCE_M = 0.35;

/** Which shoulder the camera sits over: -1 left, 0 centred, +1 right. */
export type ShoulderSide = -1 | 0 | 1;

export interface CameraFramingOptions {
  initialSide?: number;
  shoulderOffset?: number;
  wallClearance?: number;
}

export interface CameraFramingState {
  readonly side: ShoulderSide;
  readonly offset: number;
  swapShoulder(): ShoulderSide;
  setSide(next: number): ShoulderSide;
  step(dt: number, options?: { reduced?: boolean }): number;
  clampDistance(desiredDist: number, hitDist?: number, minDist?: number): number;
}

/**
 * Pure shoulder-swap and wall-aware camera framing helper.
 * Side: -1 (left shoulder), 0 (centered), +1 (right shoulder).
 */
export function createCameraFramingState({
  initialSide = 1,
  shoulderOffset = DEFAULT_SHOULDER_OFFSET,
  wallClearance = WALL_CLEARANCE_M,
}: CameraFramingOptions = {}): CameraFramingState {
  let side: ShoulderSide = initialSide < 0 ? -1 : initialSide > 0 ? 1 : 0;
  let currentOffset = side * shoulderOffset;

  return {
    get side() {
      return side;
    },
    get offset() {
      return currentOffset;
    },
    swapShoulder() {
      side = side >= 0 ? -1 : 1;
      return side;
    },
    setSide(next) {
      side = next < 0 ? -1 : next > 0 ? 1 : 0;
      return side;
    },
    step(dt, { reduced = false } = {}) {
      const target = side * shoulderOffset;
      if (reduced) {
        currentOffset = target;
        return currentOffset;
      }
      const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
      const k = 1 - Math.exp(-safeDt * 10);
      currentOffset = mix(currentOffset, target, k);
      if (Math.abs(currentOffset - target) < 0.004) currentOffset = target;
      return currentOffset;
    },
    clampDistance(desiredDist, hitDist = Infinity, minDist = 0.65) {
      if (!Number.isFinite(hitDist)) return Math.max(minDist, desiredDist);
      return clamp(hitDist - wallClearance, minDist, Math.max(minDist, desiredDist));
    },
  };
}
