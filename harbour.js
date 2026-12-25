import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER,clamp,mix,pointInPolygon } from './geography.js';
import {quayCopingRows,quayDeckHeight as height,quayEdgePoints,quayGradeBreaks,quayWashBreaks,quayWashColour} from './quay-edge.js';
const PIER=299252824;
const section=-333.5;
function clipX(ring,line,keepRight){const out=[];if(!ring.length||!Number.isFinite(line))return ring;
 for(let i=0;i<ring.length;i++){
 const a=ring[(i+ring.length-1)%ring.length],b=ring[i],ai=keepRight?a[0]>=line:a[0]<=line,bi=keepRight?b[0]>=line:b[0]<=line;
 if(ai!==bi)out.push([line,a[1]+(b[1]-a[1])*(line-a[0])/(b[0]-a[0])]);
 if(bi)out.push(b);
}return out;}
export function pierSurface(data){
 const row=data.areas.find(a=>a[0]===PIER),ring=row?clipX(row[1].slice(0,-1),section,true):[];
 const xmin=ring.reduce((m,[x])=>Math.min(m,x),Infinity),xmax=ring.reduce((m,[x])=>Math.max(m,x),-Infinity);
 const zmin=ring.reduce((m,[,z])=>Math.min(m,z),Infinity),zmax=ring.reduce((m,[,z])=>Math.max(m,z),-Infinity);
 return {ring,height:(x,z)=>x<xmin||x>xmax||z<zmin||z>zmax||!pointInPolygon(x,z,ring)?null:height(x)};
}
// The approach follows the mapped service road, not the coarse coastal height raster.
// Its small set of triangles is also the movement/camera/shadow surface.
export function pierApproach(data,pier,land){
 const road=data.paths?.find(r=>r[0]===23511978)?.[1];
 const front=pier.ring.find((a,i)=>{const b=pier.ring[(i+1)%pier.ring.length];return a[0]>-226&&b[0]>-226&&Math.abs(a[0]-b[0])<.2;});
 if(!road||road.length<3||!front)return {rows:[],height:()=>null};
 const far=pier.ring[(pier.ring.indexOf(front)+1)%pier.ring.length];
 const [a,b,c]=road,centre=(x,p,q)=>mix(p[1],q[1],(x-p[0])/(q[0]-p[0]));
 const end=(front[0]+far[0])*.5-.08,mid=centre(end,b,c),half=1.85;
 if(mid-half<Math.min(front[1],far[1])||mid+half>Math.max(front[1],far[1]))return {rows:[],height:()=>null};
 const startHeight=land(...a),deckHeight=pier.height(end,mid);
 if(deckHeight===null)return {rows:[],height:()=>null};
 const rows=[a[0],a[0]-1.25,mix(a[0],b[0],.45),b[0],mix(b[0],end,.55),end].map((x,i)=>{
  const z=x>=b[0]?centre(x,a,b):centre(x,b,c),t=(a[0]-x)/(a[0]-end);
  const grade=mix(startHeight,deckHeight,t);
  const bar=z0=>[x,i===0?land(x,z0):i===1?Math.max(grade,land(x,z0))+.035:grade,z0];
  return [bar(z-half),bar(z),bar(z+half)];
 });
 function height(x,z){
  if(x>rows[0][0][0]||x<end)return null;
  for(let i=1;i<rows.length;i++){
   const [n0]=rows[i-1],[n1]=rows[i];if(x<n1[0])continue;
   const u=clamp((x-n0[0])/(n1[0]-n0[0]),0,1),offset=(z-mix(n0[2],n1[2],u))/half;
   if(offset<0||offset>2)return null;
   const j=offset>=1?1:0,v=offset-j,[nw,sw]=rows[i-1].slice(j,j+2),[ne,se]=rows[i].slice(j,j+2);
   return u+v<=1?(1-u-v)*nw[1]+u*ne[1]+v*sw[1]:(u+v-1)*se[1]+(1-v)*ne[1]+(1-u)*sw[1];
  }
  return null;
 }
 const nearStart=(x,z)=>Math.abs(x-a[0])<2&&Math.abs(z-a[1])<half+1;
 return {rows,height,front,opening:[mid-half,mid+half],nearStart};
}
function meshArrays(p,u,mat,colours){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));if(colours)g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;return m;}
function surface(ring,style,material){const xy=ring.map(p=>new T.Vector2(...p)),P=[],U=[];
 for(const q of T.ShapeUtils.triangulateShape(xy,[]))for(const i of [q[0],q[2],q[1]]){
  const [x,z]=ring[i];P.push(x,style(x,z),z);U.push(x*.63,z*.63);
 }
 return meshArrays(P,U,material);
}
const std=(color,params={})=>new T.MeshStandardMaterial({color,roughness:.88,...params});
// Gulls circle the pier and boats, alternating short flap bursts with glides.
// Pure and exported so the flight path and wing timing stay testable.
export function gullPose(t,i){
 const centre=[[-262,-166],[-286,-148],[-238,-184]][i%3],radius=17+(i%4)*6,speed=.16+(i%3)*.035,angle=t*speed+i*2.39;
 const burst=Math.max(0,Math.sin(t*.55+i*1.7));
 return {x:centre[0]+Math.cos(angle)*radius,z:centre[1]+Math.sin(angle)*radius*.72,
  y:10+(i%4)*2.1+Math.sin(t*.8+i)*1.1,yaw:Math.atan2(-Math.sin(angle),Math.cos(angle)*.72),
  flap:burst**3,wing:.18+burst**3*Math.sin(t*9+i)*.75};
}
// Bake expansion joints into the existing quay surface sample. This keeps
// the lamp pools and the original coarse aggregate, with no overlay mesh.
function quayDeckMap(source){
 const canvas=document.createElement('canvas'),n=source.image.width;
 canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d');
 for(let x=0;x<3;x++)for(let z=0;z<3;z++)ctx.drawImage(source.image,x*n/3,z*n/3,n/3,n/3);
 ctx.fillStyle='rgba(206,214,217,.18)';ctx.fillRect(0,0,n,n);
 ctx.fillStyle='rgba(79,76,66,.12)';ctx.fillRect(0,n*.50,n,n*.50);
 const seam=(x,z,w,h)=>{
  ctx.fillStyle='rgba(32,31,29,.54)';ctx.fillRect(x,z,w,h);
 };
 const w=Math.max(2,Math.round(n*.008)),half=n*.5;
 seam(0,half,n,w);seam(0,0,n,w);
 seam(0,0,w,half);seam(half,0,w,half);
 seam(n*.25,half,w,half);seam(n*.75,half,w,half);
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=source.colorSpace;tex.wrapS=source.wrapS;tex.wrapT=source.wrapT;tex.anisotropy=source.anisotropy;
 tex.repeat.setScalar(1/3);return tex;
}
export function harbour(scene,pier,maps,grid,approach,nightFeatures){
 const {ring}=pier;if(!ring.length)return {update(){}};
 const top=std(0xa7a093,{map:quayDeckMap(maps[3]),side:T.DoubleSide}),wall=std(0x827e76,{map:maps[5],side:T.DoubleSide,vertexColors:true}),iron=std(0x3a4140,{roughness:.45,metalness:.65}),rope=std(0x7f7769,{roughness:1});
 nightFeatures?.addFloor(top);
 // Slice at elevation changes so the drawn deck agrees with its movement height.
 const bounds=quayGradeBreaks;
 for(const [i,line] of bounds.entries()){
  const lo=bounds[i-1]??-Infinity;
  const piece=clipX(clipX(ring,lo,true),line,false);
  if(piece.length>=3)scene.add(surface(piece,x=>height(x),top));
 }
 const last=clipX(ring,bounds.at(-1),true);if(last.length>=3)scene.add(surface(last,x=>height(x),top));
 const A=[],V=[];
 for(let i=1;i<approach.rows.length;i++)for(let j=0;j<2;j++){
  const nw=approach.rows[i-1][j],sw=approach.rows[i-1][j+1],ne=approach.rows[i][j],se=approach.rows[i][j+1];
  for(const [x,y,z] of [nw,ne,sw,ne,se,sw]){A.push(x,y+.012,z);V.push(x*.63,z*.63);}
 }
 if(A.length)scene.add(meshArrays(A,V,top));
 const P=[],U=[],C=[], cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,8);
 const add=(g,mt,x,y,z,sx,sy,sz,parent=scene)=>{const m=new T.Mesh(g,mt);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;};
 const fixtureMaterial=std(0xffffff,{vertexColors:true,roughness:.8,metalness:.06}),fixtureBins=new Map(),fixtureColor=new T.Color();
 const tyre=new T.TorusGeometry(.39,.082,6,12);
 function bin(geo,x,z){const k=Math.floor(x/32)+','+Math.floor(z/32);if(!fixtureBins.has(k))fixtureBins.set(k,[]);fixtureBins.get(k).push(geo);}
 function fixture(geo,tint,x,y,z,sx,sy,sz,yaw=0){
  const g=geo.index?geo.toNonIndexed():geo.clone();
  g.scale(sx,sy,sz);g.rotateY(yaw);g.translate(x,y,z);fixtureColor.setHex(tint);
  const attr=new Float32Array(g.attributes.position.count*3);for(let i=0;i<attr.length;i+=3){attr[i]=fixtureColor.r;attr[i+1]=fixtureColor.g;attr[i+2]=fixtureColor.b;}
  g.setAttribute('color',new T.BufferAttribute(attr,3));bin(g,x,z);
 }
 function retaining(a,b,lowA,lowB,highA,highB,offset=0){
  const l=Math.hypot(a[0]-b[0],a[1]-b[1]);if(l<.01)return 0;
  const levels=[[lowA,lowB],...quayWashBreaks.map(y=>[clamp(y,lowA,highA),clamp(y,lowB,highB)]),[highA,highB]];
  for(let i=1;i<levels.length;i++){
   const [aa,bb]=levels[i-1],[aaa,bbb]=levels[i];if(aa===aaa&&bb===bbb)continue;
   for(const [v,y,d] of [[a,aa,0],[b,bb,l],[b,bbb,l],[a,aa,0],[b,bbb,l],[a,aaa,0]]){
    P.push(v[0],y,v[1]);U.push((offset+d)*.22,y*.37);C.push(...quayWashColour(y));
   }
  }
  return l;
 }
 function coping(a,b,x,z){
  const V=[],X=[],paint=[],rows=quayCopingRows(a,b),colour=new T.Color();
  function face(pts,tint){colour.setHex(tint);for(const j of [0,1,2,0,2,3]){V.push(...pts[j]);X.push(j===1||j===2?1:0,j>=2?1:0);paint.push(colour.r,colour.g,colour.b);}}
  for(let i=1;i<rows.length;i++)for(let j=0;j<4;j++){
   const k=(j+1)%4;face([rows[i-1][j],rows[i][j],rows[i][k],rows[i-1][k]],j===1?0xb2a99a:0x90897d);
  }
  if(rows.length){face([rows[0][0],rows[0][1],rows[0][2],rows[0][3]],0x90897d);face([...rows.at(-1)].reverse(),0x90897d);bin(meshArrays(V,X,fixtureMaterial,paint).geometry,x,z);}
 }
 function edge(a,b,posts,index){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.2)return;
  const points=quayEdgePoints(a,b);let offset=0;
  for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i];offset+=retaining(p,q,-2.2,-2.2,height(p[0]),height(q[0]),offset);}
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,ux=dx/l,uz=dz/l,heading=-Math.atan2(dz,dx);
  coping(a,b,x,z);
  let nx=uz,nz=-ux;if(pointInPolygon(x+nx*.7,z+nz*.7,ring)){nx=-nx;nz=-nz;}
  if(posts)for(let d=3;d<l-1;d+=12){const px=a[0]+ux*d,pz=a[1]+uz*d;fixture(cyl,0x3a4140,px,height(px)+.20,pz,.103,.44,.103);fixture(cyl,0x625148,px,height(px)+.40,pz,.148,.10,.148);}
  // Fixed berth ladders and hanging tyre fenders are documented at Skerries.
  // Exact positions are illustrative and stay outside the walking deck.
  if(index===undefined||l<9||x<-324||nz<.52)return;
  const along=(d,out)=>[a[0]+ux*d+nx*out,a[1]+uz*d+nz*out];
  const ladder=along(l*.56,.145),ly=height(ladder[0]);
  for(const side of [-1,1]){
   const d=l*.56+side*.24,[rx,rz]=along(d,.145),[mx,mz]=along(d,.060);
   fixture(cube,0x636763,rx,ly-.49,rz,.068,1.59,.064,heading);
   // Short brackets reach from the wall into the rail, leaving the rungs clear.
   for(const drop of [.17,1.02])fixture(cube,0x615950,mx,ly-drop,mz,.105,.083,.173,heading);
  }
  for(let k=0;k<5;k++)fixture(cube,0x7f8580,ladder[0],ly-.06-k*.27,ladder[1],.51,.05,.05,heading);
  for(const t of [.23,.84]){
   const d=l*t,[wx,wz]=along(d,0),[ax,az]=along(d,.050),[sx,sz]=along(d,.085),[tx,tz]=along(d,.072),h=height(wx);
   // The torus is .082 m deep on each side: sink its back 10 mm into the wall.
   // The strap comes out below the coping and overlaps the upper tyre bead.
   fixture(cube,0x776456,ax,h-.075,az,.137,.112,.125,heading);
   fixture(cube,0x57504a,sx,h-.188,sz,.047,.303,.043,heading);
   fixture(tyre,0x303332,tx,h-.56,tz,1,1.08,1,Math.atan2(nx,nz));
  }
 }
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  if(a===approach.front){
   const at=z=>[mix(a[0],b[0],(z-a[1])/(b[1]-a[1])),z];
   edge(a,at(approach.opening[0]),false);edge(at(approach.opening[1]),b,false);
  }else edge(a,b,i%2===1,i);
 }
 for(let i=1;i<approach.rows.length;i++)for(const side of [0,2]){
  const [x,y,z]=approach.rows[i-1][side],[xx,yy,zz]=approach.rows[i][side];
  retaining([x,z],[xx,zz],-.20,-.20,y+.012,yy+.012);
 }
 if(P.length)scene.add(meshArrays(P,U,wall,C));
 for(const parts of fixtureBins.values()){
  const g=mergeGeometries(parts);for(const p of parts)p.dispose();
  if(g){g.computeBoundingSphere();const m=new T.Mesh(g,fixtureMaterial);m.receiveShadow=true;scene.add(m);}
 }
 tyre.dispose();
 const boat=[],capGeo=new T.SphereGeometry(1,9,6);
 for(const [i,[x,z,heading]] of [[-242,-162,.24],[-266,-160,.38],[-282,-155,.6],[-253,-189,-.32],[-305,-139,1.1]].entries()){
  if(grid.sample(x,z,1)>-3.4)continue;
  const root=new T.Group();root.position.set(x,WATER,z);root.rotation.y=heading;scene.add(root);
  const c=[0x325969,0x934738,0x445b4b,0x8a4135,0x514247][i],hull=std(c,{roughness:.42,metalness:.05}),wood=std(0x887969,{roughness:.82}),white=std(0xd5d1ba,{roughness:.58}),window=std(0x35474c,{roughness:.18,metalness:.35});
  const size=3.12+i*.17,w=.67+i*.09;
  const shape=new T.Shape();shape.moveTo(0,size/2);shape.bezierCurveTo(w,size*.29,w,-size*.19,w*.61,-size*.50);shape.lineTo(-w*.61,-size*.50);shape.bezierCurveTo(-w,-size*.19,-w,size*.29,0,size/2);
  const outer=new T.ExtrudeGeometry(shape,{depth:.32,steps:1,curveSegments:5,bevelEnabled:true,bevelThickness:.13,bevelSize:.09,bevelSegments:1});outer.rotateX(Math.PI/2);
  add(outer,hull,0,.32,0,1,1,1,root);
  const panels=new T.ShapeGeometry(shape,7);panels.rotateX(-Math.PI/2);add(panels,wood,0,.335,0,.88,1,.90,root);
  add(cube,white,0,.441,-.46,w*1.22,.17,1.1,root);
  if(i%2===1){add(cube,white,0,.72,-.37,w*1.06,.50,.82,root);add(cube,window,0,.79,.05,w*.87,.18,.028,root);add(cube,white,0,1.01,-.37,w*1.23,.08,1.01,root);add(cyl,iron,.24,1.17,-.57,.017,.28,.017,root);}
  for(const j of [-1,1])add(cyl,rope,w*.89*j,.25,-.10,.056,.25,.056,root);
  if(i%2===0||i===3){
   add(cyl,wood,0,1.35,.18,.028,2.15,.028,root);
   const boom=add(cyl,wood,0,.72,-.48,.022,1.55,.022,root);boom.rotation.x=Math.PI/2-.08;
   add(cube,white,0,.82,-.48,w*.72,.13,1.34,root);
  }
  add(cyl,wood,.02,1.85,.18,.014,.95,.014,root);
  const flag=add(cube,std([0xb5563c,0xd0a94e,0x4e7d8a,0x7d9b76,0xd5d1ba][i],{side:T.DoubleSide}),.17,2.28,.18,.34,.20,.012,root);
  for(const j of [-1,1])add(capGeo,std(0x303332),w*.98*j,.22,-.28,.09,.16,.09,root);
  if(i%2===0)add(cube,wood,-w*.34,.52,-.78,w*.55,.24,.42,root);
  boat.push({root,x,z,heading,flag});
 }
 const rings=[];
 const ringGeo=new T.RingGeometry(.82,1,28);ringGeo.rotateX(-Math.PI/2);
 function wake(x,z,scale,phase){
  const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xd9e6dd,transparent:true,opacity:.12,depthWrite:false}));
  m.position.set(x,WATER+.035,z);m.renderOrder=41;scene.add(m);rings.push({m,scale,phase});
 }
 for(const b of boat){wake(b.x,b.z,2.6,b.x*.1);wake(b.x,b.z,3.8,b.x*.1+.45);}
 const buoys=[];
 for(const [i,[x,z]] of [[-236,-174],[-258,-148],[-292,-166],[-272,-196],[-318,-132]].entries()){
  if(grid.sample(x,z,1)>-3.2)continue;
  const root=new T.Group();root.position.set(x,WATER,z);scene.add(root);
  const paint=std(i%2?0x2e6b4f:0xa83c32);
  add(capGeo,paint,0,.10,0,.34,.28,.34,root);
  add(cyl,iron,0,.48,0,.035,.55,.035,root);
  add(capGeo,paint,0,.82,0,.13,.16,.13,root);
  buoys.push({root,x,z,i});wake(x,z,1.15,i*.7);
 }
 const gulls=[],gullWhite=std(0xe8e6dc,{roughness:.95}),gullGrey=std(0xb9c0c2,{roughness:.95}),beak=std(0xd08a2e,{roughness:.6});
 for(let i=0;i<6;i++){
  const root=new T.Group();scene.add(root);
  add(capGeo,gullWhite,0,0,0,.16,.13,.42,root);
  add(capGeo,gullWhite,0,.09,.42,.11,.11,.13,root);
  const bill=add(new T.ConeGeometry(.045,.24,6),beak,0,.07,.62,1,1,1,root);bill.rotation.x=Math.PI/2;
  const wings=[];
  for(const side of [-1,1]){
   const pivot=new T.Group();pivot.position.set(side*.10,.06,.02);root.add(pivot);
   const wing=add(cube,i%2?gullGrey:gullWhite,side*.62,0,-.05,1.18,.025,.30,pivot);
   wing.rotation.y=side*-.16;wings.push({pivot,side});
  }
  gulls.push({root,wings,i});
 }
 const hazards=[...boat.map(b=>({x:b.x,z:b.z,r:2.4})),...buoys.map(b=>({x:b.x,z:b.z,r:.75}))];
 return {hazards,update(t,waterTime=t){
  for(const b of boat){
   b.root.position.y=WATER+.071*Math.sin(waterTime*1.61+b.z);
   b.root.rotation.set(.021*Math.sin(waterTime*1.20+b.x),b.heading+Math.sin(waterTime*.88+b.z)*.027,.035*Math.sin(waterTime*1.46-b.z));
   b.flag.rotation.y=Math.sin(t*5.2+b.x)*.38;b.flag.scale.x=1+Math.sin(t*7.1+b.z)*.12;
  }
  for(const b of buoys){
   b.root.position.y=WATER+.09*Math.sin(waterTime*1.45+b.i*1.9);
   b.root.rotation.set(.10*Math.sin(waterTime*1.2+b.i),b.i,.13*Math.sin(waterTime*1.05-b.i));
  }
  for(const r of rings){
   const k=((waterTime*.16+r.phase)%1+1)%1;
   r.m.scale.setScalar(r.scale*(.65+k*.75));r.m.material.opacity=.12*T.MathUtils.smoothstep(k,0,.23)*(1-k);
  }
  for(const g of gulls){
   const pose=gullPose(t,g.i);
   g.root.position.set(pose.x,WATER+pose.y,pose.z);g.root.rotation.set(0,pose.yaw,.16);
   for(const w of g.wings)w.pivot.rotation.z=w.side*pose.wing;
  }
 },debug:()=>({boats:boat.length,buoys:buoys.length,gulls:gulls.length,rings:rings.length})};
}
const schools=[[218,-215,3.1],[202,-226,3.0],[226,-202,2.8],[186,-21,3.1],[-239,-162,2.9],[-274,-159,3.2],[-285,-151,2.5]];
export function shoals(scene,grid,compact){
 const body=new T.SphereGeometry(1,9,5),tail=new T.BufferGeometry();tail.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,.069,-.13,0,-.063,-.13],3));tail.computeVertexNormals();
 const material=new T.MeshBasicMaterial({color:0x3d6761,side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false});
 const capacity=compact?5:8;
 // Keep local bounds and transparent sorting per school, not across the whole map.
 const pool=schools.map(([x,z,r],i)=>{
  const root=new T.Group();root.position.set(x,WATER,z);scene.add(root);
  const silver=new T.InstancedMesh(body,material,capacity),fins=new T.InstancedMesh(tail,material,capacity);
  for(const batch of [silver,fins]){
   batch.count=0;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
   batch.boundingSphere=new T.Sphere(new T.Vector3(),r+3.5);root.add(batch);
  }
  return {x,z,r,i,root,silver,fins};
 });
 const fish=new T.Object3D(),part=new T.Object3D(),model=new T.Matrix4(),cameraMatrix=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere();
 function update(t,eye,enabled=true,camera,retain=false){
  let live=0;
  if(enabled&&camera){camera.updateMatrixWorld();frustum.setFromProjectionMatrix(cameraMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
  for(const {x,z,r,i,root,silver,fins} of pool){
  let show=enabled&&(retain||(x-eye.x)**2+(z-eye.z)**2<108**2&&eye.y<32);
  if(show&&camera){bounds.center.copy(root.position);bounds.radius=silver.boundingSphere.radius;show=frustum.intersectsSphere(bounds);}
  root.visible=show;if(!show)continue;
  let n=0;
  for(let j=0;j<capacity;j++){
   const a=t*(.61+i*.035)+i+j*.231,dd=r+(j%3)*.62,dx=Math.sin(a)*dd+.21*j,dz=Math.cos(a)*dd*.79+(j%2)*.42;
   if(grid.sample(x+dx,z+dz,1)>-4.8||grid.terrain(x+dx,z+dz)>WATER-.07)continue;
   fish.position.set(dx,.027+j*.001,dz);fish.rotation.set(0,Math.atan2(Math.cos(a),-Math.sin(a)*.79),.33*Math.sin(a*4+i));fish.updateMatrix();
   part.position.set(0,0,0);part.scale.set(.035,.043,.186);part.rotation.y=j*.11;part.updateMatrix();
   silver.setMatrixAt(n,model.multiplyMatrices(fish.matrix,part.matrix));
   part.position.z=-.146;part.scale.set(1,1,1);part.rotation.y=Math.sin(t*12+j)*.51;part.updateMatrix();
   fins.setMatrixAt(n++,model.multiplyMatrices(fish.matrix,part.matrix));
  }
  silver.count=fins.count=n;root.visible=n>0;
  if(n){silver.instanceMatrix.needsUpdate=true;fins.instanceMatrix.needsUpdate=true;live+=n;}
 }return live;}
 return {update};
}
