import test from 'node:test';
import assert from 'node:assert/strict';
import {OLLIE_HEIGHT,beginKickflip,planSkateTrick,skateTrack,skateTrickPose} from './skate-tricks.js';
const owner={},rail=skateTrack('rail',[[0,2,0],[8,2,0]],owner);
const grid={sample:()=>6,terrain:()=>1};
const world={skateTracks:[rail],blocks:(_x,z)=>Math.abs(z)<.55,skateBlocked:(_x,_z,o)=>o!==owner};
const approach=[1,1,1.05],east=Math.PI/2;
test('boardslide follows the rail, rotates deck, and exits to dry ground on the approach side',()=>{
 const t=planSkateTrick(approach,east,2.7,grid,world);assert.equal(t.kind,'rail');assert.equal(t.pop,.45);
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
 assert.equal(skateTrickPose(t,t.pop/2).y,1+OLLIE_HEIGHT);assert.equal(skateTrickPose(t,t.pop+t.out).y,1);
});
test('a regular ollie peaks well above one metre and retains full speed through a clear landing',()=>{
 const flat={blocks:()=>false},t=planSkateTrick(approach,east,13.25,grid,flat),apex=skateTrickPose(t,t.pop*.5),landing=skateTrickPose(t,t.pop+t.out);
 assert.ok(t.pop>.73&&t.pop<.80);assert.ok(apex.y-approach[1]>1.4);assert.equal(t.speed,13.25);
 const xAt=(time)=>skateTrickPose(t,time).x;
 for(const time of [.2,.40,t.pop,t.pop+t.out])assert.ok(Math.abs(xAt(time)-approach[0]-t.speed*time)<1e-7);
 assert.ok(t.land[0]-approach[0]>10);
 assert.equal(landing.y,approach[1]);assert.ok(Math.abs(landing.pitch)<1e-7);
 const wet=planSkateTrick(approach,east,13.25,{...grid,sample:x=>x>2.1?0:6},flat);
 assert.ok(wet.land[0]<2.1);assert.equal(wet.speed,0);
});
test('an uphill ollie maintains travel and rides out on actual terrain; a solid or steep break truncates it',()=>{
 const slope={...grid,terrain:x=>1+.06*(x-1)},open={blocks:()=>false},v=9;
 const t=planSkateTrick(approach,east,v,slope,open),exit=skateTrickPose(t,t.pop+t.out);
 assert.equal(t.speed,v);assert.ok(Math.abs(exit.y-slope.terrain(exit.x))<1e-9);
 for(const [g,w] of [[slope,{blocks:x=>x>5.1}],[{...slope,terrain:x=>x>5.1?2.2:slope.terrain(x)},open]]){
  const stopped=planSkateTrick(approach,east,v,g,w),end=skateTrickPose(stopped,stopped.pop+stopped.out);
  assert.equal(stopped.speed,0);assert.ok(end.x<=5.1);
 }
});

test('a second press early in an open moving ollie kicks the board through one turn without changing the flight path',()=>{
 const open={blocks:()=>false},normal=planSkateTrick(approach,east,8,grid,open),flip=planSkateTrick(approach,east,8,grid,open);
 assert.ok(beginKickflip(flip,.16));assert.equal(flip.kind,'kickflip');assert.equal(flip.speed,normal.speed);
 assert.equal(beginKickflip(flip,.31),false);
 const middle=(.16+flip.pop*.94)/2;
 assert.ok(Math.abs(skateTrickPose(flip,.16).roll)<1e-7);
 assert.ok(Math.abs(skateTrickPose(flip,middle).roll+Math.PI)<1e-7);
 assert.equal(skateTrickPose(flip,flip.pop*.96).roll,-2*Math.PI);
 for(const t of [.04,.30,.50,.70,.76,.93]){
  const a=skateTrickPose(normal,t),b=skateTrickPose(flip,t);
  assert.deepEqual([a.x,a.y,a.z,a.yaw],[b.x,b.y,b.z,b.yaw]);
 }
 assert.equal(skateTrickPose(flip,flip.pop).roll,0);
});
test('late presses, standing jumps, rail hits, and obstructed paths do not kickflip',()=>{
 const open={blocks:()=>false};
 for(const [speed,w,t] of [[9,open,.63],[0,open,.19],[2.7,world,.18],[8,{blocks:x=>x>2},.19]]){
  assert.equal(beginKickflip(planSkateTrick(approach,east,speed,grid,w),t),false);
 }
});

test('short rails, low ledges and kerbs use distinct physical heights and land back on the entry side',()=>{
 for(const [kind,length,height] of [['rail',2.65,.98],['ledge',3.1,.24],['kerb',4.7,.069]]){
  const entry=[-.21,1,1.10],track=skateTrack(kind,[[0,1+height,0],[.74,1+height,0],[length,1+height,0]],owner);
  assert.ok(track);
  const t=planSkateTrick(entry,east,1.72,grid,{...world,skateTracks:[track],blocks:()=>false});
  assert.equal(t.kind,kind);assert.ok(t.ride>=.83);
  const slide=skateTrickPose(t,t.pop+t.slide*.5),end=skateTrickPose(t,t.pop+t.slide+t.out);
  assert.ok(Math.abs(slide.y-1-height)<1e-8);assert.equal(slide.z,0);
  assert.ok(slide.x>0&&slide.x<length);assert.ok(end.z>1&&Math.abs(end.y-1)<1e-8);
 }
});

test('a low ride rejects ramp-height paint, unsafe far-side grade and a blocked or steep runout',()=>{
 const entry=[.1,1,1.1],span=(height)=>skateTrack('kerb',[[0,1+height,0],[4.7,1+height,0]],owner);
 const env={...world,skateTracks:[span(.069)],blocks:()=>false};
 const clean=planSkateTrick(entry,east,1.72,grid,env);assert.equal(clean.kind,'kerb');
 const [lx,,lz]=clean.land;
 for(const [g,w] of [
  [grid,{...env,skateTracks:[span(.025)]}],
  [{...grid,terrain:(_x,z)=>z<-.70?1.78:1},env],
  [{...grid,sample:(x,z)=>z<-.70&&x>2&&x<3?0:6},env],
  [{...grid,terrain:(x,z)=>x>lx+.45&&z>.72?1.28:1},env],
  [grid,{...env,blocks:(x,z)=>x>lx+.45&&Math.abs(z-lz)<.31}],
 ])assert.equal(planSkateTrick(entry,east,1.72,g,w).kind,'ollie');
});
