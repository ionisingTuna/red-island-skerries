import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,CylinderGeometry} from 'three';
import {monumentStoneFinish} from './strand-monument-stone.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('monument stone maps in metres without moving geometry',()=>{
 for(const geo of [new BoxGeometry(1.75,1.17,1.75),new CylinderGeometry(.54,.8,4.57,4,2,false,Math.PI/4)]){
  const before=geo.attributes.position.array.slice(),lift=1.43;
  assert.equal(monumentStoneFinish(geo,lift),geo);
  const {position,normal,uv,color}=geo.attributes;
  assert.deepEqual(position.array,before);
  assert.equal(uv.count,position.count);assert.equal(color.count,position.count);
  assert.ok(uv.array.every(Number.isFinite));
  for(let i=0;i<position.count;i++)if(Math.abs(normal.getY(i))<=.8)close(uv.getY(i),(position.getY(i)+lift)*.55);
 }
});

test('monument shading puts damp stone at ground level without discolouring its crown',()=>{
 const geo=monumentStoneFinish(new BoxGeometry(1,1,1),.48);
 const {position,color}=geo.attributes;
 const above=position.getY(0)>0?0:1;
 const below=Array.from({length:position.count},(_,i)=>i).find(i=>position.getY(i)<0);
 assert.ok(position.getY(above)>0);
 assert.ok(color.getX(below)<.76&&color.getX(above)>1);
 assert.ok(color.getY(below)>color.getX(below));
});
