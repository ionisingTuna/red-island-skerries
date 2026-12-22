import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {approachCrossSection,makeManowarApproach} from './manowar-approach.js';
import {manowarBlocked,manowarHeight,manowarSurface} from './manowar-layout.js';

test('east approach follows the paved route but does not reach the pub frontage or the junction',()=>{
 assert.equal(approachCrossSection(21.99),null);assert.equal(approachCrossSection(92.01),null);
 for(let x=22;x<=92;x++){
  const z=approachCrossSection(x).centre;
  assert.ok(Math.abs(z)<10);assert.equal(manowarSurface(x,z),'asphalt');assert.equal(manowarBlocked(x,z),false);
 }
});
test('one thin grade-following visual mesh with upright normals and fading ends',()=>{
 const root=new Group(),mesh=makeManowarApproach(root,{value:0});assert.equal(root.children.length,2);
 const {position:p,normal:n,color:c}=mesh.geometry.attributes;
 assert.equal(mesh.geometry.index.count/3,280);
 for(let i=0;i<p.count;i++){
  assert.ok(n.getY(i)>.98);assert.ok(Math.abs(p.getY(i)-manowarHeight(p.getX(i),p.getZ(i))-.055)<.0001);
  assert.ok(p.getX(i)>=22&&p.getX(i)<=92);
  if(p.getX(i)===22||p.getX(i)===92)assert.equal(c.getW(i),0);
 }
});

test('all verge clumps remain off the public road and use one low-cost batch',()=>{
 const root=new Group();makeManowarApproach(root,{value:0});const mesh=root.getObjectByName('Old Coach Road rough verge'),v=mesh.geometry.attributes.position;
 assert.ok(v.count>0&&v.count<2000);
 for(let i=0;i<v.count;i+=12){assert.equal(manowarSurface(v.getX(i),v.getZ(i)),'grass');assert.equal(manowarBlocked(v.getX(i),v.getZ(i)),false);}
});
