import { clamp } from './geography.js';

export const COMBO_WINDOW_SEC = 1.65;
export const MAX_CHAIN_MULTIPLIER = 6;

/** Tricks the chain tracker scores. */
export type ChainTrick = 'ollie' | 'kickflip' | 'boardslide' | 'manual';

const BASE_POINTS: Readonly<Record<string, number>> = Object.freeze({
  ollie: 100,
  kickflip: 250,
  boardslide: 300,
  manual: 120,
});

export interface SkateChainState {
  active: boolean;
  count: number;
  multiplier: number;
  rawScore: number;
  totalScore: number;
  bestChain: number;
  lastLabel: string | null;
  manualActive: boolean;
  manualBalance: number;
}

export interface SkateChainStep {
  banked: SkateChainState | null;
  state: SkateChainState;
}

export interface SkateChainTracker {
  recordTrick(kind: string, now?: number, options?: { durationBonus?: number }): SkateChainState;
  setManual(enabled: boolean, now?: number): SkateChainState;
  step(dt: number, now?: number, options?: { steer?: number; speed?: number }): SkateChainStep;
  bank(now?: number): SkateChainState | null;
  bail(): SkateChainState;
  snapshot(): SkateChainState;
}

/**
 * Pure skateboard trick-line & manual combo tracker.
 * Emits clean state snapshots; never alters physics or blocks normal cruising.
 */
export function createSkateChainTracker({
  comboWindowSec = COMBO_WINDOW_SEC,
  maxMultiplier = MAX_CHAIN_MULTIPLIER,
}: { comboWindowSec?: number; maxMultiplier?: number } = {}): SkateChainTracker {
  let activeTricks: string[] = [];
  let chainScore = 0;
  let bestChain = 0;
  let lastTrickAt = -Infinity;
  let manualActive = false;
  let manualTime = 0;
  let manualBalance = 0; // -1..+1

  function multiplier(): number {
    return clamp(activeTricks.length, 1, maxMultiplier);
  }

  function snapshot(): SkateChainState {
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

  function bank(now = 0): SkateChainState | null {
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

  function bail(): SkateChainState {
    activeTricks = [];
    chainScore = 0;
    manualActive = false;
    manualTime = 0;
    manualBalance = 0;
    return snapshot();
  }

  function recordTrick(kind: string, now = 0, { durationBonus = 0 }: { durationBonus?: number } = {}): SkateChainState {
    if (activeTricks.length && now - lastTrickAt > comboWindowSec && !manualActive) {
      bank(now);
    }
    const base = BASE_POINTS[kind] ?? 100;
    activeTricks.push(kind);
    chainScore += base + Math.round(clamp(durationBonus, 0, 5) * 100);
    lastTrickAt = now;
    return snapshot();
  }

  function setManual(enabled: boolean, now = 0): SkateChainState {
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

  function step(dt: number, now = 0, { steer = 0, speed = 0 }: { steer?: number; speed?: number } = {}): SkateChainStep {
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
