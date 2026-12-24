import { WATER, clamp, smooth } from './geography.js';

/**
 * Pure height-based coastal sea mist band parameters.
 * Fades out at high altitude (cliff tops/fly mode) and scales down on lite mode.
 */
export function seaMistParams({
  cameraY = 3,
  mist = 0.15,
  overcast = 0,
  night = 0,
  waterY = WATER,
  lite = false,
  reduced = false,
} = {}) {
  const m = clamp(mist, 0, 1);
  const o = clamp(overcast, 0, 1);
  const n = clamp(night, 0, 1);

  const heightAboveSea = Math.max(0, cameraY - waterY);
  const altitudeFade = 1 - smooth(12, 48, heightAboveSea);
  const weatherBoost = 0.35 + m * 0.65 + o * 0.25;
  const qualityScale = reduced ? 0.55 : lite ? 0.72 : 1.0;
  const opacity = clamp(0.11 * weatherBoost * altitudeFade * qualityScale, 0, 0.22);

  // Subtle cool tint that darkens gently at night without obscuring silhouettes.
  const color = n > 0.65 ? 0x627386 : o > 0.6 ? 0xc2ccd4 : 0xd7e3ea;
  const bandHeight = 4.2 + m * 5.8;

  return {
    visible: opacity > 0.012,
    opacity,
    bandY: waterY + 0.6,
    bandHeight,
    color,
    driftSpeed: reduced ? 0 : lite ? 0.18 : 0.35,
  };
}
