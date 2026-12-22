import * as T from 'three';
import {renderedGround} from './geography.js';
import {monumentBlocked,storefrontFace,strandLandmarks,strandRoads} from './strand-layout.js';

const material=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.82});
function add(group,g,m,x,y,z){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;group.add(mesh);return mesh;}
function signedCanvas(){
 const c=document.createElement('canvas');c.width=512;c.height=72;const g=c.getContext('2d');
 g.fillStyle='#ead9b7';g.fillRect(0,0,512,72);g.strokeStyle='#b2a17e';g.lineWidth=3;g.strokeRect(5,5,502,62);
 g.fillStyle='#25312a';g.font='bold 51px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillText("GERRY'S FRESH FOODS",256,39,470);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
}
export function buildStrand(group,grid,data,maps,quality,lights,blockers){
 const ground=(x,z)=>renderedGround(grid.terrain,x,z,quality);
 const stone=material(0xb8b1a5,maps[5]),edge=material(0x9c9886),iron=material(0x222c29),plaque=material(0xd4c4a7);
 for(const mat of [edge,iron])lights.addFloor(mat);
 for(const mat of [stone,plaque]){mat.emissive.setHex(0x8f6d45);mat.emissiveIntensity=.31;mat.onBeforeCompile=s=>{s.uniforms.uMonumentLight=lights.lit;s.fragmentShader='uniform float uMonumentLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.34+uMonumentLight;');};}
 const unit=new T.BoxGeometry(1,1,1);
 const b=(parent,mat,w,h,d,x,y,z)=>{const o=add(parent,unit,mat,x,y,z);o.scale.set(w,h,d);return o;};
 const {monument:m,gerrys:g}=strandLandmarks;
 const base=new T.Group();base.position.set(m.x,ground(m.x,m.z),m.z);group.add(base);
 const a=m.half,c=.67,loop=[[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]];
 function octStep(size,y,h,mat){
  const sh=new T.Shape();loop.forEach(([x,z],i)=>sh[i?'lineTo':'moveTo'](x*size,-z*size));sh.closePath();
  const g=new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);add(base,g,mat,0,y,0);
 }
 octStep(1.06,-.075,.23,edge);octStep(.68,.14,.22,stone);octStep(.54,.35,.25,edge);octStep(.43,.59,.26,stone);
 b(base,stone,1.75,1.17,1.75,0,1.43,0);b(base,edge,1.87,.13,1.87,0,2.04,0);b(base,stone,1.62,.17,1.62,0,2.19,0);
 const shaft=new T.CylinderGeometry(.54,.80,4.57,4,2,false,Math.PI/4);add(base,shaft,stone,0,4.55,0);
 add(base,new T.CylinderGeometry(.085,.54,.31,4,1,false,Math.PI/4),stone,0,6.98,0);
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
 }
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
 }
 // Use the mapped carriageway for the direction of the stripes. Kerbs and
 // paint widths are visual approximations, not copied road survey measurements.
 const marking=material(0xd4d2bf),curb=material(0xa5a598),side=material(0xa5a29d);
 for(const mat of [marking,curb,side])lights.addFloor(mat);
 const positions=new Map([[marking,[]],[curb,[]],[side,[]]]);
 const triangle=(m,...v)=>positions.get(m).push(...v.flat());
 function ribbon(m,a,b,offset,width,lift){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.02)return;
  const nx=-dz/l,nz=dx/l,n=Math.ceil(l/1.7);
  const pt=(t,v)=>{const x=a[0]+dx*t+nx*v,z=a[1]+dz*t+nz*v;return [x,ground(x,z)+lift,z];};
  for(let i=0;i<n;i++){
   const t=i/n,u=(i+1)/n,p=pt(t,offset-width/2),q=pt(u,offset-width/2),r=pt(u,offset+width/2),s=pt(t,offset+width/2);
   triangle(m,p,r,q);triangle(m,p,s,r);
  }
 }
 for(const [id,src] of strandRoads(data)){
  if(![1496821589,6167651,23404923].includes(id))continue;
  const line=[...src].sort((a,b)=>a[1]-b[1]);
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dz=b[1]-a[1];if(dz<.01||b[1]<314||a[1]>499)continue;
   const t=Math.max(0,(314-a[1])/dz),u=Math.min(1,(499-a[1])/dz),A=[T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t)],B=[T.MathUtils.lerp(a[0],b[0],u),T.MathUtils.lerp(a[1],b[1],u)];
   const l=Math.hypot(B[0]-A[0],B[1]-A[1]),width=id===23404923?2.60:3.26;
   for(const s of [-1,1]){
    ribbon(side,A,B,s*(width+1.16),2.12,.038);ribbon(curb,A,B,s*(width+.14),.23,.069);
   }
   if(id!==23404923)for(let d=3;d+1.56<l;d+=5.4){
    const p0=[T.MathUtils.lerp(A[0],B[0],d/l),T.MathUtils.lerp(A[1],B[1],d/l)],t=(d+1.56)/l;
    ribbon(marking,p0,[T.MathUtils.lerp(A[0],B[0],t),T.MathUtils.lerp(A[1],B[1],t)],0,.082,.039);
   }
  }
 }
 for(const [mat,p] of positions){if(!p.length)continue;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(p.flatMap((v,i)=>i%3===0?[p[i]*.5,p[i+2]*.5]:[]),2));geo.computeVertexNormals();add(group,geo,mat,0,0,0);}
}
