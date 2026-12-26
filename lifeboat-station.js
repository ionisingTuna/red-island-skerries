import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const lifeboatStationId=34234128;
// OSM records the two street-facing gables and the short step between them.
// Use the existing footprint for collision. The fitted volumes are visual only.
export function lifeboatStationSite(ring){
 if(ring?.length!==9||ring[0][0]!==ring[8][0]||ring[0][1]!==ring[8][1])return null;
 const [east,step,west,corner,,,,rearEast]=ring;
 const dx=west[0]-corner[0],dz=west[1]-corner[1],width=Math.hypot(dx,dz);
 if(width<5||width>8)return null;
 const ux=dx/width,uz=dz/width;
 const local=([x,z])=>[(x-corner[0])*ux+(z-corner[1])*uz,(z-corner[1])*ux-(x-corner[0])*uz];
 const [eastX,eastZ]=local(east),[stepX,stepZ]=local(step),[,rearZ]=local(rearEast);
 if(eastX-width<5||eastX-width>8||Math.abs(stepX-width)>.3||eastZ<1||eastZ>4||Math.abs(eastZ-stepZ)>.3||rearZ<-24||rearZ>-14)return null;
 return {x:corner[0],z:corner[1],yaw:-Math.atan2(uz,ux),wings:[{a:0,b:width,front:0,back:rearZ,eaves:4.58,rise:1.88},{a:width,b:eastX,front:(eastZ+stepZ)/2,back:rearZ,eaves:3.27,rise:1.89}]};
}

export function buildLifeboatStation(target,site,ground,stoneMap,lighting){
 const group=new T.Group();group.name='Skerries Lifeboat Station';
 const sill=(site.wings[0].a+site.wings[0].b)/2;
 // Sample the centre of the mapped boat doors, not the falling seaward corner.
 const doorGround=ground(site.x+sill*Math.cos(site.yaw),site.z-sill*Math.sin(site.yaw));
 group.position.set(site.x,doorGround+.10,site.z);group.rotation.y=site.yaw;target.add(group);
 const stone=0xd8cebb, darkStone=0xc9c0ad, slate=0x494a48, trim=0xdad7c9, brick=0x8e4e2c, door=0x493933, glass=0x35494b, blue=0x253c55;
 const boxes=[],masonry=[];
 function add(list,geometry,colour,x=0,y=0,z=0,ax=0,ay=0){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  if(g!==geometry)geometry.dispose();
  g.rotateX(ax);g.rotateY(ay);g.translate(x,y,z);
  if(list===masonry){
   const n=g.attributes.normal,p=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))*.28,p.getY(i)*.28);
  }
  const c=new T.Color(colour),values=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<values.length;i+=3)c.toArray(values,i);
  g.setAttribute('color',new T.BufferAttribute(values,3));list.push(g);
 }
 const box=(c,w,h,d,x,y,z,ax=0,ay=0,list=boxes)=>add(list,new T.BoxGeometry(w,h,d),c,x,y,z,ax,ay);
 for(const wing of site.wings){
  const {a,b,front,back,eaves,rise}=wing,w=b-a,mid=(a+b)/2,depth=front-back;
  box(stone,w,eaves+1.86,depth,mid,(eaves-1.86)/2,(front+back)/2,0,0,masonry);
  const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,rise);shape.closePath();
  for(const z of [front,back])add(masonry,new T.ShapeGeometry(shape),darkStone,mid,eaves,z);
  const angle=Math.atan2(rise,w/2),slope=Math.hypot(w/2,rise)+.2;
  for(const sign of [-1,1]){
   const x=mid+sign*w/4;
   // Box long axes follow each slope in XY. Each wing keeps its own ridge.
   const slab=new T.BoxGeometry(slope,.13,depth+.25);slab.rotateZ(-sign*angle);add(boxes,slab,slate,x,eaves+rise/2,(front+back)/2);
   const fascia=new T.BoxGeometry(slope,.20,.14);fascia.rotateZ(-sign*angle);add(boxes,fascia,trim,x,eaves+rise/2-.12,front+.121);
  }
 }
 const [left,right]=site.wings,leftX=(left.a+left.b)/2,rightX=(right.a+right.b)/2;
 const doorW=3.94,doorH=4.05;
 for(const side of [-1,1])box(brick,.38,doorH+.32,.08,leftX+side*(doorW/2+.19),(doorH+.27)/2,.038);
 box(brick,doorW+.76,.37,.09,leftX,doorH+.185,.04);
 box(door,doorW,doorH,.084,leftX,doorH/2,.049);
 for(let k=1;k<14;k++)box(0x3c302c,.018,doorH-.11,.015,leftX-doorW/2+k*doorW/14,doorH/2,.095);
 for(const side of [-1,1])for(const y of [.49,1.46,2.44,3.45])box(0x918a73,.135,.058,.028,leftX+side*1.51,y,.102);
 const front=right.front;
 for(const x of [right.a+.16,right.b-.16])box(brick,.30,right.eaves-.16,.054,x,(right.eaves-.16)/2,front+.025);
 box(brick,2.37,.90,.09,rightX,2.16,front+.037);
 box(trim,2.00,.55,.09,rightX,2.14,front+.090);
 for(const side of [-1,1])box(glass,.87,.27,.047,rightX+side*.51,2.15,front+.145);
 for(const x of [-1.38,-.46,.46,1.38]){
  box(blue,.80,.84,.070,rightX+x,1.05,front+.046);
  box(0x99a8a8,.66,.62,.022,rightX+x,1.02,front+.090);
 }
 for(const [list,map] of [[masonry,stoneMap],[boxes,null]]){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,map,side:T.DoubleSide});
  lighting.addFloor(material);
  const merged=mergeGeometries(list),mesh=new T.Mesh(merged,material);mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose());
 }
 // Draw the small blue name panel, not an official crest or a reference photo.
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=54;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#263b52';ctx.fillRect(0,0,192,54);ctx.fillStyle='#f1e9dc';ctx.font='bold 29px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Lifeboats',96,28);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const signMaterial=new T.MeshStandardMaterial({map,roughness:.93});lighting.addFloor(signMaterial);
 const sign=new T.Mesh(new T.PlaneGeometry(1.90,.54),signMaterial);sign.position.set(rightX,3.54,front+.064);group.add(sign);
}
