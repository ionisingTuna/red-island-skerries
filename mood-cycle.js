import { clamp, mix } from './geography.js';

export const MOOD_PRESETS = Object.freeze([
  Object.freeze({ id: 'noon', label: 'Noon', sunElev: 0.92, night: 0, overcast: 0.12, rain: 0, mist: 0.12 }),
  Object.freeze({ id: 'golden', label: 'Golden hour', sunElev: 0.18, night: 0.12, overcast: 0.18, rain: 0, mist: 0.22 }),
  Object.freeze({ id: 'rain', label: 'Rain', sunElev: 0.45, night: 0.08, overcast: 0.88, rain: 0.85, mist: 0.56 }),
  Object.freeze({ id: 'night', label: 'Night', sunElev: -0.35, night: 1, overcast: 0.15, rain: 0, mist: 0.28 }),
]);

export const DEFAULT_MOOD_FADE_SEC = 0.8;

export function findMoodPreset(id) {
  return MOOD_PRESETS.find((p) => p.id === id) ?? MOOD_PRESETS[0];
}

export function nextMoodPreset(currentId) {
  const idx = MOOD_PRESETS.findIndex((p) => p.id === currentId);
  return MOOD_PRESETS[(idx + 1) % MOOD_PRESETS.length];
}

/**
 * Smoothly advance mood blend scalars toward `targetPreset`.
 * Snaps immediately when `reduced` is true to honour prefers-reduced-motion.
 */
export function stepMoodBlend(current, targetPreset, dt, { durationSec = DEFAULT_MOOD_FADE_SEC, reduced = false } = {}) {
  const target = typeof targetPreset === 'string' ? findMoodPreset(targetPreset) : targetPreset;
  if (!current || reduced || durationSec <= 0) {
    return {
      sunElev: target.sunElev,
      night: target.night,
      overcast: target.overcast,
      rain: target.rain,
      mist: target.mist,
    };
  }
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  const k = 1 - Math.exp((-safeDt * 4.5) / durationSec);
  return {
    sunElev: mix(current.sunElev, target.sunElev, k),
    night: mix(current.night, target.night, k),
    overcast: mix(current.overcast, target.overcast, k),
    rain: mix(current.rain, target.rain, k),
    mist: mix(current.mist, target.mist, k),
  };
}
