import {strandLane,strandLaneWay,southStrandWay,strandMapBounds} from './strand-lane.js';
import * as T from 'three';
import {lineDistance,pointInPolygon} from './geography.js';
import {buildStrandStation,strandStationId,strandStationSite} from './strand-station.js';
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

test('station fronts Strand Street at the mapped church-side row, without moving the footprint',()=>{
 const ring=id=>data.buildings.find(v=>v[0]===id)[1];
 const station=ring(strandStationId),neighbour=ring(1222366977),church=ring(299257772);
 const shared=(a,b)=>a.slice(0,-1).filter(p=>b.some(q=>p[0]===q[0]&&p[1]===q[1]));
 assert.equal(shared(station,neighbour).length,2);
 assert.equal(shared(neighbour,church).length,2);
 const roads=strandRoads(data),site=strandStationSite(station,roads);
 assert.ok(site);
 const {x,z,nx,nz,w,depth}=site;
 assert.ok(nx>.95&&w>12&&w<13&&depth>8&&depth<9);
 assert.ok(pointInPolygon(x-nx*.5,z-nz*.5,station));
 assert.ok(!pointInPolygon(x+nx*.5,z+nz*.5,station));
 assert.ok(strandDistance(x+nx*4.5,z+nz*4.5,roads)>10);
 assert.deepEqual(strandStationSite([...station].reverse(),roads),site);
 assert.equal(strandStationSite(station,[]),null);
 assert.equal(strandStationSite(station.slice(0,-1),roads),null);
});

test('station render has a single material and stays within a 2,100 triangle budget',()=>{
 const target=new T.Group();
 const site=strandStationSite(data.buildings.find(v=>v[0]===strandStationId)[1],strandRoads(data));
 buildStrandStation(target,site,()=>5,{addFloor(){}});
 const materials=new Set();let triangles=0;
 target.traverse(o=>{
  if(!o.isMesh)return;
  materials.add(o.material);
  assert.equal(o.geometry.attributes.color.count,o.geometry.attributes.position.count);
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
 });
 assert.equal(materials.size,1);
 assert.ok(triangles>0&&triangles<=2100);
});

test("McLoughlin's Lane links the two mapped roads and stays within the Strand map",()=>{
 const lane=strandLane(data);
 assert.equal(lane.target.name,"McLoughlin's Lane");
 assert.ok(data.paths.find(([id])=>id===23404933)[1].some(p=>samePoint(p,lane.west)));
 assert.ok(data.paths.find(([id])=>id===southStrandWay)[1].some(p=>samePoint(p,lane.east)));
 assert.ok(lane.points.every(([x,z])=>x>=strandMapBounds.x0&&x<=strandMapBounds.x1&&z>=strandMapBounds.z0&&z<=strandMapBounds.z1));
 const {x,z}=lane.sign;
 assert.ok(lineDistance(x,z,lane.points)>1.2);
 assert.ok(lineDistance(x,z,data.paths.find(([id])=>id===23404933)[1])>3.15);
 assert.ok(!data.buildings.some(([,ring])=>pointInPolygon(x,z,ring)));
 const source=data.paths.find(([id])=>id===strandLaneWay);
 assert.deepEqual(strandLane({...data,paths:data.paths.map(p=>p===source?[p[0],[...p[1]].reverse(),...p.slice(2)]:p)}),lane);
 assert.equal(strandLane({...data,paths:data.paths.filter(([id])=>id!==southStrandWay)}),null);
 function samePoint(a,b){return a[0]===b[0]&&a[1]===b[1];}
});
