import * as T from 'three';
import {pointInPolygon,segmentDistance} from './geography.js';

export const strandStationId=299257774;
export function strandStationSite(ring,roads){
 if(ring?.length!==5||ring[0][0]!==ring[4][0]||ring[0][1]!==ring[4][1])return null;
 // The fenestrated side is the long edge facing the mapped carriageway.
 const vertices=ring.slice(0,4);
 let best=null;
 for(let i=0;i<4;i++){
  const [a,b]=[vertices[i],vertices[(i+1)%4]],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
  if(w<10)continue;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,inside=pointInPolygon(x-dz/w*.24,z+dx/w*.24,ring),side=inside?-1:1;
  const nx=-dz/w*side,nz=dx/w*side;
  const front=roadDistance(x+nx,z+nz),back=roadDistance(x-nx,z-nz);
  if(front>=back||front<4.7||front>=22||best&&front>=best.distance)continue;
  const [c,d]=[vertices[(i+2)%4],vertices[(i+3)%4]];
  const depth=(x-(c[0]+d[0])/2)*nx+(z-(c[1]+d[1])/2)*nz;
  if(depth>=5&&depth<=12)best={x,z,nx,nz,w,depth,distance:front,yaw:Math.atan2(nx,nz)};
 }
 return best;
 function roadDistance(x,z){
  let d=Infinity;
  for(const [,line] of roads)for(let i=1;i<line.length;i++)d=Math.min(d,segmentDistance(x,z,line[i-1],line[i]));
  return d;
 }
}

export function buildStrandStation(target,site,ground,lighting){
 const {x,z,w,depth:d,yaw}=site,group=new T.Group();group.name='Strand Street Garda Station';
 group.position.set(x,ground(x,z),z);group.rotation.y=yaw;target.add(group);
 // Stone, painted timber, slate and garden all share a batched vertex palette.
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
 lighting.addFloor(material);
 const colours=new Map(),unit=new T.BoxGeometry(),shrub=new T.IcosahedronGeometry(1,1),pane=new T.PlaneGeometry();
 function colourGeometry(geometry,hex){
  const color=new T.Color(hex),data=new Float32Array(geometry.attributes.position.count*3);
  for(let i=0;i<data.length;i+=3)color.toArray(data,i);
  geometry.setAttribute('color',new T.BufferAttribute(data,3));return geometry;
 }
 const mesh=(geometry,sx,sy,sz,px,py,pz)=>{
  const m=new T.Mesh(geometry,material);m.scale.set(sx,sy,sz);m.position.set(px,py,pz);m.receiveShadow=true;group.add(m);return m;
 };
 function detail(kind,color,w,h,l,px,py,pz){
  const key=kind+color;
  if(!colours.has(key))colours.set(key,colourGeometry((kind==='box'?unit:kind==='pane'?pane:shrub).clone(),color));
  return mesh(colours.get(key),w,h,l,px,py,pz);
 }
 const box=(...args)=>detail('box',...args);
 const plaster=0xbab8a6,stone=0xa19e89,plinth=0x8e8d7b,slate=0x535653,white=0xe5e2d3,glass=0x49595d,green=0x283b38,brick=0x785343;
 const eave=5.03,rise=1.72;
 box(plaster,w,eave+.35,d,0,eave/2-.175,-d/2);
 box(plinth,w,.56,.075,0,.24,.027);
 box(slate,w+.10,.10,.115,0,eave-.05,.048);
 const triangle=new T.Shape();triangle.moveTo(-d,0);triangle.lineTo(0,0);triangle.lineTo(-d/2,rise);triangle.closePath();
 const heel=colourGeometry(new T.ShapeGeometry(triangle),plaster);
 for(const side of [-1,1]){
  mesh(heel,1,1,1,side*w/2,eave,0).rotation.y=-Math.PI/2;
  box(slate,w+.17,.10,Math.hypot(d/2,rise)+.12,0,eave+rise/2,-d/2+side*d/4).rotation.x=side*Math.atan2(rise,d/2);
  box(stone,.57,1.0,.61,side*(w/2-.33),eave+rise+.14,-d/2);
  box(stone,.69,.12,.71,side*(w/2-.33),eave+rise+.66,-d/2);
  for(const p of [-.14,.14])box(brick,.18,.27,.18,side*(w/2-.33)+p,eave+rise+.82,-d/2);
 }
 box(brick,w+.14,.115,.18,0,eave+rise+.073,-d/2);
 function sash(px,py){
  const ww=.94,hh=1.44;
  box(stone,ww+.20,.10,.17,px,py-hh/2-.025,.070);
  box(white,ww,hh,.063,px,py,.034);
  // Disjoint panes expose the white muntins underneath instead of stacking thin
  // coplanar strips over the glass (which shimmer on low-depth GPUs).
  for(const row of [-1.5,-.5,.5,1.5])for(const col of [-1,0,1]){
   const gap=Math.sign(row)*.018;
   detail('pane',glass,.195,.245,1,px+col*.275,py+row*.309+gap,.092);
  }
 }
 const bays=[-.375,-.125,.125,.375].map(p=>p*w),door=bays[2];
 for(const [i,bay] of bays.entries()){
  sash(bay,3.87);if(i!==2)sash(bay,1.51);
 }
 box(stone,1.45,2.54,.21,door,1.27,.09);
 box(stone,1.71,.17,.31,door,2.51,.125);
 box(green,1.03,2.10,.05,door,1.12,.212);
 box(glass,1.03,.34,.061,door,2.24,.218);
 box(stone,1.25,.15,.48,door,.056,.24);
 // Small raised blue Garda plaque as in the photo; no seal or photo texture.
 box(0x2d4873,.25,.34,.05,door+.61,3.04,.075);
 box(white,.12,.026,.018,door+.61,3.04,.108);
 // Keep the planted edge on the building side, with the entry gap opposite the door.
 // Raster grounds may be graded differently from the reference photo.
 const gardenDepth=Math.min(4.5,site.distance-4.4);
 if(gardenDepth>=1.25){
  for(const [l,r] of [[-w*.46,door-.70],[door+.70,w*.46]])if(r-l>.3){
   const mid=(l+r)/2,base=ground(x+Math.cos(yaw)*mid+Math.sin(yaw)*gardenDepth,z-Math.sin(yaw)*mid+Math.cos(yaw)*gardenDepth)-group.position.y;
   box(stone,r-l,.33,.29,mid,base+.15,gardenDepth);
   const count=Math.ceil((r-l)/.75);
   for(let i=0;i<count;i++){
    const px=l+(i+.5)*(r-l)/count;
    detail('shrub',i%2?0x566a35:0x697d40,.43,.34+(i%3)*.10,.39,px,base+.45,gardenDepth-.25);
   }
  }
 }
 unit.dispose();shrub.dispose();pane.dispose();
}
