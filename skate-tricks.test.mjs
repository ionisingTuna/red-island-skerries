import test from 'node:test';
import assert from 'node:assert/strict';
import {planSkateTrick,skateTrack,skateTrickPose} from './skate-tricks.js';
const owner={},rail=skateTrack('rail',[[0,2,0],[8,2,0]],owner);
const grid={sample:()=>6,terrain:()=>1};
const world={skateTracks:[rail],blocks:(_x,z)=>Math.abs(z)<.55,skateBlocked:(_x,_z,o)=>o!==owner};
const approach=[1,1,1.05],east=Math.PI/2;
test('boardslide follows the rail, rotates deck, and exits to dry ground on the approach side',()=>{
 const t=planSkateTrick(approach,east,2.7,grid,world);assert.equal(t.kind,'rail');
 const mid=skateTrickPose(t,t.pop+t.slide/2);assert.equal(mid.mode,'grind');assert.equal(mid.y,2);assert.equal(mid.z,0);assert.ok(Math.abs(mid.deckTurn)>.6);
 const end=skateTrickPose(t,t.pop+t.slide+t.out);assert.equal(end.y,1);assert.ok(end.z>.95);
});
test('wet shore, another obstacle, perpendicular approach and a short track do not grant a grind',()=>{
 const kind=(yaw,g,w)=>planSkateTrick(approach,yaw,2.7,g,w).kind;
 assert.equal(kind(0,grid,world),'ollie');
 assert.equal(kind(east,{...grid,sample:(_x,z)=>z<-.6?0:6},world),'ollie');
 assert.equal(kind(east,grid,{...world,skateBlocked:(x,z)=>x>2.5&&z<.5}),'ollie');
 assert.equal(skateTrack('wall',[[0,2,0],[2,2,0]],owner),null);
});
test('a blocked flat ollie stops ahead of the obstacle and lands at terrain height',()=>{
 const t=planSkateTrick(approach,east,5,grid,{...world,skateTracks:[],blocks:x=>x>1.75});
 assert.equal(t.kind,'ollie');assert.ok(t.land[0]<1.75);assert.equal(t.speed,0);
 assert.ok(skateTrickPose(t,t.pop/2).y>1.45);assert.equal(skateTrickPose(t,t.pop+t.out).y,1);
});
