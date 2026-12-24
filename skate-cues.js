import { planSkateTrick } from './skate-tricks.js';

export const KICKFLIP_WINDOW_RATIO = 0.55;
export const MIN_TRICK_SPEED = 1.25;

/**
 * Pure predicate matching beginKickflip() timing in skate-tricks.js.
 */
export function isKickflipWindowOpen(trick, trickTime) {
  if (!trick || trick.track || trick.kind !== 'ollie') return false;
  if (trick.speed < MIN_TRICK_SPEED) return false;
  return trickTime >= 0 && trickTime <= trick.pop * KICKFLIP_WINDOW_RATIO;
}

/**
 * Compute a single contextual skate cue, or null when nothing actionable is available.
 * Designed to avoid clutter: silent while cruising on open ground, flying, or swimming.
 */
export function evaluateSkateCue({
  skating = false,
  swimming = false,
  flying = false,
  pendingDisembark = false,
  trick = null,
  trickTime = 0,
  speed = 0,
  from = null,
  yaw = 0,
  grid = null,
  world = null,
  touch = false,
} = {}) {
  if (!skating || swimming || flying || pendingDisembark) return null;

  if (trick) {
    if (isKickflipWindowOpen(trick, trickTime)) {
      return {
        kind: 'kickflip-ready',
        label: touch ? 'Tap Ollie · Kickflip' : 'Space · Kickflip',
        urgency: 'ready',
      };
    }
    if (trick.kind === 'kickflip' && trickTime < trick.pop) {
      return { kind: 'kickflip-active', label: 'Kickflip', urgency: 'active' };
    }
    if (trick.track && trickTime >= trick.pop && trickTime < trick.pop + trick.slide) {
      return { kind: 'grind-active', label: 'Boardslide', urgency: 'active' };
    }
    return null;
  }

  if (speed >= MIN_TRICK_SPEED && from && grid && world) {
    const plan = planSkateTrick(from, yaw, speed, grid, world);
    if (plan?.track) {
      const target = plan.track.kind === 'rail' ? 'rail' : 'wall';
      return {
        kind: 'line-ready',
        trackKind: target,
        label: touch ? `Tap Ollie · Slide ${target}` : `Space · Slide ${target}`,
        urgency: 'ready',
      };
    }
  }

  return null;
}

/**
 * Simple hysteresis filter to prevent brief cue flicker near rail/ledge boundaries.
 */
export function createSkateCueStabilizer({ minHoldSec = 0.22 } = {}) {
  let shown = null;
  let shownAt = -Infinity;

  return {
    reset() {
      shown = null;
      shownAt = -Infinity;
    },
    update(candidate, now = 0) {
      if (candidate?.kind === shown?.kind && candidate?.label === shown?.label) {
        return shown;
      }
      // Immediate show for high-urgency kickflip window or active trick feedback.
      if (candidate?.urgency === 'active' || candidate?.kind === 'kickflip-ready') {
        shown = candidate;
        shownAt = now;
        return shown;
      }
      if (!candidate && shown && now - shownAt < minHoldSec) {
        return shown;
      }
      shown = candidate || null;
      shownAt = now;
      return shown;
    },
  };
}
