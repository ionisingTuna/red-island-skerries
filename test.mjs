import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BOUNDS, WATER, angleDifference, gamePassable, makeGrid, places, pointInPolygon, segmentDistance } from './geography.js';
const geo=JSON.parse(fs.readFileSync(new URL('./osm-red-island.json',import.meta.url)));
const bin=fs.readFileSync(new URL('./red-island-height.bin',import.meta.url));
const grid=makeGrid(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
test('the offline data has the dimensions and channels expected by the runtime',()=>{
 assert.equal(bin.length,BOUNDS.width*BOUNDS.height*4);assert.throws(()=>makeGrid(new ArrayBuffer(8)));
 const {x0,x1,z0,z1}=BOUNDS;for(const [x,z] of [[x0,z0],[x1,z1],[0,-100],[215,-98]])assert.ok(Number.isFinite(grid.terrain(x,z)));
});
test('playable start and core viewpoints sit on mapped land with terrain above sea level',()=>{
 for(const p of places){assert.ok(grid.sample(p.x,p.z,1)>0,p.name);assert.ok(grid.terrain(p.x,p.z)>WATER,p.name);}
 assert.ok(gamePassable(grid,places[0].x,places[0].z));
});
test('water, map boundaries and solid objects cannot be walked through',()=>{
 assert.ok(grid.sample(241,-136,1)<0);assert.ok(!gamePassable(grid,241,-136));assert.ok(!gamePassable(grid,BOUNDS.x0+1,BOUNDS.z0+1));assert.ok(!gamePassable(grid,45,-125,()=>true));
});
test('named real footprint, mapped coastline and paths are present in the distributable vector snapshot',()=>{
 const tower=geo.buildings.find(f=>f[0]===299254958);assert.equal(tower[4],'Red Island Martello Tower');assert.ok(pointInPolygon(8,-101,tower[1]));assert.equal(geo.coast[0][0],362767944);assert.ok(geo.paths.some(f=>f[0]===23511530));assert.ok(geo.barriers.some(f=>f[0]===1363522590));assert.deepEqual(geo.islands.map(f=>f[0]).sort(),[23610837,23610841,917227026]);
});
test('walk geometry handles horizontal and degenerate segments',()=>{
 assert.equal(segmentDistance(2,2,[0,0],[3,0]),2);assert.equal(segmentDistance(2,0,[0,0],[0,0]),2);assert.ok(Math.abs(angleDifference(Math.PI-.1,-Math.PI+.1)-.2)<1e-9);
});

import { WALK_PACE, SPRINT_PACE, BOARD_TOP, walkRoutes, chooseSpawn, rideStep, pickVault } from './mobility.js';
import { pierSurface } from './harbour.js';
test('walk speed is preserved, sprint is faster and skating accelerates, coasts, and brakes',()=>{
 assert.equal(WALK_PACE,3.45);assert.equal(SPRINT_PACE,8.25);
 const roll=rideStep(0,1,true,.5);assert.ok(roll>0&&roll<BOARD_TOP);
 const coast=rideStep(roll,0,true,.2),grass=rideStep(roll,0,false,.2),brake=rideStep(roll,-1,true,.2);
 assert.ok(roll>coast&&coast>grass&&grass>brake);assert.equal(rideStep(roll,-1,true,2),0);
});
test('walkable spawns exclude the prior 22 m when a mapped alternative exists',()=>{
 const d={paths:[[23511530,[[-190,-110],[-155,-110],[-120,-110]]]]},g={terrain:()=>2,sample:()=>12};
 const routes=walkRoutes(d,g,()=>false),a=chooseSpawn(routes,null,()=>0),b=chooseSpawn(routes,a,()=>.95);
 assert.ok(a.x<0&&Math.hypot(a.x-b.x,a.z-b.z)>22);
});
test('parkour verifies a low wall and rejects deep water or a tall collision',()=>{
 const g={terrain:()=>2,sample:()=>12},wall=(x)=>x>1&&x<2;const good=pickVault(0,0,Math.PI/2,g,{blocks:wall,vaultable:x=>wall(x)?.74:0});
 assert.ok(good&&good.x>=2&&!good.climb);assert.equal(pickVault(0,0,Math.PI/2,g,{blocks:wall,vaultable:()=>0}),null);
 assert.equal(pickVault(0,0,Math.PI/2,{...g,sample:x=>x>=2?-4:12},{blocks:wall,vaultable:x=>wall(x)?.74:0}),null);
});
test('Skerries Pier uses the mapped footprint and does not extend beyond the terrain edge',()=>{
 const deck=pierSurface({areas:[[299252824,[[-365,0],[-300,0],[-300,10],[-365,10],[-365,0]]]]});
 assert.equal(deck.height(-350,5),null);assert.ok(deck.height(-322,5)>1);assert.equal(deck.height(-320,20),null);
});
