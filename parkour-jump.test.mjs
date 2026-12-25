import assert from 'node:assert/strict';
import test from 'node:test';
import {autoVaultPlan,pickObstacleJump} from './mobility.js';

const grid={terrain:()=>2,sample:()=>12};
const heading=Math.PI/2;
const wall=x=>x>.87&&x<1.8;
const low={blocks:wall,vaultable:x=>wall(x)?.77:0,vaultContact:(_x,_z,dx)=>dx>.59};
const pick=(world=low,yaw=heading,g=grid)=>pickObstacleJump(0,0,yaw,g,world);

test('the jump button can vault an aligned low wall from standing',()=>{
 const plan=pick();assert.ok(plan&&plan.x>1.8);assert.equal(plan.kind,undefined);assert.equal(plan.climb,false);
 assert.equal(pick(low,.5),null);
 assert.equal(pick({...low,vaultContact:()=>false}),null);
 assert.equal(pick({...low,vaultable:()=>1.4}),null);
 assert.equal(pick(low,heading,{...grid,terrain:x=>x>1.8?1.2:2}),null);
 const outerRail=(x,z)=>x>1.48&&Math.abs(z)>.23;
 assert.equal(pick({...low,blocks:(x,z)=>wall(x)||outerRail(x,z),vaultable:(x,z)=>wall(x)&&!outerRail(x,z)?.77:0}),null);
});

test('marked harbour hazards stop obstacle moves even if the terrain and collider look clear',()=>{
 const unsafe=(x,z)=>x>1.87||x>1.65&&z>.23;
 const fence={blocks:wall,fenceContact:x=>wall(x)?1.05:0};
 const mantle={blocks:wall,mantleContact:x=>wall(x)?{id:1,top:3.7}:null};
 assert.equal(pick(fence).kind,'fence');assert.equal(pick(mantle).kind,'mantle');
 for(const world of [low,fence,mantle])assert.equal(pick({...world,unsafe}),null);
 assert.ok(autoVaultPlan(.66,0,3,0,3,0,grid,low,.9,0));
 assert.equal(autoVaultPlan(.66,0,3,0,3,0,grid,{...low,unsafe},.9,0),null);
});
