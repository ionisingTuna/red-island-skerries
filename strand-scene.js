import {strandLane} from './strand-lane.js';
import {buildStrandStation,strandStationId,strandStationSite} from './strand-station.js';
import * as T from 'three';
import {renderedGround} from './geography.js';
import {monumentStoneFinish} from './strand-monument-stone.js';
import {crossingHalfLength,crossingKerbLift,crossingRibbonCuts,markingClearOfCrossing} from './strand-crossing-detail.js';
import {skateTrack} from './skate-tricks.js';
import {monumentBlocked,storefrontFace,strandCrossings,strandLandmarks,strandRoads,strandStreetLife} from './strand-layout.js';

const material=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.82});
function add(group,g,m,x,y,z){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;group.add(mesh);return mesh;}
function signedCanvas(){
 const c=document.createElement('canvas');c.width=512;c.height=72;const g=c.getContext('2d');
 g.fillStyle='#ead9b7';g.fillRect(0,0,512,72);g.strokeStyle='#b2a17e';g.lineWidth=3;g.strokeRect(5,5,502,62);
 g.fillStyle='#25312a';g.font='bold 51px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillText("GERRY'S FRESH FOODS",256,39,470);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
}

// Footway flagstones and kerbstone, drawn once and tiled by world position
// (the ribbon UVs run at one repeat per 2 m).
function pavingCanvas(){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.fillStyle='#77756e';g.fillRect(0,0,256,256);
 let n=1337;const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const rows=4,cols=4,w=256/cols,h=256/rows;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const tone=168+Math.round(rnd()*20),warm=rnd()*6;
  g.fillStyle=`rgb(${tone},${tone-2+Math.round(warm)},${tone-8})`;
  const off=y%2?w/2:0;
  g.fillRect(((x*w+off)%256)+1.5,y*h+1.5,w-3,h-3);
 }
 for(let i=0;i<2600;i++){const a=rnd();g.fillStyle=a>.5?'rgba(255,255,255,.05)':'rgba(40,38,34,.07)';g.fillRect(rnd()*256,rnd()*256,1.6,1.6);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
}
function kerbCanvas(){
 const c=document.createElement('canvas');c.width=256;c.height=32;const g=c.getContext('2d');
 g.fillStyle='#c9c5b7';g.fillRect(0,0,256,32);
 let n=91;const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 for(let x=0;x<256;x+=32){g.fillStyle=`rgba(255,255,255,${.03+rnd()*.05})`;g.fillRect(x,0,30,32);g.fillStyle='rgba(70,66,58,.35)';g.fillRect(x+30,0,2,32);}
 g.fillStyle='rgba(60,56,50,.22)';g.fillRect(0,26,256,6);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
}
export function buildStrand(group,grid,data,maps,quality,lights,blockers,skateTracks=[]){
 const ground=(x,z)=>renderedGround(grid.terrain,x,z,quality);
 const stone=material(0xb8b1a5,maps[5]),edge=material(0x9c9886),iron=material(0x222c29),plaque=material(0xd4c4a7);
 stone.vertexColors=true;
 for(const mat of [edge,iron])lights.addFloor(mat);
 for(const mat of [stone,plaque]){mat.emissive.setHex(0x8f6d45);mat.emissiveIntensity=.31;mat.onBeforeCompile=s=>{s.uniforms.uMonumentLight=lights.lit;s.fragmentShader='uniform float uMonumentLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.34+uMonumentLight;');};}
 const unit=new T.BoxGeometry(1,1,1);
 const b=(parent,mat,w,h,d,x,y,z)=>{const o=add(parent,unit,mat,x,y,z);o.scale.set(w,h,d);return o;};

 // Street-life details use shared geometry and a small colour palette.
 // The world batcher merges them spatially, so the added furniture stays
 // cheap on phones and adds no collision or saved-state changes.
 const detailGeometries={box:unit,cylinder:new T.CylinderGeometry(1,1,1,10),sphere:new T.SphereGeometry(1,quality?10:7,quality?7:5),torus:new T.TorusGeometry(1,.16,6,quality?18:12)};
 const detailMaterials=new Map();
 const put=(kind,parent,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
  if(!detailMaterials.has(color)){
   const mat=new T.MeshStandardMaterial({color,roughness:.86});
   lights.addFloor(mat);detailMaterials.set(color,mat);
  }
  const mesh=new T.Mesh(detailGeometries[kind],detailMaterials.get(color));
  mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.scale.set(sx,sy,sz);
  mesh.castShadow=quality;mesh.receiveShadow=true;mesh.name=`StrandStreetLife-${kind}`;
  parent.add(mesh);return mesh;
 };
 const flowerColours=[0xd96c75,0xe6b84f,0xf0e6d2,0xb65c8a,0xe07b39];
 const planting=(parent,x,y,z,wide,seed=0)=>{
  put('box',parent,0x3d4a42,x,y,z,wide,.42,.58);
  put('box',parent,0x2d241c,x,y+.23,z,wide-.12,.07,.46);
  const shrubs=quality?5:3;
  for(let i=0;i<shrubs;i++){
   const px=x-wide/2+(i+.5)*wide/shrubs;
   put('sphere',parent,i%2?0x5d8a4e:0x6f9a58,px,y+.48,z+(i%2?.08:-.07),.30,.25,.27);
   if(quality)for(let j=0;j<3;j++)put('sphere',parent,flowerColours[(seed+i+j)%flowerColours.length],px-.16+j*.16,y+.68+((i+j)%2)*.07,z+.18,.055,.055,.055);
  }
 };
 const bench=(parent,x,y,z,yaw)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);
  for(const dz of [-.18,0,.18])put('box',g,0x9a7350,0,.46,dz,1.85,.07,.15);
  for(const dy of [.72,.92])put('box',g,0xa67c55,0,dy,-.30,1.85,.13,.06,-.12);
  for(const dx of [-.78,.78]){
   put('box',g,0x26312d,dx,.23,.16,.09,.46,.09);
   put('box',g,0x26312d,dx,.42,-.27,.09,.84,.09,-.10);
   put('box',g,0x26312d,dx,.65,-.02,.08,.07,.58);
  }
 };
 const bin=(parent,x,y,z,yaw)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);
  put('cylinder',g,0x2f5145,0,.42,0,.30,.84,.30);
  put('cylinder',g,0x223d34,0,.88,0,.34,.10,.34);
  put('box',g,0x151a18,0,.68,.29,.34,.10,.035);
  put('box',g,0xd8d2bd,0,.48,.305,.30,.18,.025);
 };
 const bikeRack=(parent,x,y,z,yaw)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);
  for(const dx of [-.75,0,.75]){
   for(const dz of [-.34,.34])put('cylinder',g,0x59615e,dx,.42,dz,.035,.84,.035);
   put('box',g,0x59615e,dx,.85,0,.07,.07,.75);
  }
  // One parked bike gives the rack a reason to exist.
  for(const dx of [-.48,.48])put('torus',g,0x222625,dx,.34,.48,.34,.34,.035,0,Math.PI/2);
  put('box',g,0x8c3f46,0,.62,.48,.78,.055,.055,0,0,.38);
  put('box',g,0x8c3f46,-.12,.48,.48,.62,.05,.05,0,0,-.48);
  put('box',g,0x8c3f46,.30,.62,.48,.48,.05,.05,0,0,1.05);
  put('box',g,0x2b2b2b,-.34,.82,.48,.28,.06,.16);
  put('box',g,0x2b2b2b,.48,.84,.48,.07,.06,.42);
 };
 const streetTree=(parent,x,y,z,yaw,seed)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);
  planting(g,0,.22,0,1.25,seed);
  put('cylinder',g,0x5b4633,0,1.25,0,.09,1.85,.09,0,0,.04);
  const blobs=quality?7:4;
  for(let i=0;i<blobs;i++){
   const a=i*2.399,r=.28+(i%3)*.18;
   put('sphere',g,i%2?0x679354:0x7aa464,Math.cos(a)*r,2.45+(i%3)*.28,Math.sin(a)*r,.62,.52,.58);
  }
 };
 const {monument:m,gerrys:g}=strandLandmarks;
 const base=new T.Group();base.position.set(m.x,ground(m.x,m.z),m.z);group.add(base);
 const a=m.half,c=.67,loop=[[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]];
 function octStep(size,y,h,tint=1){
  const sh=new T.Shape();loop.forEach(([x,z],i)=>sh[i?'lineTo':'moveTo'](x*size,-z*size));sh.closePath();
  const g=new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);add(base,monumentStoneFinish(g,y,tint),stone,0,y,0);
 }
 function dressed(geo,y,tint=1){return add(base,monumentStoneFinish(geo,y,tint),stone,0,y,0);}
 octStep(1.06,-.075,.23,.85);octStep(.68,.14,.22);octStep(.54,.35,.25,.88);octStep(.43,.59,.26);
 dressed(new T.BoxGeometry(1.75,1.17,1.75),1.43);dressed(new T.BoxGeometry(1.87,.13,1.87),2.04,.88);dressed(new T.BoxGeometry(1.62,.17,1.62),2.19);
 function dressedShaft(top,bottom,h,bands,y){
  // A stone obelisk has flat faces. Smooth radial normals collapse the
  // projected U coordinate at the corners and stretch its stone grain.
  const g=new T.CylinderGeometry(top,bottom,h,4,bands,false,Math.PI/4),flat=g.toNonIndexed();
  g.dispose();flat.computeVertexNormals();dressed(flat,y);
 }
 dressedShaft(.54,.80,4.57,2,4.55);
 dressedShaft(.085,.54,.31,1,6.98);
 for(let i=0;i<4;i++){
  const angle=i*Math.PI/2,px=Math.sin(angle),pz=Math.cos(angle);const q=b(base,plaque,.60,.47,.023,px*.884,1.49,pz*.884);q.rotation.y=angle;
  for(let j=0;j<4;j++){const line=b(base,edge,.42-j*.024,.012,.012,px*.899,1.59-j*.059,pz*.899);line.rotation.y=angle;}
 }
 for(let i=0;i<loop.length;i++){
  const [ax,az]=loop[i],[bx,bz]=loop[(i+1)%loop.length],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),n=Math.ceil(l/.158);
  for(const y of [.25,.89]){const rail=b(base,iron,l,.045,.042,(ax+bx)/2,y,(az+bz)/2);rail.rotation.y=-Math.atan2(dz,dx);}
  for(let k=0;k<n;k++){const x=ax+dx*k/n,z=az+dz*k/n,t=k===0?.056:.018;
   b(base,iron,t,.82,t,x,.53,z);const head=b(base,iron,t*1.9,.065,t*1.8,x,.97,z);head.rotation.z=.57;
  }
 }
 for(const [x,z,ry] of [[0,3.05,0],[0,-3.05,Math.PI],[-3.05,0,Math.PI/2],[3.05,0,-Math.PI/2]]){
  const g=new T.Group();g.position.set(x,.18,z);g.rotation.y=ry;base.add(g);planting(g,0,0,0,2.15,x+z);
 }
 put('torus',base,0x557d4a,0,1.48,.94,.30,.30,.055);
 for(let i=0;i<(quality?14:8);i++){const a=i/(quality?14:8)*Math.PI*2;put('sphere',base,flowerColours[i%flowerColours.length],Math.cos(a)*.30,1.48+Math.sin(a)*.30,.99,.055,.055,.055);}
 bench(group,m.x+4.65,ground(m.x+4.65,m.z+4.4),m.z+4.4,-Math.PI/2);
 blockers.push({minX:m.x-m.half-.29,maxX:m.x+m.half+.29,minZ:m.z-m.half-.29,maxZ:m.z+m.half+.29,test:monumentBlocked});
 const face=storefrontFace(data.buildings.find(p=>p[0]===g.building)?.[1]??[]);
 if(face){
  const shop=new T.Group();shop.position.set(face.x,ground(face.x,face.z),face.z);shop.rotation.y=face.yaw;group.add(shop);
  const grey=material(0xc6c5bb),green=material(0x246744),glass=new T.MeshStandardMaterial({color:0x316156,roughness:.22,emissive:0x584123,emissiveIntensity:.35}),black=material(0x242722),skirt=material(0x696f69),white=material(0xe1ded0);
  for(const mat of [grey,green,skirt,white,black])lights.addFloor(mat);
  grey.emissive.setHex(0x93918a);grey.emissiveIntensity=.14;white.emissive.setHex(0x9f9a8a);white.emissiveIntensity=.15;
  const w=face.w*.97;
  b(shop,grey,w,5.05,.091,0,2.51,.033);
  b(shop,white,w,.11,.085,0,4.98,.082);b(shop,skirt,w,.072,.085,0,4.50,.080);b(shop,skirt,w,.43,.09,0,.215,.038);
  b(shop,green,w,2.54,.11,0,1.39,.048);b(shop,black,w,.22,.19,0,2.58,.10);
  for(const [i,x] of [-.36,-.123,.123,.358].entries()){
   b(shop,glass,w*.209,1.94,.034,x*w,1.37,.122);b(shop,white,.051,1.95,.045,x*w,1.37,.152);
   b(shop,white,w*.185,.07,.045,x*w,1.90,.151);
   if(i!==2){b(shop,green,w*.206,.42,.10,x*w,.39,.131);}
   const xx=x*w;b(shop,white,1.05,1.46,.06,xx,3.96,.067);b(shop,glass,.88,1.28,.046,xx,3.96,.108);
   b(shop,white,.049,1.30,.045,xx,3.96,.14);b(shop,white,.96,.055,.048,xx,4.20,.148);
  }
  const fascia=material(0xffffff,signedCanvas());lights.addFloor(fascia);b(shop,black,w,.69,.19,0,2.95,.13);
  const sign=add(shop,new T.PlaneGeometry(w*.985,.66),fascia,0,2.95,.234);sign.name='GerrysFreshFoodsFascia';
  const crateClay=material(0x9b5935),crateBrown=material(0x755339);
  for(const [x,y,z] of [[-w*.31,.66,.73],[-w*.31,.30,.73],[w*.31,.53,.76]]){
   b(shop,black,1.22,.115,.58,x,y,z);
   for(let i=0;i<4;i++)b(shop,i%3===0?green:i%3===1?crateClay:crateBrown,.24,.15,.29,x-.45+i*.29,y+.10,z);
  }
  // Striped awning, hanging baskets, window posters and an A-frame make the
  // shop read as open without changing its mapped footprint or collision.
  for(let i=0;i<12;i++)put('box',shop,i%2?0xe8e0c8:0x2d7a4d,-w/2+(i+.5)*w/12,2.52,.62,w/12+.012,.045,1.02,.48);
  for(const x of [-w*.38,-w*.13,w*.13,w*.38]){
   put('cylinder',shop,0x2b2f2c,x,2.82,.42,.018,.55,.018);
   put('sphere',shop,0x679354,x,2.48,.42,.30,.24,.28);
   if(quality)for(let j=0;j<5;j++)put('sphere',shop,flowerColours[j],x-.18+j*.09,2.62,.62,.05,.05,.05);
  }
  for(const [x,c] of [[-w*.36,0xd96c4f],[-w*.12,0xe6b84f],[w*.36,0x6fa8a0]]){
   put('box',shop,c,x,1.58,.155,w*.13,.62,.025);
   put('box',shop,0xf2ead2,x,1.74,.172,w*.09,.08,.012);
   put('box',shop,0x33413a,x,1.48,.172,w*.09,.05,.012);
  }
  const aframe=new T.Group();aframe.position.set(-w*.30,0,1.55);aframe.rotation.y=.18;shop.add(aframe);
  put('box',aframe,0x2d4a3a,0,.48,.16,.72,.96,.045,-.22);
  put('box',aframe,0x243d30,0,.48,-.16,.72,.96,.045,.22);
  put('box',aframe,0xf0e4c4,0,.58,.235,.52,.48,.02,-.22);
  put('box',aframe,0xc95f3d,0,.72,.25,.38,.09,.012,-.22);
  bikeRack(shop,w*.42,0,1.35,0);
 }
 const station=strandStationSite(data.buildings.find(p=>p[0]===strandStationId)?.[1],strandRoads(data));
 if(station)buildStrandStation(group,station,ground,lights);
 const chapel=data.buildings.find(p=>p[0]===299257772)?.[1];
 if(chapel){
  // The clipped short east edge faces Strand Street. Long walls run back along Convent Lane.
  const [a,bp]=[chapel[1],chapel[2]],dx=bp[0]-a[0],dz=bp[1]-a[1],w=Math.hypot(dx,dz),nx=dz/w,nz=-dx/w;
  const cx=(a[0]+bp[0])/2,cz=(a[1]+bp[1])/2,d=11.32,church=new T.Group();
  church.position.set(cx,ground(cx,cz),cz);church.rotation.y=Math.atan2(nx,nz);group.add(church);
  const limestone=material(0xaca899,maps[5]),slate=material(0x555b60),cut=material(0xa5a08e),oak=material(0x4b3e38),glazing=material(0x374347),glassDark=material(0x282c31);
  limestone.emissive.setHex(0x383c40);limestone.emissiveIntensity=.20;
  for(const mat of [limestone,slate,cut,oak,glazing])lights.addFloor(mat);
  const h=4.62,rise=2.70;
  b(church,limestone,w,h,d,0,h/2-.06,-d*.5);b(church,cut,w+.07,.16,d+.035,0,.12,-d*.5);
  function gable(mat,z){const shape=new T.Shape();shape.moveTo(-w/2,h-.08);shape.lineTo(w/2,h-.08);shape.lineTo(0,h+rise);shape.closePath();add(church,new T.ShapeGeometry(shape),mat,0,0,z);}
  gable(limestone,.006);const back=church.children.length;gable(limestone,-d);church.children[back].material.side=T.DoubleSide;
  const pitch=Math.atan2(rise,w/2),slope=Math.hypot(rise,w/2);
  for(const k of [-1,1]){
   const slab=b(church,slate,slope+.15,.15,d+.38,k*w/4,h+rise/2,-d*.5);slab.rotation.z=-k*pitch;
   const trim=b(church,cut,slope+.16,.12,.19,k*w/4,h+rise/2+.10,.15);trim.rotation.z=-k*pitch;
   b(church,cut,.53,3.72,.43,w*.438*k,1.86,.14);b(church,limestone,.59,.27,.51,w*.438*k,3.69,.17);
  }
  function pointed(mat,x,y,z,wide,tall){
   const s=new T.Shape();s.moveTo(-wide/2,0);s.lineTo(wide/2,0);s.lineTo(wide/2,tall*.63);s.quadraticCurveTo(wide*.36,tall*.84,0,tall);s.quadraticCurveTo(-wide*.36,tall*.84,-wide/2,tall*.63);s.closePath();
   return add(church,new T.ShapeGeometry(s,7),mat,x,y,z);
  }
  pointed(cut,0,.23,.026,2.04,2.96);pointed(glassDark,0,.29,.044,1.72,2.65);pointed(oak,0,.31,.068,1.52,2.47);
  for(let i=-3;i<=3;i++)b(church,limestone,.019,1.72,.028,i*.18,1.18,.081);
  const cy=4.68;
  add(church,new T.CircleGeometry(.70,20),cut,0,cy,.031);
  add(church,new T.CircleGeometry(.55,18),glassDark,0,cy,.047);
  add(church,new T.CircleGeometry(.40,14),glazing,0,cy,.064);
  for(let i=0;i<8;i++){const a=i*Math.PI/4,q=b(church,cut,.074,.44,.017,Math.sin(a)*.23,cy+Math.cos(a)*.23,.081);q.rotation.z=-a;}
  b(church,iron,.046,.58,.034,0,h+rise+.31,.142);b(church,iron,.33,.045,.034,0,h+rise+.42,.142);
  for(const side of [-1,1])for(let bay=0;bay<3;bay++){
   const z=-2.3-bay*3.25;
   for(const v of [-.42,.42]){const pane=pointed(cut,side*(w*.5+.02),1.50,z+v,.62,1.83);pane.rotation.y=side*Math.PI/2;const blur=pointed(glazing,side*(w*.5+.042),1.56,z+v,.45,1.60);blur.rotation.y=side*Math.PI/2;}
  }
   const board=new T.Group();board.position.set(2.35,0,.34);church.add(board);
   put('box',board,0x33413a,0,1.05,0,1.05,1.25,.09);
   put('box',board,0xe9dfc6,0,1.08,.06,.86,1.02,.025);
   for(let i=0;i<4;i++)put('box',board,flowerColours[i],-.24+(i%2)*.48,1.30-Math.floor(i/2)*.42,.085,.34,.28,.012);
   for(const dx of [-.42,.42])put('box',board,0x26312d,dx,.28,-.02,.08,.56,.08);
   planting(church,-2.45,.22,.55,1.7,2);
   planting(church,3.65,.22,.55,1.35,4);
 }
 // Use the mapped carriageway for the direction of the stripes. Kerbs and
 // paint widths are visual approximations, not copied road survey measurements.


 // Direction signs join the town walk to the harbour and the Courtlough
 // road, so Strand Street reads as part of one route rather than a
 // separate starting area.
 const directionSign=(x,z,lines,standOff=.9)=>{
  const y=ground(x,z),sign=new T.Group();sign.position.set(x,y,z);group.add(sign);
  put('cylinder',sign,0x4c4438,0,1.35,0,.11,2.7,.11);
  // A paler post and a stone collar so the sign reads as planted, not
  // hovering: the old dark post disappeared against the buildings.
  put('cylinder',sign,0x77705f,0,1.40,0,.075,2.6,.075);
  put('cylinder',sign,0x8d8776,0,.10,0,.135,.20,.135);
  lines.forEach(([text,yaw],i)=>{
   const c=document.createElement('canvas');c.width=512;c.height=72;const g=c.getContext('2d');
   g.fillStyle='#f3ecd8';g.fillRect(0,0,512,72);g.strokeStyle='#2e3a34';g.lineWidth=6;g.strokeRect(3,3,506,66);
   g.fillStyle='#22302a';g.font='bold 36px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,38);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
   const board=new T.Group();board.position.set(Math.sin(yaw)*standOff,2.42-i*.44,Math.cos(yaw)*standOff);board.rotation.y=yaw;sign.add(board);
   const core=add(board,unit,material(0xf3ecd8),0,0,0);core.scale.set(2.5,.36,.07);core.castShadow=true;
   // Dark frame and a bracket to the post: at distance the bare cream panel
   // read as a floating rectangle because its edge had nothing to catch.
   const frame=material(0x2e3a34);
   for(const [w,h,d,fx,fy] of [[2.60,.05,.11,0,.199],[2.60,.05,.11,0,-.199],[.05,.42,.11,1.272,0],[.05,.42,.11,-1.272,0]]){
    const bar=add(board,unit,frame,fx,fy,0);bar.scale.set(w,h,d);
   }
   const arm=add(sign,unit,frame,Math.sin(yaw)*standOff*.5,2.42-i*.44,Math.cos(yaw)*standOff*.5);
   arm.scale.set(.055,.055,Math.max(.12,standOff+.08));arm.rotation.y=yaw;
   const panel=material(0xffffff,tex),panelGeometry=new T.PlaneGeometry(2.5,.36);
   for(const side of [1,-1]){
    const face=add(board,panelGeometry,panel,0,0,side*.081);
    face.rotation.y=side>0?0:Math.PI;face.name='Strand direction sign';
   }
  });
 };
 const lane=strandLane(data);
 if(lane){
  const {x,z,yaw}=lane.sign;
  directionSign(x,z,[[lane.target.name,yaw]],0);
 }
 directionSign(-270.5,350,[['Harbour',0],["Man O'War",Math.PI]]);
 directionSign(-244,478,[["Man O'War",Math.PI],['Harbour',0]]);
 for(const [i,p] of strandStreetLife(data).entries()){
  const y=ground(p.x,p.z);
  if(p.kind==='bench')bench(group,p.x,y,p.z,p.yaw);
  else if(p.kind==='bin')bin(group,p.x,y,p.z,p.yaw);
  else if(p.kind==='bikeRack')bikeRack(group,p.x,y,p.z,p.yaw);
  else if(p.kind==='tree')streetTree(group,p.x,y,p.z,p.yaw,i);
  else {const g=new T.Group();g.position.set(p.x,y+.22,p.z);g.rotation.y=p.yaw;group.add(g);planting(g,0,0,0,1.65,i);}
 }
 const paving=pavingCanvas(),kerbStone=kerbCanvas();
 const marking=material(0xd4d2bf),curb=material(0xbfbbad,kerbStone),side=material(0xa9a69c,paving),yellow=material(0xd8a928),tactile=material(0xb9784d),gutter=material(0x5f5d58);
 // Road paint catches a little more ambient light than the surrounding asphalt.
 marking.emissive.setHex(0xbdb9a4);marking.emissiveIntensity=.105;
 for(const mat of [marking,curb,side,yellow,tactile])lights.addFloor(mat);
 const positions=new Map([[marking,[]],[curb,[]],[side,[]],[yellow,[]],[tactile,[]],[gutter,[]]]);
 const triangle=(m,...v)=>positions.get(m).push(...v.flat());
 // Kerbs, footways and paint must stop at a junction mouth, or they run
 // straight across the crossing road as striped bands.
 const junctionPoints=(()=>{
  const roads=strandRoads(data),pts=[];
  const cut=(p,q,r,s)=>{
   const d=(q[0]-p[0])*(s[1]-r[1])-(q[1]-p[1])*(s[0]-r[0]);if(Math.abs(d)<1e-9)return null;
   const t=((r[0]-p[0])*(s[1]-r[1])-(r[1]-p[1])*(s[0]-r[0]))/d,u=((r[0]-p[0])*(q[1]-p[1])-(r[1]-p[1])*(q[0]-p[0]))/d;
   if(t<0||t>1||u<0||u>1)return null;
   return [p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];
  };
  for(let i=0;i<roads.length;i++)for(let j=i+1;j<roads.length;j++){
   const A=roads[i][1],B=roads[j][1];
   for(let a=1;a<A.length;a++)for(let b=1;b<B.length;b++){const p=cut(A[a-1],A[a],B[b-1],B[b]);if(p)pts.push(p);}
  }
  pts.push([strandLandmarks.monument.x,strandLandmarks.monument.z]);
  return pts;
 })();
 const atJunction=(x,z,r)=>junctionPoints.some(p=>Math.hypot(x-p[0],z-p[1])<r);
 function ribbon(m,a,b,offset,width,lift,step=1.7,clear=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.02)return;
  const nx=-dz/l,nz=dx/l,n=Math.ceil(l/step),shaped=typeof lift==='function';
  const cuts=Array.from({length:n+1},(_,i)=>i/n);
  if(shaped)cuts.push(...crossingRibbonCuts(a[1]+nz*offset,b[1]+nz*offset,strandCrossings));
  cuts.sort((p,q)=>p-q);
  const pt=(t,v)=>{const x=a[0]+dx*t+nx*v,z=a[1]+dz*t+nz*v;return [x,ground(x,z)+(shaped?lift(z):lift),z];};
  const middle=(p,q)=>[(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5];
  let run=[];
  const seal=()=>{if(run.length>1){const track=skateTrack('kerb',run,{});if(track)skateTracks.push(track);}run=[];};
  for(let i=1;i<cuts.length;i++){
   const t=cuts[i-1],u=cuts[i];if(u-t<1e-7)continue;
   const p=pt(t,offset-width/2),q=pt(u,offset-width/2),r=pt(u,offset+width/2),s=pt(t,offset+width/2);
   if(clear&&atJunction((p[0]+q[0]+r[0]+s[0])*.25,(p[2]+q[2]+r[2]+s[2])*.25,clear))continue;
   triangle(m,p,r,q);triangle(m,p,s,r);
   if(m===curb){
    const start=middle(p,s),end=middle(q,r);
    // Keep dipped crossing ramps out of the slide. These are exact mesh strip vertices.
    if(!shaped||Math.min(lift(p[2]),lift(q[2]),lift(r[2]),lift(s[2]))>=.0685){if(!run.length)run.push(start);run.push(end);}
    else seal();
   }
  }
  seal();
 }
 for(const [id,src] of strandRoads(data)){
  if(![1496821589,6167651,23404923,23404933,515236645].includes(id))continue;
  const line=[...src].sort((a,b)=>a[1]-b[1]);
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dz=b[1]-a[1];if(dz<.01||b[1]<314||a[1]>499)continue;
   const t=Math.max(0,(314-a[1])/dz),u=Math.min(1,(499-a[1])/dz),A=[T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t)],B=[T.MathUtils.lerp(a[0],b[0],u),T.MathUtils.lerp(a[1],b[1],u)];
   const l=Math.hypot(B[0]-A[0],B[1]-A[1]),width=id===23404923?2.60:3.26;
   for(const s of [-1,1]){
    ribbon(side,A,B,s*(width+1.16),2.12,.052,1.7,6.4);
    // A dark gutter channel inside the kerb, then the kerbstone itself, so the
    // carriageway edge reads as a real edge at eye level.
    ribbon(gutter,A,B,s*(width+.34),.20,.040,1.7,6.0);
    ribbon(curb,A,B,s*(width+.14),.26,id===23404923?.086:z=>crossingKerbLift(z,strandCrossings)+.017,1.7,6.0);
   if(id!==23404923){ribbon(yellow,A,B,s*(width-.34),.11,.092,1.7,7.4);ribbon(yellow,A,B,s*(width-.12),.11,.093,1.7,7.4);}
   }
   if(id!==23404923)for(let d=3;d+1.56<l;d+=5.4){
    const p0=[T.MathUtils.lerp(A[0],B[0],d/l),T.MathUtils.lerp(A[1],B[1],d/l)],t=(d+1.56)/l;
    const p1=[T.MathUtils.lerp(A[0],B[0],t),T.MathUtils.lerp(A[1],B[1],t)];
    if(markingClearOfCrossing(p0[1],p1[1],strandCrossings))ribbon(marking,p0,p1,0,.082,.039);
   }
  }
 }

 const centreline=strandRoads(data).filter(([id])=>id===1496821589||id===6167651).flatMap(([,line])=>line).sort((a,b)=>a[1]-b[1]);
 const centreAt=z=>{
  for(let i=1;i<centreline.length;i++){const a=centreline[i-1],b=centreline[i];if(z>=a[1]&&z<=b[1]){const t=(z-a[1])/(b[1]-a[1]);return [a[0]+(b[0]-a[0])*t,z];}}
  return null;
 };
 for(const z of strandCrossings){
  const a=centreAt(z-crossingHalfLength),b=centreAt(z+crossingHalfLength);if(!a||!b)continue;
  for(let offset=-2.55;offset<=2.56;offset+=.85)ribbon(marking,a,b,offset,.52,.043,.55);
  for(const sideSign of [-1,1]){
   const c=centreAt(z),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),nx=dz/l,nz=-dx/l;
   const px=c[0]+nx*sideSign*4.05,pz=c[1]+nz*sideSign*4.05;
   ribbon(tactile,[px-dx/l*.55,pz-dz/l*.55],[px+dx/l*.55,pz+dz/l*.55],0,.88,.056,.4);
   if(quality)for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
    const x=px+nx*i*.15+dx/l*j*.24,z=pz+nz*i*.15+dz/l*j*.24;
    put('cylinder',group,0xc98a5a,x,ground(x,z)+.060,z,.045,.019,.045);
   }
  }
 }
 for(let z=366;z<=492;z+=18){
  const c=centreAt(z);if(!c)continue;
  const sideSign=(z/18)%2?1:-1;
  put('cylinder',group,0x3a3f3d,c[0]+sideSign*1.15,ground(c[0],z)+.055,z,.34,.025,.34);
  put('box',group,0x2f3533,c[0]-sideSign*3.28,ground(c[0],z)+.06,z,.42,.025,.72,0,.24);
 }
 for(const [mat,p] of positions){if(!p.length)continue;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(p.flatMap((v,i)=>i%3===0?[p[i]*.5,p[i+2]*.5]:[]),2));geo.computeVertexNormals();add(group,geo,mat,0,0,0);}


}
