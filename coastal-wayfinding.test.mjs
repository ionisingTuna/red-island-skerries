import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {makeGrid,renderedGround,segmentDistance} from './geography.js';
import {makeCoastalWayfinding,wayfindingLayout} from './coastal-wayfinding.js';

const data=JSON.parse(await readFile(new URL('./osm-red-island.json',import.meta.url),'utf8'));
const bytes=await readFile(new URL('./red-island-height.bin',import.meta.url));
const grid=makeGrid(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const terrain=(x,z)=>renderedGround(grid.terrain,x,z,false);

test('three signs resolve above ground off the mapped walking and skating lines',()=>{
 const items=wayfindingLayout(data,terrain);
 assert.deepEqual(items.map(f=>f.id),['approach','green','guichen']);
 for(const f of items){
  assert.ok(f.y>1.4);
  // Even the outer edge of the arms (1.015 m) stays out of the path envelope.
  assert.ok(f.clearance>=1.05);
  for(const {join,out,angle} of f.directions){
   const dx=out[0]-join[0],dz=out[1]-join[1],len=Math.hypot(dx,dz);
   assert.ok(Math.cos(angle)*dx/len-Math.sin(angle)*dz/len>.9999);
   assert.ok(segmentDistance(f.x,f.z,join,out)>1.015);
  }
 }
});

test('route follows connected turns instead of pointing straight across the park',()=>{
 const items=wayfindingLayout(data,terrain);
 assert.deepEqual(items.map(f=>f.directions.map(d=>[d.label,d.out])),[
  [['Coast Path',[36.5,-126.91]],['The Green',[39.73,-133.74]]],
  [['Harbour',[32.17,-176.84]],['Headland',[32.38,-170]]],
  [['Harbour',[-64.55,-195.43]],['The Green',[-31.05,-197.45]]],
 ]);
 const removed={...data,paths:data.paths.filter(([id])=>id!==23511646)};
 assert.deepEqual(wayfindingLayout(removed,terrain).map(f=>f.id),['green','guichen']);
});

test('physical posts cannot overlap existing blockers and leave routes open',()=>{
 const items=wayfindingLayout(data,terrain),[f]=items;
 const keep={minX:f.x-.1,maxX:f.x+.1,minZ:f.z-.1,maxZ:f.z+.1,test:()=>true};
 const obstacles=[keep],group=new T.Group();
 const added=makeCoastalWayfinding(group,data,terrain,obstacles,new T.MeshStandardMaterial());
 assert.deepEqual(added.map(f=>f.id),['green','guichen']);
 assert.equal(obstacles.length,3);
 added.forEach((f,i)=>{
  assert.equal(obstacles[i+1].test(f.x,f.z),true);
  assert.ok(f.directions.every(d=>!obstacles[i+1].test(...d.join)&&!obstacles[i+1].test(...d.out)));
 });
 group.traverse(o=>assert.equal(o.castShadow,false));
});
