import { clamp } from './geography.js';

// Approximate illustrative position offshore ENE of Skerries / Red Island.
export const ROCKABILL_POS = Object.freeze({ x: 1180, y: 24, z: -690 });
export const ROCKABILL_PERIOD_SEC = 12.0;

/**
 * Pure illustrative offshore lighthouse beacon pulse envelope (not a navigation aid).
 * Uses a double-flash character at night/dusk; steady faint beacon under reduced motion.
 */
export function rockabillBeaconState(clock = 0, { night = 0, overcast = 0, reduced = false } = {}) {
  const n = clamp(night, 0, 1);
  const o = clamp(overcast, 0, 1);
  const visibility = clamp(n * 0.95 + o * 0.25, 0, 1);

  if (visibility <= 0.05) {
    return { visible: false, intensity: 0, beamAngleRad: 0 };
  }
  if (reduced) {
    return { visible: true, intensity: 0.45 * visibility, beamAngleRad: 0 };
  }

  const phase = ((clock % ROCKABILL_PERIOD_SEC) + ROCKABILL_PERIOD_SEC) % ROCKABILL_PERIOD_SEC;
  // Double flash around t=0.4s and t=2.0s within the 12s period.
  const f1 = Math.exp(-Math.pow((phase - 0.45) / 0.22, 2));
  const f2 = Math.exp(-Math.pow((phase - 2.05) / 0.22, 2));
  const flash = Math.max(f1, f2);
  const intensity = clamp((0.12 + flash * 0.88) * visibility, 0, 1);

  return {
    visible: true,
    intensity,
    beamAngleRad: (phase / ROCKABILL_PERIOD_SEC) * Math.PI * 2,
  };
}
