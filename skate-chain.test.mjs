import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkateChainTracker } from './skate-chain.js';

test('skate chain multiplies consecutive tricks and banks after combo window', () => {
  const tracker = createSkateChainTracker({ comboWindowSec: 1.5 });
  const s1 = tracker.recordTrick('ollie', 0.0);
  assert.equal(s1.count, 1);
  assert.equal(s1.totalScore, 100);

  const s2 = tracker.recordTrick('kickflip', 0.8);
  assert.equal(s2.count, 2);
  assert.equal(s2.multiplier, 2);
  assert.equal(s2.totalScore, (100 + 250) * 2);

  // Inside window: not banked yet
  const mid = tracker.step(0.1, 1.8);
  assert.equal(mid.banked, null);
  assert.equal(mid.state.active, true);

  // Outside window: auto-banks and updates bestChain
  const done = tracker.step(0.1, 2.5);
  assert.equal(done.banked.totalScore, 700);
  assert.equal(done.state.active, false);
  assert.equal(done.state.bestChain, 700);
});

test('manual bridges tricks and bail clears without banking', () => {
  const tracker = createSkateChainTracker({ comboWindowSec: 1.0 });
  tracker.recordTrick('boardslide', 0.0, { durationBonus: 1 });
  tracker.setManual(true, 0.7);
  const kept = tracker.step(0.2, 2.0, { speed: 2.4 });
  assert.equal(kept.banked, null);
  assert.equal(kept.state.manualActive, true);

  const bailed = tracker.bail();
  assert.equal(bailed.active, false);
  assert.equal(bailed.bestChain, 0);
});
