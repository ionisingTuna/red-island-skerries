import { clamp, smooth } from './geography.js';

// Single source of truth matching atmosphere.js sea moon-glint direction.
const rawMoon = [-0.45, 0.62, -0.35];
const moonLen = Math.hypot(rawMoon[0], rawMoon[1], rawMoon[2]);

export const MOON_DIRECTION = Object.freeze([
  rawMoon[0] / moonLen,
  rawMoon[1] / moonLen,
  rawMoon[2] / moonLen,
]);

export const MOON_DIRECTION_GLSL = `vec3(${MOON_DIRECTION[0].toFixed(6)},${MOON_DIRECTION[1].toFixed(6)},${MOON_DIRECTION[2].toFixed(6)})`;

// Cosine thresholds for a crisp-edged lunar disc (~2.2° apparent radius, artistic scale).
export const MOON_DISC_INNER_COS = 0.9992;
export const MOON_DISC_OUTER_COS = 0.9986;

/**
 * Visibility factor [0, 1] of the moon disc given night blend and overcast cover.
 */
export function moonVisibility(night = 0, overcast = 0) {
  const n = clamp(night, 0, 1);
  const o = clamp(overcast, 0, 1);
  return n * (1 - o * 0.78);
}

/**
 * Compute lunar disc + soft halo intensity for a normalized sky direction dot product with MOON_DIRECTION.
 */
export function moonDiscIntensity(dotProduct, night = 0, overcast = 0) {
  const vis = moonVisibility(night, overcast);
  if (vis <= 0.001) return { disc: 0, halo: 0, total: 0 };
  const disc = smooth(MOON_DISC_OUTER_COS, MOON_DISC_INNER_COS, dotProduct) * vis;
  const halo = Math.pow(Math.max(dotProduct, 0), 96) * 0.34 * vis;
  return { disc, halo, total: disc + halo };
}

/**
 * Illustrative harbour pier glow factor (not a live navigation aid).
 * Completely steady (zero pulse) when `reduced` is true; subtle breathing otherwise.
 */
export function harbourGlowFactor(lit = 0, clock = 0, { reduced = false, lite = false, phase = 0 } = {}) {
  const gain = clamp(lit, 0, 1);
  if (gain <= 0.002) return 0;
  if (reduced) return gain * 0.72;
  const breath = lite ? 1 : 0.92 + 0.08 * Math.sin(clock * 0.85 + phase);
  return gain * 0.72 * breath;
}

/**
 * Extract illustrative pier glow anchor points from night-layout lights.
 */
export function harbourGlowAnchors(lights = []) {
  return lights
    .filter((f) => f && f.kind === 'marker' && Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.z))
    .map((f, index) => ({
      x: f.x,
      y: f.y + 0.65,
      z: f.z,
      phase: index * 1.37,
    }));
}
