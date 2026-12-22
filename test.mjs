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
