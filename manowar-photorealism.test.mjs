import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { addManowarPhotorealism, PHOTO_WINDOWS, PHOTO_DOORS } from './manowar-photorealism.js';

test('pub photorealism overlay builds merged, quality adds detail', () => {
  const rootHi = new T.Group(), rootLo = new T.Group();
  const lit = { value: 0 }, wet = { value: 0 };
  const hi = addManowarPhotorealism(rootHi, true, lit, wet);
  const lo = addManowarPhotorealism(rootLo, false, lit, wet);
  assert.equal(rootHi.children.length, 1);
  assert.equal(hi.group.name, "Man O'War photorealism");
  assert.ok(hi.detailCount > lo.detailCount, `${hi.detailCount} > ${lo.detailCount}`);
  assert.ok(hi.detailCount < 90, 'draw calls stay phone friendly');
  assert.equal(PHOTO_WINDOWS.length, 9);
  assert.equal(PHOTO_DOORS.length, 3);
});

test('night glow and rain puddles respond to light and wetness', () => {
  const root = new T.Group(), lit = { value: 1 }, wet = { value: 0.82 };
  const photo = addManowarPhotorealism(root, true, lit, wet);
  photo.update(12);
  let emissive = 0, puddle = 0;
  photo.group.traverse(o => {
    if (o.isMesh && o.material.emissiveIntensity > emissive) emissive = o.material.emissiveIntensity;
    if (o.isMesh && o.geometry.type === 'CircleGeometry') puddle = o.material.opacity;
  });
  assert.ok(emissive > 0.5, `glass emissive ${emissive}`);
  assert.ok(puddle > 0.5, `puddle opacity ${puddle}`);
  lit.value = 0; wet.value = 0; photo.update(13);
  let dayEmissive = 0;
  photo.group.traverse(o => { if (o.isMesh && o.material.emissiveMap) dayEmissive = Math.max(dayEmissive, o.material.emissiveIntensity || 0); });
  assert.equal(dayEmissive, 0);
});
