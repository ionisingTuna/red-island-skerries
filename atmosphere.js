import * as T from 'three';
import {WATER} from './geography.js';
import {MOON_DIRECTION_GLSL,MOON_DISC_INNER_COS,MOON_DISC_OUTER_COS} from './moon-harbour.js';
const common=`
uniform float uOvercast,uNight,uLowSun;
const vec3 noonHorizon=vec3(.64,.75,.79), wetHorizon=vec3(.47,.54,.56), nightHorizon=vec3(.024,.040,.067);

float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise2(p)*.53+noise2(p*2.04+10.)*.26+noise2(p*4.17+23.)*.13+noise2(p*8.33+41.)*.06+noise2(p*16.7+56.)*.02;}
vec3 air(vec3 d,vec3 sun){
 float h=max(d.y,0.);float warm=pow(max(dot(d,sun),0.),3.);
 vec3 horizon=mix(noonHorizon,vec3(.94,.69,.47),warm*(.13+uLowSun*.55));
 vec3 colour=mix(horizon,vec3(.16,.38,.64),pow(h,.55));
 float sunEdge=max(dot(d,sun),0.);colour+=vec3(1.2,.75,.34)*pow(sunEdge,28.)*.48;
 colour=mix(colour,mix(wetHorizon,vec3(.32,.39,.43),pow(h,.55)),uOvercast);
 return mix(colour,mix(nightHorizon,vec3(.009,.018,.037),pow(h,.47)),uNight);
}`;
export function environmentUniforms(sun){return {uSun:{value:sun},uOvercast:{value:0},uNight:{value:0},uLowSun:{value:0},uFog:{value:.00074}};}
export function horizonColour(out,overcast,night){return out.setRGB(.64+(.47-.64)*overcast,.75+(.54-.75)*overcast,.79+(.56-.79)*overcast).lerp(nightFog,night);}
const nightFog=new T.Color().setRGB(.024,.040,.067);

