import assert from 'node:assert/strict';
import test from 'node:test';
import {roofPitch} from './roof-detail.js';

const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];

test('pitch comes from the short side, so a cottage and a terrace both read as roofs',()=>{
 const cottage=roofPitch(rect(8,7)),terrace=roofPitch(rect(18,8));
 assert.ok(cottage>1.9&&cottage<2.4,`cottage ${cottage}`);
 assert.ok(terrace>2.2&&terrace<2.7,`terrace ${terrace}`);
 assert.ok(roofPitch(rect(30,6))<roofPitch(rect(9,9)));
});

test('flat and tiny footprints stay flat',()=>{
 assert.equal(roofPitch(rect(4,2)),0);
 assert.equal(roofPitch([[0,0],[4,0],[4,3]]),0);
 assert.equal(roofPitch(rect(1,1)),0);
});
