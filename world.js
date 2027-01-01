import {buildPercyBench,percyBenchId,percyBenchYaw,percyMemorialClearance,percyPlaqueMesh} from './percy-bench.js';
import {buildSeaPole} from './sea-pole.js';
import {makeCoastalWayfinding} from './coastal-wayfinding.js';
import {coastGuardId,coastGuardFrontage} from './coastguard-frontage.js';
import {lifeboatStationId,lifeboatStationSite,buildLifeboatStation} from './lifeboat-station.js';
import {strandStationId,strandStationSite} from './strand-station.js';
import {rainFinish} from './visual-weather.ts';
import {fastRock,detailedRock} from './coastal-rock-meshes.js';
import {fastShrub,detailedShrub} from './coastal-shrub-meshes.js';
import {springersEdgeRuns,springersFaceRows,springersFaceTint} from './springers-landing-detail.js';
import {captainsConcreteTint,captainsPourRows,captainsRenderedDeckHeight,captainsWidthSamples} from './captains-approach-detail.js';
import {headlandWallMaterial,wallSheetUV} from './headland-wall-finish.js';
import {buildStrand} from './strand-scene.js';
import {strandDistance,strandRoads,strandFootway} from './strand-layout.js';
import {skateTrack} from './skate-tricks.ts';
import * as T from 'three';
import islandHeight from './islands-dem.json';
import cover from './red-island-cover.json';
import {pathGround,pathWidth} from './mobility.js';
import {roadJunctions} from './road-junctions.js';
import {harbourFrontage,quayGable} from './harbour-roofs.js';
import {makeFacadeDetail,roadDistanceIndex} from './building-facade.js';
import {roofPitch,slateTexture} from './roof-detail.js';
import {roughcastTexture,brickTexture} from './wall-textures.js';
import {makeRoofSurface} from './roof-parkour.js';
import {BENCH_SPOTS} from './coast-life.js';
import {windowGlow} from './light-cycle.js';
import {fixtureMeshes,towerAccent} from './night-features.js';
import {makeHeadlandDetails} from './red-island-headland.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOUNDS, WATER, clamp, smooth, pointInPolygon, segmentDistance, fenceSpan, playgroundEdges, renderedGround } from './geography.js';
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
 const fill=new T.HemisphereLight(0xd7e2ed,0x999486,1.95);
 const sun=new T.DirectionalLight(0xffe7cb,2.27);sun.castShadow=true;
 const near=quality?42:32;Object.assign(sun.shadow.camera,{left:-near,right:near,top:near,bottom:-near,near:10,far:280});
 const size=quality?1536:1024;sun.shadow.mapSize.set(size,size);sun.shadow.normalBias=.12;sun.shadow.bias=-.00016;sun.shadow.intensity=.78;sun.shadow.radius=quality?3.2:2.2;
 scene.add(fill,sun,sun.target);return {sun,fill};
}
function groundMask(data,quality) {
 const sz=quality?1536:1024,c=document.createElement('canvas');c.width=c.height=sz;const k=c.getContext('2d');
 k.fillStyle='#000';k.fillRect(0,0,sz,sz);
 const {x0,x1,z0,z1}=BOUNDS;
 k.setTransform(sz/(x1-x0),0,0,sz/(z1-z0),-x0*sz/(x1-x0),-z0*sz/(z1-z0));
 k.lineCap='round';k.lineJoin='round';
 function trace(ps){k.beginPath();ps.forEach(([x,z],i)=>i?k.lineTo(x,z):k.moveTo(x,z));}
 const marks={trail:'#e00000',asphalt:'#00e000',concrete:'#0000e0',playground:'#9000d0'};
 k.save();k.beginPath();k.rect(BOUNDS.x0,316,BOUNDS.x1-BOUNDS.x0,190);k.clip();
 for(const [id,ps] of strandRoads(data)){trace(ps);k.lineWidth=id===23404933||id===515236645?13.2:24;k.strokeStyle='#000099';k.stroke();}
 k.restore();
 for(const [,ps,type] of data.areas){ if(!['parking','pedestrian','playground','breakwater'].includes(type))continue;
  trace(ps);k.fillStyle=marks[type==='parking'?'asphalt':type==='playground'?'playground':'concrete'];k.fill(); }
 // The town streets are already paved, so a mapped trail crossing them would
 // paint a red earth strip down the middle of the carriageway.
 const townRoads=strandRoads(data);
 const inTown=(x,z)=>z>316&&z<506&&x<-209&&x>-303&&strandDistance(x,z,townRoads)<11;
 for(const [id,ps,kind,surface] of data.paths){
  // An untagged footway is still a paved footway. Left to pathGround it fell
  // through to gravel and painted a red earth strip along the town pavement.
  const paved=(kind==='footway'||kind==='pedestrian')&&!surface;
  const name=id===strandFootway||paved?'concrete':pathGround(kind,surface);if(name==='grass')continue;
  const line=name==='gravel'?ps.filter(([x,z])=>!inTown(x,z)):ps;
  if(line.length<2)continue;
  trace(line);k.lineWidth=id===strandFootway?3.0:pathWidth(kind);k.strokeStyle=marks[name]||marks.trail;k.stroke();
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
// Share the original indexed grid's normals across tile edges. Whole off-screen
// tiles can be skipped without lowering the resolution of the land in view.
function terrainTiles(group,grid,material,columns,rows,tile){
 for(let z0=0;z0<rows;z0+=tile)for(let x0=0;x0<columns;x0+=tile){
  const h=Math.min(tile,rows-z0),w=Math.min(tile,columns-x0);
  let dry=false;
  for(let z=0;z<=h&&!dry;z++)for(let x=0;x<=w;x++)if(grid.attributes.position.getY((z+z0)*(columns+1)+x+x0)>WATER){dry=true;break;}
  if(!dry)continue; // Opaque water completely covers tiles that never breach sea level.
  const g=new T.BufferGeometry();
  for(const [name,src] of Object.entries(grid.attributes)){
   const n=src.itemSize,out=new Float32Array((w+1)*(h+1)*n);
   for(let z=0;z<=h;z++){
    const start=((z+z0)*(columns+1)+x0)*n;
    out.set(src.array.subarray(start,start+(w+1)*n),z*(w+1)*n);
   }
   g.setAttribute(name,new T.BufferAttribute(out,n));
  }
  const indices=new Uint16Array(w*h*6);let i=0;
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
   const a=z*(w+1)+x,b=a+w+1;
   indices[i++]=a;indices[i++]=b;indices[i++]=a+1;
   indices[i++]=b;indices[i++]=b+1;indices[i++]=a+1;
  }
  g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingSphere();mesh(group,g,material,0,0,0,false);
 }
}
function terrain(group,grid,maps,data,quality,wetness,nightFeatures,cloud){
 const {x0,x1,z0,z1,width,height}=BOUNDS;
 const stagger=quality?1:2,columns=(width-1)/stagger,rows=(height-1)/stagger;const geo=new T.PlaneGeometry(x1-x0,z1-z0,columns,rows);geo.rotateX(-Math.PI/2);geo.translate((x0+x1)/2,0,(z0+z1)/2);
 const p=geo.attributes.position, attr=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,grid.terrain(x,z));attr[i]=grid.sample(x,z,1);}
 geo.setAttribute('coastDistance',new T.BufferAttribute(attr,1));geo.computeVertexNormals();
 const mat=standard(0xf4f2eb),mask=groundMask(data,quality),coverTex=coverMask(quality);
 const grainGLSL=quality?'groundNoise(p*1.65)*.52+groundNoise(p*6.1+17.)*.31+groundNoise(p*17.3+43.)*.17':'groundNoise(p*1.65)*.65+groundNoise(p*6.1+17.)*.35';
 const heightGLSL=quality?'groundNoise(p*2.7+4.)*.62+groundNoise(p*8.9+21.)*.38':'groundNoise(p*2.7+4.)';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uGrass:{value:maps[0]},uRock:{value:maps[1]},uGravel:{value:maps[2]},uPath:{value:mask},uCover:{value:coverTex},uConcrete:{value:maps[3]},uWetness:wetness,uCloudShade:cloud.shade,uCloudMode:cloud.full,uCloudTime:cloud.time});
  s.vertexShader=`attribute float coastDistance;varying vec3 vGround;varying vec3 vGroundNormal;varying float vShore;
  varying float vCloudShadow;uniform float uCloudShade;uniform float uCloudMode;uniform float uCloudTime;\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vGround=position;vGroundNormal=normal;vShore=coastDistance;vCloudShadow=0.;
   // Broad, soft shadows can interpolate over the existing terrain vertices.
   if(uCloudShade>.001){
    vec2 drift=vGround.xz*vec2(.011,.018)+vec2(-.014,.006)*uCloudTime;
    float coverShape=sin(drift.x)*cos(drift.y);
    if(uCloudMode>.5)coverShape=coverShape*.73+sin(drift.x*1.9+drift.y*.49+.8)*cos(drift.y*1.23)*.27;
    vCloudShadow=smoothstep(-.2,.70,coverShape)*uCloudShade;
   }`);
  s.fragmentShader=`uniform sampler2D uGrass;uniform sampler2D uRock;uniform sampler2D uGravel;uniform sampler2D uPath;uniform sampler2D uCover;uniform sampler2D uConcrete;varying vec3 vGround;varying vec3 vGroundNormal;varying float vShore;uniform float uWetness;varying float vCloudShadow;
  float gRock=0.,gHard=0.,gWetSand=0.,gSlope=0.,gGrain=.5,gHeight=0.;
  float groundHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float groundNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(groundHash(i),groundHash(i+vec2(1,0)),f.x),mix(groundHash(i+vec2(0,1)),groundHash(i+vec2(1,1)),f.x),f.y);}
  vec3 perturbGround(vec3 surfNormal,vec3 surfPos,float height){
   vec3 vSigmaX=dFdx(surfPos),vSigmaY=dFdy(surfPos);
   float dHx=dFdx(height),dHy=dFdy(height);
   vec3 R1=cross(vSigmaY,surfNormal),R2=cross(surfNormal,vSigmaX);
   float fDet=dot(vSigmaX,R1);
   vec3 grad=sign(fDet)*(dHx*R1+dHy*R2);
   return normalize(abs(fDet)*surfNormal-grad);
  }\n`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec2 p=vGround.xz; vec3 lawnA=texture2D(uGrass,p*.31).rgb;vec3 lawnB=texture2D(uGrass,mat2(.8,.6,-.6,.8)*p*.087+vec2(.32,.17)).rgb;
  vec3 lawn=(lawnA*.72+lawnB*.28)*vec3(.67,.93,.60);
  float bands=sin(p.x*.09+sin(p.y*.082)*2.)*sin(p.y*.055-p.x*.033)*.5+.5;
  float vein=sin(p.x*.46+p.y*.12)*sin(p.y*.31-p.x*.32)*.5+.5;
  lawn*=mix(.79,1.2,bands*.74+vein*.26);
  // Dry summer patches, damp hollows and faint clover tones. Reuse the
  // sampled grass layers so distant meadow does not sparkle as white squares.
  float dry=smoothstep(.62,.92,sin(p.x*.021+sin(p.y*.017)*2.4)*sin(p.y*.019-p.x*.013)*.5+.5);
  lawn=mix(lawn,lawn*vec3(1.28,1.12,.62),dry*.55);
  float damp=smoothstep(.68,.95,sin(p.x*.033-p.y*.021+1.7)*sin(p.y*.027+p.x*.011)*.5+.5);
  lawn=mix(lawn,lawn*vec3(.62,.86,.58),damp*.5);
  float clover=smoothstep(.022,.16,dot(lawnB-lawnA,vec3(.23,.57,.20)))*(.50+.50*bands);
  lawn*=mix(vec3(1.),vec3(.90,1.15,.92),clover*.68);
  float blade=sin(p.x*23.7+sin(p.y*19.1)*3.)*sin(p.y*21.3-p.x*4.1);
  lawn*=1.+blade*.045;
  vec3 stone=texture2D(uRock,vec2(p.x+vGround.y*.31,p.y+vGround.y*.62)*.43).rgb*vec3(.88,.9,.87);
  vec3 sand=texture2D(uGravel,p*.62).rgb*vec3(1.27,1.14,.87);
  vec2 mUv=(p-vec2(${BOUNDS.x0.toFixed(1)},${BOUNDS.z0.toFixed(1)}))/vec2(${(BOUNDS.x1-BOUNDS.x0).toFixed(1)},${(BOUNDS.z1-BOUNDS.z0).toFixed(1)});
  vec3 landCover=texture2D(uCover,mUv).rgb;
  float rock=smoothstep(.22,.66,landCover.r), beach=smoothstep(.34,.75,landCover.g);
  float crag=rock*smoothstep(-2.,3.5,vShore);
  float seam=sin(p.x*.95-p.y*.38+sin(p.y*.125)*.8+vGround.y*2.7);
  float layers=smoothstep(.55,.99,seam);
  stone*=mix(.68,1.19,layers*.62+bands*.38);
  // A few stable fins in mapped exposed rock. Procedural chipped bands use only the shader, never the terrain mesh.
  float outcrop=0.,chip=0.;
  if(crag>.45 && abs(vGroundNormal.y)<.91 && length(vViewPosition)<120.){
   vec2 field=p*.070;float pick=groundHash(floor(field));
   outcrop=smoothstep(.52,.82,pick)*(1.-smoothstep(.19,.46,length(fract(field)-.5)))*crag;
   float breakup=groundNoise(p*2.53+vGround.y*.28);
   float stratum=fract(vGround.y*1.55+p.x*.083-p.y*.11+(breakup-.5)*.19);
   chip=smoothstep(.68,.78,stratum)*(1.-smoothstep(.86,.94,stratum));
   stone*=1.+outcrop*(chip*.23-smoothstep(.54,.67,stratum)*(1.-smoothstep(.74,.83,stratum))*.25);
  }
  float tideDamp=mix(.45,1.,smoothstep(-.7,4.8,vShore));stone*=tideDamp;sand*=mix(.53,1.,smoothstep(-2.,5.5,vShore));
  float edge=1.-smoothstep(1.+vein*2.,5.+bands*2.8,vShore);
  vec3 paths=texture2D(uPath,mUv).rgb;
  vec3 soil=texture2D(uGravel,p*.75).rgb*vec3(1.09,1.03,.88);
  vec3 asphalt=texture2D(uGravel,p*1.17).rgb*vec3(.63,.68,.68);
  vec3 concrete=texture2D(uConcrete,p*.49).rgb*vec3(.70,.64,.53);
  float urban=smoothstep(308.,319.,p.y)*(1.-smoothstep(-201.,-188.,p.x));
  float grey=dot(asphalt,vec3(.24,.56,.2));asphalt=mix(asphalt,grey*vec3(.61,.73,.82),urban);
  float paving=dot(concrete,vec3(.25,.55,.2));concrete=mix(concrete,paving*vec3(.75,.80,.83),urban);
  float weather=clamp(.83+vein*.24,0.,1.);
  vec3 base=mix(lawn,mix(sand,stone,.4),edge);
  base=mix(base,sand,beach*.96);base=mix(base,stone,clamp(rock*.94+crag*.06,0.,1.));
  base=mix(base,asphalt,smoothstep(.18,.72,landCover.b)*.85);
  // Worn verge inside the mapped trail mask: dry grass over a little soil.
  // Sealed paths and the playground keep their existing edges.
  float trailVerge=smoothstep(.035,.23,paths.r)*(1.-smoothstep(.33,.69,paths.r));
  trailVerge*=(1.-smoothstep(.06,.27,max(paths.g,paths.b)))*(1.-max(rock,beach));
  base=mix(base,mix(lawn*vec3(.92,.83,.68),soil,.25),trailVerge*(.38+.20*bands));
  base=mix(base,soil,smoothstep(.09,.79,paths.r)*weather);
  base=mix(base,asphalt,smoothstep(.085,.66,paths.g)*weather);
  base=mix(base,concrete,smoothstep(.085,.66,paths.b)*weather*(1.-urban*smoothstep(.2,.7,paths.g)));
  float play=smoothstep(.29,.50,paths.r)*smoothstep(.54,.74,paths.b);
  vec3 safety=texture2D(uGravel,p*.95).rgb*vec3(.55,.78,.72);
  // Road wear: tar patching and pale aggregate bloom on asphalt, darker
  // damp edges where soil tracks meet grass.
  float hardMask=max(smoothstep(.085,.66,paths.g),smoothstep(.18,.72,landCover.b));
  float tarPatch=smoothstep(.72,.94,sin(p.x*.53+sin(p.y*.41)*2.)*sin(p.y*.47-p.x*.19)*.5+.5);
  base=mix(base,base*vec3(.72,.74,.76),tarPatch*hardMask*.55);
  float bloom=smoothstep(.78,.97,sin(p.x*1.31-p.y*.83)*sin(p.y*1.13+p.x*.37)*.5+.5);
  base=mix(base,base*vec3(1.22,1.2,1.14),bloom*hardMask*.4);
  // Rain puddle sheen pooled on hard surfaces, sky-bright in wet weather.
  float pool=smoothstep(.66,.92,sin(p.x*.19+sin(p.y*.23)*2.2)*sin(p.y*.17-p.x*.09+2.)*.5+.5);
  float puddle=pool*hardMask*uWetness;
  base=mix(base,vec3(.62,.70,.74),puddle*.65);
  float grain=${grainGLSL};
  float crevice=groundNoise(p*.43+9.);
  gGrain=grain;gRock=clamp(rock+crag,0.,1.);gHard=max(hardMask,play);
  gWetSand=beach*(1.-smoothstep(1.5,7.,vShore));
  gSlope=smoothstep(.94,.58,abs(normalize(vGroundNormal).y));
  gHeight=(${heightGLSL})*mix(.25,1.,max(gRock,gHard))
   +sin(p.x*.95-p.y*.38+vGround.y*2.7)*.16*gRock+outcrop*chip*.26;
  base*=.86+.28*grain;
  // Slope, crevice and shore contact occlusion ground the terrain where
  // the single directional shadow map cannot resolve small relief.
  base*=1.-gSlope*.22-(1.-crevice)*gRock*.17-edge*.09;
  diffuseColor.rgb*=mix(base,safety,play)*(1.-uWetness*.19)*(1.-vCloudShadow);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  float poolR=smoothstep(.66,.92,sin(vGround.x*.19+sin(vGround.z*.23)*2.2)*sin(vGround.z*.17-vGround.x*.09+2.)*.5+.5);
  roughnessFactor=.97+(gGrain-.5)*.07;
  roughnessFactor=mix(roughnessFactor,.76,gRock);
  roughnessFactor=mix(roughnessFactor,.84,gHard);
  roughnessFactor=mix(roughnessFactor,.36,gWetSand);
  roughnessFactor=max(.30,roughnessFactor-uWetness*(.16+.24*gHard+.10*gRock));
  roughnessFactor=mix(roughnessFactor,.07,poolR*uWetness*.88);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  float grooveFade=1.-smoothstep(34.,96.,length(vViewPosition));
  normal=perturbGround(normal,-vViewPosition,gHeight*mix(.018,.070,max(gRock,gHard))*grooveFade);
  `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);
  totalEmissiveRadiance+=vec3(.42,.52,.56)*rim*(gWetSand*.085+gRock*.040+gHard*uWetness*.11);
  `);
 };
 nightFeatures.addFloor(mat);terrainTiles(group,geo,mat,columns,rows,32/stagger);geo.dispose();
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
  for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a)&&!(a==='color'&&n.material.vertexColors))g.deleteAttribute(a);
  if(n.userData.windowLevel!==undefined){
   const cells=new Uint8Array(g.attributes.position.count);cells.fill(Math.round(n.userData.windowLevel*255));
   g.setAttribute('windowLevel',new T.BufferAttribute(cells,1,true));
  }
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
// Original stonework texture: staggered ashlar, subtle course joints and rain-darkened runs.
// One small atlas wraps the tower at both quality levels; never a photo or a Web request.
function martelloMasonry(quality){
 const canvas=document.createElement('canvas');canvas.width=quality?1024:512;canvas.height=quality?256:128;
 const ctx=canvas.getContext('2d'),sx=canvas.width,sy=canvas.height,cols=38,rows=18,r=seeded(190483);
 const tiles=Array.from({length:rows},()=>Array.from({length:cols},()=>r()));
 const stains=Array.from({length:13},()=>[r(),.007+r()*.030,.10+r()*.65,.09+r()*.21]);
 const out=ctx.createImageData(sx,sy),p=out.data;
 for(let y=0;y<sy;y++)for(let x=0;x<sx;x++){
  const u=x/sx,v=y/sy,row=Math.floor(v*rows),course=(u*cols+(row%2)*.5+Math.sin(row*2.7)*.11+cols)%cols;
  const cell=Math.floor(course),jH=v*rows-row,jV=course-cell;
  let rain=0;for(const [at,w,depth,amt] of stains){
   const dx=Math.abs(u-at),dist=Math.min(dx,1-dx);if(dist<w&&v<depth)rain+=(1-dist/w)**1.5*(1-v/depth)*amt;
  }
  const mortar=jH<.089||jV<.062,grain=(r()-.50)*15+Math.sin(x*.41+y*.87)*3;
  const stone=126+(tiles[row][cell]-.5)*37+grain-(mortar?29:0)+(jH>.09&&jH<.18?8:0)-rain*90;
  const tint=(tiles[row][cell]-.46)*11,i=(y*sx+x)*4;
  p[i]=stone+tint+2;p[i+1]=stone+3;p[i+2]=stone-tint*.50+1;p[i+3]=255;
 }
 ctx.putImageData(out,0,0);const t=texture(canvas);t.anisotropy=quality?4:2;return t;
}
function windowMaterial(gain){
 const mat=standard(0xffffff,null,{roughness:.62});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uWindowGain:gain,uFrame:{value:rgb(0xc1b39b)},uGlass:{value:rgb(0x36474b)},uWarm:{value:rgb(0xffbc72)}});
  s.vertexShader='attribute float windowLevel;varying float vWindowLevel;varying vec2 vWindowUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWindowUv=uv;vWindowLevel=windowLevel;');
  s.fragmentShader=`varying float vWindowLevel;varying vec2 vWindowUv;uniform float uWindowGain;uniform vec3 uFrame,uGlass,uWarm;
  float windowMask(vec2 uv){
   vec2 edge=min(uv,1.-uv),aa=clamp(fwidth(uv)*.50,vec2(.002),vec2(.11));
   vec2 inner=smoothstep(vec2(.094,.105)-aa,vec2(.094,.105)+aa,edge);
   float mullion=smoothstep(.018-aa.x,.018+aa.x,abs(uv.x-.50));
   float rail=smoothstep(.016-aa.y,.016+aa.y,abs(uv.y-.47));
   return inner.x*inner.y*mullion*rail;
  }
  `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float glassMask=windowMask(vWindowUv);
   diffuseColor.rgb*=mix(uFrame*(.76+.24*smoothstep(.0,.22,vWindowUv.y)),uGlass*(.80+.29*vWindowUv.y),glassMask);
  `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=uWarm*(uWindowGain*vWindowLevel)*glassMask*(.86+.32*vWindowUv.y);
  `);
 };
 return mat;
}
function buildings(group,grid,data,maps,quality,windowGain,nightFeatures,wetness){
 const walls=standard(0xc1b9a6,maps[5],{side:T.DoubleSide}), topStone=standard(0xb5af9d,maps[5]);
 const towerTrim=standard(0x757771);
 const headlandWall=headlandWallMaterial(nightFeatures.lit,quality);
 // Roughcast and brick replace the borrowed concrete tile, so a wall has a
 // readable surface at walking distance instead of one flat colour.
 const rough=roughcastTexture(quality),brick=brickTexture(quality);
 const plaster=[0xe0d0b1,0xd5d2c6,0xbcada5,0xb3bdb5,0xcac2a5,0xd9d4c4].map(c=>standard(c,rough,{side:T.DoubleSide}));
 const brickWall=[0xd6c6b2,0xc8b4a0].map(c=>standard(c,brick,{side:T.DoubleSide}));
 // Slate courses replace the atlas tile: at walking distance the old roofs
 // were a flat colour with no readable scale.
 const slate=slateTexture(quality);
 const roof=[0xd9dcdc,0xc9ccce,0xd7cec1,0xbfc4c7,0xccd0cb].map(c=>standard(c,slate,{side:T.DoubleSide}));
 const roofCap=rainFinish(standard(0xb9bec0,slate,{side:T.DoubleSide}),'slate',wetness);
 const potGeo=new T.CylinderGeometry(.085,.10,.42,7),potMat=rainFinish(standard(0xa8634a),'metal',wetness);
 const quayFinishes=[0xc9ccce,0xc4c0b8,0xd0cabd].map(c=>standard(c,slate,{side:T.DoubleSide})),quayWall=standard(0xffffff,maps[3],{side:T.DoubleSide,vertexColors:true});
 // Reuse the existing albedo map for low-contrast render grain, without
 // importing its original pigment into the painted frontage colours.
 quayWall.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;',
  'float grain=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb*=mix(.76,.99,smoothstep(.045,.47,grain));'));};
 for(const mat of [...plaster,quayWall])rainFinish(mat,'plaster',wetness);
 roof.forEach((mat,index)=>rainFinish(mat,index===3?'metal':'slate',wetness));
 quayFinishes.forEach((mat,index)=>rainFinish(mat,index===2?'metal':'slate',wetness));
 const wood=standard(0x473c32), dark=standard(0x292a25), metal=standard(0x344645);
 const glazing=windowMaterial(windowGain),windowPlane=new T.PlaneGeometry(1,1);
 // Street-level facade trim shares the building palette, so a new material
 // never introduces a colour the rest of the town does not use.
 const facadeMats={
  plinth:rainFinish(standard(0x6b675e,maps[5]),'plaster',wetness),
  soffit:rainFinish(standard(0xd8d2c2),'plaster',wetness),
  fascia:rainFinish(standard(0xe3ddce),'plaster',wetness),
  gutter:rainFinish(standard(0x3c4140),'metal',wetness),
  sill:rainFinish(standard(0xdad4c4),'plaster',wetness),
  doorStone:rainFinish(standard(0xbdb6a6),'plaster',wetness),
  doorGlass:standard(0x2c383a,null,{roughness:.4}),
  door:[0x3f5b52,0x5a312c,0x33405a,0x6b5a3f,0x24302f].map(c=>rainFinish(standard(c),'metal',wetness)),
  quoin:rainFinish(standard(0xc9c2b2),'plaster',wetness),
  shopRiser:rainFinish(standard(0x3b4a45),'metal',wetness),
  shopGlass:standard(0x39484c,null,{roughness:.32}),
  shopSigns:[0x2f4a3d,0x5a2f2c,0x2c3a52,0x6a5330].map(c=>rainFinish(standard(c),'metal',wetness))
 };

 // Use a single shared render/metal palette for the photo-referenced service bay.
 const guardWall=rainFinish(standard(0x6f7d89,null,{side:T.DoubleSide}),'plaster',wetness);
 const guardRoof=rainFinish(standard(0x56595a,maps[5],{side:T.DoubleSide}),'slate',wetness);
 const rollerCanvas=document.createElement('canvas');rollerCanvas.width=96;rollerCanvas.height=256;
 const rollerCtx=rollerCanvas.getContext('2d');rollerCtx.fillStyle='#afafaa';rollerCtx.fillRect(0,0,96,256);
 for(let y=4;y<256;y+=8){rollerCtx.fillStyle='#858987';rollerCtx.fillRect(0,y,96,1);rollerCtx.fillStyle='#bfc2b9';rollerCtx.fillRect(0,y+1,96,1);}
 const rollerMap=new T.CanvasTexture(rollerCanvas);rollerMap.colorSpace=T.SRGBColorSpace;
 const roller=rainFinish(standard(0xffffff,rollerMap),'metal',wetness),rollerEdge=standard(0x828682);
 const townRoads=strandRoads(data);
 const quayFronts=new Set([299252047,299252485,299252486,299379066,299379068,299379069,299379070,966827689]);
 let accent=null;const blockers=[],skateTracks=[],unit=new T.BoxGeometry(1,1,1);
 const addBox=(g,w,h,d,mat,x,y,z)=>{const o=mesh(g,unit,mat,x,y,z);o.scale.set(w,h,d);return o;};
 const facadeDetail=makeFacadeDetail({box:(w,h,d,mat,x,y,z)=>addBox(group,w,h,d,mat,x,y,z),mats:facadeMats,nearestRoad:roadDistanceIndex(data,townRoads)});
 for(const [id,ring,type,levels] of data.buildings){
  const vertices=ring.slice(0,-1);if(vertices.length<3)continue;
  const x=vertices.reduce((a,p)=>a+p[0],0)/vertices.length,z=vertices.reduce((a,p)=>a+p[1],0)/vertices.length;
  const base=grid.terrain(x,z)-.3;
  if(x<BOUNDS.x0-8||x>BOUNDS.x1+8||z<BOUNDS.z0-8||z>BOUNDS.z1+8)continue;
  const near=(x>-145&&x<220&&z>-239&&z<-60);
  const building={id,buildingId:id,minX:Math.min(...vertices.map(p=>p[0]))-.44,maxX:Math.max(...vertices.map(p=>p[0]))+.44,minZ:Math.min(...vertices.map(p=>p[1]))-.44,maxZ:Math.max(...vertices.map(p=>p[1]))+.44,test:(xx,zz)=>pointInPolygon(xx,zz,ring)||vertices.some((p,i)=>segmentDistance(xx,zz,p,vertices[(i+1)%vertices.length])<.37),solid:(xx,zz)=>pointInPolygon(xx,zz,ring)};
  blockers.push(building);
  // Landmark visuals replace the generic shell, never the mapped collider.
  if(id===lifeboatStationId){const site=lifeboatStationSite(ring);if(site){buildLifeboatStation(group,site,grid.terrain,maps[5],nightFeatures);continue;}}
  if(id===299257772||id===strandStationId&&strandStationSite(ring,townRoads))continue;
  if(id===299254958){
   const r=vertices.reduce((s,p)=>s+Math.hypot(p[0]-x,p[1]-z),0)/vertices.length;
   // Keep footprint/collision mapped. Door placement and all heights remain visual approximations.
   const radius=r*.97,h=7.84,bottom=base-.38,segments=quality?64:44;
   const stone=standard(0xffffff,martelloMasonry(quality));towerAccent(stone,nightFeatures.lit,x,bottom,z,1.02,radius);
   mesh(group,new T.CylinderGeometry(radius*.865,radius,h,segments,1,true),stone,x,bottom+h/2,z);
   function rim(y,outer,inner,depth){const g=new T.CylinderGeometry(outer,inner,depth,segments,1,true);
    const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k),.75+uv.getY(k)*.23);mesh(group,g,stone,x,bottom+y,z);}
   rim(h-.065,radius*.90,radius*.875,.19);
   rim(h+.32,radius*.918,radius*.907,.63);
   rim(h+.68,radius*.926,radius*.921,.16);
   // Use the same stone batch for the cap and a shallow corbelled projection.
   mesh(group,new T.CylinderGeometry(radius*.90,radius*.90,.13,segments),towerTrim,x,bottom+h+.63,z);
   const feature=(angle,w,tall,dy,mat,d=.12,offset=0)=>{const rr=radius*(1-.135*Math.min(1,dy/h))+offset;
    const box=addBox(group,w,tall,d,mat,x+Math.sin(angle)*rr,bottom+dy,z+Math.cos(angle)*rr);box.rotation.y=angle;return box;};
   const slate=rainFinish(standard(0x656865),'slate',wetness),sealed=standard(0x797970),timber=standard(0x46514c);
   const entry=1.02;
   const groundX=x+Math.sin(entry)*(radius+2.02),groundZ=z+Math.cos(entry)*(radius+2.02);
   accent={x:groundX,y:renderedGround(grid.terrain,groundX,groundZ,quality),z:groundZ,a:entry+Math.PI};
   feature(entry-.08,1.17,1.79,1.29,slate,.15,.02);
   feature(entry-.08,.88,1.52,1.26,timber,.104,.125);
   feature(entry-.08,1.24,.17,2.21,towerTrim,.25,.10);
   feature(entry-.08,1.07,.11,.45,towerTrim,.31,.14);
   feature(entry+.16,1.06,1.43,3.71,slate,.15,.02);
   feature(entry+.16,.88,1.26,3.69,sealed,.08,.126);
   for(const [a,dy] of [[-.65,4.24],[2.13,4.73],[-2.4,4.88],[-2.61,2.64]])feature(a,.23,.45,dy,dark,.04,.055);
   const projection=-1.68;
   feature(projection,2.04,.60,h+.29,towerTrim,.55,.38);
   feature(projection,2.17,.16,h+.64,towerTrim,.67,.40);
   for(const delta of [-.14,-.07,0,.07,.14]){
    const bracket=feature(projection+delta,.22,.47,h-.10,towerTrim,.41,.235);
    bracket.rotateX(-.37);
   }
   continue;
  }
  const h=type==='shed'||type==='toilets'?2.5:clamp(levels,1,3)*2.55+.18;
  const town=z>320&&z<505&&strandDistance(x,z,townRoads)<25;
  const finish=(id%3+3)%3;
  const frontage=harbourFrontage(id)||(town&&id!==1222366339?{paint:[0xd1cbbd,0xbebba8,0xc1b3a8,0xc9c1b4,0xa5aaa7][id%5],finish}:null);
  // Mapped frontages keep their stated rise (several harbour blocks stay
  // flat on purpose). Every other building over shed height takes a pitch
  // from its own footprint instead of a flat lid.
  const rise=frontage?frontage.rise:(h>3?roofPitch(vertices):0);
  const gable=quayGable(vertices,rise),eaves=base+h;
  facadeDetail.building({vertices,base,eaves,h,id,type,detail:near||town});
  const guard=id===coastGuardId?coastGuardFrontage(ring,data.paths):null;
  // A few of the older houses are brick; the rest keep their painted render.
  const bricked=!guard&&!frontage&&['house','terrace','residential'].includes(type)&&id%7===3;
  const colour=guard?guardWall:frontage?quayWall:bricked?brickWall[(id>>3)%2]:id===34234128?plaster[1]:id===1222366489?plaster[0]:plaster[id%plaster.length];
  const wx=[],tex=[];
  for(let i=0;i<vertices.length;i++){
   const a=vertices[i],b=vertices[(i+1)%vertices.length],l=Math.hypot(a[0]-b[0],a[1]-b[1]);
   const ya=Math.min(base-.2,grid.terrain(...a)-.24),yb=Math.min(base-.2,grid.terrain(...b)-.24);
   wx.push(a[0],ya,a[1],b[0],yb,b[1],b[0],base+h,b[1],a[0],ya,a[1],b[0],base+h,b[1],a[0],base+h,a[1]);tex.push(0,0,l*.35,0,l*.35,h*.35,0,0,l*.35,h*.35,0,h*.35);
   if(i!==guard?.i&&(near||quayFronts.has(id)||town&&id!==1222366339&&strandDistance((a[0]+b[0])/2,(a[1]+b[1])/2,townRoads)<strandDistance(x,z,townRoads)+.2)&&l>3.2&&l<30){
    const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;const cnt=Math.min(5,Math.max(1,Math.floor(l/3.2)));
    const midX=(a[0]+b[0])/2,midZ=(a[1]+b[1])/2,side=pointInPolygon(midX-dz*.2,midZ+dx*.2,vertices)?-1:1;
    for(let k=0;k<cnt;k++)for(let f=0;f<Math.floor(h/2.5);f++){
     const xx=a[0]+dx*l*(k+.5)/cnt-dz*.026*side,zz=a[1]+dz*l*(k+.5)/cnt+dx*.026*side,yy=base+1.33+f*2.53;
     const q=mesh(group,windowPlane,glazing,xx,yy,zz,false);q.rotation.y=-Math.atan2(dz,dx)+(side<0?Math.PI:0);
     q.scale.set(type==='retail'?1.35:.94,1.22,1);q.userData.windowLevel=windowGlow(id,i,f,k,type);
     facadeDetail.window({x:xx,y:yy,z:zz,rot:q.rotation.y,width:q.scale.x});
    }
   }
  }
  if(gable)for(let i=0;i<gable.fascia.length;i++){
   const a=gable.fascia[i],b=gable.fascia[(i+1)%gable.fascia.length],ha=gable.height(a.x,a.z),hb=gable.height(b.x,b.z),l=Math.hypot(b.x-a.x,b.z-a.z);
   if(ha+hb<1e-5)continue;
   const p=[a.x,eaves,a.z],q=[b.x,eaves,b.z],t=[b.x,eaves+hb,b.z],u=[a.x,eaves+ha,a.z];
   if(hb>1e-5){wx.push(...p,...q,...t);tex.push(0,h*.35,l*.35,h*.35,l*.35,(h+hb)*.35);}
   if(ha>1e-5){wx.push(...p,...t,...u);tex.push(0,h*.35,l*.35,(h+hb)*.35,0,(h+ha)*.35);}
  }
  if(guard){
   const {x,z,nx,nz,yaw}=guard,baseDoor=Math.max(base+.08,grid.terrain(x+nx*.12,z+nz*.12));
   const detail=(mat,w,h,d,xx,yy,stack)=>{const item=addBox(group,w,h,d,mat,x+nz*xx+nx*stack,baseDoor+yy,z-nx*xx+nz*stack);item.rotation.y=yaw;return item;};
   detail(rollerEdge,3.86,3.37,.11,0,1.685,.041);
   detail(roller,3.68,3.22,.09,0,1.65,.113);
   detail(rollerEdge,3.88,.116,.175,0,3.37,.067);
   detail(rollerEdge,3.80,.076,.10,0,.06,.072);
  }
  const wallGeo=new T.BufferGeometry();wallGeo.setAttribute('position',new T.Float32BufferAttribute(wx,3));wallGeo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));wallGeo.computeVertexNormals();
  if(frontage){const c=rgb(frontage.paint),colours=new Float32Array(wx.length);for(let i=0;i<colours.length;i+=3){colours[i]=c.r;colours[i+1]=c.g;colours[i+2]=c.b;}wallGeo.setAttribute('color',new T.BufferAttribute(colours,3));}
  mesh(group,wallGeo,colour,0,0,0,near);
  const rr=vertices.map(([x,z])=>new T.Vector2(x,z)),faces=T.ShapeUtils.triangulateShape(rr,[]),p=[],u=[];
  if(gable){
   for(const side of gable.roofs)for(let n=1;n<side.length-1;n++)for(const node of [side[0],side[n+1],side[n]]){
    const {x:xx,z:zz}=node,dy=gable.height(xx,zz);p.push(xx,eaves+dy,zz);u.push(gable.along(xx,zz)*.31,dy*.51);
   }
  }else for(const face of faces)for(const i of [face[0],face[2],face[1]]){const [xx,zz]=vertices[i];p.push(xx,eaves+.06,zz);u.push(xx*.31,zz*.31);}
  const roofgeo=new T.BufferGeometry();roofgeo.setAttribute('position',new T.Float32BufferAttribute(p,3));roofgeo.setAttribute('uv',new T.Float32BufferAttribute(u,2));roofgeo.computeVertexNormals();mesh(group,roofgeo,guard?guardRoof:frontage?quayFinishes[frontage.finish]:roof[id%roof.length],0,0,0,near);
  const roofProps=[];
  if(gable){
   // Ridge cap tiles along the top of the pitch.
   const [ra,rb]=gable.ridge,rdx=rb.x-ra.x,rdz=rb.z-ra.z,rl=Math.hypot(rdx,rdz);
   if(rl>.9){
    const cap=addBox(group,rl+.18,.14,.40,roofCap,ra.x+rdx*.5,eaves+rise+.02,ra.z+rdz*.5);
    cap.rotation.y=-Math.atan2(rdz,rdx);cap.castShadow=true;
   }
   if(rise>1.05){
    const [a,b]=gable.ridge,xx=a.x*.24+b.x*.76,zz=a.z*.24+b.z*.76,top=eaves+gable.height(xx,zz);
    roofProps.push([xx,zz,.67]);
    addBox(group,.58,.92,.54,wood,xx,top+.36,zz);
    addBox(group,.68,.11,.62,quayFinishes[0],xx,top+.84,zz);
    for(const side of [-.15,.15])mesh(group,potGeo,potMat,xx+side,top+1.10,zz);
   }
  }else if((near||town)&&id%2===0){
   const chimney=addBox(group,.58,1.14,.54,wood,x-.8,eaves+.54,z+.5);chimney.castShadow=true;roofProps.push([x-.8,z+.5,.67]);
   mesh(group,potGeo,potMat,x-.8,eaves+1.24,z+.5);
  }
  // Register a walkable top for every building the player can plausibly reach,
  // not just the low ones, so a roof is a place parkour can take them: a wall run
  // up a two storey face finishes with a ledge grab instead of empty air.
  if(h<=9.5)building.roof=makeRoofSurface(id,vertices,gable?(x,z)=>eaves+gable.height(x,z):()=>eaves+.06,roofProps);
 }
 const addSkate=(kind,points,owner)=>{const t=skateTrack(kind,points,owner);if(t)skateTracks.push(t);};
 const fenceLocations=new Set(),{junctions,rails}=roadJunctions(data,grid);
 function rail(a,b,dy,thickness){
  const start=new T.Vector3(a[0],a[1]+dy,a[2]),end=new T.Vector3(b[0],b[1]+dy,b[2]),delta=end.clone().sub(start),c=start.clone().lerp(end,.5);
  const beam=addBox(group,thickness,delta.length()+.05,thickness,metal,c.x,c.y,c.z);beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
 }
 function fencePost(p,h){
  const key=p[0].toFixed(3)+','+p[2].toFixed(3);if(fenceLocations.has(key))return;fenceLocations.add(key);
  addBox(group,.093,h+.12,.093,metal,p[0],p[1]+h*.50+.025,p[2]);
 }
 function curvedStoneWall(a,b,h,dist){
  const [x,z]=a,[ex,ez]=b,l=Math.hypot(ex-x,ez-z),dx=(ex-x)/l,dz=(ez-z)/l,segments=Math.ceil(l/1.65);
  const P=[],UV=[];let old=null;
  for(let i=0;i<=segments;i++){
   const t=i/segments,xx=x+(ex-x)*t,zz=z+(ez-z)*t,y=grid.terrain(xx,zz),u=dist+l*t;
   const make=(half)=>[xx-dz*half,zz+dx*half],left=make(.257),right=make(-.257);
   const row=[[left[0],y-.33,left[1]],[left[0],y+h-.03,left[1]],[right[0],y+h-.03,right[1]],[right[0],y-.33,right[1]]];
   if(old)for(let s=0;s<3;s++){
    const before=u-l/segments,high=s===1?1:h+.30,face=s===1?'top':'side',from=s===2?high:0,to=s===2?0:high;
    const start=wallSheetUV(before,from,face),end=wallSheetUV(u,from,face),endTop=wallSheetUV(u,to,face),startTop=wallSheetUV(before,to,face);
    for(const [p,uv] of [[old[s],start],[row[s],end],[row[s+1],endTop],[old[s],start],[row[s+1],endTop],[old[s+1],startTop]]){P.push(...p);UV.push(...uv);}
   }
   old=row;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.computeVertexNormals();mesh(group,g,headlandWall);
 }
 for(const [id,ps,kind,hh] of [...data.barriers,...playgroundEdges(data).map(ps=>[-1,ps,'fence',1.05]),...rails.map(ps=>[0,ps,'rail',1.03])]){
  const localStone=[1363508854,1363508855,1363508856,1363522590].includes(id);
  const isFence=kind==='fence'||kind==='rail',opening=junctions.get(id);
  const h=kind==='retaining_wall'?clamp(hh,.4,1.45):clamp(hh,.36,1.7), thickness=isFence?.07:.53;
  let wallDistance=0;
  for(let i=1;i<ps.length;i++){
   const a=opening?.node===i-1?opening.right:ps[i-1],b=opening?.node===i?opening.left:ps[i];
   const [x,z]=a,[ex,ez]=b,xx=(x+ex)/2,zz=(z+ez)/2,l=Math.hypot(ex-x,ez-z);if(l<(isFence?.02:.19)||!geomPathClipped(20)([xx,zz]))continue;
   const owner={};
   if(isFence){
    const points=fenceSpan(a,b,grid.terrain);
    if(h<=1.15)addSkate('rail',points.map(([x,y,z])=>[x,y+h+.035,z]),owner);
    for(const p of points)fencePost(p,h);
    for(let j=1;j<points.length;j++){
     const a=points[j-1],b=points[j];rail(a,b,h,.069);rail(a,b,h*.43,.061);
     if(kind==='rail')continue;
     const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.56));
     for(let k=1;k<n;k++){
      const t=k/n,fx=T.MathUtils.lerp(a[0],b[0],t),fz=T.MathUtils.lerp(a[2],b[2],t),bottom=grid.terrain(fx,fz)-.037,top=T.MathUtils.lerp(a[1],b[1],t)+h;
      addBox(group,.052,Math.max(.06,top-bottom),.055,metal,fx,(top+bottom)/2,fz);
     }
    }
   }else if(localStone){
    curvedStoneWall(a,b,h,wallDistance);wallDistance+=l;
    if(kind==='wall'&&h<=1.18)addSkate('wall',fenceSpan(a,b,grid.terrain,1.65).map(([x,y,z])=>[x,y+h-.03,z]),owner);
   }else{
    const dir=-Math.atan2(ez-z,ex-x),n=Math.ceil(l/3.5),tops=[];
    for(let j=0;j<n;j++){
     const t=(j+.5)/n,px=T.MathUtils.lerp(x,ex,t),pz=T.MathUtils.lerp(z,ez,t),y=grid.terrain(px,pz),g=vectorWall(unit,x,z,ex,ez,y,h),ysize=h+.37;
     const o=mesh(group,g,walls,px,y+ysize*.5-.33,pz);o.scale.set(l/n+.04,ysize,thickness);o.rotation.y=dir;
     const cap=addBox(group,l/n+.065,.081,thickness+.13,topStone,px,y+h+.06,pz);cap.rotation.y=dir;
     tops.push(y+h+.1005);
    }
    if((kind==='wall'||kind==='retaining_wall'&&hh<=.95)&&h<=1.18&&tops.every((y,i)=>i===0||Math.abs(y-tops[i-1])<=.10)){
     const t=skateTrack(kind==='retaining_wall'?'ledge':'wall',Array.from({length:n+1},(_,j)=>[T.MathUtils.lerp(x,ex,j/n),tops[Math.min(n-1,j)],T.MathUtils.lerp(z,ez,j/n)]),owner);
     if(t)skateTracks.push({...t,tops});
    }
   }
   if(isFence||h>.37) blockers.push({minX:Math.min(x,ex)-.71,maxX:Math.max(x,ex)+.71,minZ:Math.min(z,ez)-.71,maxZ:Math.max(z,ez)+.71,vault:!isFence&&hh<=1.25?h:0,fence:kind==='fence'&&hh<=1.25?h+.12:0,parkourRail:kind==='rail'&&hh<=1.15?h+.10:0,mantle:kind==='wall'&&hh>1.25&&hh<=2.15?h:0,id,skateOwner:owner,topOffset:localStone?-.03:.105,nx:-(ez-z)/l,nz:(ex-x)/l,test:(xx,zz)=>segmentDistance(xx,zz,a,b)<.55});
  }
 }
 return {blockers,skateTracks,addBox,metal,wood,accent};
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
function chunkInstances(group,geometry,material,size,castShadow=false){
 const bins=new Map();
 return {add(x,z,matrix,color){
  const key=Math.floor(x/size)+','+Math.floor(z/size);
  if(!bins.has(key))bins.set(key,[]);bins.get(key).push([matrix.clone(),color.clone()]);
 },finish(){
  for(const rows of bins.values()){
   const mesh=new T.InstancedMesh(geometry,material,rows.length);
   rows.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
   mesh.castShadow=castShadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
 }};
}
function texturedPrefab({positions,uv}){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 return g;
}

function nature(group,grid,maps,walkway,blocks,data,quality,blockers=[]){
 const r=seeded(571668),o=new T.Object3D(),color=new T.Color();
 const rockMat=standard(0xb3aaa1,maps[1]);
 const percy=data.props.find(([id])=>id===percyBenchId)?.[2];
 // Skip drawing props in the memorial pad without re-seeding the surrounding coast.
 const inPercyPad=(x,z)=>percy&&percyMemorialClearance(percy,x,z);
 // Only the template changes. Keep the seeded positions, colour, path
 // clearances and spatial batches, with the existing textured material.
 let rockSolids=0;const rockSamples=[];
 const rockGeometry=texturedPrefab(quality?detailedRock:fastRock);
 const rockCount=quality?1960:680, stone=chunkInstances(group,rockGeometry,rockMat,40);
 let count=0, attempts=0;
 while(count<rockCount && attempts++<34000){
  const x=-228+r()*478,z=-286+r()*302,d=grid.sample(x,z,1);if(x<-78&&r()<.68 || d < -3.8 || d > 23 || walkway(x,z)||blocks(x,z))continue;
  const coastal=x>-79&&z<-48; if(!coastal&&r()<.94)continue;
  const bed=.25+.75*Math.pow(Math.sin(x*.59-z*.24+.8*Math.sin(z*.16)),4);if(r()>bed+.19)continue;
  const b=Math.pow(r(),2.25)*(d<10?1.68:.72)+.08;
  const y=grid.terrain(x,z),knob=d<5?.52:.34;
  const sx=b*(1.1+r()*1.1),sz=b*(.55+r()*.62);
  o.position.set(x,y-b*(d>9?.09:.12),z);o.rotation.set((r()-.5)*.24,.41+(r()-.5)*1.1,(r()-.5)*.25);o.scale.set(sx,b*(knob+r()*.34),sz);o.updateMatrix();
  // Boulders are something to walk around, so the big ones carry a footprint.
  if(b>=.62&&!inPercyPad(x,z)){
   const rad=Math.min(1.35,Math.max(.42,Math.max(sx,sz)*.62));
   blockers.push({minX:x-rad,maxX:x+rad,minZ:z-rad,maxZ:z+rad,test:(a,c)=>Math.hypot(a-x,c-z)<rad});
   rockSolids++;if(rockSamples.length<6)rockSamples.push([+x.toFixed(1),+z.toFixed(1),+rad.toFixed(2)]);
  }
  color.setHSL(.07+r()*.10,.035+r()*.095,(d<2?.39:.51)+r()*.23);if(!inPercyPad(x,z))stone.add(x,z,o.matrix,color);count++;
 }
 stone.finish();
 // World-anchored tufts have stable transforms; only the far, already-faded tiles stream out.
 const blade=[];const rr=seeded(1234);
 for(let i=0;i<(quality?7:4);i++){
  const theta=rr()*Math.PI*2,bx=(rr()-.5)*.125,bz=(rr()-.5)*.115,h=.16+rr()*.25,s=.007+rr()*.013,dx=Math.cos(theta)*s,dz=Math.sin(theta)*s,tx=Math.cos(theta+1.7)*.105,tz=Math.sin(theta+1.7)*.105;
  blade.push(bx-dx,0,bz-dz,bx+dx,0,bz+dz,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx-dx,0,bz-dz,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx-dx*.58+tx*.38,h*.62,bz-dz*.58+tz*.38,bx-dx*.58+tx*.38,h*.62,bz-dz*.58+tz*.38,bx+dx*.58+tx*.38,h*.62,bz+dz*.58+tz*.38,bx+tx,h,bz+tz);
 }
 const bladeGeo=new T.BufferGeometry();bladeGeo.setAttribute('position',new T.Float32BufferAttribute(blade,3));bladeGeo.computeVertexNormals();
 const fullRange=quality?3:2,nPer=quality?240:110,tile=7,max=(fullRange*2+1)**2*nPer;
 let range=fullRange,lite=false;
 const grassMat=standard(0x9eb38d,null,{side:T.DoubleSide,vertexColors:false});
 const grassTime={value:0},grassCentre={value:new T.Vector2()},grassFade={value:quality?new T.Vector2(11.5,20.7):new T.Vector2(8.5,13.7)};
 grassMat.onBeforeCompile=s=>{
  s.uniforms.uTime=grassTime;s.uniforms.uGrassCentre=grassCentre;s.uniforms.uGrassFade=grassFade;
  s.vertexShader='uniform float uTime;uniform vec2 uGrassCentre;uniform vec2 uGrassFade;varying float vBlade;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vBlade=position.y;vec2 seed=instanceMatrix[3].xz;
   float wind=sin(seed.x*.44+seed.y*.24+uTime*1.7)*.53+sin(seed.y*.73+uTime*2.9)*.34;
   float roll=fract(sin(dot(seed,vec2(23.23,37.79)))*43758.5453);
   float d=distance(seed,uGrassCentre);
   float fade=1.-smoothstep(uGrassFade.x-roll*2.6,uGrassFade.y-roll*1.3,d);
   transformed.x += wind*position.y*.30;transformed.z += wind*position.y*.16;
   transformed*=fade;`);
  s.fragmentShader='varying float vBlade;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(.54,1.28,smoothstep(0.,.29,vBlade));');
 };
 const blades=new T.InstancedMesh(bladeGeo,grassMat,max);blades.count=0;blades.frustumCulled=false;blades.receiveShadow=true;group.add(blades);
 let prevX=NaN,prevZ=NaN;
 const cells=new Map();
 function tileTufts(a,b){
  const q=seeded((Math.imul(a,34517)^Math.imul(b,19571)^123456)>>>0),values=[];
  for(let i=0;i<nPer;i++){
   // Consume the same fields for every candidate regardless of its neighbours or the walker.
   const xx=(a+q())*tile,zz=(b+q())*tile,pop=q(),pick=q(),v=.37+Math.pow(q(),3)*.96,yaw=q()*6.28,sx=.58+q()*.68,sz=.58+q()*.71,sat=.30+q()*.29,light=.37+q()*.26;
   if(xx<BOUNDS.x0+1||xx>BOUNDS.x1-1||zz<BOUNDS.z0+1||zz>BOUNDS.z1-1||grid.sample(xx,zz,1)<7||walkway(xx,zz)||blocks(xx,zz))continue;
   const patch=.22*Math.sin(xx*.16+zz*.11)*Math.sin(zz*.19)+.12*Math.cos(xx*.47+zz*.38);if(pick<.26+patch)continue;
   const y=grid.terrain(xx,zz);if(y<WATER+.15)continue;
   values.push([xx,y-.055,zz,yaw,sx,v,sz,.14+pop*.12,sat,light]);
  }
  return values;
 }
 function update(x,z,time){
  grassTime.value=time;grassCentre.value.set(x,z);
  const ix=Math.floor(x/tile),iz=Math.floor(z/tile);if(ix===prevX&&iz===prevZ)return;prevX=ix;prevZ=iz;
  let k=0;const visible=new Set();
  const x0=ix*tile,x1=x0+tile,z0=iz*tile,z1=z0+tile;
  // The shader already shrinks these to zero. Upload only tufts whose fade
  // radius can touch at least one point in the current player's cell.
  const reach2=grassFade.value.y**2;
  for(let a=ix-range;a<=ix+range;a++)for(let b=iz-range;b<=iz+range;b++){
   const key=a+','+b;visible.add(key);if(!cells.has(key))cells.set(key,tileTufts(a,b));
   for(const [xx,y,zz,yaw,sx,v,sz,hue,sat,light] of cells.get(key)){
    if(lite&&hue>.21)continue;
    const dx=Math.max(x0-xx,0,xx-x1),dz=Math.max(z0-zz,0,zz-z1);
    if(dx*dx+dz*dz>=reach2)continue;
    o.position.set(xx,y,zz);o.rotation.set(0,yaw,0);o.scale.set(sx,v,sz);o.updateMatrix();blades.setMatrixAt(k,o.matrix);
    color.setHSL(hue,sat,light);blades.setColorAt(k++,color);
   }
  }
  for(const key of cells.keys())if(!visible.has(key))cells.delete(key);
  blades.count=k;blades.instanceMatrix.needsUpdate=true;if(blades.instanceColor)blades.instanceColor.needsUpdate=true;
 }
 function inspectGrass(){
  const [x,z]=grassCentre.value;const sample=[];
  for(const cell of cells.values())for(const data of cell)if(Math.hypot(data[0]-x,data[2]-z)<grassFade.value.x-2.8)sample.push(data);
  return {count:blades.count,fadeEnd:grassFade.value.y,tile,sample};
 }
 const leafMat=standard(0x87918a,maps[0]),trunkMat=standard(0x4b4234),leafGeo=rockGeo(12,quality?2:2),trunk=new T.CylinderGeometry(.095,.155,1,7);
 const lp=leafGeo.attributes.position,ln=leafGeo.attributes.normal;
 for(let i=0;i<lp.count;i++){const a=new T.Vector3(lp.getX(i),lp.getY(i),lp.getZ(i)).normalize();ln.setXYZ(i,a.x,a.y,a.z);}
 // Keep mapped trees as they were. Only the low coastal shrub batch swaps mesh.
 const shrubGeo=texturedPrefab(quality?detailedShrub:fastShrub),sp=shrubGeo.attributes.position,sn=shrubGeo.attributes.normal;
 const normal=new T.Vector3(),round=new T.Vector3();
 for(let i=0;i<sp.count;i++){
  round.fromBufferAttribute(sp,i).normalize();
  normal.fromBufferAttribute(sn,i).lerp(round,.65).normalize();
  sn.setXYZ(i,normal.x,normal.y,normal.z);
 }
 const trees=chunkInstances(group,leafGeo,leafMat,48,true),shrubs=chunkInstances(group,shrubGeo,leafMat,34);
 let lt=0,ls=0;
 const leaf=(inst,x,y,z,sx,sy,sz)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(r()*.9,r()*6.28,r()*.5);o.updateMatrix();color.setHSL(.17+r()*.11,.21+r()*.18,.25+r()*.22);if(inst===shrubs)color.offsetHSL(0,.08,.07);if(inst!==shrubs||!inPercyPad(x,z))inst.add(x,z,o.matrix,color);};
 for(const [,type,[x,z]] of data.props){
  if(type!=='tree'||lt>=350||grid.sample(x,z,1)<4)continue;
  const y=grid.terrain(x,z),h=3.7+r()*2.1;
  const stem=mesh(group,trunk,trunkMat,x,y+h*.38,z);stem.scale.set(1,h*.76,1);stem.rotation.z=(r()-.5)*.16;
  for(let i=0;i<7;i++){const a=i*2.39996,spread=i===0?0:1.44;lt++;leaf(trees,x+Math.cos(a)*spread,y+h*(.77+r()*.17),z+Math.sin(a)*spread,1.2+r()*1.1,1.1+r()*.9,1.2+r()*1.2);}
 }
 for(let j=0;j<9600&&ls<510;j++){
  const x=-98+r()*312,z=-257+r()*207,d=grid.sample(x,z,1);
  if(d<9||d>28||r()<.48||walkway(x,z)||blocks(x,z)||x>22&&x<91&&z<-105&&z>-213)continue;
  const hasPatch=Math.sin(x*.12+z*.18)*Math.cos(z*.41+x*.07);if(hasPatch<.25)continue;
  const y=grid.terrain(x,z),s=.22+r()*.52;ls++;leaf(shrubs,x,y+s*.28,z,s*(1.0+r()*.5),s*(.42+r()*.34),s*(1.0+r()*.5));
  if(ls<649&&r()<.93){ls++;leaf(shrubs,x+s*.58,y+s*.19,z-s*.35,s*.61,s*.69,s*.76);}
 }
 trees.finish();shrubs.finish();
 return {rocks:{solid:rockSolids,total:count,samples:rockSamples},update,inspectGrass,grassCount:()=>blades.count,setLite(active){
  if(lite===active)return;lite=active;range=active?2:fullRange;prevX=Infinity;prevZ=Infinity;
  grassFade.value.set(active?6.7:quality?11.5:8.5,active?11.7:quality?20.7:13.7);
 }};
}
export function benchHeading(x,z){return Math.atan2(x-35,z+134);}
function pathBenches(group,grid,data,c,quality){
 const {addBox,metal,wood}=c;
 const bronze=standard(0x567d71,null,{roughness:.67,metalness:.24});
 const ground=(x,z)=>renderedGround(grid.terrain,x,z,quality);
 for(const [id,type,[x,z]] of data.props){
  if(type!=='bench'||!geomPathClipped(0)([x,z])||grid.terrain(x,z)<.6)continue;
  const percy=id===percyBenchId,h=percy?ground(x,z):grid.terrain(x,z),b=new T.Group();b.position.set(x,h,z);b.rotation.y=percy?percyBenchYaw:benchHeading(x,z);group.add(b);
  if(percy){
   buildPercyBench(b,addBox,bronze);group.add(percyPlaqueMesh(ground,bronze,standard(0x777a70)));
  }else{
   for(const i of [-.63,.63]){addBox(b,.057,.49,.06,metal,i,.245,-.15);addBox(b,.057,.84,.06,metal,i,.42,.17);}
   for(const j of [-.15,-.03,.09,.18])addBox(b,1.63,.053,.097,wood,0,.455,j);
   for(const j of [.67,.79])addBox(b,1.63,.095,.042,wood,0,j,.19);
  }
  // Every bench except the three you can sit on is a solid obstacle, including the
  // promenade and harbour ones. The same yaw and dimensions drive mesh and collider.
  if(!BENCH_SPOTS.some(b=>Math.hypot(b.x-x,b.z-z)<1.05)){
   const nx=Math.sin(b.rotation.y),nz=Math.cos(b.rotation.y),r=1.1;
   c.benchSolids=(c.benchSolids||0)+1;if(!c.benchSample)c.benchSample=[+x.toFixed(1),+z.toFixed(1)];
   c.blockers.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,nx,nz,parkourRail:percy?0:.89,test:(a,b)=>Math.abs((a-x)*nz-(b-z)*nx)<.88&&Math.abs((a-x)*nx+(b-z)*nz)<.31});
  }
 }
}
function smallDetails(group,grid,data,c){
 const {addBox,metal,wood}=c;
 const play=data.areas.find(([id])=>id===23511665)?.[1];if(!play)return;
 const green=standard(0x365653),wooden=standard(0xa48759),orange=standard(0xbc6439),seat=standard(0x303f3c),cap=standard(0xe1b275);
 const unit=new T.BoxGeometry(),up=new T.Vector3(0,1,0);
 function bar(parent,a,b,w,mat){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5),o=mesh(parent,unit,mat,mid.x,mid.y,mid.z);
  o.scale.set(w,start.distanceTo(end),w);o.quaternion.setFromUnitVectors(up,end.sub(start).normalize());return o;
 }
 function item(x,z,angle,halfX,halfZ){
  if(!pointInPolygon(x,z,play))return null;
  const b=new T.Group();b.position.set(x,grid.terrain(x,z),z);b.rotation.y=angle;group.add(b);
  const r=Math.hypot(halfX,halfZ),s=Math.sin(angle),co=Math.cos(angle);
  c.blockers.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,vault:0,test:(xx,zz)=>Math.abs((xx-x)*co-(zz-z)*s)<halfX&&Math.abs((xx-x)*s+(zz-z)*co)<halfZ});
  return b;
 }
 // The site has swings. Equipment details, colours and slide form are illustrative.
 const swing=item(38.8,-194.8,.22,2.10,1.32);
 if(swing){
  for(const x of [-1.90,1.90])for(const z of [-.94,.94])bar(swing,[x,.02,z],[x*.90,2.48,0],.100,green);
  bar(swing,[-1.91,2.44,0],[1.91,2.44,0],.12,green);
  for(const x of [-.84,.84]){
   for(const side of [-1,1])bar(swing,[x+.16*side,2.36,0],[x+.22*side,.49,.03],.022,metal);
   addBox(swing,.50,.055,.28,seat,x,.48,.03);addBox(swing,.43,.049,.18,orange,x,.50,.04);
  }
 }
 const tower=item(30.6,-199.1,.76,2.36,2.57);
 if(tower){
  for(const x of [-.78,.78])for(const z of [-.73,.73])addBox(tower,.14,2.48,.14,green,x,1.25,z);
  for(let i=0;i<8;i++)addBox(tower,.204,.095,1.50,wooden,(i-3.5)*.209,1.20,0);
  for(const side of [-1,1]){
   for(const h of [1.48,1.91])bar(tower,[side*.80,h,-.80],[side*.80,h,.79],.067,green);
   for(const z of [-.45,0,.45])bar(tower,[side*.80,1.28,z],[side*.80,1.96,z],.047,green);
   const plank=addBox(tower,.98,.085,1.58,orange,side*.39,2.47,0);plank.rotation.z=-side*.37;
   bar(tower,[side*.31,.04,-2.08],[side*.31,1.24,-.74],.079,green);
   bar(tower,[side*.37,1.38,.71],[side*.37,.22,2.62],.084,orange);
  }
  bar(tower,[-.86,2.62,0],[.86,2.62,0],.081,cap);
  for(let j=0;j<6;j++){const t=(j+.55)/6;bar(tower,[-.30,t*1.25,-2.06+t*1.32],[.30,t*1.25,-2.06+t*1.32],.063,wooden);}
  const slide=addBox(tower,.67,.074,2.22,cap,0,.77,1.67);slide.rotation.x=.54;addBox(tower,.69,.066,.45,cap,0,.196,2.70);
 }
 const rocker=item(38.4,-211.0,-.21,1.46,.54);
 if(rocker){addBox(rocker,.19,.53,.24,green,0,.26,0);const beam=addBox(rocker,2.46,.105,.17,wooden,0,.52,0);beam.rotation.z=.16;
  for(const side of [-1,1]){addBox(rocker,.38,.082,.29,orange,side*.98,.56+side*.156,0);bar(rocker,[side*.72,.56+side*.10,0],[side*.72,.89+side*.10,0],.063,green);bar(rocker,[side*.72,.87+side*.10,-.14],[side*.72,.87+side*.10,.14],.049,seat);}}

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
 const concrete=standard(0xaaa69a,maps[3],{vertexColors:true}), side=standard(0x817d70,maps[3],{side:T.DoubleSide,vertexColors:true});
 const rail=standard(0x344743), unit=new T.BoxGeometry(1,1,1);
 const neutralConcrete=g=>g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
 neutralConcrete(unit);
 const beam=(a,b,w,material)=>{const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5),o=mesh(group,unit,material,mid.x,mid.y,mid.z);o.scale.set(w,start.distanceTo(end),w);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());};
 const block=(x,z,y,w,h,l,ang,mt=side)=>{const o=mesh(group,unit,mt,x,y+h/2,z);o.scale.set(w,h,l);o.rotation.y=ang;};
 function platform(ring,y,weathered=false){
  const outline=ring.slice(0,-1),poly=outline.map(([x,z])=>new T.Vector2(x,z)),P=[],U=[],sideP=[],sideUv=[],sideC=[];
  for(const tri of T.ShapeUtils.triangulateShape(poly,[]))for(const i of [tri[0],tri[2],tri[1]]){const v=poly[i];P.push(v.x,y-.018,v.y);U.push(v.x*.46,v.y*.46);}
  if(weathered){
   const bands=springersFaceRows(.05,y);
   for(const {a,b,u0,u1} of springersEdgeRuns(outline))for(let i=1;i<bands.length;i++){
    const low=bands[i-1],top=bands[i];
    for(const [v,h,u] of [[a,low,u0],[b,low,u1],[b,top,u1],[a,low,u0],[b,top,u1],[a,top,u0]]){
     sideP.push(v[0],h,v[1]);sideUv.push(u,h*.48);sideC.push(...springersFaceTint(h));
    }
   }
  }else for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];for(const [v,h] of [[a,.05],[b,.05],[b,y],[a,.05],[b,y],[a,y]]){sideP.push(v.x,h,v.y);sideUv.push((v.x+v.y)*.5,h*.48);}}
  for(const [points,uv,mt] of [[P,U,concrete],[sideP,sideUv,side]]){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   if(mt===side&&weathered)g.setAttribute('color',new T.Float32BufferAttribute(sideC,3));else neutralConcrete(g);
   g.computeVertexNormals();mesh(group,g,mt);
  }
 }
 platform(sites.captain,sites.capY);platform(sites.spring,sites.sprY,true);
 const {a,b,len,half,walkY}=sites.approach,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,angle=-Math.atan2(uz,ux);
 const vertices=[],uv=[],colours=[];const seg=30;
 function pt(i,side){const t=i/seg;return [a[0]+ux*len*t-uz*side*half,walkY(t)-.024,a[1]+uz*len*t+ux*side*half];}
 const rows=captainsPourRows(len,seg);
 const pourVertex=({t,seam},side)=>{
  const i=Math.min(seg-1,Math.floor(t*seg)),fraction=t*seg-i;
  const p=pt(i,side),q=pt(i+1,side);
  for(let axis=0;axis<3;axis++)vertices.push(T.MathUtils.lerp(p[axis],q[axis],fraction));
  uv.push(t*len*.46,(1+side)*half*.46);colours.push(...captainsConcreteTint(t,side,seam));
 };
 for(let i=1;i<rows.length;i++)for(let j=captainsWidthSamples.length-1;j>0;j--){
  const p=rows[i-1],q=rows[i],left=captainsWidthSamples[j],right=captainsWidthSamples[j-1];
  for(const [row,side] of [[p,left],[q,left],[q,right],[p,left],[q,right],[p,right]])pourVertex(row,side);
 }
 for(let i=0;i<seg;i++){
  const mx=a[0]+ux*len*(i+.5)/seg,mz=a[1]+uz*len*(i+.5)/seg;
  if(i%4===2){
   const foot=Math.max(.14,grid.terrain(mx,mz)),t=(i+.5)/seg,y=walkY(t);
   if(y>foot+.22){
    // Follow the underside at both ends rather than letting a level
    // support poke up through the downhill surface of the path.
    const g=unit.clone(),p=g.attributes.position;
    for(let k=0;k<p.count;k++){
     const x=p.getX(k)*.96,z=p.getZ(k)*1.58;
     const top=captainsRenderedDeckHeight(t+x/len,walkY,seg)-.008;
     p.setXYZ(k,x,p.getY(k)>0?top-foot:0,z);
    }
    g.computeVertexNormals();mesh(group,g,side,mx,foot,mz).rotation.y=angle;
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.computeVertexNormals();mesh(group,g,concrete);
 for(const side of [-1,1]) for(let i=8;i<seg;i+=2){const p=pt(i,side),next=pt(Math.min(i+2,seg),side);beam(p,[p[0],p[1]+1.03,p[2]],.061,rail);for(const h of [.52,1.02])beam([p[0],p[1]+h,p[2]],[next[0],next[1]+h,next[2]],.065,rail);}
 // Low outer walls and representative concrete steps; these are not an elevation survey.
 const edge=(a,b,y,height)=>{const dx=b[0]-a[0],dz=b[1]-a[1];block((a[0]+b[0])/2,(a[1]+b[1])/2,y,Math.hypot(dx,dz),height,.24,-Math.atan2(dz,dx));};
 const r=sites.captain;for(const i of [4,5,6,7])edge(r[i],r[i+1],sites.capY,.82);
 const s=sites.spring;for(const i of [1,2,3,4,6,8])edge(s[i],s[i+1],sites.sprY,.87);
 for(let i=0;i<5;i++){
  // Keep the existing steps and profiles; lay the same metric texture on
  // their treads and risers so thin blocks don't stretch the stone sideways.
  const h=1.1-i*.18,y=.12+h/2,g=unit.clone().scale(3.1,h,.47),{position:p,normal:n,uv,color}=g.attributes;
  for(let k=0;k<p.count;k++){
   const x=p.getX(k),z=p.getZ(k),height=p.getY(k)+y;
   if(Math.abs(n.getY(k))>.8)uv.setXY(k,x*.49,z*.49+i*.19);
   else uv.setXY(k,(Math.abs(n.getX(k))>.8?z:x)*.49,height*.48);
   color.setXYZ(k,...springersFaceTint(height));
  }
  mesh(group,g,concrete,162.3+.08*i,y,-24.9+.39*i).rotation.y=-.24;
 }
}
export function makeWorld(scene,grid,data,maps,quality,sites,wetness,windowGain,nightFeatures,cloud={shade:{value:0},full:{value:0},time:{value:0}}){
 const group=new T.Group(),structures=new T.Group();scene.add(group);terrain(group,grid,maps,data,quality,wetness,nightFeatures,cloud);offshore(group,data,maps);
 const edges=pathEdges(data),build=buildings(structures,grid,data,maps,quality,windowGain,nightFeatures,wetness);
 buildStrand(structures,grid,data,maps,quality,nightFeatures,build.blockers,build.skateTracks);
 pathBenches(structures,grid,data,build,quality);
 const occupied=(b,x,z)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ&&b.test(x,z);
 for(const {kind,x,z} of nightFeatures.lights){const r=kind==='street'?.25:.20;build.blockers.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,test:(a,b)=>Math.hypot(a-x,b-z)<r});}
 makeHeadlandDetails(structures,grid,data,sites,nightFeatures,build.blockers);
 makeCoastalWayfinding(structures,data,(x,z)=>renderedGround(grid.terrain,x,z,quality),build.blockers,build.metal);
 buildSeaPole(structures,(x,z)=>renderedGround(grid.terrain,x,z,quality),build.blockers);
 const size=8,buckets=new Map(),cell=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size),none=[];
 // Blockers are bucketed in batches, because later passes (rocks, plants) add more.
 let bucketed=0;
 const bucketBlockers=()=>{
  for(;bucketed<build.blockers.length;bucketed++){
   const b=build.blockers[bucketed];
   for(let ix=Math.floor(b.minX/size);ix<=Math.floor(b.maxX/size);ix++)for(let iz=Math.floor(b.minZ/size);iz<=Math.floor(b.maxZ/size);iz++){
    const key=ix+','+iz;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(b);
   }
  }
 };
 bucketBlockers();
 const locals=(x,z)=>buckets.get(cell(x,z))||none;
 const blocks=(x,z)=>locals(x,z).some(b=>occupied(b,x,z));
 const blocksExceptRoof=(x,z,id)=>locals(x,z).some(b=>b.buildingId!==id&&occupied(b,x,z));
 const roofsNear=(x,z,reach=2.1)=>{
  const found=new Set();
  for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
   for(const b of buckets.get(i+','+j)||none)if(b.roof)found.add(b.roof);
  }
  return found;
 };
 // Roofs found by scanning the scene's own geometry are registered here, so
 // parkour works on buildings the map data never described.
 const addRoofSurface=(roof,bounds)=>{
  if(!roof||!bounds)return null;
  const b={buildingId:roof.id,roof,minX:bounds.minX,maxX:bounds.maxX,minZ:bounds.minZ,maxZ:bounds.maxZ,test:(x,z)=>roof.inside(x,z)};
  for(let ix=Math.floor(b.minX/size);ix<=Math.floor(b.maxX/size);ix++)for(let iz=Math.floor(b.minZ/size);iz<=Math.floor(b.maxZ/size);iz++){
   const k=ix+','+iz;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(b);
  }
  return b;
 };
 const skateBlocked=(x,z,owner)=>locals(x,z).some(b=>b.skateOwner!==owner&&occupied(b,x,z));
 const vaultable=(x,z)=>{const hit=locals(x,z).filter(b=>occupied(b,x,z));return hit.length&&hit.every(b=>b.vault)?Math.max(...hit.map(b=>b.vault)):0;};
 const vaultContact=(x,z,dx,dz)=>{
  const hit=locals(x,z).filter(b=>occupied(b,x,z));
  return hit.length&&hit.every(b=>b.vault)&&hit.some(b=>Math.abs(dx*b.nx+dz*b.nz)>.59);
 };
 const fenceContact=(x,z,dx,dz)=>{
  const hit=locals(x,z).filter(b=>occupied(b,x,z));if(!hit.length||!hit.every(b=>b.fence&&Math.abs(dx*b.nx+dz*b.nz)>.75))return 0;
  return Math.max(...hit.map(b=>b.fence));
 };
 // Footprint only, without the walk-into buffer: the camera may sit just outside a wall.
 const solidColumn=(x,z)=>locals(x,z).some(b=>b.solid?.(x,z));
 const narrowHeight=(x,z)=>{
  const hit=locals(x,z).filter(b=>occupied(b,x,z));return hit.length&&hit.every(b=>b.parkourRail)?Math.max(...hit.map(b=>b.parkourRail)):0;
 };
 const railContact=(x,z,dx,dz)=>{
  const hit=locals(x,z).filter(b=>occupied(b,x,z));if(!hit.length||!hit.every(b=>b.parkourRail&&Math.abs(dx*b.nx+dz*b.nz)>.79))return 0;
  return Math.max(...hit.map(b=>b.parkourRail));
 };
 const mantleContact=(x,z,dx,dz)=>{
  const hit=locals(x,z).filter(b=>occupied(b,x,z));if(!hit.length)return null;
  const {id}=hit[0];if(!hit.every(b=>b.mantle&&b.id===id&&Math.abs(dx*b.nx+dz*b.nz)>.79))return null;
  return {id,top:grid.terrain(x,z)+Math.max(...hit.map(b=>b.mantle+b.topOffset))};
 };
 const pavingAreas=data.areas.filter(a=>['pedestrian','parking','playground','breakwater'].includes(a[2])).map(a=>a[1]);
 const nearby=positionIndex(edges),townRoads=strandRoads(data);
 const walkway=(x,z)=>nearby(x,z)||z>316&&z<506&&x<-211&&x>-301&&strandDistance(x,z,townRoads)<9.1||pavingAreas.some(p=>pointInPolygon(x,z,p));
 smallDetails(structures,grid,data,build);bathingPlaces(structures,sites,grid,maps);fixtureMeshes(structures,nightFeatures,build.metal,build.accent,group);batchScenery(structures,group);
 const plants=nature(group,grid,maps,walkway,blocks,data,quality,build.blockers);
 bucketBlockers();
 return {benches:{solid:build.benchSolids||0,sample:build.benchSample||null},root:group,blocks,solidColumn,addRoofSurface,skateBlocked,skateTracks:build.skateTracks,plants,vaultable,vaultContact,fenceContact,railContact,narrowHeight,mantleContact,blocksExceptRoof,roofsNear,hardSurface:walkway};
}
