import test from 'node:test';
import assert from 'node:assert/strict';
import {createParkourChallenge,planParkourCourse} from './parkour-challenges.js';
const roof={id:42},probe={dry:()=>true,rail:()=>({kind:'rail',x:1,y:2,z:3}),roof:()=>({kind:'roof-grab',x:1,y:4,z:3,roofTarget:roof}),depart:()=>({kind:'roof-drop',x:2,y:2,z:4})};
test('a course does not start if the corresponding real movement can no longer reach dry land',()=>{
 assert.equal(planParkourCourse('unknown',probe),null);
 assert.equal(planParkourCourse('harbour',{...probe,rail:()=>({kind:'jump'})}),null);
 assert.equal(planParkourCourse('roof',{...probe,depart:()=>({kind:'jump'})}),null);
 assert.equal(planParkourCourse('roof',{...probe,dry:(x,z)=>x!==2||z!==4}),null);
});
test('ordered roof challenge requires the intended grab, correct roof, and a near live landing',()=>{
 const c=createParkourChallenge();c.start(planParkourCourse('roof',probe));c.advance(440);
 assert.equal(c.land({move:'roof-drop',x:2,y:2,z:4}),false);
 assert.equal(c.land({move:'jump',x:1,y:4,z:3,roof:42}),false);
 assert.equal(c.land({move:'roof-grab',x:1,y:4,z:3,roof:43}),false);
 assert.equal(c.land({move:'roof-grab',x:1,y:2,z:3,roof:42}),false);
 assert.equal(c.land({move:'roof-grab',x:1,y:4,z:3,roof:42}),true);
 assert.equal(c.done,false);assert.equal(c.current.move,'roof-drop');c.advance(900);
 assert.equal(c.land({move:'roof-drop',x:5,y:2,z:4}),false);
 assert.equal(c.land({move:'roof-drop',x:2,y:2,z:4}),true);
 assert.equal(c.done,true);assert.equal(c.current,null);c.advance(900);assert.equal(c.ms,1340);
 c.stop();assert.equal(c.course,null);assert.equal(c.ms,0);
});
test('the rail challenge rejects an ordinary jump and completes on the correct crossing',()=>{
 const c=createParkourChallenge();c.start(planParkourCourse('harbour',probe));
 assert.equal(c.land({move:'jump',x:1,y:2,z:3}),false);
 assert.equal(c.land({move:'rail',x:NaN,y:2,z:3}),false);
 assert.equal(c.land({move:'rail',x:1,y:2,z:3}),true);
 assert.equal(c.done,true);
});
