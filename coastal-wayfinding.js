import * as T from 'three';
import {inBounds,lineDistance,pointInPolygon,segmentDistance,WATER} from './geography.js';

// Illustrative park furniture, not a survey of real signs. Bearings follow the
// first segment out of each mapped junction rather than a straight-line target.
const guides=[
 {id:'approach',x:39.91,z:-124.43,join:[40.91,-128.43],arms:[{label:'Coast Path',way:23511646},{label:'The Green',way:299376154}]},
 {id:'green',x:36.38,z:-177.73,join:[34.38,-174.73],arms:[{label:'Harbour',way:23404964,towards:[32.17,-176.84]},{label:'Headland',way:299376154}]},
 {id:'guichen',x:-48.01,z:-191.58,join:[-44.01,-197.58],arms:[{label:'Harbour',way:103171680},{label:'The Green',way:23404964}]},
];
const halfWidth={service:2.2,residential:3.6,unclassified:3.3,footway:1.1,path:.75,steps:1.2,pedestrian:1.3};
const labels=['Coast Path','The Green','Headland','Harbour'];
const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];

export function wayfindingLayout(data,terrain,occupied=()=>false){
 const items=[];
 for(const {id,x,z,join,arms} of guides){
  if(!inBounds(x,z,2)||occupied(x,z))continue;
  const y=terrain(x,z);
  if(!Number.isFinite(y)||y<WATER+1||Math.max(...[[.28,0],[-.28,0],[0,.28],[0,-.28]].map(([dx,dz])=>Math.abs(terrain(x+dx,z+dz)-y)))>.16)continue;
  const clearance=Math.min(...data.paths.map(([,p,kind])=>lineDistance(x,z,p)-(halfWidth[kind]??2.5)));
  if(clearance<1.05||data.barriers.some(([,p])=>lineDistance(x,z,p)<1.3))continue;
  if(data.buildings.some(([,ring])=>pointInPolygon(x,z,ring)||ring.some((p,i)=>segmentDistance(x,z,p,ring[(i+1)%ring.length])<1.4)))continue;
  const directions=arms.flatMap(({label,way,towards})=>{
   const path=data.paths.find(([id])=>id===way)?.[1];
   const k=path?.findIndex(p=>same(p,join))??-1;
   if(k<0)return [];
   const next=[path[k-1],path[k+1]].filter(Boolean);
   const out=towards?next.find(p=>same(p,towards)):next.length===1?next[0]:null;
   if(!out)return [];
   const dx=out[0]-join[0],dz=out[1]-join[1];
   return [{label,way,join,out,angle:Math.atan2(-dz,dx)}];
  });
  if(directions.length!==arms.length)continue;
  items.push({id,x,y,z,clearance,directions});
 }
 return items;
}

function faces(){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const c=canvas.getContext('2d');if(!c)return null;
 labels.forEach((label,row)=>[0,1].forEach(col=>{
  const x=col*256,y=row*64;c.save();c.translate(x,y);
  c.fillStyle='#1b2b2c';c.fillRect(0,0,256,64);
  c.strokeStyle='#637e76';c.lineWidth=2;c.strokeRect(5,5,246,54);
  c.strokeStyle='#f3e7c7';c.fillStyle='#f3e7c7';c.lineWidth=4;c.lineJoin='round';c.lineCap='round';
  c.save();c.translate(col===0?225:31,32);c.scale(col===0?1:-1,1);
  c.beginPath();c.moveTo(-12,0);c.lineTo(10,0);c.moveTo(2,-8);c.lineTo(10,0);c.lineTo(2,8);c.stroke();c.restore();
  c.textBaseline='middle';c.textAlign='center';c.font='bold 31px sans-serif';c.fillText(label.toUpperCase(),col===0?107:149,33,172);
  c.restore();
 }));
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
 return texture;
}

export function makeCoastalWayfinding(group,data,terrain,blockers,pole){
 const hit=(x,z)=>blockers.some(b=>x>=b.minX-.28&&x<=b.maxX+.28&&z>=b.minZ-.28&&z<=b.maxZ+.28);
 const items=wayfindingLayout(data,terrain,hit);
 if(!items.length)return items;
 const map=faces();
 // Low baked reflectance keeps the face legible at night without lights,
 // shadow casters, animated materials or a frame loop.
 const face=map?new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.36,roughness:.89}):pole;
 function piece(parent,geo,material,x,y,z){const m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m;}
 const post=new T.CylinderGeometry(.057,.071,2.39,8),cap=new T.CylinderGeometry(.047,.072,.052,8),blade=new T.BoxGeometry(.99,.259,.036);
 const panels=labels.map((_,row)=>[0,1].map(col=>{
  const g=new T.PlaneGeometry(.972,.247),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(col*256+2+uv.getX(i)*252)/512,1-(row*64+62-uv.getY(i)*60)/256);
  return g;
 }));
 for(const f of items){
  const node=new T.Group();node.name=`wayfinding-${f.id}`;node.position.set(f.x,f.y-.04,f.z);group.add(node);
  piece(node,post,pole,0,1.16,0);piece(node,cap,pole,0,2.38,0);
  f.directions.forEach(({label,angle},i)=>{
   const arm=new T.Group();arm.rotation.y=angle;arm.position.y=2.22-i*.31;node.add(arm);
   piece(arm,blade,pole,.48,0,0);
   const [front,back]=panels[labels.indexOf(label)];
   piece(arm,front,face,.48,0,.019);
   piece(arm,back,face,.48,0,-.019).rotation.y=Math.PI;
  });
  const r=.16;blockers.push({minX:f.x-r,maxX:f.x+r,minZ:f.z-r,maxZ:f.z+r,test:(x,z)=>Math.hypot(x-f.x,z-f.z)<=r});
 }
 return items;
}
