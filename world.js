import * as T from 'three';
import islandHeight from './islands-dem.json';
import cover from './red-island-cover.json';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOUNDS, WATER, clamp, smooth, pointInPolygon, segmentDistance } from './geography.js';
import { SUN } from './atmosphere.js';
import atlas from './surfaces.webp?url';
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const rgb=(hex)=>new T.Color(hex);
function texture(source,repeat=1){const t=new T.CanvasTexture(source);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(repeat);t.anisotropy=8;return t;}
export async function surfaces(quality=true){
 const image=await new T.ImageLoader().loadAsync(atlas);
 return Array.from({length:6},(_,i)=>{const c=document.createElement('canvas');const n=quality?512:256;c.width=c.height=n;c.getContext('2d').drawImage(image,i%3*512,Math.floor(i/3)*512,512,512,0,0,n,n);const t=texture(c);if(!quality)t.anisotropy=2;return t;});
}
function standard(hex,map=null,options={}){return new T.MeshStandardMaterial({color:hex,map,roughness:.95,...options});}
const diffuse=(source,repeat=1)=>{const tx=source.clone();tx.repeat.setScalar(repeat);tx.needsUpdate=true;return tx;};
function mesh(group, geo, mat, x=0,y=0,z=0, shadows=true){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadows;m.receiveShadow=true;group.add(m);return m;}
export function lighting(scene,quality){
 scene.add(new T.HemisphereLight(0xd7e2ed,0x969586,2.17));
 const sun=new T.DirectionalLight(0xffe7cb,2.27);sun.position.copy(SUN).multiplyScalar(175);sun.castShadow=true;
 const near=quality?47:32;Object.assign(sun.shadow.camera,{left:-near,right:near,top:near,bottom:-near,near:10,far:280});
 const size=quality?2048:1024;sun.shadow.mapSize.set(size,size);sun.shadow.normalBias=.16;sun.shadow.bias=-.0002;sun.shadow.intensity=.61;
 scene.add(sun,sun.target);return sun;
}
function groundMask(data,quality) {
 const sz=quality?1536:1024,c=document.createElement('canvas');c.width=c.height=sz;const k=c.getContext('2d');
 k.fillStyle='#000';k.fillRect(0,0,sz,sz);
 const {x0,x1,z0,z1}=BOUNDS;
 k.setTransform(sz/(x1-x0),0,0,sz/(z1-z0),-x0*sz/(x1-x0),-z0*sz/(z1-z0));
 k.lineCap='round';k.lineJoin='round';
 function trace(ps){k.beginPath();ps.forEach(([x,z],i)=>i?k.lineTo(x,z):k.moveTo(x,z));}
 const marks={trail:'#e00000',asphalt:'#00e000',concrete:'#0000e0',playground:'#4400d0'};
 for(const [,ps,type] of data.areas){ if(!['parking','pedestrian','playground','breakwater'].includes(type))continue;
  trace(ps);k.fillStyle=marks[type==='parking'?'asphalt':type==='playground'?'playground':'concrete'];k.fill(); }
 for(const [,ps,kind,surface] of data.paths){
  const narrow=['footway','path','steps','pedestrian'].includes(kind);
  const name=surface==='gravel'||surface==='fine_gravel'||kind==='path'?'trail':surface==='concrete'||surface==='paving_stones'?'concrete':narrow?'trail':'asphalt';
  trace(ps);k.lineWidth=narrow?kind==='path'?1.02:1.8:kind==='service'?3.8:5.10;k.strokeStyle=marks[name];k.stroke();
 }
 const tex=new T.CanvasTexture(c);tex.flipY=false;tex.colorSpace=T.NoColorSpace;tex.anisotropy=8;return tex;
}
function coverMask(quality){
 const sz=quality?1024:512,c=document.createElement('canvas');c.width=c.height=sz;const k=c.getContext('2d');
 const {x0,x1,z0,z1}=BOUNDS;k.fillStyle='#000';k.fillRect(0,0,sz,sz);
 k.setTransform(sz/(x1-x0),0,0,sz/(z1-z0),-x0*sz/(x1-x0),-z0*sz/(z1-z0));
 const colours={rock:'#f00000',sand:'#00e000',hard:'#0000e0',grass:'#2e2e00',wetGrass:'#004300'};
 for(const [,kind,rings] of cover){k.beginPath();for(const r of rings){r.forEach(([x,z],i)=>i?k.lineTo(x,z):k.moveTo(x,z));k.closePath();}k.fillStyle=colours[kind];k.fill('evenodd');}
 const tex=new T.CanvasTexture(c);tex.flipY=false;tex.colorSpace=T.NoColorSpace;tex.anisotropy=quality?8:2;return tex;
}
function terrain(group,grid,maps,data,quality){
 const {x0,x1,z0,z1,width,height,step}=BOUNDS;
 const stagger=quality?1:2;const geo=new T.PlaneGeometry(x1-x0,z1-z0,(width-1)/stagger,(height-1)/stagger);geo.rotateX(-Math.PI/2);geo.translate((x0+x1)/2,0,(z0+z1)/2);
 const p=geo.attributes.position, attr=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,grid.terrain(x,z));attr[i]=grid.sample(x,z,1);}
 geo.setAttribute('coastDistance',new T.BufferAttribute(attr,1));geo.computeVertexNormals();
 const mat=standard(0xffffff),mask=groundMask(data,quality),coverTex=coverMask(quality);
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uGrass:{value:maps[0]},uRock:{value:maps[1]},uGravel:{value:maps[2]},uPath:{value:mask},uCover:{value:coverTex},uConcrete:{value:maps[3]}});
  s.vertexShader=`attribute float coastDistance;varying vec3 vGround;varying float vShore;\n`+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGround=position;vShore=coastDistance;');
  s.fragmentShader=`uniform sampler2D uGrass;uniform sampler2D uRock;uniform sampler2D uGravel;uniform sampler2D uPath;uniform sampler2D uCover;uniform sampler2D uConcrete;varying vec3 vGround;varying float vShore;\n`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec2 p=vGround.xz; vec3 lawnA=texture2D(uGrass,p*.31).rgb;vec3 lawnB=texture2D(uGrass,mat2(.8,.6,-.6,.8)*p*.087+vec2(.32,.17)).rgb;
  vec3 lawn=(lawnA*.72+lawnB*.28)*vec3(.67,.93,.60);
  float bands=sin(p.x*.09+sin(p.y*.082)*2.)*sin(p.y*.055-p.x*.033)*.5+.5;
  float vein=sin(p.x*.46+p.y*.12)*sin(p.y*.31-p.x*.32)*.5+.5;
  lawn*=mix(.79,1.2,bands*.74+vein*.26);
  vec3 stone=texture2D(uRock,vec2(p.x+vGround.y*.31,p.y+vGround.y*.62)*.43).rgb*vec3(.88,.9,.87);
  vec3 sand=texture2D(uGravel,p*.62).rgb*vec3(1.27,1.14,.87);
  vec2 mUv=(p-vec2(-336.,-368.))/vec2(688.,700.);
  vec3 landCover=texture2D(uCover,mUv).rgb;
  float rock=smoothstep(.22,.66,landCover.r), beach=smoothstep(.34,.75,landCover.g);
  float crag=rock*smoothstep(-2.,3.5,vShore);
  float seam=sin(p.x*.95-p.y*.38+sin(p.y*.125)*.8+vGround.y*2.7);
  float layers=smoothstep(.55,.99,seam);
  stone*=mix(.68,1.19,layers*.62+bands*.38);
  float tideDamp=mix(.45,1.,smoothstep(-.7,4.8,vShore));stone*=tideDamp;sand*=mix(.53,1.,smoothstep(-2.,5.5,vShore));
  float edge=1.-smoothstep(1.+vein*2.,5.+bands*2.8,vShore);
  vec3 paths=texture2D(uPath,mUv).rgb;
  vec3 soil=texture2D(uGravel,p*.75).rgb*vec3(1.09,1.03,.88);
  vec3 asphalt=texture2D(uGravel,p*1.17).rgb*vec3(.63,.68,.68);
  vec3 concrete=texture2D(uConcrete,p*.49).rgb*vec3(.70,.64,.53);
  float weather=clamp(.83+vein*.24,0.,1.);
  vec3 base=mix(lawn,mix(sand,stone,.4),edge);
  base=mix(base,sand,beach*.96);base=mix(base,stone,clamp(rock*.94+crag*.06,0.,1.));
  base=mix(base,asphalt,smoothstep(.18,.72,landCover.b)*.85);
  base=mix(base,soil,smoothstep(.09,.79,paths.r)*weather);
  base=mix(base,asphalt,smoothstep(.085,.66,paths.g)*weather);
  base=mix(base,concrete,smoothstep(.085,.66,paths.b)*weather);
  diffuseColor.rgb=base;
  `);
 };
 mesh(group,geo,mat,0,0,0,false);
}
function geomPathClipped(pad){return ([x,z])=>x>=BOUNDS.x0-pad&&x<=BOUNDS.x1+pad&&z>=BOUNDS.z0-pad&&z<=BOUNDS.z1+pad;}
function pathEdges(data){
 const edges=[];
 for(const [,points,kind] of data.paths){const narrow=['footway','path','steps','pedestrian'].includes(kind),w=narrow?kind==='path'?1.1:2.02:kind==='service'?4:5.5;
  for(let i=1;i<points.length;i++)if(geomPathClipped(15)(points[i])||geomPathClipped(15)(points[i-1]))edges.push([points[i-1],points[i],w/2]);
 }return edges;
}
function batchScenery(source,scene){
 source.updateMatrixWorld(true);const bins=new Map(),ref=new T.Vector3();
 source.traverse(n=>{
  if(!n.isMesh||n.isInstancedMesh||Array.isArray(n.material))return;
  n.geometry.computeBoundingSphere();ref.copy(n.geometry.boundingSphere.center).applyMatrix4(n.matrixWorld);
  const k=`${n.material.id},${+n.castShadow},${Math.floor(ref.x/68)},${Math.floor(ref.z/68)}`;
  if(!bins.has(k))bins.set(k,{mat:n.material,shadow:n.castShadow,parts:[]});
  const g=(n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone()).applyMatrix4(n.matrixWorld);
  for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);
  bins.get(k).parts.push(g);
 });
 for(const {mat,shadow,parts} of bins.values()){
  const g=mergeGeometries(parts);if(!g)throw new Error('Could not batch scene geometry');mesh(scene,g,mat,0,0,0,shadow);
  for(const p of parts)p.dispose();
 }
}
function vectorWall(geom,x1,z1,x2,z2,base,height){
 const dx=x2-x1,dz=z2-z1,l=Math.hypot(dx,dz),g=geom.clone();
 // UV scales retain texture detail across metre-scale geometry.
 const uv=g.attributes.uv,p=g.attributes.position;
 for(let k=0;k<uv.count;k++)uv.setXY(k,p.getX(k)*l*.5+p.getZ(k)*.25,p.getY(k)*height*.5);
 return g;
}
function buildings(group,grid,data,maps){
 const walls=standard(0xc1b9a6,maps[5],{side:T.DoubleSide}), topStone=standard(0xb5af9d,maps[5]);
 const towerStone=standard(0xc4bcab,maps[5]), towerTrim=standard(0x9f9688,maps[5]);
 const plaster=[0xe0d0b1,0xd5d2c6,0xbcada5,0xb3bdb5,0xcac2a5,0xd9d4c4].map(c=>standard(c,maps[3],{side:T.DoubleSide}));
 const roof=[0x403831,0x50433a,0x675447,0x46494a,0x575950].map(c=>standard(c,maps[5],{side:T.DoubleSide}));
 const wood=standard(0x473c32), glass=standard(0x394748,null,{roughness:.48}), dark=standard(0x292a25), door=standard(0x4b5349), trim=standard(0xb4ab97), metal=standard(0x344645);
 const blockers=[],unit=new T.BoxGeometry(1,1,1);
 const addBox=(g,w,h,d,mat,x,y,z)=>{const o=mesh(g,unit,mat,x,y,z);o.scale.set(w,h,d);return o;};
 for(const [id,ring,type,levels] of data.buildings){
  const vertices=ring.slice(0,-1);if(vertices.length<3)continue;
  const x=vertices.reduce((a,p)=>a+p[0],0)/vertices.length,z=vertices.reduce((a,p)=>a+p[1],0)/vertices.length;
  const base=grid.terrain(x,z)-.3;
  if(x<BOUNDS.x0-8||x>BOUNDS.x1+8||z<BOUNDS.z0-8||z>BOUNDS.z1+8)continue;
  const near=(x>-145&&x<220&&z>-239&&z<-60);
  blockers.push({minX:Math.min(...vertices.map(p=>p[0]))-.44,maxX:Math.max(...vertices.map(p=>p[0]))+.44,minZ:Math.min(...vertices.map(p=>p[1]))-.44,maxZ:Math.max(...vertices.map(p=>p[1]))+.44,test:(xx,zz)=>pointInPolygon(xx,zz,ring)||vertices.some((p,i)=>segmentDistance(xx,zz,p,vertices[(i+1)%vertices.length])<.37)});
  if(id===299254958){
   const r=vertices.reduce((s,p)=>s+Math.hypot(p[0]-x,p[1]-z),0)/vertices.length;
   const radius=r*.97,h=7.85,bottom=base-.55;
   const shaft=new T.CylinderGeometry(radius*.87,radius,h,64,1,true);
   const uv=shaft.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*13,uv.getY(k)*3.75);
   mesh(group,shaft,towerStone,x,bottom+h/2,z);
   function ringAt(y,rad,depth,material){const m=new T.CylinderGeometry(rad,rad*1.004,depth,64,1,false);const uv=m.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*14,uv.getY(k)*.62);mesh(group,m,material,x,bottom+y,z);}
   ringAt(h-.1,radius*.91,.48,towerTrim);ringAt(h+.5,radius*.90,.82,towerStone);ringAt(h+1.0,radius*.93,.19,towerTrim);ringAt(.45,radius*1.02,1.1,towerTrim);
   const feature=(angle,w,h,dy,mat,d=.12,offset=0)=>{const rr=radius*(1-.13*dy/8)+offset;const fx=x+Math.sin(angle)*rr,fz=z+Math.cos(angle)*rr;const box=addBox(group,w,h,d,mat,fx,bottom+dy,fz);box.rotation.y=angle;return box;};
   feature(1.02,1.08,1.92,2.24,trim,.108,.02);feature(1.02,.75,1.59,2.24,door,.04,.09);feature(1.02,.78,.10,1.42,trim,.26,.15);feature(-.65,.20,.54,4.8,dark,.05,.07);feature(2.13,.23,.57,5.18,dark,.06,.07);feature(-2.4,.18,.50,5.16,dark,.05,.07);
   continue;
  }
  const h=type==='shed'||type==='toilets'?2.5:clamp(levels,1,3)*2.55+.18;
  const colour=id===34234128?plaster[1]:id===1222366489?plaster[0]:plaster[id%plaster.length];
  const wx=[],tex=[];
  for(let i=0;i<vertices.length;i++){
   const a=vertices[i],b=vertices[(i+1)%vertices.length],l=Math.hypot(a[0]-b[0],a[1]-b[1]);
   const ya=Math.min(base-.2,grid.terrain(...a)-.24),yb=Math.min(base-.2,grid.terrain(...b)-.24);
   wx.push(a[0],ya,a[1],b[0],yb,b[1],b[0],base+h,b[1],a[0],ya,a[1],b[0],base+h,b[1],a[0],base+h,a[1]);tex.push(0,0,l*.35,0,l*.35,h*.35,0,0,l*.35,h*.35,0,h*.35);
   if(near&&l>3.2&&l<30){
    const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;const cnt=Math.min(5,Math.max(1,Math.floor(l/3.2)));
    const midX=(a[0]+b[0])/2,midZ=(a[1]+b[1])/2,side=pointInPolygon(midX-dz*.2,midZ+dx*.2,vertices)?-1:1;
    for(let k=0;k<cnt;k++)for(let f=0;f<Math.floor(h/2.5);f++){
     const xx=a[0]+dx*l*(k+.5)/cnt-dz*.04*side,zz=a[1]+dz*l*(k+.5)/cnt+dx*.04*side,yy=base+1.33+f*2.53;
     const o=addBox(group,.94,1.22,.11,trim,xx,yy,zz),q=addBox(group,.75,.99,.14,glass,xx,yy,zz);
     o.rotation.y=q.rotation.y=-Math.atan2(dz,dx);
    }
   }
  }
  const wallGeo=new T.BufferGeometry();wallGeo.setAttribute('position',new T.Float32BufferAttribute(wx,3));wallGeo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));wallGeo.computeVertexNormals();mesh(group,wallGeo,colour,0,0,0,near);
  const rr=vertices.map(([x,z])=>new T.Vector2(x,z)),faces=T.ShapeUtils.triangulateShape(rr,[]),p=[],u=[];
  for(const face of faces)for(const i of [face[0],face[2],face[1]]){const [xx,zz]=vertices[i];p.push(xx,base+h+.06,zz);u.push(xx*.31,zz*.31);}
  const roofgeo=new T.BufferGeometry();roofgeo.setAttribute('position',new T.Float32BufferAttribute(p,3));roofgeo.setAttribute('uv',new T.Float32BufferAttribute(u,2));roofgeo.computeVertexNormals();mesh(group,roofgeo,roof[id%roof.length],0,0,0,near);
  if(near&&id%3===0){const chimney=addBox(group,.58,1.14,.54,wood,x-.8,base+h+.54,z+.5);chimney.castShadow=true;}
 }
 for(const [,ps,kind,hh] of data.barriers){
  const h=kind==='retaining_wall'?clamp(hh,.4,1.45):clamp(hh,.36,1.7), thickness=kind==='fence'?.07:.53;
  for(let i=1;i<ps.length;i++){
   const [x,z]=ps[i-1],[ex,ez]=ps[i],xx=(x+ex)/2,zz=(z+ez)/2,l=Math.hypot(ex-x,ez-z);if(l<.19||!geomPathClipped(20)([xx,zz]))continue;
   const dir=-Math.atan2(ez-z,ex-x), n=Math.ceil(l/3.5);
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,px=T.MathUtils.lerp(x,ex,t),pz=T.MathUtils.lerp(z,ez,t),y=grid.terrain(px,pz);
    if(kind==='fence'){
     addBox(group,l/n,.075,.07,metal,px,y+h,pz).rotation.y=dir;addBox(group,l/n,.058,.062,metal,px,y+h*.43,pz).rotation.y=dir;
     for(let k=0;k<4;k++){const r=(j+(k+.5)/4)/n,fx=T.MathUtils.lerp(x,ex,r),fz=T.MathUtils.lerp(z,ez,r);addBox(group,.065,h,.067,metal,fx,grid.terrain(fx,fz)+h*.5,fz);}
    }else{
     const g=vectorWall(unit,x,z,ex,ez,y,h), ysize=h+.37;
     const o=mesh(group,g,walls,px,y+ysize*.5-.33,pz);o.scale.set(l/n+.04,ysize,thickness);o.rotation.y=dir;
     const cap=addBox(group,l/n+.065,.081,thickness+.13,topStone,px,y+h+.06,pz);cap.rotation.y=dir;
    }
   }
   if(h>.53) blockers.push({minX:Math.min(x,ex)-.71,maxX:Math.max(x,ex)+.71,minZ:Math.min(z,ez)-.71,maxZ:Math.max(z,ez)+.71,vault:kind!=='fence'&&hh<=1.28?h:0,test:(xx,zz)=>segmentDistance(xx,zz,ps[i-1],ps[i])<.55});
  }
 }
 return {blockers,addBox,metal,wood,trim,glass};
}
function positionIndex(entries,size=7){
 const buckets=new Map();for(const [a,b,margin] of entries){const x0=Math.floor((Math.min(a[0],b[0])-margin)/size),x1=Math.floor((Math.max(a[0],b[0])+margin)/size),z0=Math.floor((Math.min(a[1],b[1])-margin)/size),z1=Math.floor((Math.max(a[1],b[1])+margin)/size);
  for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){const k=`${ix},${iz}`;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push([a,b,margin]);}
 }
 return (x,z)=>(buckets.get(`${Math.floor(x/size)},${Math.floor(z/size)}`)||[]).some(([a,b,m])=>segmentDistance(x,z,a,b)<m);
}
function rockGeo(seed,detail=1){
 const r=seeded(seed),g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,u=g.attributes.uv;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const s=1+.1*Math.sin(x*15+y*3)*Math.cos(z*11)+.12*Math.cos(z*8+x*5);p.setXYZ(i,x*s,y*s,z*s);u.setXY(i,u.getX(i)*.8+r()*.005,u.getY(i)*.8+r()*.005);}
 g.computeVertexNormals();return g;
}
function nature(group,grid,maps,walkway,blocks,data,quality){
 const r=seeded(571668),o=new T.Object3D(),color=new T.Color();
 const rockMat=standard(0xb3aaa1,maps[1]);
 const rockCount=quality?1960:680, stone=new T.InstancedMesh(rockGeo(22,quality?1:0),rockMat,rockCount);
 let count=0, attempts=0;
 while(count<rockCount && attempts++<34000){
  const x=-228+r()*478,z=-286+r()*302,d=grid.sample(x,z,1);if(x<-78&&r()<.68 || d < -3.8 || d > 23 || walkway(x,z)||blocks(x,z))continue;
  const coastal=x>-79&&z<-48; if(!coastal&&r()<.94)continue;
  const bed=.25+.75*Math.pow(Math.sin(x*.59-z*.24+.8*Math.sin(z*.16)),4);if(r()>bed+.19)continue;
  const b=Math.pow(r(),2.25)*(d<10?1.68:.72)+.08;
  const y=grid.terrain(x,z),knob=d<5?.52:.34;
  o.position.set(x,y-b*(d>9?.09:.12),z);o.rotation.set((r()-.5)*.24,.41+(r()-.5)*1.1,(r()-.5)*.25);o.scale.set(b*(1.1+r()*1.1),b*(knob+r()*.34),b*(.55+r()*.62));o.updateMatrix();stone.setMatrixAt(count,o.matrix);
  color.setHSL(.07+r()*.10,.035+r()*.095,(d<2?.39:.51)+r()*.23);stone.setColorAt(count++,color);
 }
 stone.count=count;stone.receiveShadow=true;group.add(stone);
 // Tufts are localised to the walker; a fixed seed per tile prevents popping on revisit.
 const blade=[];const rr=seeded(1234);
 for(let i=0;i<(quality?7:4);i++){
  const theta=rr()*Math.PI*2,bx=(rr()-.5)*.125,bz=(rr()-.5)*.115,h=.16+rr()*.25,s=.007+rr()*.013,dx=Math.cos(theta)*s,dz=Math.sin(theta)*s,tx=Math.cos(theta+1.7)*.105,tz=Math.sin(theta+1.7)*.105;
  blade.push(bx-dx,0,bz-dz,bx+dx,0,bz+dz,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx-dx,0,bz-dz,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx-dx*.58+tx*.38,h*.62,bz-dz*.58+tz*.38,bx-dx*.58+tx*.38,h*.62,bz-dz*.58+tz*.38,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx+tx,h,bz+tz);
 }
 const bladeGeo=new T.BufferGeometry();bladeGeo.setAttribute('position',new T.Float32BufferAttribute(blade,3));bladeGeo.computeVertexNormals();
 const grassMat=standard(0x9eb38d,null,{side:T.DoubleSide,vertexColors:false}); const grassTime={value:0};
 grassMat.onBeforeCompile=s=>{
  s.uniforms.uTime=grassTime;
  s.vertexShader='uniform float uTime;varying float vBlade;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vBlade=position.y;vec2 seed=instanceMatrix[3].xz;
   float wave=sin(seed.x*.44+seed.y*.24+uTime*1.7)*.53+sin(seed.y*.73+uTime*2.9)*.34;
   transformed.x += wave*position.y*.39;transformed.z += wave*position.y*.22;`);
  s.fragmentShader='varying float vBlade;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(.51,1.38,smoothstep(0.,.29,vBlade));');
 };
 const range=quality?3:2, nPer=quality?318:137, tile=7, max=(range*2+1)**2*nPer;
 const blades=new T.InstancedMesh(bladeGeo,grassMat,max);blades.count=0;blades.frustumCulled=false;blades.receiveShadow=true;group.add(blades);
 let prevX=NaN,prevZ=NaN;
 function update(x,z,time){
  grassTime.value=time;
  const ix=Math.floor(x/tile),iz=Math.floor(z/tile);if(ix===prevX&&iz===prevZ)return;prevX=ix;prevZ=iz;
  let k=0;
  for(let a=ix-range;a<=ix+range;a++)for(let b=iz-range;b<=iz+range;b++){
   const q=seeded((Math.imul(a,34517)^Math.imul(b,19571)^123456)>>>0);
   for(let i=0;i<nPer;i++){
    const xx=(a+q())*tile,zz=(b+q())*tile,d=grid.sample(xx,zz,1),pop=q();
    if(xx<BOUNDS.x0+1||xx>BOUNDS.x1-1||zz<BOUNDS.z0+1||zz>BOUNDS.z1-1||d<7||walkway(xx,zz)||blocks(xx,zz))continue;
    const patch=.22*Math.sin(xx*.16+zz*.11)*Math.sin(zz*.19)+.12*Math.cos(xx*.47+zz*.38);if(q()<.24+patch)continue;
    const r=Math.hypot(xx-x,zz-z);if(r>11&&q()<Math.min(.90,(r-11)*.064))continue;
    const y=grid.terrain(xx,zz);if(y<WATER+.15)continue;
    const v=.37+Math.pow(q(),3)*.96;
    o.position.set(xx,y-.055,zz);o.rotation.set(0,q()*6.28,0);o.scale.set(.58+q()*.68,v,.58+q()*.71);o.updateMatrix();blades.setMatrixAt(k,o.matrix);
    color.setHSL(.14+pop*.12,.30+q()*.29,.37+q()*.26);blades.setColorAt(k++,color);
   }
  }
  blades.count=k;blades.instanceMatrix.needsUpdate=true;if(blades.instanceColor)blades.instanceColor.needsUpdate=true;
 }
 const leafMat=standard(0x87918a,maps[0]),trunkMat=standard(0x4b4234),leafGeo=rockGeo(12,quality?2:2),trunk=new T.CylinderGeometry(.095,.155,1,7);
 const lp=leafGeo.attributes.position,ln=leafGeo.attributes.normal;
 for(let i=0;i<lp.count;i++){const a=new T.Vector3(lp.getX(i),lp.getY(i),lp.getZ(i)).normalize();ln.setXYZ(i,a.x,a.y,a.z);}
 const [trees,shrubs]=[new T.InstancedMesh(leafGeo,leafMat,360), new T.InstancedMesh(leafGeo,leafMat,650)];
 let lt=0,ls=0;
 const leaf=(inst,k,x,y,z,sx,sy,sz)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(r()*.9,r()*6.28,r()*.5);o.updateMatrix();inst.setMatrixAt(k,o.matrix);color.setHSL(.17+r()*.11,.21+r()*.18,.25+r()*.22);inst.setColorAt(k,color);};
 for(const [,type,[x,z]] of data.props){
  if(type!=='tree'||lt>=350||grid.sample(x,z,1)<4)continue;
  const y=grid.terrain(x,z),h=3.7+r()*2.1;
  const stem=mesh(group,trunk,trunkMat,x,y+h*.38,z);stem.scale.set(1,h*.76,1);stem.rotation.z=(r()-.5)*.16;
  for(let i=0;i<7;i++){const a=i*2.39996,spread=i===0?0:1.44;leaf(trees,lt++,x+Math.cos(a)*spread,y+h*(.77+r()*.17),z+Math.sin(a)*spread,1.2+r()*1.1,1.1+r()*.9,1.2+r()*1.2);}
 }
 for(let j=0;j<9600&&ls<510;j++){
  const x=-98+r()*312,z=-257+r()*207,d=grid.sample(x,z,1);
  if(d<9||d>28||r()<.48||walkway(x,z)||blocks(x,z)||x>22&&x<91&&z<-105&&z>-213)continue;
  const hasPatch=Math.sin(x*.12+z*.18)*Math.cos(z*.41+x*.07);if(hasPatch<.25)continue;
  const y=grid.terrain(x,z),s=.22+r()*.52;leaf(shrubs,ls++,x,y+s*.28,z,s*(1.0+r()*.5),s*(.42+r()*.34),s*(1.0+r()*.5));
  if(ls<649&&r()<.93)leaf(shrubs,ls++,x+s*.58,y+s*.19,z-s*.35,s*.61,s*.69,s*.76);
 }
 trees.count=lt;shrubs.count=ls;trees.castShadow=true;trees.receiveShadow=true;shrubs.receiveShadow=true;group.add(trees,shrubs);
 return {update};
}
function smallDetails(group,grid,data,c){
 const {addBox,metal,wood}=c;
 for(const [,type,[x,z]] of data.props){
  if(type!=='bench'||!geomPathClipped(0)([x,z])||grid.terrain(x,z)<.6)continue;
  const h=grid.terrain(x,z),b=new T.Group();b.position.set(x,h,z);b.rotation.y=Math.atan2(x-35,z+134);group.add(b);
  for(const i of [-.63,.63]){addBox(b,.057,.49,.06,metal,i,.245,-.15);addBox(b,.057,.84,.06,metal,i,.42,.17);}
  for(const j of [-.15,-.03,.09,.18])addBox(b,1.63,.053,.097,wood,0,.455,j);
  for(const j of [.67,.79])addBox(b,1.63,.095,.042,wood,0,j,.19);
 }
 const play=[37,-197], h=grid.terrain(...play);
 if(h>.8){const b=new T.Group();b.position.set(play[0],h,play[1]);b.rotation.y=.18;group.add(b);const green=standard(0x1f4643),wooden=standard(0x765d42),orange=standard(0xbb5b3f);for(const x of [-1.25,1.25])for(const z of [-.85,.85])addBox(b,.09,2.5,.09,green,x,1.24,z);addBox(b,2.64,.12,.11,green,0,2.47,0);for(const x of [-.60,.60]){for(const d of [-.13,.13])addBox(b,.019,1.99,.02,metal,x+d,1.42,0);addBox(b,.41,.067,.26,orange,x,.43,0);}addBox(b,1.50,.8,1.36,wooden,5,.83,1);addBox(b,1.76,.16,1.66,green,5,1.34,1);const slide=addBox(b,.72,.095,2.6,orange,5,.72,2.53);slide.rotation.x=.45;}
}
function offshore(group,data,maps){
 const mat=standard(0x909c80,maps[0],{side:T.DoubleSide});
 for(const [id,xy] of data.islands){
  const height=islandHeight[id];if(!height)continue;
  const [x0,z0,w,h,values]=height,ring=xy.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
  const p=[],u=[];
  function put(x,z){
   const gx=clamp((x-x0)/10,0,w-1),gz=clamp((z-z0)/10,0,h-1),i=Math.min(w-2,Math.floor(gx)),j=Math.min(h-2,Math.floor(gz)),v=j*w+i;
   const a=T.MathUtils.lerp(values[v],values[v+1],gx-i),b=T.MathUtils.lerp(values[v+w],values[v+w+1],gx-i),src=T.MathUtils.lerp(a,b,gz-j)/10;
   const edge=smooth(0,17,Math.min(...xy.slice(1).map((q,i)=>segmentDistance(x,z,q,xy[i]))));
   const y=T.MathUtils.lerp(WATER-.21,Math.max(1.45,src),edge);
   p.push(x,y,z);u.push(x*.13,z*.13);
  }
  const tri=(a,b,c)=>{const n=Math.ceil(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))/10);
   const point=(i,j)=>put(a.x+(b.x-a.x)*i/n+(c.x-a.x)*j/n,a.y+(b.y-a.y)*i/n+(c.y-a.y)*j/n);
   for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){point(i,j);point(i,j+1);point(i+1,j);if(i+j<n-1){point(i+1,j);point(i,j+1);point(i+1,j+1);}}
  };
  for(const face of T.ShapeUtils.triangulateShape(ring,[]))tri(...face.map(i=>ring[i]));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));const stitched=mergeVertices(g);g.dispose();stitched.computeVertexNormals();mesh(group,stitched,mat,0,0,0,false);
 }
}
function bathingPlaces(group,sites,grid,maps){
 const concrete=standard(0xaaa69a,maps[3]), side=standard(0x817d70,maps[3],{side:T.DoubleSide});
 const rail=standard(0x344743), unit=new T.BoxGeometry(1,1,1);
 const beam=(a,b,w,material)=>{const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5),o=mesh(group,unit,material,mid.x,mid.y,mid.z);o.scale.set(w,start.distanceTo(end),w);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());};
 const block=(x,z,y,w,h,l,ang,mt=side)=>{const o=mesh(group,unit,mt,x,y+h/2,z);o.scale.set(w,h,l);o.rotation.y=ang;};
 function platform(ring,y){
  const poly=ring.slice(0,-1).map(([x,z])=>new T.Vector2(x,z)),P=[],U=[],sideP=[],sideUv=[];
  for(const tri of T.ShapeUtils.triangulateShape(poly,[]))for(const i of [tri[0],tri[2],tri[1]]){const v=poly[i];P.push(v.x,y-.018,v.y);U.push(v.x*.46,v.y*.46);}
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];for(const [v,h] of [[a,.05],[b,.05],[b,y],[a,.05],[b,y],[a,y]]){sideP.push(v.x,h,v.y);sideUv.push((v.x+v.y)*.5,h*.48);}}
  for(const [points,uv,mt] of [[P,U,concrete],[sideP,sideUv,side]]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();mesh(group,g,mt);}
 }
 platform(sites.captain,sites.capY);platform(sites.spring,sites.sprY);
 const {a,b,len,half,walkY}=sites.approach,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,angle=-Math.atan2(uz,ux);
 const vertices=[],uv=[];const seg=30;
 function pt(i,side){const t=i/seg;return [a[0]+ux*len*t-uz*side*half,walkY(t)-.024,a[1]+uz*len*t+ux*side*half];}
 for(let i=0;i<seg;i++){
  for(const [j,side] of [[i,1],[i+1,1],[i+1,-1],[i,1],[i+1,-1],[i,-1]]){vertices.push(...pt(j,side));uv.push(j*.68,(1+side)*.57);}
  const mx=a[0]+ux*len*(i+.5)/seg,mz=a[1]+uz*len*(i+.5)/seg;
  if(i%4===2){const foot=Math.max(.14,grid.terrain(mx,mz)),y=walkY((i+.5)/seg);if(y>foot+.22)block(mx,mz,foot,.96,y-foot,1.58,angle);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();mesh(group,g,concrete);
 for(const side of [-1,1]) for(let i=8;i<seg;i+=2){const p=pt(i,side),next=pt(Math.min(i+2,seg),side);beam(p,[p[0],p[1]+1.03,p[2]],.061,rail);for(const h of [.52,1.02])beam([p[0],p[1]+h,p[2]],[next[0],next[1]+h,next[2]],.065,rail);}
 // Low outer walls and representative concrete steps; these are not an elevation survey.
 const edge=(a,b,y,height)=>{const dx=b[0]-a[0],dz=b[1]-a[1];block((a[0]+b[0])/2,(a[1]+b[1])/2,y,Math.hypot(dx,dz),height,.24,-Math.atan2(dz,dx));};
 const r=sites.captain;for(const i of [4,5,6,7])edge(r[i],r[i+1],sites.capY,.82);
 const s=sites.spring;for(const i of [1,2,3,4,6,8])edge(s[i],s[i+1],sites.sprY,.87);
 for(let i=0;i<5;i++)block(162.3+.08*i,-24.9+.39*i,.12,3.1,1.1-i*.18,.47,-.24,concrete);
}
export function makeWorld(scene,grid,data,maps,quality,sites){
 const group=new T.Group(),structures=new T.Group();scene.add(group);terrain(group,grid,maps,data,quality);offshore(group,data,maps);
 const edges=pathEdges(data),build=buildings(structures,grid,data,maps);
 const occupied=(b,x,z)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ&&b.test(x,z);
 const blocks=(x,z)=>build.blockers.some(b=>occupied(b,x,z));
 const vaultable=(x,z)=>{const hit=build.blockers.filter(b=>occupied(b,x,z));return hit.length&&hit.every(b=>b.vault)?Math.max(...hit.map(b=>b.vault)):0;};
 const pavingAreas=data.areas.filter(a=>['pedestrian','parking','playground','breakwater'].includes(a[2])).map(a=>a[1]);
 const nearby=positionIndex(edges);
 const walkway=(x,z)=>nearby(x,z)||pavingAreas.some(p=>pointInPolygon(x,z,p));
 smallDetails(structures,grid,data,build);bathingPlaces(structures,sites,grid,maps);batchScenery(structures,group);
 const plants=nature(group,grid,maps,walkway,blocks,data,quality);
 return {blocks,plants,vaultable,hardSurface:walkway};
}
