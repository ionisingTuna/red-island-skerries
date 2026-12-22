import * as T from 'three';
// One short-range visual layer. It does not change collision or simulate puddles.
export function drizzle(scene,enabled){
 if(!enabled)return {update(){}};
 const g=new T.BufferGeometry(),p=[],seeds=[];let rng=456329;
 const next=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
 for(let i=0;i<220;i++){
  const x=(next()-.5)*19,y=next(),z=(next()-.5)*19;
  for(let a=0;a<2;a++){p.push(x,y,z);seeds.push(a*.13);}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aTail',new T.Float32BufferAttribute(seeds,1));
 const t={value:0},m=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{uTime:t},
 vertexShader:`uniform float uTime;attribute float aTail;varying float vFade;void main(){
 float y=fract(position.y-uTime*1.42)*8.-2.;
 vec3 p=vec3(position.x+y*.12+aTail*.12,y+aTail,position.z+y*.06);
 vec4 v=modelViewMatrix*vec4(p,1.);vFade=smoothstep(.33,1.8,-v.z)*(1.-smoothstep(3.2,9.,length(v.xyz)));
 gl_Position=projectionMatrix*v;}`,
 fragmentShader:`varying float vFade;void main(){gl_FragColor=vec4(.69,.76,.78,.21*vFade);}`});
 const mesh=new T.LineSegments(g,m);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=86;scene.add(mesh);
 return {update(active,camera,clock){mesh.visible=active;if(active){mesh.position.copy(camera.position);t.value=clock;}}};
}
