import { clamp } from './geography.js';

export const COMBO_WINDOW_SEC = 1.65;
export const MAX_CHAIN_MULTIPLIER = 6;

const BASE_POINTS = Object.freeze({
  ollie: 100,
  kickflip: 250,
  boardslide: 300,
  manual: 120,
});

/**
 * Pure skateboard trick-line & manual combo tracker.
 * Emits clean state snapshots; never alters physics or blocks normal cruising.
 */
export function createSkateChainTracker({
  comboWindowSec = COMBO_WINDOW_SEC,
  maxMultiplier = MAX_CHAIN_MULTIPLIER,
} = {}) {
  let activeTricks = [];
  let chainScore = 0;
  let bestChain = 0;
  let lastTrickAt = -Infinity;
  let manualActive = false;
  let manualTime = 0;
  let manualBalance = 0; // -1..+1

  function multiplier() {
    return clamp(activeTricks.length, 1, maxMultiplier);
  }

  function snapshot() {
    const mult = activeTricks.length ? multiplier() : 0;
    return {
      active: activeTricks.length > 0 || manualActive,
      count: activeTricks.length,
      multiplier: mult,
      rawScore: chainScore,
      totalScore: chainScore * Math.max(1, mult),
      bestChain,
      lastLabel: activeTricks[activeTricks.length - 1] ?? null,
      manualActive,
      manualBalance,
    };
  }

  function bank(now = 0) {
    if (!activeTricks.length && !manualActive) return null;
    const result = snapshot();
    if (result.totalScore > bestChain) bestChain = result.totalScore;
    activeTricks = [];
    chainScore = 0;
    manualActive = false;
    manualTime = 0;
    manualBalance = 0;
    lastTrickAt = now;
    return result;
  }

  function bail() {
    activeTricks = [];
    chainScore = 0;
    manualActive = false;
    manualTime = 0;
    manualBalance = 0;
    return snapshot();
  }

  function recordTrick(kind, now = 0, { durationBonus = 0 } = {}) {
    if (activeTricks.length && now - lastTrickAt > comboWindowSec && !manualActive) {
      bank(now);
    }
    const base = BASE_POINTS[kind] ?? 100;
    activeTricks.push(kind);
    chainScore += base + Math.round(clamp(durationBonus, 0, 5) * 100);
    lastTrickAt = now;
    return snapshot();
  }

  function setManual(enabled, now = 0) {
    if (enabled && !manualActive) {
      manualActive = true;
      manualTime = 0;
      manualBalance = 0;
      lastTrickAt = now;
      return recordTrick('manual', now);
    }
    if (!enabled && manualActive) {
      manualActive = false;
      manualTime = 0;
      manualBalance = 0;
      lastTrickAt = now;
    }
    return snapshot();
  }

  function step(dt, now = 0, { steer = 0, speed = 0 } = {}) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    if (manualActive) {
      if (speed < 0.8) {
        setManual(false, now);
      } else {
        manualTime += safeDt;
        const drift = (Math.sin(manualTime * 2.1) * 0.45 + steer * 0.9) * safeDt;
        manualBalance = clamp(manualBalance + drift, -1.2, 1.2);
        if (Math.abs(manualBalance) >= 1.0) {
          // Dropped manual cleanly ends the balance without punishing player movement.
          manualActive = false;
          manualTime = 0;
          manualBalance = 0;
          lastTrickAt = now;
        } else {
          chainScore += Math.round(40 * safeDt);
          lastTrickAt = now;
        }
      }
    } else if (activeTricks.length && now - lastTrickAt > comboWindowSec) {
      return { banked: bank(now), state: snapshot() };
    }
    return { banked: null, state: snapshot() };
  }

  return {
    recordTrick,
    setManual,
    step,
    bank,
    bail,
    snapshot,
  };
}
