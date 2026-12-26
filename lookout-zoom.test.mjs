import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FOV, createLookoutZoomState } from './lookout-zoom.js';

test('lookout zoom toggles, cycles levels, cancels when blocked, and snaps under reduced motion', () => {
  const zoom = createLookoutZoomState();
  assert.equal(zoom.active, false);
  assert.equal(zoom.fov, DEFAULT_FOV);

  assert.equal(zoom.toggle(), true);
  assert.equal(zoom.targetFov, 32);

  const mid = zoom.step(0.08, { reduced: false });
  assert.ok(mid < DEFAULT_FOV && mid > 32);

  assert.equal(zoom.cycle(), 20);
  const snapped = zoom.step(0.016, { reduced: true });
  assert.equal(snapped, 20);

  zoom.step(0.016, { blocked: true, reduced: true });
  assert.equal(zoom.active, false);
  assert.equal(zoom.fov, DEFAULT_FOV);
});

test('portrait angle stays wide until zoom and returns to the current orientation',()=>{
 const zoom=createLookoutZoomState({baseFov:65});
 assert.equal(zoom.step(.1),65);
 zoom.toggle();
 assert.equal(zoom.step(.1,{reduced:true}),32);
 zoom.setBaseFov(56);
 assert.equal(zoom.fov,32);
 assert.equal(zoom.step(.1),32);
 zoom.toggle();
 assert.equal(zoom.targetFov,56);
 assert.equal(zoom.step(.1,{reduced:true}),56);
 zoom.setBaseFov(65);
 assert.equal(zoom.fov,65);
});

test('entering portrait unzoomed updates the live angle without stale animation',()=>{
 const zoom=createLookoutZoomState();
 assert.equal(zoom.step(.1),56);
 zoom.setBaseFov(65);
 assert.equal(zoom.step(.016),65);
 zoom.toggle();
 zoom.setBaseFov(56);
 zoom.step(.05,{blocked:true,reduced:true});
 assert.equal(zoom.fov,56);
 assert.equal(zoom.active,false);
});
