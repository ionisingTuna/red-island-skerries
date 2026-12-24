import test from 'node:test';
import assert from 'node:assert/strict';
import { skateTrack } from './skate-tricks.js';
import {
  createSkateCueStabilizer,
  evaluateSkateCue,
  isKickflipWindowOpen,
} from './skate-cues.js';

const flatGrid = {
  terrain: () => 2,
  sample: () => 12,
  inBounds: () => true,
};
const openWorld = (tracks = []) => ({
  skateTracks: tracks,
  blocks: () => false,
  skateBlocked: () => false,
});

test('evaluateSkateCue returns null when not skating, disembarking, or cruising open ground', () => {
  assert.equal(evaluateSkateCue({ skating: false, speed: 3 }), null);
  assert.equal(evaluateSkateCue({ skating: true, flying: true, speed: 3 }), null);
  assert.equal(evaluateSkateCue({ skating: true, swimming: true, speed: 3 }), null);
  assert.equal(evaluateSkateCue({ skating: true, pendingDisembark: true, speed: 3 }), null);
  assert.equal(
    evaluateSkateCue({
      skating: true,
      speed: 2.5,
      from: [0, 2, 0],
      yaw: 0,
      grid: flatGrid,
      world: openWorld([]),
    }),
    null,
  );
});

test('evaluateSkateCue offers kickflip only during open flat ollie window', () => {
  const ollie = { kind: 'ollie', track: null, speed: 2.5, pop: 0.76, slide: 0, out: 0.17 };
  assert.equal(isKickflipWindowOpen(ollie, 0.2), true);
  assert.equal(isKickflipWindowOpen(ollie, 0.6), false);

  const ready = evaluateSkateCue({ skating: true, trick: ollie, trickTime: 0.18 });
  assert.equal(ready?.kind, 'kickflip-ready');
  assert.match(ready.label, /Kickflip/);

  const touchReady = evaluateSkateCue({ skating: true, trick: ollie, trickTime: 0.18, touch: true });
  assert.match(touchReady.label, /Tap Ollie/);

  const tooLate = evaluateSkateCue({ skating: true, trick: ollie, trickTime: 0.65 });
  assert.equal(tooLate, null);

  const flipping = { ...ollie, kind: 'kickflip', flipAt: 0.18 };
  const active = evaluateSkateCue({ skating: true, trick: flipping, trickTime: 0.35 });
  assert.equal(active?.kind, 'kickflip-active');
});

test('evaluateSkateCue reports active boardslide during grind segment', () => {
  const rail = skateTrack('rail', [
    [0, 2.7, 0],
    [0, 2.7, -8],
  ], 'test-rail');
  const grind = { kind: 'boardslide', track: rail, speed: 2.6, pop: 0.35, slide: 0.9, out: 0.2 };
  assert.equal(evaluateSkateCue({ skating: true, trick: grind, trickTime: 0.15 }), null);
  const active = evaluateSkateCue({ skating: true, trick: grind, trickTime: 0.6 });
  assert.equal(active?.kind, 'grind-active');
  assert.equal(active?.label, 'Boardslide');
  assert.equal(evaluateSkateCue({ skating: true, trick: grind, trickTime: 1.3 }), null);
});

test('evaluateSkateCue detects eligible rail line and avoids flicker with stabilizer', () => {
  const rail = skateTrack('rail', [
    [0, 2.7, 0],
    [0, 2.7, -8],
  ], 'test-rail');
  const cue = evaluateSkateCue({
    skating: true,
    speed: 2.6,
    from: [1.0, 2, -0.5],
    yaw: 0,
    grid: flatGrid,
    world: openWorld([rail]),
  });
  assert.equal(cue?.kind, 'line-ready');
  assert.equal(cue?.trackKind, 'rail');

  const stab = createSkateCueStabilizer({ minHoldSec: 0.25 });
  assert.equal(stab.update(cue, 1.0)?.kind, 'line-ready');
  assert.equal(stab.update(null, 1.1)?.kind, 'line-ready'); // held briefly
  assert.equal(stab.update(null, 1.35), null); // clears cleanly
});
