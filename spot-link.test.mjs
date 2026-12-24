import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeSpotLink, encodeSpotLink } from './spot-link.js';

test('encodeSpotLink and decodeSpotLink round-trip viewpoints cleanly', () => {
  const qs = encodeSpotLink({
    x: 42.34,
    z: -118.78,
    yaw: 1.5712,
    pitch: -0.2234,
    scene: 'harbour',
    mode: 'skate',
    light: 'golden',
    weather: 'clear',
  });
  assert.ok(qs.startsWith('?'));

  const decoded = decodeSpotLink(qs);
  assert.deepEqual(decoded, {
    x: 42.3,
    z: -118.8,
    yaw: 1.571,
    pitch: -0.223,
    scene: 'harbour',
    mode: 'skate',
    light: 'golden',
    weather: 'clear',
  });
});

test('decodeSpotLink rejects unknown enums and clamps extreme values', () => {
  const decoded = decodeSpotLink('?x=99999&z=-99999&pitch=5&scene=mars&mode=teleport&light=neon&weather=lava');
  assert.deepEqual(decoded, {
    x: 2400,
    z: -2400,
    yaw: 0,
    pitch: 1.45,
    scene: 'red-island',
    mode: 'walk',
    light: null,
    weather: null,
  });
  assert.equal(decodeSpotLink(''), null);
  assert.equal(decodeSpotLink('?scene=invalid'), null);
});