export function sky(scene,lighting,quality=true){
 const clouds=quality?`
 float cloud=smoothstep(.41,.69,fbm(p+fbm(p*.44)*3.))*smoothstep(0.,.19,h);
 float rim=clamp((fbm(p)-fbm(p+uSun.xz*.3))*4.+.48,0.,1.);`:`
 float drift=noise2(p*.44);
 vec2 warped=p+drift*3.;
 float cloud=smoothstep(.39,.71,noise2(warped)*.61+noise2(warped*2.04+10.)*.28+noise2(warped*4.17+23.)*.11)*smoothstep(0.,.19,h);
 float rim=clamp((drift-noise2(p*.44+uSun.xz*.13))*3.+.53,0.,1.);`;
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{...lighting,uTime:{value:0}},vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,fragmentShader:`varying vec3 vDir;uniform vec3 uSun;uniform float uTime;${common}
 void main(){vec3 d=normalize(vDir);vec3 c=air(d,uSun);float h=max(d.y,0.);vec2 p=d.xz/(h+.28)*3.4+vec2(5.32,13.1)+uTime*vec2(.004,.0013);
 ${clouds}
 vec3 cloudC=mix(vec3(.40,.46,.48),vec3(.87,.84,.77),rim+0.07);
 cloudC=mix(cloudC,mix(wetHorizon,vec3(.36,.40,.41),rim),uOvercast);
 cloudC=mix(cloudC,vec3(.020,.032,.054),uNight);
 c=mix(c,cloudC,cloud*.89);float s=dot(d,uSun),strength=(1.-uOvercast)*(1.-uNight);
 c+=(vec3(3.,2.16,1.35)*smoothstep(.99965,.9999,s)+vec3(.38,.23,.1)*pow(max(s,0.),210.)+vec3(.20,.13,.06)*pow(max(s,0.),18.))*strength;
 // Stars only on a clear night, fading into the horizon haze and cloud cover.
 vec3 cell=floor(d*110.);
 float starHash=hash(cell.xy+cell.z*19.19);
 float star=smoothstep(.30,.04,length(fract(d*110.)-.5))*step(.992,starHash);
 float twinkle=.72+.28*sin(uTime*(1.5+starHash*3.)+starHash*40.);
 c+=vec3(.82,.88,1.)*star*twinkle*uNight*(1.-uOvercast*.82)*smoothstep(.015,.22,h)*.85;
 // Lunar disc and soft halo share the sea moon-glint direction.
 float md=dot(d,${MOON_DIRECTION_GLSL}),mVis=uNight*(1.-uOvercast*.78);
 c+=(vec3(.92,.95,1.)*smoothstep(${MOON_DISC_OUTER_COS.toFixed(4)},${MOON_DISC_INNER_COS.toFixed(4)},md)+vec3(.42,.50,.66)*pow(max(md,0.),96.)*.34)*mVis;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.SphereGeometry(2400,32,20),mat);mesh.frustumCulled=false;mesh.renderOrder=90;scene.add(mesh);return mat;
}
export function sea(scene,grid,bounds,lighting,quality=true){
 const w=bounds.width,h=bounds.height;
 // Shore distance is a single normalized byte; no unused colour channels.
 const data=new Uint8Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=j*w+i, x=bounds.x0+i*bounds.step,z=bounds.z0+j*bounds.step,d=grid.sample(x,z,1);
  data[a]=Math.min(255,Math.max(0,Math.round(128+d*4)));
 }
 const coast=new T.DataTexture(data,w,h,T.RedFormat);coast.minFilter=coast.magFilter=T.LinearFilter;coast.needsUpdate=true;
 const waterNormal=`
 // Band-limit the surface slopes before reflecting the sky. Narrow highlights
 // otherwise race across sub-pixel wave crests even with a slow phase clock.
 vec2 a=vec2(.21,.42),b=vec2(-.45,.19),r=vec2(.68,1.10);
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float swellFade=1.-smoothstep(.8,3.4,footprint);
 float rippleFade=1.-smoothstep(.19,1.0,footprint);
 vec2 grad=swellFade*(a*(.155*cos(dot(p,a)+uTime*1.7))+b*(.090*cos(dot(p,b)+uTime*1.45)));
 grad+=(1.-uLite*.55)*rippleFade*r*(.019*cos(dot(p,r)+uTime*2.05));
 vec3 n=normalize(vec3(-${quality?'.19':'.16'}*grad.x,.58,-${quality?'.19':'.16'}*grad.y));`;
 const material=new T.ShaderMaterial({uniforms:{...lighting,uCoast:{value:coast},uLite:{value:0},uTime:{value:0},uBounds:{value:new T.Vector4(bounds.x0,bounds.z0,bounds.x1-bounds.x0,bounds.z1-bounds.z0)}},vertexShader:`varying vec3 vWorld;void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,fragmentShader:`varying vec3 vWorld;uniform sampler2D uCoast;uniform vec3 uSun;uniform vec4 uBounds;uniform float uTime,uFog,uLite;${common}

 void main(){vec2 p=vWorld.xz;vec2 uv=(p-uBounds.xy)/uBounds.zw;float d=-36.;if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.))))d=(texture2D(uCoast,uv).r*255.-128.)*.25;
 ${waterNormal}vec3 eye=normalize(cameraPosition-vWorld);float fres=pow(1.-max(dot(n,eye),0.),4.);
 vec3 reflected=reflect(-eye,n);vec3 c=mix(mix(vec3(.037,.16,.19),vec3(.09,.255,.225),1.-smoothstep(0.,26.,-d)),air(reflected,uSun),.15+fres*.52);
 // Use a broad diffuse crest in the shallows. Its positive phase speed takes
 // each band toward smaller shore distances without adding specular glints.
 float depth=max(-d,0.);
 float swellPhase=depth*.51+uTime*2.62+2.96+.32*sin(dot(p,vec2(.055,.083)));
 float swellCover=smoothstep(.25,2.25,depth)*(1.-smoothstep(16.,29.,depth));
 float swellDetail=1.-smoothstep(.27,1.35,fwidth(swellPhase));
 float swellLight=cos(swellPhase)*.76+cos(swellPhase*2.+.25)*.22;
 c+=vec3(.68,.87,.86)*swellLight*swellCover*swellDetail*.062;
 c*=mix(1.,.155,uNight);
 float sunAngle=max(dot(reflected,uSun),0.);
 float glint=pow(sunAngle,38.);c+=vec3(1.1,.83,.46)*glint*.28*(1.-uOvercast)*(1.-uNight);
 // A soft sun streak keeps the water luminous without blinking highlights.
 float streak=pow(sunAngle,12.)*mix(.82,1.,noise2(p*.20));
 c+=vec3(.92,.72,.42)*streak*.13*(1.-uOvercast)*(1.-uNight);
 vec3 moon=${MOON_DIRECTION_GLSL};
 float moonGlint=pow(max(dot(reflected,moon),0.),63.);
 c+=vec3(.62,.72,.88)*moonGlint*.34*uNight*(1.-uOvercast*.75);
 // Keep the suggestion of whitecaps in overcast weather, without sharp speckles.
 float caps=smoothstep(.67,.95,noise2(p*.43+uTime*.06));
 c=mix(c,mix(vec3(.72,.80,.78),vec3(.10,.13,.15),uNight),caps*uOvercast*.055*rippleFade);
 // Use diffuse light under the shallows instead of bright moving caustic webs.
 float shallow=(1.-smoothstep(1.,8.,-d))*(1.-smoothstep(-.5,1.5,d));
 if(shallow>0.&&swellFade>0.){
  float lightPatch=noise2(p*.46+vec2(.045,-.028)*uTime);
  c+=vec3(.35,.60,.53)*lightPatch*shallow*swellFade*.026*(1.-uOvercast*.68)*(1.-uNight*.88);
 }
 // The breaking wash follows the same crest toward shore. Large, stable
 // patches break up the foam rather than a second scrolling texture.
 if(d<.7&&depth<11.&&swellDetail>0.){
  float foamBelt=(1.-smoothstep(5.5,11.,depth))*(1.-smoothstep(.06,.70,d));
  float foamCrest=smoothstep(.49,.97,cos(swellPhase));
  float foamPatch=mix(.45,1.,smoothstep(.24,.79,noise2(p*.31)));
  float washAmount=foamBelt*foamCrest*foamPatch*swellDetail*.28;
  c=mix(c,mix(vec3(.69,.77,.73),vec3(.058,.076,.089),uNight),washAmount*mix(1.,.17,uNight));
 }
 // A narrow broken wash breathes at the edge instead of sending bright bands
 // across several metres of water. The water plane and collision stay fixed.
 float edgeAA=max(.04,fwidth(d));
 if(abs(d)<2.5&&swellFade>0.){
  float span=noise2(p*.21),broken=smoothstep(.32,.68,noise2(p*.82));
  float wash=sin(uTime*1.58+span*2.4);
  float edge=abs(d+.40+(span-.5)*.36+wash*.085);
  float lace=(1.-smoothstep(.10,.63+edgeAA,edge))*broken*swellFade;
  c=mix(c,mix(vec3(.76,.88,.82),vec3(.055,.072,.085),uNight),lace*(.115+.025*wash)*mix(1.,.10,uNight));
 }
 float dist=length(cameraPosition-vWorld)*uFog;float fog=1.-exp(-dist*dist);c=mix(c,air(normalize(vWorld-cameraPosition),uSun),fog*.92);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(4900,4900),material);mesh.rotation.x=-Math.PI/2;mesh.position.y=WATER;mesh.renderOrder=40;scene.add(mesh);return material;
}
