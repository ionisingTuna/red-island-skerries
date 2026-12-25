import assert from 'node:assert/strict';
import test from 'node:test';
import {fastRock,detailedRock} from './coastal-rock-meshes.js';
import {fastShrub,detailedShrub} from './coastal-shrub-meshes.js';

for(const [name,mesh,count,limit] of [['Fast coastal rock',fastRock,16,20],['detailed coastal rock',detailedRock,72,80],['Fast coastal shrub',fastShrub,40,180],['detailed coastal shrub',detailedShrub,52,180]]){
 test(`${name} fits the existing batch and triangle budget`,()=>{
  const {positions,uv}=mesh;
  assert.equal(positions.length,count*9);
  assert.ok(count<=limit);
  assert.equal(uv.length,count*6);
  for(let axis=0;axis<3;axis++){
   const subset=positions.filter((_,i)=>i%3===axis);
   assert.equal(Math.min(...subset),-1);
   assert.equal(Math.max(...subset),1);
  }
  assert.ok(positions.every(Number.isFinite));
  assert.ok(uv.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  for(let i=0;i<positions.length;i+=9){
   const a=positions.slice(i,i+3),b=positions.slice(i+3,i+6),c=positions.slice(i+6,i+9);
   const u=b.map((v,k)=>v-a[k]),v=c.map((w,k)=>w-a[k]);
   assert.ok(Math.hypot(...u.map((_,k)=>u[(k+1)%3]*v[(k+2)%3]-u[(k+2)%3]*v[(k+1)%3]))>1e-6);
  }
 });
}
