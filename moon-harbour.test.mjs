import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MOON_DIRECTION,
  MOON_DIRECTION_GLSL,
  harbourGlowAnchors,
  harbourGlowFactor,
  moonDiscIntensity,
  moonVisibility,
} from './moon-harbour.js';

const approx = (actual, expected, tol = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${actual} ≈ ${expected} (±${tol})`);

test('MOON_DIRECTION is unit-length and shared by atmosphere.js sky disc and sea glint', () => {
  const len = Math.hypot(...MOON_DIRECTION);
  approx(len, 1.0);
  assert.match(MOON_DIRECTION_GLSL, /^vec3\(-0\.\d+,0\.\d+,-0\.\d+\)$/);

  const atmosphere = fs.readFileSync(new URL('./atmosphere.js', import.meta.url), 'utf8');
  assert.match(atmosphere, /from '\.\/moon-harbour\.js'/);
  const uses = atmosphere.match(/\$\{MOON_DIRECTION_GLSL\}/g) || [];
  assert.equal(uses.length, 2, 'atmosphere.js should use MOON_DIRECTION_GLSL in both sky() and sea()');
  assert.doesNotMatch(atmosphere, /vec3\s+moon\s*=\s*normalize/);
});

test('moonDiscIntensity is zero in daytime, visible at night, softened by overcast', () => {
  assert.equal(moonVisibility(0, 0), 0);
  assert.equal(moonDiscIntensity(1.0, 0, 0).total, 0);

  const clearNight = moonDiscIntensity(1.0, 1, 0);
  assert.ok(clearNight.disc > 0.99);
  assert.ok(clearNight.halo > 0.2);

  const overcastNight = moonDiscIntensity(1.0, 1, 1);
  assert.ok(overcastNight.disc > 0 && overcastNight.disc < clearNight.disc * 0.3);

  const offAxis = moonDiscIntensity(0.5, 1, 0);
  assert.equal(offAxis.disc, 0);
  assert.ok(offAxis.halo < 1e-6);
});

test('harbourGlowFactor is zero in daylight, steady under reduced motion, gentle otherwise', () => {
  assert.equal(harbourGlowFactor(0, 12.3), 0);

  const r1 = harbourGlowFactor(1, 0.5, { reduced: true, phase: 0.4 });
  const r2 = harbourGlowFactor(1, 5.2, { reduced: true, phase: 0.4 });
  assert.equal(r1, r2);

  const a = harbourGlowFactor(1, 0.0, { reduced: false, phase: 0 });
  const b = harbourGlowFactor(1, Math.PI / (2 * 0.85), { reduced: false, phase: 0 });
  assert.notEqual(a, b);
  assert.ok(Math.abs(b - a) < 0.15);

  const anchors = harbourGlowAnchors([
    { kind: 'street', x: 0, y: 1, z: 0 },
    { kind: 'marker', x: -224, y: 1.2, z: -173 },
  ]);
  assert.equal(anchors.length, 1);
  assert.equal(anchors[0].x, -224);
  approx(anchors[0].y, 1.85);
});
