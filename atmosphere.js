import * as T from 'three';
export const SUN = new T.Vector3(.54,.62,.26).normalize();
const common=`
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise2(p)*.53+noise2(p*2.04+10.)*.26+noise2(p*4.17+23.)*.13+noise2(p*8.33+41.)*.06+noise2(p*16.7+56.)*.02;}
vec3 air(vec3 d,vec3 sun){
 float h=max(d.y,0.);float warm=pow(max(dot(d,sun),0.),3.);
 vec3 horizon=mix(vec3(.64,.75,.79),vec3(.92,.82,.61),warm*.65);
 vec3 colour=mix(horizon,vec3(.16,.38,.64),pow(h,.55));
 float sunEdge=max(dot(d,sun),0.);colour+=vec3(1.2,.75,.34)*pow(sunEdge,28.)*.48;
 return colour;
}`;
export function sky(scene,quality=true){
 const clouds=quality?`
 float cloud=smoothstep(.41,.69,fbm(p+fbm(p*.44)*3.))*smoothstep(0.,.19,h);
 float rim=clamp((fbm(p)-fbm(p+uSun.xz*.3))*4.+.48,0.,1.);`:`
 float drift=noise2(p*.44);
 vec2 warped=p+drift*3.;
 float cloud=smoothstep(.39,.71,noise2(warped)*.61+noise2(warped*2.04+10.)*.28+noise2(warped*4.17+23.)*.11)*smoothstep(0.,.19,h);
 float rim=clamp((drift-noise2(p*.44+uSun.xz*.13))*3.+.53,0.,1.);`;
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:{value:SUN},uTime:{value:0}},vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,fragmentShader:`varying vec3 vDir;uniform vec3 uSun;uniform float uTime;${common}
 void main(){vec3 d=normalize(vDir);vec3 c=air(d,uSun);float h=max(d.y,0.);vec2 p=d.xz/(h+.28)*3.4+vec2(5.32,13.1)+uTime*vec2(.004,.0013);
 ${clouds}
 vec3 cloudC=mix(vec3(.40,.46,.48),vec3(.92,.89,.81),rim+0.07);
 c=mix(c,cloudC,cloud*.89);float s=dot(d,uSun);c+=vec3(3.,2.16,1.35)*smoothstep(.99965,.9999,s);c+=vec3(.38,.23,.1)*pow(max(s,0.),210.);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.SphereGeometry(2400,32,20),mat);mesh.frustumCulled=false;mesh.renderOrder=90;scene.add(mesh);return mat;
}
export function sea(scene,grid,bounds,quality=true){
 const w=bounds.width,h=bounds.height;
 const data=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=4*(j*w+i), x=bounds.x0+i*bounds.step,z=bounds.z0+j*bounds.step,d=grid.sample(x,z,1);
  data[a]=Math.min(255,Math.max(0,Math.round(128+d*4)));data[a+3]=255;
 }
 const coast=new T.DataTexture(data,w,h,T.RGBAFormat);coast.minFilter=coast.magFilter=T.LinearFilter;coast.needsUpdate=true;
 const waterNormal=quality?`float v=waves(p);vec3 n=normalize(vec3(v-waves(p+vec2(.16,0.)),.58,v-waves(p+vec2(0.,.16))));`:`
 vec2 a=vec2(.39,.77),b=vec2(-1.1,.51),c0=vec2(.72,1.43),s0=vec2(2.9,2.1);
 vec2 grad=a*(.17*cos(dot(p,a)+uTime*1.7))+b*(.075*cos(dot(p,b)+uTime*1.45))+c0*(.075*cos(dot(p,c0)+uTime*2.05))+s0*(.024*cos(dot(p,s0)+uTime*2.8));
 vec3 n=normalize(vec3(-.16*grad.x,.58,-.16*grad.y));`;
 const material=new T.ShaderMaterial({uniforms:{uSun:{value:SUN},uCoast:{value:coast},uTime:{value:0},uBounds:{value:new T.Vector4(bounds.x0,bounds.z0,bounds.x1-bounds.x0,bounds.z1-bounds.z0)}},vertexShader:`varying vec3 vWorld;void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,fragmentShader:`varying vec3 vWorld;uniform sampler2D uCoast;uniform vec3 uSun;uniform vec4 uBounds;uniform float uTime;${common}
 float waves(vec2 p){float t=uTime;return sin(dot(p,vec2(.39,.77))+t*1.7)*.17+sin(dot(p,vec2(-1.1,.51))+t*1.45)*.075+sin(dot(p,vec2(.72,1.43))+t*2.05)*.075+sin(p.x*2.9+p.y*2.1+t*2.8)*.024+noise2((p+vec2(t*.56,0.))*5.)*.08;}
 void main(){vec2 p=vWorld.xz;vec2 uv=(p-uBounds.xy)/uBounds.zw;float d=-36.;if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.))))d=(texture2D(uCoast,uv).r*255.-128.)*.25;
 ${waterNormal}vec3 eye=normalize(cameraPosition-vWorld);float fres=pow(1.-max(dot(n,eye),0.),4.);
 vec3 reflected=reflect(-eye,n);vec3 c=mix(mix(vec3(.037,.16,.19),vec3(.09,.255,.225),1.-smoothstep(0.,26.,-d)),air(reflected,uSun),.15+fres*.52);
 float glint=pow(max(dot(reflected,uSun),0.),90.);c+=vec3(1.1,.83,.46)*glint*.65;
 // Only the shore strip can show foam. Skip those noise samples in the open sea.
 if(abs(d)<12.){
  float surge=sin(max(-d,0.)*.73-uTime*1.65+noise2(p*.22)*3.6);
  float breakup=noise2(p*1.45+uTime*.25)*.66+noise2(p*5.2)*.34;
  float foam=(1.-smoothstep(.1,12.,abs(d)))*smoothstep(.75,1.,surge)*smoothstep(.32,.71,breakup);
  foam+=smoothstep(-1.1,-.15,d)*(1.-smoothstep(0.,.65,d))*.43*breakup;
  c=mix(c,vec3(.72,.84,.79),clamp(foam*.85,0.,1.));
 }
 float fog=1.-exp(-length(cameraPosition-vWorld)*.00135);c=mix(c,air(normalize(vWorld-cameraPosition),uSun),fog*.88);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(4900,4900),material);mesh.rotation.x=-Math.PI/2;mesh.position.y=.4;mesh.renderOrder=40;scene.add(mesh);return material;
}
