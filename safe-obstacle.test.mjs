import assert from 'node:assert/strict';
import test from 'node:test';
import {pickObstacleJump,autoVaultPlan} from './mobility.js';

const heading=Math.PI/2;
const grid={terrain:()=>2,sample:()=>12};
const thin=x=>x>.80&&x<1.62;
const rail={blocks:thin,railContact:(x,z,dx)=>thin(x)&&dx>.79?1.10:0};
const chosen=(world=rail,terrain=grid,yaw=heading)=>pickObstacleJump(0,0,yaw,terrain,world);

test('dry narrow rails need a deliberate jump and an aligned clear approach',()=>{
 const p=chosen();assert.equal(p.kind,'rail');assert.ok(p.x>1.62&&p.arc>1.35);
 assert.equal(chosen(rail,grid,.64),null);
 assert.equal(chosen({...rail,railContact:()=>1.26}),null);
 assert.equal(autoVaultPlan(.60,0,3,0,3,0,grid,rail,.90,0),null);
 assert.equal(chosen({...rail,blocks:(x,z)=>thin(x)||x>.30&&x<.50&&z>.19}),null);
});

test('rails beside water, marked floating hazards, and steep drop landings stay blocked',()=>{
 assert.equal(chosen(rail,{...grid,sample:x=>x>1.7?4:12}),null);
 assert.equal(chosen(rail,{...grid,sample:(x,z)=>x>1.75&&z>.19?3.8:12}),null);
 assert.equal(chosen({...rail,unsafe:(x,z)=>x>1.70&&z>.20}),null);
 assert.equal(chosen(rail,{...grid,terrain:x=>x>1.65?1.28:2}),null);
});

test('a deliberate jump climbs a broad abrupt dry lip, not a grassy ramp or a narrow spike',()=>{
 const world={blocks:()=>false};
 const p=chosen(world,{...grid,terrain:x=>x>.84?2.65:2});assert.ok(p.climb&&p.y===2.65);
 assert.equal(chosen(world,{...grid,terrain:x=>2+Math.min(.72,x*.40)}),null);
 assert.equal(chosen(world,{...grid,terrain:x=>x>.84&&x<1.09?2.65:2}),null);
 assert.equal(chosen(world,{...grid,terrain:(x,z)=>x>.84&&z<.13?2.65:2}),null);
});
