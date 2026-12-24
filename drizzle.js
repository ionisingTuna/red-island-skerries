import * as T from 'three';
// One short-range wind-driven rain layer. It does not change collision.
export function windVectorAt(clock = 0, { reduced = false } = {}) {
 const t = reduced ? clock * 0.25 : clock;
 const wx = 0.16 + Math.sin(t * 0.42) * 0.14 + Math.cos(t * 0.19) * 0.07;
 const wz = 0.06 + Math.cos(t * 0.37) * 0.09;
 return [wx, wz];
}
export function drizzle(scene,enabled){
 if(!enabled)return {update(){},wind:[0,0]};
 const g=new T.BufferGeometry(),p=[],seeds=[];let rng=456329;
 const next=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
 for(let i=0;i<240;i++){
  const x=(next()-.5)*19,y=next(),z=(next()-.5)*19;
  for(let a=0;a<2;a++){p.push(x,y,z);seeds.push(a*.14);}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aTail',new T.Float32BufferAttribute(seeds,1));
 const t={value:0},uWind={value:new T.Vector2(0.16,0.06)};
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{uTime:t,uWind},
 vertexShader:`uniform float uTime;uniform vec2 uWind;attribute float aTail;varying float vFade;void main(){
 float y=fract(position.y-uTime*1.58)*8.-2.;
 float driftX=uWind.x*(y+aTail*1.6)+uWind.x*sin(uTime*1.2)*0.25;
 float driftZ=uWind.y*(y+aTail*1.6)+uWind.y*cos(uTime*1.1)*0.25;
 vec3 p=vec3(position.x+driftX,y+aTail,position.z+driftZ);
 vec4 v=modelViewMatrix*vec4(p,1.);vFade=smoothstep(.33,1.8,-v.z)*(1.-smoothstep(3.2,9.,length(v.xyz)));
 gl_Position=projectionMatrix*v;}`,
 fragmentShader:`varying float vFade;void main(){gl_FragColor=vec4(.69,.76,.78,.24*vFade);}`});
 const mesh=new T.LineSegments(g,m);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=86;scene.add(mesh);
 const state={wind:[0.16,0.06]};
 return {
  get wind(){return state.wind;},
  update(active,camera,clock,reduced=false){
   mesh.visible=active;
   if(active){
    const [wx,wz]=windVectorAt(clock,{reduced});
    state.wind=[wx,wz];
    uWind.value.set(wx,wz);
    mesh.position.copy(camera.position);
    t.value=clock;
   }
  }
 };
}
