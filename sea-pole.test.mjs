import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {buildSeaPole,seaPoleBlocker,seaPoleSite} from './sea-pole.js';

test('the sea memorial blocks its raised plinth but not the surrounding footway',()=>{
 const {x,z,radius}=seaPoleSite,b=seaPoleBlocker();
 assert.ok(b.test(x,z));
 for(const [dx,dz] of [[.71,.71],[1,0],[-1,0],[0,-1],[0,1]]){
  assert.ok(b.test(x+dx*(radius-.1),z+dz*(radius-.1)));
  assert.ok(!b.test(x+dx*(radius+.6),z+dz*(radius+.6)));
 }
 assert.ok(!b.vault&&!b.mantle&&!b.parkourRail);
});

test('the steps, pole and plaques are batched-ready meshes on the supplied terrain',()=>{
 const group=new T.Group(),blockers=[];
 buildSeaPole(group,()=>5,blockers);
 assert.equal(blockers.length,1);
 const bounds=new T.Box3().setFromObject(group),{x,z,radius,poleHeight}=seaPoleSite;
 assert.ok(Math.abs(bounds.min.x-(x-radius))<.01);
 assert.ok(Math.abs(bounds.max.z-(z+radius))<.01);
 assert.ok(bounds.max.y>5+poleHeight && bounds.max.y<6+poleHeight);
 assert.ok(group.children.every(m=>m.isMesh&&m.geometry.hasAttribute('normal')&&m.geometry.hasAttribute('uv')));
 assert.equal(new Set(group.children.map(m=>m.material)).size,5);
});
