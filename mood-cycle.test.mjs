import test from 'node:test';
import assert from 'node:assert/strict';
import { MOOD_PRESETS, findMoodPreset, nextMoodPreset, stepMoodBlend } from './mood-cycle.js';

test('nextMoodPreset cycles cleanly through Noon -> Golden -> Rain -> Night -> Noon', () => {
  assert.deepEqual(
    MOOD_PRESETS.map((p) => p.id),
    ['noon', 'golden', 'rain', 'night'],
  );
  assert.equal(nextMoodPreset('noon').id, 'golden');
  assert.equal(nextMoodPreset('golden').id, 'rain');
  assert.equal(nextMoodPreset('rain').id, 'night');
  assert.equal(nextMoodPreset('night').id, 'noon');
  assert.equal(findMoodPreset('unknown').id, 'noon');
});

test('stepMoodBlend damps smoothly and snaps under reduced motion', () => {
  const start = { ...findMoodPreset('noon') };
  const target = findMoodPreset('night');

  const mid = stepMoodBlend(start, target, 0.2, { durationSec: 0.8, reduced: false });
  assert.ok(mid.night > 0 && mid.night < 1);
  assert.ok(mid.sunElev < start.sunElev && mid.sunElev > target.sunElev);

  const snapped = stepMoodBlend(start, target, 0.016, { durationSec: 0.8, reduced: true });
  assert.equal(snapped.night, 1);
  assert.equal(snapped.sunElev, target.sunElev);
});
