import * as T from 'three';
import { WATER } from './geography.js';
import { nightLayout,bakeNightField,nightFieldBounds } from './night-layout.js';

export const harbourGlowUniform={value:.72};
export function makeNightFeatures(data,grid,deck,lit){
 const lights=nightLayout(data,grid,deck),b=nightFieldBounds;
 const samples=bakeNightField(lights,(x,z)=>deck(x,z)!==null||grid.sample(x,z,1)>.6&&grid.terrain(x,z)>WATER+.03);
 const map=new T.DataTexture(samples,b.width,b.height,T.RedFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
 const bounds=new T.Vector4(b.x0,b.z0,1/(b.x1-b.x0),1/(b.z1-b.z0));
 return {lights,lit,glow:harbourGlowUniform,addFloor(mat){
  const parent=mat.onBeforeCompile;
  mat.onBeforeCompile=s=>{
   parent.call(mat,s);Object.assign(s.uniforms,{uLocalLights:lit,uNightMap:{value:map},uNightBounds:{value:bounds}});
   s.vertexShader='varying vec2 vLitXZ;\n'+s.vertexShader.replace('#include <displacementmap_vertex>','#include <displacementmap_vertex>\nvLitXZ=(modelMatrix*vec4(transformed,1.)).xz;');
   s.fragmentShader=`varying vec2 vLitXZ;uniform float uLocalLights;uniform sampler2D uNightMap;uniform vec4 uNightBounds;\n`+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(uLocalLights>.002){
     vec2 lUv=(vLitXZ-uNightBounds.xy)*uNightBounds.zw;
     float pool=texture2D(uNightMap,lUv).r*uLocalLights;
     totalEmissiveRadiance+=vec3(.28,.153,.058)*pool*(.28+diffuseColor.rgb*.93);
    }
   `);
  };
 }};
}
function lightLens(lit){
 const lens=new T.MeshStandardMaterial({color:0x9f9c88,roughness:.58,emissive:0xffbd76});
 lens.onBeforeCompile=s=>{s.uniforms.uFixtureLight=lit;s.fragmentShader='uniform float uFixtureLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uFixtureLight*1.7;');};
 return lens;
}
export function fixtureMeshes(group,{lights,lit},metal,accent,haloRoot=group){
 const tube=new T.CylinderGeometry(.67,1,1,7),box=new T.BoxGeometry(1,1,1),lens=lightLens(lit);
 const make=(shape,mat,x,y,z,sx,sy,sz,yaw=0)=>{const m=new T.Mesh(shape,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=yaw;m.receiveShadow=true;group.add(m);return m;};
 if(accent){
  const {x,y,z,a}=accent;
  const body=make(box,metal,x,y+.18,z,.27,.19,.24,a);body.rotateX(-.64);
  const top=make(box,lens,x,y+.258,z,.211,.052,.17,a);top.rotateX(-.64);
 }
 const haloAt=[];
 for(const f of lights){
  const {x,y,z,lightX,lightZ,kind}=f;
  if(kind==='marker'){
   make(tube,metal,x,y+.36,z,.13,.71,.13);make(tube,lens,x,y+.65,z,.14,.118,.14);make(tube,metal,x,y+.73,z,.145,.08,.145);haloAt.push([x,y+.65,z,.62]);continue;
  }
  const a=Math.atan2(lightX-x,lightZ-z),dx=Math.sin(a),dz=Math.cos(a),h=x>-40?3.2:4.67;
  make(tube,metal,x,y+.17,z,.143,.35,.143);make(tube,metal,x,y+h*.50,z,.071,h,.071);
  make(box,metal,x+dx*.42,y+h-.06,z+dz*.42,.065,.079,.91,a);
  make(box,metal,x+dx*.91,y+h-.058,z+dz*.91,.310,.145,.51,a);
  make(box,lens,x+dx*.91,y+h-.142,z+dz*.91,.270,.066,.44,a);haloAt.push([x+dx*.91,y+h-.16,z+dz*.91,1]);
 }
 // One additive instanced-billboard draw gives every lit fixture a soft
 // halo, the cheap stand-in for emissive bloom. Billboards rather than
 // gl_Points, whose maximum size is 1px on some drivers. No composer, no
 // extra lights, and the same lit uniform drives it so daylight is clean.
 if(haloAt.length){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{uLit:lit,uGlow:harbourGlowUniform},
   vertexShader:`uniform float uLit,uGlow;varying vec2 vUv;varying float vFade;
    void main(){vUv=uv;vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    float dist=max(-center.z,.1);
    vFade=uLit*mix(.86,1.12,uGlow)*(1.-smoothstep(55.,150.,dist));
    center.xy+=position.xy*length(instanceMatrix[0].xyz);
    gl_Position=projectionMatrix*center;}`,
   fragmentShader:`varying vec2 vUv;varying float vFade;
    void main(){float d=length(vUv-.5)*2.;
    float halo=pow(max(1.-d,0.),2.4);
    gl_FragColor=vec4(vec3(1.,.66,.34)*halo*vFade*.85,halo*vFade*.85);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
  const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,haloAt.length);
  const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),sc=new T.Vector3();
  haloAt.forEach(([x,y,z,k],i)=>{const size=2.3*k;m.compose(v.set(x,y,z),q,sc.set(size,size,1));halos.setMatrixAt(i,m);});
  halos.instanceMatrix.needsUpdate=true;halos.frustumCulled=false;halos.renderOrder=6;haloRoot.add(halos);
 }
}
// A small fictional wash over the Martello doorway, separate from the stone colour.
export function towerAccent(stone,lit,x,base,z,angle,radius){
 const cx=x+radius*.87*Math.sin(angle),cz=z+radius*.87*Math.cos(angle);
 stone.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uTowerLight:lit,uTowerAnchor:{value:new T.Vector3(cx,base+2.6,cz)}});
  s.vertexShader='varying vec3 vTowerWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTowerWorld=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='varying vec3 vTowerWorld;uniform vec3 uTowerAnchor;uniform float uTowerLight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec3 p=(vTowerWorld-uTowerAnchor)*vec3(.47,.32,.47);float wash=1.-smoothstep(.0,1.,dot(p,p));
   totalEmissiveRadiance+=vec3(.14,.077,.034)*wash*uTowerLight*(.48+.53*diffuseColor.rgb);
  `);
 };
}
