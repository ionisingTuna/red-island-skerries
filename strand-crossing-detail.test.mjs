import assert from 'node:assert/strict';
import test from 'node:test';
import {strandCrossings} from './strand-layout.js';
import {crossingHalfLength,crossingKerbLift,crossingRibbonCuts,markingClearOfCrossing} from './strand-crossing-detail.js';

test('visible kerb tapers only beside the existing crossing stripes',()=>{
 for(const z of strandCrossings){
  assert.equal(crossingKerbLift(z,strandCrossings),.023);
  assert.equal(crossingKerbLift(z-crossingHalfLength,strandCrossings),.023);
  assert.equal(crossingKerbLift(z+2.65,strandCrossings),.069);
  for(const side of [-1,1]){
   const lift=crossingKerbLift(z+side*2,strandCrossings);
   assert.ok(lift>.023&&lift<.069);
  }
  const cuts=crossingRibbonCuts(z-5,z+5,strandCrossings);
  assert.equal(cuts.length,5);assert.equal(cuts[2],.5);
  assert.deepEqual(crossingRibbonCuts(z+5,z-5,strandCrossings),cuts);
 }
 assert.deepEqual(crossingRibbonCuts(385,453,strandCrossings),[]);
});

test('a crossing has no competing centre dash, including diagonal overlaps',()=>{
 for(const z of strandCrossings){
  assert.equal(markingClearOfCrossing(z-1.5,z+.5,strandCrossings),false);
  assert.equal(markingClearOfCrossing(z+2.25,z+1.9,strandCrossings),false);
  assert.equal(markingClearOfCrossing(z-4.5,z-2.1,strandCrossings),true);
 }
});
