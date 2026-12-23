import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {monumentBlocked,strandCrossings,strandDistance,strandLandmarks,strandRoads,strandStreetLife} from './strand-layout.js';

const data=JSON.parse(readFileSync(new URL('./osm-red-island.json',import.meta.url)));

test('Strand street life stays on footway edges and clear of landmarks',()=>{
 const life=strandStreetLife(data),roads=strandRoads(data);
 assert.equal(life.length,16);
 assert.deepEqual([...new Set(life.map(p=>p.kind))].sort(),['bench','bikeRack','bin','planter','tree']);
 for(const p of life){
  const road=strandDistance(p.x,p.z,roads);
  assert.ok(road>3.65&&road<5.45,`${p.kind} road distance ${road}`);
  assert.equal(monumentBlocked(p.x,p.z),false);
  assert.ok(Math.hypot(p.x-strandLandmarks.gerrys.x,p.z-strandLandmarks.gerrys.z)>7);
 }
 assert.deepEqual(strandStreetLife(data),life);
 assert.deepEqual(strandCrossings,[382,458]);
});
