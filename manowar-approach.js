import * as T from 'three';
import {manowarData,manowarHeight,manowarBlocked,manowarSurface,roadWidth} from './manowar-layout.js';

// Only the east lane, clear of the junction marker, pub frontage and north house.
const link=manowarData.paths.find(([id])=>id===362390053);
const centre=link[1].slice().reverse();
export function approachCrossSection(x){
 const j=centre.findIndex(([a])=>a>=x);
 if(j<=0||x<22||x>92)return null;
 const [a,b]=[centre[j-1],centre[j]],s=(x-a[0])/(b[0]-a[0]),dzdx=(b[1]-a[1])/(b[0]-a[0]);
 const w=roadWidth(link[2])*.5/Math.hypot(1,dzdx);
 return {centre:a[1]+(b[1]-a[1])*s,halfWidth:w};
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function roadTexture(){
 const w=128,h=256,texture=new Uint8Array(w*h*4);
 let n=8901772;const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,u=x/(w-1)*2-1,ax=Math.abs(u),long=y/h*Math.PI*2;
  const ragged=ax+(rand()-.5)*.038,mix=clamp((ragged-.70)/.25,0,1),fade=clamp((1-ragged)/.066,0,1);
  const tyre=Math.exp(-Math.pow((ax-.38)*6.5,2)),cloud=3*Math.sin(long*2+x*.041)+2*Math.sin(long*5-x*.048),stone=(rand()-.5)*(18+11*mix),chips=rand()>.987?19:0;
  const shade=cloud+stone+chips+3*tyre;
  texture.set([clamp(105+22*mix+shade,0,255),clamp(107+16*mix+shade,0,255),clamp(106+10*mix+shade,0,255),Math.round(237*fade)],i);
 }
 const map=new T.DataTexture(texture,w,h);map.colorSpace=T.SRGBColorSpace;map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;return map;
}
function roughVerge(root){
 // Short uneven grass is purely decorative and stays beyond the paved edge.
 const pos=[],col=[],palette=[0x77764c,0x636339,0x807955,0x4d522f].map(c=>new T.Color(c));
 let seed=287631;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const side of [-1,1])for(let x=24+r();x<85;x+=.53+r()*.83){
  const cs=approachCrossSection(x),z=cs.centre+side*(cs.halfWidth+.27+r()*.87);
  if(manowarBlocked(x,z)||manowarSurface(x,z)!=='grass'||r()<.19)continue;
  const y=manowarHeight(x,z)-.027;
  for(let b=0;b<4;b++){
   const a=r()*Math.PI,dx=Math.cos(a)*(.020+r()*.021),dz=Math.sin(a)*(.020+r()*.021),l=.06+r()*.19;
   const px=x+(r()-.5)*.24,pz=z+(r()-.5)*.24,c=palette[Math.floor(r()*4)];
   pos.push(px-dx,y,pz-dz,px+dx,y,pz+dz,px+dx*.9,y+l,pz+dz*1.4);
   col.push(c.r*.72,c.g*.72,c.b*.72,c.r*.84,c.g*.84,c.b*.84,c.r,c.g,c.b);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='Old Coach Road rough verge';mesh.receiveShadow=true;root.add(mesh);
}
export function makeManowarApproach(root,lit){
 const p=[],uv=[],colors=[],indices=[],cols=2;
 for(const side of [-1,1])for(let x=22;x<=92;x+=2){
  const {centre:z,halfWidth:w}=approachCrossSection(x),a=clamp(Math.min((x-22)/5,(92-x)/9),0,1);
  for(let i=0;i<=cols;i++){
   const u=i/cols,j=z+side*w*(.74+u*.32);
   p.push(x,manowarHeight(x,j)+.055,j);uv.push(.5+side*(.74+u*.32)*.47,(x-22)*.16);colors.push(1,1,1,a*(i===0?0:1));
   if(x>22&&i>0){const t=p.length/3-1,k=cols+1;indices.push(...(side===1?[t-k-1,t,t-1,t-k-1,t-k,t]:[t-k-1,t-1,t,t-k-1,t,t-k]));}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(indices);g.computeVertexNormals();
 const m=new T.MeshLambertMaterial({map:roadTexture(),vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 m.onBeforeCompile=s=>{
  s.uniforms.uPubLight=lit;
  s.vertexShader='varying float vApproachX;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvApproachX=position.x;');
  s.fragmentShader='varying float vApproachX; uniform float uPubLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.029,.016,.006)*uPubLight*(1.-smoothstep(23.,37.,vApproachX));');
 };
 m.customProgramCacheKey=()=> 'courtlough-approach';
 const mesh=new T.Mesh(g,m);mesh.name='Old Coach Road east approach';mesh.receiveShadow=true;root.add(mesh);roughVerge(root);return mesh;
}
