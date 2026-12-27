import assert from 'node:assert/strict';
import test from 'node:test';
import {makeFacadeDetail,roadDistanceIndex} from './building-facade.js';

const data={paths:[[1,[[0,6],[0,26]],'footway']]};
const roads=[[9,[[-12,-12],[12,-12]]]];
const nearest=roadDistanceIndex(data,roads);

test('the road index measures from the nearest path or road sample',()=>{
 assert.ok(nearest(0,8)<1.2);
 assert.ok(nearest(0,-10)<2.4);
 assert.ok(nearest(60,60)>30);
});

function harness(road=nearest){
 const boxes=[];
 const detail=makeFacadeDetail({
  box:(w,h,d,mat,x,y,z)=>{const m={w,h,d,mat,x,y,z,rotation:{y:0}};boxes.push(m);return m;},
  mats:{plinth:'plinth',soffit:'soffit',fascia:'fascia',gutter:'gutter',sill:'sill',doorStone:'stone',doorGlass:'glass',shopGlass:'shopGlass',shopRiser:'shopRiser',shopSigns:['sign-a','sign-b'],door:['door-a','door-b']},
  nearestRoad:road
 });
 return {boxes,detail};
}
const count=(boxes,mat)=>boxes.filter(b=>b.mat===mat).length;
const house=[[-5,-2],[5,-2],[5,2],[-5,2]];

test('a street-facing house gets a plinth, eaves trim and a door',()=>{
 const {boxes,detail}=harness();
 detail.building({vertices:house,base:2,eaves:8,h:6,id:12,type:'house'});
 // Four edges plus the door step, which is cut from the same stone.
 assert.equal(count(boxes,'plinth'),5);
 assert.equal(count(boxes,'fascia'),4);
 // Four eaves runs plus the downpipe and its shoe.
 assert.equal(count(boxes,'gutter'),6);
 assert.equal(count(boxes,'soffit'),4);
 assert.equal(boxes.filter(b=>b.mat.startsWith('door')).length,1);
 // The door faces the path north of the footprint, never the far side.
 const door=boxes.find(b=>b.mat.startsWith('door'));
 assert.ok(door.z>2&&door.y>2&&door.y<4.4);
});

test('a house far from any road keeps its trim but gets no front door',()=>{
 const {boxes,detail}=harness(()=>40);
 detail.building({vertices:house,base:2,eaves:8,h:6,id:3,type:'house'});
 assert.equal(count(boxes,'plinth'),4);
 assert.equal(boxes.filter(b=>b.mat.startsWith('door')).length,0);
});

test('sheds keep the plinth only, and windows take a sill and a lintel',()=>{
 const {boxes,detail}=harness();
 detail.building({vertices:house,base:2,eaves:4.5,h:2.5,id:4,type:'shed'});
 assert.equal(count(boxes,'plinth'),4);
 assert.equal(count(boxes,'fascia'),0);
 assert.equal(count(boxes,'sill'),0);
 assert.equal(count(boxes,'sill'),0);
 detail.window({x:1,y:3.5,z:2,rot:0,width:.94});
 assert.equal(count(boxes,'sill'),2);
 assert.ok(boxes.every(b=>b.w>0&&b.h>0&&b.d>0));
});

test('a retail unit gets a glazed shopfront under a sign panel',()=>{
 const {boxes,detail}=harness();
 detail.building({vertices:[[-5,-2],[5,-2],[5,2],[-5,2]],base:0,eaves:8,h:8,id:12,type:'retail'});
 assert.equal(count(boxes,'shopGlass'),2);
 assert.ok(boxes.filter(b=>b.mat.startsWith('sign')).length===1);
 assert.equal(count(boxes,'glass'),1);
 assert.equal(count(boxes,'shopRiser'),2);
});

test('a house gets no shopfront',()=>{
 const {boxes,detail}=harness();
 detail.building({vertices:[[-5,-2],[5,-2],[5,2],[-5,2]],base:0,eaves:8,h:8,id:12,type:'house'});
 assert.equal(count(boxes,'shopGlass'),0);
});

test('an L-shaped footprint keeps one door and trims every edge it can',()=>{
 const {boxes,detail}=harness();
 const shape=[[-6,-3],[0,-3],[0,0],[6,0],[6,4],[-6,4]];
 detail.building({vertices:shape,base:0,eaves:7,h:7,id:99,type:'retail'});
 assert.equal(boxes.filter(b=>b.mat.startsWith('door')).length,1);
 assert.equal(count(boxes,'plinth'),7);
 assert.equal(count(boxes,'gutter'),8);
});
