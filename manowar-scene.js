import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quayGable } from './harbour-roofs.js';
import { thatchEaveTufts } from './thatch-detail.js';
import { manowarData as data,manowarOffset,manowarHeight as height,courtloughLinkHeight,manowarBlocked,manowarSurface,roadWidth,northHouseId,northHouseApproach } from './manowar-layout.js';
import { parcelStyle, seeded } from './ground-detail.js';
import { tilingNormal } from './manowar-look.js';
const rand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const stone=[0x777b6e,0x8b8980,0x999681],grass=[0x4e5d39,0x5c6842,0x606d42,0x68724a];
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
function line(ctx,ps){ctx.beginPath();ps.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));}
function makeGroundMap(quality){
 return canvasTex(quality?2048:1024,quality?2048:1024,(c,w,h)=>{
  const [x0,z0,x1,z1]=data.bounds,s=w/(x1-x0),t=h/(z1-z0),noise=rand(11455);
  c.fillStyle='#737c4e';c.fillRect(0,0,w,h);c.save();c.scale(s,t);c.translate(-x0,-z0);c.lineJoin=c.lineCap='round';
  const palette=['#697746','#778456','#74844e','#686e47','#818052','#5f6f47'];
  const fieldRand=seeded(77123);
  for(const [id,ps,kind] of data.areas){
   line(c,ps);c.closePath();
   const style=kind==='farmland'?parcelStyle(id):null;
   c.fillStyle=style==='plough'?'#6d5a43':style==='crop'?'#7d8a4c':kind==='farmland'?palette[id%palette.length]:['farmyard','commercial'].includes(kind)?'#8a8270':kind==='residential'?'#7d825b':'#556449';
   c.fill();
   if(style){
    // Parcel character clipped to the mapped field: mown pasture stripes,
    // crop rows, plough furrows or rough grazing patches. Direction varies
    // per parcel so neighbouring fields do not share one grain.
    c.save();line(c,ps);c.closePath();c.clip();
    const xs=ps.map(p=>p[0]),zs=ps.map(p=>p[1]);
    const bx0=Math.min(...xs),bx1=Math.max(...xs),bz0=Math.min(...zs),bz1=Math.max(...zs);
    const cx=(bx0+bx1)/2,cz=(bz0+bz1)/2,span=Math.hypot(bx1-bx0,bz1-bz0);
    c.translate(cx,cz);c.rotate((id%8)*Math.PI/8+fieldRand()*.3);
    if(style==='pasture'){
     for(let u=-span;u<span;u+=7){c.fillStyle=(Math.round(u/7)%2)?'rgba(255,250,210,.13)':'rgba(20,40,16,.14)';c.fillRect(u,-span,7,span*2);}
    }else if(style==='crop'){
     for(let u=-span;u<span;u+=1.7){c.fillStyle=(Math.round(u/1.7)%2)?'rgba(38,66,26,.30)':'rgba(214,226,150,.20)';c.fillRect(u,-span,.85,span*2);}
    }else if(style==='plough'){
     for(let u=-span;u<span;u+=1.35){c.fillStyle=(Math.round(u/1.35)%2)?'rgba(30,20,12,.24)':'rgba(196,164,120,.16)';c.fillRect(u,-span,.68,span*2);}
    }else{
     for(let i=0;i<70;i++){const px=(fieldRand()-.5)*span,pz=(fieldRand()-.5)*span,pr=2+fieldRand()*7;
      c.fillStyle=fieldRand()<.5?'rgba(122,116,70,.20)':'rgba(52,74,38,.22)';
      c.beginPath();c.ellipse(px,pz,pr,pr*.62,fieldRand()*3,0,7);c.fill();}
    }
    c.restore();
   }
   // Hedgerow edge: a dark scrub line with a lighter grass lip inside it.
   line(c,ps);c.closePath();c.strokeStyle='rgba(46,58,34,.85)';c.lineWidth=1.15;c.stroke();
   line(c,ps);c.closePath();c.strokeStyle='rgba(150,158,102,.35)';c.lineWidth=.45;c.stroke();
  }
  for(const [,ps,kind] of data.paths){
   const v=roadWidth(kind);
   // Rough grass verge fringe, then a worn dirt shoulder.
   line(c,ps);c.lineWidth=v+2.1;c.strokeStyle='#7c7a52';c.stroke();
   line(c,ps);c.lineWidth=v+1.35;c.strokeStyle='#887e61';c.stroke();
   line(c,ps);c.strokeStyle=kind==='track'?'#a8a087':kind==='service'?'#817d74':'#5a5e62';c.lineWidth=v;c.stroke();
   if(kind==='track'||kind==='service'){
    // Twin wheel ruts with a grassy centre strip on farm tracks.
    for(const off of [-v*.26,v*.26]){
     const shifted=ps.map(([px,pz],i)=>{
      const q=ps[Math.min(i+1,ps.length-1)],o=ps[Math.max(i-1,0)];
      const dx=q[0]-o[0],dz=q[1]-o[1],l=Math.hypot(dx,dz)||1;
      return [px-dz/l*off,pz+dx/l*off];
     });
     line(c,shifted);c.lineWidth=.55;c.strokeStyle='rgba(84,72,52,.55)';c.stroke();
    }
    line(c,ps);c.lineWidth=.8;c.strokeStyle='rgba(110,124,74,.5)';c.stroke();
   }else{
    // Asphalt wear: darker wheel tracks, patched tar seams, pale edge
    // lines and a worn dashed centre line on the public road.
    for(const off of [-v*.24,v*.24]){
     const shifted=ps.map(([px,pz],i)=>{
      const q=ps[Math.min(i+1,ps.length-1)],o=ps[Math.max(i-1,0)];
      const dx=q[0]-o[0],dz=q[1]-o[1],l=Math.hypot(dx,dz)||1;
      return [px-dz/l*off,pz+dx/l*off];
     });
     line(c,shifted);c.lineWidth=1.15;c.strokeStyle='rgba(34,36,36,.30)';c.stroke();
    }
    for(const off of [-v/2+.32,v/2-.32]){
     const shifted=ps.map(([px,pz],i)=>{
      const q=ps[Math.min(i+1,ps.length-1)],o=ps[Math.max(i-1,0)];
      const dx=q[0]-o[0],dz=q[1]-o[1],l=Math.hypot(dx,dz)||1;
      return [px-dz/l*off,pz+dx/l*off];
     });
     line(c,shifted);c.lineWidth=.17;c.strokeStyle='rgba(226,220,196,.75)';c.stroke();
    }
    line(c,ps);c.lineWidth=.19;c.strokeStyle='rgba(232,226,204,.8)';c.setLineDash([3.2,4.6]);c.stroke();c.setLineDash([]);
    // Tar patches and repaired cracks along the carriageway.
    const patchRand=seeded(9917+ps.length);
    for(let i=1;i<ps.length;i++){
     const [ax,az]=ps[i-1],[bx,bz]=ps[i],l=Math.hypot(bx-ax,bz-az);
     for(let d=4;d<l;d+=7+patchRand()*11){
      const px=ax+(bx-ax)*d/l+(patchRand()-.5)*v*.5,pz=az+(bz-az)*d/l+(patchRand()-.5)*v*.5;
      c.fillStyle=patchRand()<.5?'rgba(38,40,40,.34)':'rgba(112,114,108,.30)';
      c.beginPath();c.ellipse(px,pz,.9+patchRand()*1.7,.6+patchRand(),Math.atan2(bz-az,bx-ax),0,7);c.fill();
     }
    }
   }
  }
  // Overhead reference shows a short entrance onto the north house's roadside lawn.
  line(c,[[1.5,-91.0],[25,-90.0],[36,-109],[29,-120],[4,-113]]);c.closePath();c.fillStyle='#68794c';c.fill();
  line(c,northHouseApproach);c.lineWidth=3.2;c.strokeStyle='#6e694e';c.stroke();c.lineWidth=2.5;c.strokeStyle='#888475';c.stroke();
  c.fillStyle='#a19e91';c.beginPath();c.moveTo(10.25,-19.15);c.lineTo(12.08,-19.05);c.lineTo(11.83,10);c.lineTo(10.75,20.4);c.lineTo(9.95,20.65);c.closePath();c.fill();
  c.restore();const p=c.getImageData(0,0,w,h),a=p.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,grain=(noise()-.5)*18,cloud=(Math.sin(x*.017+Math.sin(y*.011))*Math.sin(y*.013+x*.008))*7;
   a[i]+=grain+cloud;a[i+1]+=grain+cloud;a[i+2]+=grain+cloud;
  }c.putImageData(p,0,0);
 });
}
function renderedHeight(x,z){const [x0,z0,x1,z1]=data.bounds;
 const bx=T.MathUtils.clamp(x,x0,x1),bz=T.MathUtils.clamp(z,z0,z1),outside=Math.hypot(x-bx,z-bz);
 const surveyed=outside?height(bx,bz):courtloughLinkHeight(x+manowarOffset.x,z+manowarOffset.z);return surveyed-Math.min(23,outside*.061)+Math.min(1,outside*.012)*Math.sin(x*.041+z*.026)*1.9;
}
function litGround(mat,lit,grain=false){
 mat.onBeforeCompile=s=>{s.uniforms.uPubLight=lit;s.vertexShader='varying vec3 vPubPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPubPoint=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader=`varying vec3 vPubPoint;uniform float uPubLight;\n`+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 q=vPubPoint.xz-vec2(${(manowarOffset.x+12).toFixed(1)},${(manowarOffset.z-6).toFixed(1)});
   float pubA=1.-smoothstep(1.,15.,length(q*vec2(1.13,.76)));float pubB=1.-smoothstep(0.,8.,length(q+vec2(0.,-16.)));
   totalEmissiveRadiance+=vec3(.33,.18,.071)*max(pubA*.66,pubB*.51)*uPubLight*(diffuseColor.rgb*.79+.14);
 `);if(grain)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 gp=vPubPoint.xz;float g1=fract(sin(dot(floor(gp*31.),vec2(12.9898,78.233)))*43758.5);
    float g2=sin(gp.x*14.7+sin(gp.y*18.2))*sin(gp.y*13.3+gp.x*.7);
    diffuseColor.rgb*=1.+(g1-.5)*.145+g2*.042;
  `);};
 mat.customProgramCacheKey=()=>grain?'court-grain':'court-light';
}
function fieldMesh(group,quality,lit,wetness){
 const tex=makeGroundMap(quality),grain=tilingNormal(256,9137,2.4),m=new T.MeshStandardMaterial({map:tex,roughness:1,normalMap:grain,normalScale:new T.Vector2(.85,.85)}),edge=new T.MeshStandardMaterial({color:0x6e7950,roughness:1});
 grain.repeat.set(110,110);litGround(m,lit,true);
 const [x0,z0,x1,z1]=data.bounds;
 function patch(a,b,c,d,nx,nz,mat){const g=new T.PlaneGeometry(c-a,d-b,nx,nz);g.rotateX(-Math.PI/2);g.translate((a+c)*.5,0,(b+d)*.5);const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,renderedHeight(x,z));uv.setXY(i,(x-x0)/(x1-x0),1-(z-z0)/(z1-z0));}
  g.computeVertexNormals();const o=new T.Mesh(g,mat);o.receiveShadow=true;group.add(o);
 }
 for(let z=z0;z<z1;z+=64)for(let x=x0;x<x1;x+=64){const hi=Math.abs(x+32)<103&&Math.abs(z+32)<121,n=hi?quality?32:16:8;patch(x,z,Math.min(x+64,x1),Math.min(z+64,z1),n,n,m);}
 // Align the apron vertices with the last 8 m survey grid line so no sky cracks show in Fly.
 // The apron carries the ground past the survey edge so no sea plane or sky
 // shows through at the horizon. It has to reach beyond the widest bound, which
 // now runs 1080 m north to the shooting grounds.
 const outer=Math.max(835,-x0,x1,-z0,z1)+1250,wx=(x1-x0)/8,wz=(z1-z0)/8;
 for(const [a,b,c,d,nx,nz] of [[-outer,z0,x0,z1,17,wz],[x1,z0,outer,z1,17,wz],[x0,-outer,x1,z0,wx,16],[x0,z1,x1,outer,wx,16],[-outer,-outer,x0,z0,17,16],[x1,-outer,outer,z0,17,16],[-outer,z1,x0,outer,17,16],[x1,z1,outer,outer,17,16]])patch(a,b,c,d,nx,nz,edge);
 const dryEdge=edge.color.clone();let lastWetness=-1;
 return ()=>{
  if(lastWetness===wetness.value)return;
  lastWetness=wetness.value;
  const diffuse=1-lastWetness*.22,roughness=1-lastWetness*.24;
  m.color.setScalar(diffuse);edge.color.copy(dryEdge).multiplyScalar(diffuse);
  m.roughness=edge.roughness=roughness;
 };
}
// The reference frontage has a narrow block-paved strip. Use one grade-following mesh
// with a repeating handmade texture; the underlying lane and collision stay unchanged.
function pubPaving(group,lit){
 const map=canvasTex(256,256,(ctx,w,h)=>{
  const r=rand(44190);ctx.fillStyle='#59544d';ctx.fillRect(0,0,w,h);
  for(let row=0;row<8;row++)for(let col=-1;col<8;col++){
   const x=col*32+(row%2)*16,y=row*32,g=112+Math.floor(r()*24);
   ctx.fillStyle=`rgb(${g+8},${g+3},${g-3})`;ctx.fillRect(x+1,y+1,30,30);
   for(let j=0;j<19;j++){const a=x+2+r()*27,b=y+2+r()*27;ctx.fillStyle=r()<.56?'#625b5358':'#cbc4ae54';ctx.fillRect(a,b,1.5,1);}
   ctx.fillStyle='#c5b8a375';ctx.fillRect(x+2,y+1,28,1);
  }
 });map.wrapS=map.wrapT=T.RepeatWrapping;
 const m=new T.MeshStandardMaterial({map,roughness:1});litGround(m,lit);
 const g=new T.PlaneGeometry(1,1,4,80);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i)*38.8+.30,t=(z+19.1)/38.8,left=10.62-.27*t,right=11.91-.22*t,x=T.MathUtils.lerp(left,right,p.getX(i)+.50);
  p.setXYZ(i,x,renderedHeight(x,z)+.034,z);uv.setXY(i,(x-left)/1.20,z/1.2);
 }
 g.computeVertexNormals();const strip=new T.Mesh(g,m);strip.name='Pub frontage paving';strip.receiveShadow=true;group.add(strip);
}
function thatchTexture(){return canvasTex(512,256,(c,w,h)=>{
 const noise=rand(62547);c.fillStyle='#514335';c.fillRect(0,0,w,h);
 for(let i=0;i<16600;i++){const x=noise()*w,y=noise()*h,a=noise(),l=2+noise()*14;const shade=Math.round(58+62*a+12*Math.sin(y*.037));c.strokeStyle=`rgba(${shade+21},${shade+11},${shade-2},${.35+noise()*.53})`;c.lineWidth=.19+noise()*.48;c.beginPath();c.moveTo(x,y);c.lineTo(x+(noise()-.5)*3.2,y+l);c.stroke();}
 // Staggered, fine straw strokes keep the surface organic rather than tiled.
 for(let i=0;i<1400;i++){const x=noise()*w,y=noise()*h,l=8+noise()*28;c.strokeStyle=noise()<.5?'#d0b48542':'#251f1960';c.lineWidth=.35+noise()*.5;c.beginPath();c.moveTo(x,y);c.lineTo(x+(noise()-.5)*5,y+l);c.stroke();}
 for(let j=0;j<5;j++){const y=(j+.6)*h/5;c.fillStyle='#30291f38';c.fillRect(0,y,w,1.4);}
});}
function panel(group,w,h,texture,x,y,z,yaw=0){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness:.82}));m.position.set(x,y,z);m.rotation.y=yaw;group.add(m);}
export function makeManowar(scene,quality,lit,wetness={value:0}){
 const root=new T.Group();root.name='Man O\'War, Courtlough';root.position.set(manowarOffset.x,0,manowarOffset.z);scene.add(root);const updateTerrain=fieldMesh(root,quality,lit,wetness);pubPaving(root,lit);
 const house=new T.Group();house.name="Man O'War pub";house.position.set(10.41,height(10.41,-.15)-.15,-.1);house.rotation.y=Math.PI/2+.013;house.scale.x=-1;root.add(house);
 const wallGrain=tilingNormal(256,4471,1.9);wallGrain.repeat.set(4,4);
 const mat=(color,map)=>new T.MeshStandardMaterial({color,map,roughness:.94,normalMap:wallGrain,normalScale:new T.Vector2(.5,.5)});
 const wash=canvasTex(256,256,(c,w,h)=>{const r=rand(31104),p=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,g=234+(r()-.5)*15+Math.sin(x*.059+Math.sin(y*.062))*4+Math.sin(y*.127+x*.009)*5;p.data.set([g,g-1,g-4,255],i);}c.putImageData(p,0,0);});
 const shingle=mat(0x45434d),thatchBrow=mat(0x685341),roofPane=mat(0x354450);
 const mortar=mat(0xe9e3d4,wash),plaster=mat(0xece7d7,wash),black=mat(0x302f26),red=mat(0x822b21),sill=mat(0xa74838),wood=mat(0x675039),green=mat(0x2a503e),slate=mat(0x464e55),glass=new T.MeshStandardMaterial({color:0x3c3e37,emissive:0xd59740,emissiveIntensity:0,roughness:.31}),thatch=mat(0xd2bf9f,thatchTexture());
 for(const m of [mortar,plaster,black,red,sill,wood,green,slate,thatch,shingle,thatchBrow,roofPane])litGround(m,lit);
 const lamp=new T.MeshStandardMaterial({color:0xe8be7a,emissive:0xffb857,emissiveIntensity:0,roughness:.2});
 const box=new T.BoxGeometry(1,1,1),sphere=new T.IcosahedronGeometry(1,1),trunk=new T.CylinderGeometry(.58,1,1,7),canopy=new T.IcosahedronGeometry(1,1);
 {const p=canopy.attributes.position,r=rand(271),f=new Map();for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=[x,y,z].map(n=>n.toFixed(3)).join();if(!f.has(k))f.set(k,.82+r()*.26);const m=f.get(k);p.setXYZ(i,x*m,y*m,z*m);}canopy.computeVertexNormals();}
 const bins=new Map();function pack(gs){const indexed=gs.every(g=>g.index),compatible=indexed?gs:gs.map(g=>g.index?g.toNonIndexed():g),g=mergeGeometries(compatible);for(let i=0;i<gs.length;i++){if(compatible[i]!==gs[i])compatible[i].dispose();gs[i].dispose();}return g;}
 function piece(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  if(!bins.has(m))bins.set(m,[]);const q=g.clone().scale(sx,sy,sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);bins.get(m).push(q);
 }
 const B=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>piece(box,m,x,y,z,w,h,d,rx,ry,rz);
 function hip(m,left,right,eave,ridge,depth,margin,front=0){
  const a=left-margin,b=right+margin,d=depth+.32,q=Math.min(depth*.48,2.75),H=ridge,zc=front-d*.51;
  const vertices=[[a,eave,front+.23],[b,eave,front+.23],[b,eave,front-d],[a,eave,front-d],[a+q,H,zc],[b-q,H,zc]];
  const tris=[[0,1,5],[0,5,4],[1,2,5],[2,3,4],[2,4,5],[3,0,4]],geo=new T.BufferGeometry(),p=[],uv=[];
  for(const tri of tris)for(const j of tri){const v=vertices[j];p.push(...v);uv.push(((v[0]-a)/(b-a))*.99, j<4?0:.97);}
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();m.side=T.DoubleSide;
  bins.has(m)||bins.set(m,[]);bins.get(m).push(geo);B(m,(a+b)*.5,H,zc,(b-a)-q*1.96,.16,.33);
 }
 function rooflight(x,leftEave,ridge,depth,w,length){
  const front=.23,mid=- (depth+.32)*.51,slope=(ridge-leftEave)/(front-mid),tilt=Math.atan(slope),z=front-1.43,y=leftEave+(front-z)*slope;
  B(shingle,x,y+.038,z,w+.16,.052,length+.17,tilt);B(roofPane,x,y+.073,z,w,.020,length,tilt);
  B(slate,x,y+.092,z,.036,.013,length,tilt);
 }
 // The east-facing thatched section and taller slate extension follow one mapped frontage.
 B(plaster,-8.35,.74,-3.03,21.36,3.19,6.06);hip(thatch,-19.03,2.33,2.31,4.42,6.06,.21);
 B(plaster,7.70,1.46,-4.45,10.72,4.16,8.9);hip(slate,2.27,13.06,3.48,5.25,8.9,.18);B(black,7.75,-.135,.032,10.62,.85,.10);
 B(plaster,16.50,.99,-5.24,7.02,3.39,10.48);hip(slate,12.98,20.03,2.63,4.04,10.48,.19);
 // Shallow eaves and the flush rooflights shown in the frontage photos.
 B(thatchBrow,-8.35,2.32,.232,21.65,.16,.24);B(thatch,-8.36,2.39,.244,21.60,.135,.185);
 // A restrained uneven fringe, batched with the existing thatch material.
 for(const t of thatchEaveTufts()) B(thatch,t.x,2.32-t.drop*.5,t.z,t.width,t.drop,.08);
 B(black,7.69,3.48,.193,10.95,.067,.12);B(black,16.50,2.63,.193,7.40,.067,.12);
 for(const x of [5.68,9.46])rooflight(x,3.48,5.25,8.9,.82,1.04);
 for(const x of [15.14,17.12])rooflight(x,2.63,4.04,10.48,.70,.91);
 for(const [x,y,d] of [[-16.65,3.74,-2.9],[.18,3.82,-2.9],[10.25,4.53,-4.09]]){B(plaster,x,y+.15,d,.68,1.17,.76);piece(trunk,mortar,x,y+.78,d,.15,.22,.15);}
 // Mapped rear wing: the service volume is deliberately simpler than the main face.
 B(mortar,4.8,1.46,-12.95,11.6,2.94,8.4);const rear=new T.Group();rear.position.set(0,0,-8.78);house.add(rear);const a0=-1,a1=10.6,dep=8.7;for(const [zz,sgn] of [[-2.2,1],[-6.6,-1]]){const m=new T.Mesh(new T.BoxGeometry(a1-a0,.12,4.7),slate);m.position.set((a0+a1)*.5,3.55,zz);m.rotation.x=-sgn*.34;rear.add(m);}
 function window(x,y,z,w=.56,h=.91,frame=red){
  B(black,x,y,z,w+.12,h+.12,.06);B(glass,x,y,z+.05,w,h,.042);B(frame,x,y,z+.082,w+.04,.065,.06);B(frame,x,y+h*.48,z+.09,w+.075,.065,.067);B(frame,x,y-h*.48,z+.10,w+.08,.07,.085);
  for(const dx of [-w*.48,0,w*.48])B(frame,x+dx,y,z+.09,.052,h,.07);B(sill,x,y-h*.58,z+.124,w+.18,.081,.22);
 }
 for(const x of [-16.25,-12.32,-4.83,-.92,3.42])window(x,1.42,.04);
 // Illustrative flower boxes add colour to the roadside face without placing
 // objects on the narrow walking strip. Pieces share the existing material bins.
 for(const x of [-16.25,-12.32,-4.83,-.92,3.42]){
  B(wood,x,.79,.18,.78,.18,.25);
  for(const dx of [-.25,0,.25]){
   piece(sphere,green,x+dx,.93,.20,.17,.13,.14);
   piece(sphere,red,x+dx,.99,.31,.055,.055,.055);
  }
 }

 for(const x of [5.85,10.85]){window(x,1.34,.045,.62,1.04,mortar);window(x,2.82,.045,.58,.71,mortar);}
 B(wood,-8.45,1.04,.137,.91,2.02,.112);for(let i=0;i<8;i++)B(black,-8.81+i*.102,1.03,.199,.008,1.91,.018);
 for(const side of [-.54,.54])B(plaster,-8.45+side,1.10,.27,.18,2.19,.51);
 B(plaster,-8.45,2.25,.30,1.28,.18,.65);B(wood,8.05,1.075,.079,1.03,2.08,.14);B(wood,16.34,1.04,.06,1.18,2.04,.12);
 B(mortar,-8.45,.057,.37,1.19,.112,.43);B(sill,-8.71,1.10,.268,.055,.122,.045);
 // Small shutter leaves and dark plinth mark the taller section without using commercial logos.
 for(const x of [5.85,10.85])for(const d of [-.43,.43]){B(wood,x+d,1.34,.078,.145,1.10,.075);B(wood,x+d,2.82,.079,.140,.78,.074);}
 for(const x of [4.70,11.97]){B(black,x,2.15,.296,.042,.065,.46);B(black,x,2.065,.47,.038,.14,.044);piece(trunk,sill,x,1.91,.47,.179,.075,.179,Math.PI/2,0,Math.PI/2);}

 for(const [x,y] of [[-9.22,1.95],[-7.69,1.95],[7.30,2.14],[8.78,2.14]]){B(black,x,y,.17,.16,.25,.25);B(lamp,x,y,.31,.102,.143,.07);}
 piece(trunk,green,-13.95,.45,.43,.1,.86,.1);B(green,-13.98,.82,.50,.19,.095,.17);B(green,-14.08,.60,.47,.040,.43,.051,0,0,-.38);
 const sign=canvasTex(512,256,(c,w,h)=>{
  c.fillStyle='#c7bc9d';c.beginPath();c.ellipse(w/2,h/2,w*.48,h*.46,0,0,Math.PI*2);c.fill();c.strokeStyle='#564d37';c.lineWidth=8;c.stroke();
  c.fillStyle='#67452f';c.beginPath();c.moveTo(119,139);c.lineTo(178,88);c.lineTo(328,88);c.lineTo(384,139);c.closePath();c.fill();
  c.fillStyle='#eee0bd';c.fillRect(131,138,238,53);c.fillStyle='#703b2c';c.fillRect(229,153,31,38);for(const x of [153,308,340])c.fillRect(x,151,15,19);
  c.fillStyle='#313d30';c.font='bold 45px Georgia';c.textAlign='center';c.fillText("MAN O'WAR",w/2,73);c.font='25px Georgia';c.fillText('COURTLOUGH',w/2,225);
 });sign.wrapS=T.ClampToEdgeWrapping;
 // Alpha cutout keeps the original hand-drawn oval, not an image from the venue.
 panel(house,1.95,1.02,sign,-3.05,1.72,.149);const signMesh=house.children.at(-1);signMesh.scale.x=-1;signMesh.material.transparent=true;
 for(const x of [-9.35,-7.43,4.72,11.63]){piece(trunk,wood,x,.22,.45,.29,.43,.29);piece(trunk,black,x,.37,.45,.300,.058,.300);piece(sphere,green,x,.63,.44,.27,.50,.25);for(const [dx,z] of [[-.16,.62],[.02,.65],[.18,.61]])piece(sphere,red,x+dx,.49,z,.11,.10,.11);}
 const flush=(group,shadows=false)=>{for(const [m,gs] of bins){const o=new T.Mesh(pack(gs),m);o.castShadow=shadows;o.receiveShadow=true;group.add(o);}bins.clear();};flush(house,quality);
 // Courtlough House: first detached house north of the pub, on the right when facing the pub from the road.
 // Mapped footprint stays exact. Taller eaves, ridge and openings fix the squat scale against the pub and walker.
 const north=new T.Group();north.name='Courtlough House';const origin=[14.335,-101.195],angle=-Math.atan2(10.49,2.67),c=Math.cos(angle),s=Math.sin(angle),gy=height(...origin)-.11;
 north.position.set(origin[0],gy,origin[1]);north.rotation.y=angle;root.add(north);
 const [,outline]=data.buildings.find(([id])=>id===northHouseId),local=outline.slice(0,-1).map(([x,z])=>{x-=origin[0];z-=origin[1];return [c*x-s*z,s*x+c*z];});
 const h=3.42,northWall=mat(0xd8d2bd,wash),trim=mat(0xf0e9d6),paint=mat(0x3f4a42),roofTex=canvasTex(512,256,(ctx,w,h)=>{
  const noise=rand(1691);ctx.fillStyle='#606168';ctx.fillRect(0,0,w,h);
  for(let row=0;row<15;row++)for(let i=-1;i<19;i++){const l=28+Math.floor(noise()*24),x=(i+(row%2)*.5)*30,y=Math.floor(row*h/15);ctx.fillStyle=`rgb(${l+37},${l+38},${l+44})`;ctx.fillRect(x,y,29,Math.ceil(h/15));ctx.fillStyle='#353638';ctx.fillRect(x,y+15,29,1);}
 });
 const northRoof=mat(0x85878a,roofTex),northLit=new T.MeshStandardMaterial({color:0x43463d,emissive:0xd7a063,emissiveIntensity:0,roughness:.5});
 const silhouette=new T.Shape(local.map(([x,z])=>new T.Vector2(x,-z))),walls=new T.ExtrudeGeometry(silhouette,{depth:h+.4,bevelEnabled:false});walls.rotateX(-Math.PI/2);walls.translate(0,-.4,0);
 const body=new T.Mesh(walls,northWall);body.castShadow=quality;body.receiveShadow=true;north.add(body);
 // Stepped wing keeps the mapped plan visible from above. Ridge tiles and eaves trim break up the roof mass.
 hip(northRoof,-5.43,5.44,h-.02,5.62,9.23,.30);hip(northRoof,-2.28,7.76,h-.02,5.42,7.83,.30,-7.54);
 B(paint,0,h-.05,.22,11.05,.18,.20);B(trim,0,h-.22,.20,10.95,.10,.14);B(paint,0,.18,.10,10.90,.36,.16);
 for(const x of [-5.18,5.22]){B(paint,x,h*.52,.08,.10,h-.12,.10);B(trim,x,.55,.12,.22,.22,.12);}
 for(const x of [-4.96,5.04])B(paint,x,1.62,.10,.075,3.18,.075);
 for(const [x,y,z] of [[-.96,5.78,-4.76],[3.45,5.55,-11.70]]){B(northWall,x,y,z,.74,1.48,.94);B(paint,x,y+.76,z,.90,.13,1.04);B(trim,x,y+.42,z,.84,.10,1.00);piece(trunk,wood,x-.16,y+.95,z,.12,.28,.12);piece(trunk,wood,x+.16,y+.95,z,.12,.28,.12);}
 const face=(x,y,w,h)=>{B(trim,x,y,.045,w+.30,h+.30,.10);B(paint,x,y,.085,w+.16,h+.16,.10);B(northLit,x,y,.145,w,h,.04);for(const dx of [-w*.50,-w*.17,w*.17,w*.50])B(trim,x+dx,y,.178,.05,h+.08,.035);for(const dy of [-h*.49,-h*.16,h*.16,h*.49])B(trim,x,y+dy,.179,w+.05,.052,.04);B(trim,x,y-h*.60,.22,w+.34,.09,.30);B(paint,x,y+h*.62,.16,w+.30,.10,.22);};
 face(-3.47,1.78,1.42,1.28);face(3.37,1.78,1.45,1.28);
 // Panelled front door, porch canopy, step, lamp and house sign.
 B(trim,-.34,1.28,.05,1.34,2.62,.12);B(paint,-.34,1.24,.10,1.14,2.48,.12);B(green,-.34,1.20,.17,.94,2.32,.10);
 for(const y of [.62,1.18,1.74])B(paint,-.34,y,.235,.68,.42,.035);
 B(northLit,-.34,2.02,.24,.42,.34,.03);B(black,.02,1.16,.26,.045,.11,.045);piece(sphere,sill,-.34,1.02,.27,.055,.055,.055);
 B(paint,-.34,2.72,.42,1.72,.10,.86,.20);for(const x of [-1.08,.40])B(paint,x,2.28,.72,.07,.92,.07);
 B(mortar,-.35,.07,.58,1.78,.20,1.18);B(mortar,-.35,.18,.34,1.62,.14,.66);
 B(paint,-1.22,2.28,.16,.15,.28,.22);B(lamp,-1.22,2.29,.32,.11,.16,.08);
 // Garden frontage: low wall, gate posts, path slabs, beds and shrubs. All clear of the mapped approach.
 for(const x of [-4.55,-3.55,-2.55,1.75,2.75,3.75,4.75])B(mortar,x,.34,2.55,.92,.68,.28);
 for(const x of [-1.42,.78]){B(mortar,x,.52,2.55,.34,1.04,.34);B(paint,x,1.10,2.55,.46,.12,.46);piece(sphere,green,x,1.34,2.55,.28,.28,.28);}
 for(let i=0;i<5;i++)B(mortar,-.34,.035,.95+i*.42,1.08,.07,.34);
 for(const x of [-3.47,3.37]){B(wood,x,.20,.62,2.15,.40,.72);for(const dx of [-.78,-.28,.24,.76]){piece(sphere,green,x+dx,.58,.66,.34,.30,.30);piece(sphere,red,x+dx+.12,.72,.82,.10,.10,.10);}}
 for(const x of [-5.35,5.42]){piece(trunk,wood,x,.34,.72,.20,.68,.20);piece(sphere,green,x,1.05,.72,.58,.78,.58);}
 flush(north,quality);
 // Big readable label over the roof. Sprite faces the camera at any approach angle, depth tested so hills occlude it.
 const labelTex=canvasTex(1024,224,(ctx,w,h)=>{ctx.clearRect(0,0,w,h);ctx.fillStyle='rgba(24,38,34,.88)';ctx.beginPath();ctx.roundRect(18,28,w-36,h-56,52);ctx.fill();ctx.strokeStyle='#e8d9ae';ctx.lineWidth=6;ctx.stroke();ctx.fillStyle='#fff3d6';ctx.font='bold 92px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Courtlough House',w/2,h/2+4);});
 const label=new T.Sprite(new T.SpriteMaterial({map:labelTex,transparent:true,depthWrite:false}));
 label.name='Courtlough House label';label.position.set(.4,8.35,-4.6);label.scale.set(15.5,3.39,1);label.renderOrder=5;north.add(label);
 const neighbour=mat(0xaaa797),farm=mat(0x8b8a7e),roof=mat(0x50535a),wallM=stone.map(col=>mat(col));
 // Gables inferred from the longer mapped eaves, only on simple quadrilaterals.
 // No footprint, lane, frontage or collision changes; keep complex roofs as before.
 const pitchedRoofs=[],gableEnds=new Map();
 // Reuse vertex colours rather than a new texture: slightly darker render at
 // ground level, with the same full-strength finish at the wall-to-gable seam.
 neighbour.vertexColors=farm.vertexColors=true;
 function yardTint(g,base=null,top=null){
  const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const shade=base===null?1:.74+.26*T.MathUtils.clamp((p.getY(i)-base)/(top-base),0,1);
   c[i*3]=shade;c[i*3+1]=shade;c[i*3+2]=shade;
  }
  g.setAttribute('color',new T.BufferAttribute(c,3));
 }

 function addGable(gable,eaves,finish){
  const roofs=[],ends=[];
  const point=(p)=>[p.x,eaves+gable.height(p.x,p.z),p.z];
  for(const side of gable.roofs)for(let j=1;j<side.length-1;j++)roofs.push(...point(side[0]),...point(side[j+1]),...point(side[j]));
  for(let j=0;j<gable.fascia.length;j++){
   const a=gable.fascia[j],b=gable.fascia[(j+1)%gable.fascia.length],ha=gable.height(a.x,a.z),hb=gable.height(b.x,b.z);
   const p=[a.x,eaves,a.z],q=[b.x,eaves,b.z];
   if(hb>1e-5)ends.push(...p,...point(b),...q);
   if(ha>1e-5)ends.push(...p,...point(a),...point(b));
  }
  pitchedRoofs.push(...roofs);
  if(!gableEnds.has(finish))gableEnds.set(finish,[]);
  gableEnds.get(finish).push(...ends);
 }
 function addRoofBatch(position,material,name){
  if(!position.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.computeVertexNormals();if(material.vertexColors)yardTint(g);
  const o=new T.Mesh(g,material);o.name=name;o.receiveShadow=true;o.castShadow=quality;root.add(o);
 }

 for(const [id,ps,kind] of data.buildings){if(id===65473843||id===northHouseId)continue;if(kind==='ruins'){
  const rng=rand(id);for(let k=1;k<ps.length;k++){const [x0,z0]=ps[k-1],[x1,z1]=ps[k],dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),n=Math.ceil(len/1.45);for(let i=0;i<n;i++){const f=(i+.5)/n,x=x0+dx*f,z=z0+dz*f,hh=.3+rng()*.78;B(wallM[(k+i)%3],x,height(x,z)+hh*.44,z,len/n+.024,hh,.53,0,-Math.atan2(dz,dx));}}
  continue;
 }const poly=ps.slice(0,-1),x=poly.reduce((a,v)=>a+v[0],0)/poly.length,z=poly.reduce((a,v)=>a+v[1],0)/poly.length,y=height(x,z)-.72,hh=kind==='shed'||kind==='ruins'?2.5:kind==='house'?4.5:3.8;
  const shape=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)));const g=new T.ExtrudeGeometry(shape,{depth:hh,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,y,0);yardTint(g,y,y+hh);const o=new T.Mesh(g,[roof,id%3===0?farm:neighbour]);o.receiveShadow=true;o.castShadow=quality;root.add(o);
  const span=Math.min(...poly.map(([x,z],i)=>Math.hypot(poly[(i+1)%poly.length][0]-x,poly[(i+1)%poly.length][1]-z)));
  const gable=['house','shed','yes'].includes(kind)&&span>=3&&quayGable(poly,Math.min(2.4,span*(kind==='shed'?.19:.22)));
  if(gable){addGable(gable,y+hh,id%3===0?farm:neighbour);continue;}
  if(kind==='house'||kind==='shed'){const bx=poly.map(p=>p[0]),bz=poly.map(p=>p[1]),ww=Math.max(...bx)-Math.min(...bx),dd=Math.max(...bz)-Math.min(...bz),rx=(Math.max(...bx)+Math.min(...bx))*.5,rz=(Math.max(...bz)+Math.min(...bz))*.5;
   if(ww>3&&dd>3){const q=new T.Mesh(new T.ConeGeometry(1,1,4),roof);q.rotation.y=Math.PI/4;q.scale.set(ww*.73,Math.min(2,Math.min(ww,dd)*.26),dd*.73);q.position.set(rx,y+hh+.52,rz);root.add(q);}}
 }
 addRoofBatch(pitchedRoofs,roof,'Courtlough: mapped gable slopes');
 for(const [finish,ends] of gableEnds)addRoofBatch(ends,finish,'Courtlough: gable ends');
 for(const [,ps] of data.barriers)for(let j=1;j<ps.length;j++){const a=ps[j-1],b=ps[j],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=Math.ceil(l/2.1);for(let i=0;i<n;i++){const q=(i+.5)/n,x=a[0]+q*dx,z=a[1]+q*dz,yy=height(x,z);B(wallM[(i+j)%3],x,yy+.35,z,l/n+.03,.85,.46,0,-Math.atan2(dz,dx));}}
 const r=rand(714303),leaf=grass.map(c=>mat(c)),bark=mat(0x504637);function tree(x,z,size){const y=height(x,z),a=.67+r()*.36;piece(trunk,bark,x,y+size*.32,z,size*.046,size*.65,size*.046,0,0,.08);piece(canopy,leaf[Math.floor(r()*leaf.length)],x,y+size*.76,z,size*.35*a,size*.51,size*.36,0,r()*6);piece(canopy,leaf[Math.floor(r()*leaf.length)],x+size*.13,y+size*.69,z-.3,size*.29,size*.34,size*.29); if(quality)piece(canopy,leaf[Math.floor(r()*leaf.length)],x-size*.15,y+size*.70,z+.57,size*.27,size*.32,size*.28);}
 // Representative trees and hedges, not a claimed inventory. Keep the real junction open.
 for(const [x,z,s] of [[6,-26,11],[-4,-29,13],[-10,-22,10],[-13,-40,13],[24,-11,9],[25,-22,10],[29,-33,12],[-10,25,6],[-21,33,9],[-35,17,10],[21,20,7],[29,25,8],[36,27,9],[-18,64,11],[1,68,8],[-25,-49,9]])if(!manowarBlocked(x,z)&&manowarSurface(x,z)==='grass')tree(x,z,s);
 // Lane hedgerows north of the junction: leave the entrance and the roadside view into it open.
 for(const [x,z,size] of [[4,-120,9],[6,-125,9],[9,-131,10],[3,-31,9],[16,-38,8],[-1,-49,10],[13,-56,9],[-5,-64,11],[8,-69,8],[-6,-80,10],[10,-86,7.3],[-11,-99,7],[8,-114,11],[24,-91,8],[34,-94,10],[32,-116,11],[19,-118,10]])if(!manowarBlocked(x,z)&&manowarSurface(x,z)==='grass')tree(x,z,size);
 for(const [a,b] of [[[8,-91],[12,-96]],[[6,-107],[9,-114]],[[16,-94],[28,-92]],[[6,-74],[12,-66]],[[-6,-83],[-8,-72]]]){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=.55;t<len;t+=1.72){const x=a[0]+(b[0]-a[0])*t/len,z=a[1]+(b[1]-a[1])*t/len;if(manowarSurface(x,z)==='grass')piece(canopy,leaf[Math.floor(r()*leaf.length)],x,height(x,z)+.66,z,.88+r()*.33,.64+r()*.37,.98+r()*.28,0,r()*6);}}
 for(const [id,ps,kind] of data.areas){if(kind!=='farmland'&&kind!=='wood')continue;for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<7)continue;for(let t=3;t<l;t+=5.3+r()*3){const x=a[0]+dx*t/l,z=a[1]+dz*t/l;if(Math.abs(x)>241||Math.abs(z)>263||Math.hypot(x-15,z)<22||x>=18&&x<52&&z>=-8&&z<8||manowarBlocked(x,z)||manowarSurface(x,z)!=='grass')continue;const y=height(x,z);piece(canopy,leaf[(i+id)%leaf.length],x,y+.72,z,2.8+r(),.65+r()*.7,1.5+r()*.85,0,-Math.atan2(dz,dx));if(r()<.09)tree(x,z,5+r()*5.3);}}}
 for(const [m,gs] of bins){const o=new T.Mesh(pack(gs),m);o.receiveShadow=true;root.add(o);}
 return {root,update(){updateTerrain();glass.emissiveIntensity=lit.value*.47;lamp.emissiveIntensity=lit.value*1.1;northLit.emissiveIntensity=lit.value*.23;}};
}
