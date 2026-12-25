import assert from 'node:assert/strict';
import test from 'node:test';
import {WALK_PACE,SPRINT_PACE,pickHop} from './mobility.js';

const land={terrain:()=>2,sample:()=>12};
const clear={blocks:()=>false};
const plan=(pace,sprint,grid=land,world=clear)=>pickHop(0,0,Math.PI/2,pace,grid,world,sprint);

test('foot jumps rise higher and sprint input extends a moving jump, not a standing jump',()=>{
 const standing=plan(0,true),walk=plan(WALK_PACE,false),run=plan(SPRINT_PACE,true);
 assert.equal(standing.x,0);assert.equal(standing.sprintHop,false);
 assert.equal(standing.arc,1.32);assert.equal(walk.arc,1.32);
 assert.ok(walk.x>1.3&&walk.x<1.6);
 assert.ok(run.x>4.3&&run.x<4.61);assert.equal(run.arc,1.62);assert.ok(run.duration>walk.duration);
 assert.ok(run.sprintHop);assert.ok(!plan(SPRINT_PACE,false).sprintHop);
});

test('sprint jump does not cross walls, water, unsafe drops or a blocked landing edge',()=>{
 for(const out of [
  plan(SPRINT_PACE,true,land,{blocks:x=>x>=2.6&&x<=3.1}),
  plan(SPRINT_PACE,true,{...land,sample:x=>x<2.6?12:-1}),
  plan(SPRINT_PACE,true,{...land,terrain:x=>x<2.6?2:1.1}),
  plan(SPRINT_PACE,true,land,{blocks:(x,z)=>x>=2.6&&z>.16}),
 ]){
  assert.ok(out.x>2.3&&out.x<2.6,JSON.stringify(out));
  assert.equal(out.y,2);
 }
});
