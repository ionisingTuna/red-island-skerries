import {rigWardrobe} from './hiker-wardrobe.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {angleDifference,clamp} from './geography.js';
import {WALK_PACE,SPRINT_PACE,advanceGait,turnStep} from './mobility.js';
import {hiker} from './hiker.js';
import {softenNoseColour} from './hiker-colour.js';
import hikerAsset from './red-hiker.glb?url';

async function loadGLB(){
 const loader=new GLTFLoader();
 // The hosted game sandbox permits data: images but not GLTFLoader's blob: image fetches.
 loader.register(parser=>({ name:'RedIslandInlineTexture', async beforeRoot(){
  parser.textureLoader=new T.TextureLoader(parser.options.manager);
  await Promise.all((parser.json.images||[]).map(async image=>{
   if(image.bufferView===undefined)return;
   const bytes=new Uint8Array(await parser.getDependency('bufferView',image.bufferView));let encoded='';
   for(let i=0;i<bytes.length;i+=12288)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)));
   image.uri=`data:${image.mimeType};base64,${encoded}`;delete image.bufferView;
  }));
 }}));
 if(hikerAsset.startsWith('data:'))return loader.parseAsync(Uint8Array.from(atob(hikerAsset.slice(hikerAsset.indexOf(',')+1)),c=>c.charCodeAt(0)).buffer,'');
 return loader.loadAsync(hikerAsset);
}
export function dustShadow(scene,sun){
 const axis=new T.Vector2(-sun.x,-sun.z).normalize();
 const geometry=new T.PlaneGeometry(3.52,3.52,6,6).rotateX(-Math.PI/2),vertices=geometry.attributes.position;
 const offsets=Array.from({length:vertices.count},(_,i)=>[vertices.getX(i),vertices.getZ(i)]);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{strength:{value:.30},sunAxis:{value:axis},footAxis:{value:new T.Vector2(1,0)}},vertexShader:'varying vec2 p;void main(){p=(uv-.5)*vec2(3.52,-3.52);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec2 p;uniform float strength;uniform vec2 sunAxis,footAxis;
 void main(){
  float split=dot(p,footAxis),stride=dot(p,vec2(-footAxis.y,footAxis.x));
  float feet=exp(-22.*pow(abs(split)-.114,2.)-15.*stride*stride);
  float along=dot(p,sunAxis),across=dot(p,vec2(-sunAxis.y,sunAxis.x));
  float castShade=(1.-smoothstep(.27,1.,length(vec2((along-.55)/.98,across/.40))));
  gl_FragColor=vec4(.055,.055,.043,strength*(.64*feet+.43*castShade));
 }`});
 const mesh=new T.Mesh(geometry,material);mesh.renderOrder=1;mesh.frustumCulled=false;scene.add(mesh);
 let lastX=Infinity,lastZ=Infinity,lightScale=1;
 return {setLight(dir,direct,night){axis.set(-dir.x,-dir.z).normalize();lightScale=night?.61:direct<.4?.72:1;},update(x,z,facing,airborne,surface,visible){
  mesh.visible=visible;if(!visible)return;
  material.uniforms.footAxis.value.set(Math.cos(facing),-Math.sin(facing));
  material.uniforms.strength.value=.54*lightScale/(1+Math.max(0,airborne)*3.6);
  if(Math.hypot(lastX-x,lastZ-z)<.025)return;lastX=x;lastZ=z;
  const base=surface(x,z);mesh.position.set(x,base,z);
  for(let i=0;i<offsets.length;i++){const [dx,dz]=offsets[i];vertices.setY(i,surface(x+dx,z+dz)-base+.022);}
  vertices.needsUpdate=true;
 }};
}
// Catch errors as soon as the request starts; terrain loading may still be in flight.
export function preloadTrailCharacter(){
 return loadGLB().then(asset=>({asset}),error=>({error}));
}
export async function trailCharacter(scene,nightFeatures,wetness={value:0},loading=preloadTrailCharacter()){
 const wardrobe=rigWardrobe(wetness);
 const {asset,error}=await loading;
 if(!asset){console.warn('Using lightweight fallback hiker',error);return {...hiker(scene,wetness),model:'fallback'};}
 let detail=false;const checked=new Set(),litMaterials=new Set();asset.scene.traverse(o=>{
  if(!o.isMesh)return;
  for(const material of [].concat(o.material)){
   if(material?.isMeshStandardMaterial&&!litMaterials.has(material)){litMaterials.add(material);nightFeatures?.addFloor(material);wardrobe.mark(material);}
   const map=material?.map,img=map?.image;if(!img?.width)continue;detail=true;
   if(checked.has(map)||img.width!==768||img.height!==768)continue;checked.add(map);
   // One texture upload at startup: no extra material, shader branch or per-frame work.
   try{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(img,0,0);const pixels=g.getImageData(0,0,c.width,c.height);
    if(softenNoseColour(pixels.data,c.width,c.height)){g.putImageData(pixels,0,0);map.image=c;map.needsUpdate=true;}
   }catch{/* Play with the original atlas if an embedded browser cannot read a canvas. */}
  }
 });
 if(!detail){console.warn('Hiker textures did not load');return {...hiker(scene,wetness),model:'fallback'};}
 const model=asset.scene,root=new T.Group(),frame=new T.Group();root.add(frame);frame.add(model);scene.add(root);
 const box=new T.Box3().setFromObject(model,true),h=box.max.y-box.min.y,s=1.80/h;model.scale.multiplyScalar(s);model.position.y-=box.min.y*s;
 model.traverse(o=>{if(o.isMesh||o.isSkinnedMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 const B=name=>model.getObjectByName(name),bones={head:B('Head'),hips:B('Hips'),body:B('Spine'),left:B('LeftUpLeg'),right:B('RightUpLeg'),kneeL:B('LeftLeg'),kneeR:B('RightLeg'),armL:B('LeftArm'),armR:B('RightArm'),foreL:B('LeftForeArm'),foreR:B('RightForeArm')};
 if(!bones.hips||!bones.right||!bones.armR)throw new Error('Playable hiker rig is missing joints');
 // Relax the bind pose's raised arms to a standing posture in model coordinates.
 model.updateMatrixWorld(true);
 for(const [upper,lower,side] of [[bones.armL,bones.foreL,1],[bones.armR,bones.foreR,-1]]){
  if(!upper||!lower)continue;
  const shoulder=upper.getWorldPosition(new T.Vector3()),elbow=lower.getWorldPosition(new T.Vector3()),arm=elbow.sub(shoulder).normalize();
  const down=new T.Vector3(Math.sign(arm.x||side)*.15,-.98,.10).normalize();
  const rot=new T.Quaternion().setFromUnitVectors(arm,down),parent=upper.parent.getWorldQuaternion(new T.Quaternion());
  upper.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
  model.updateMatrixWorld(true);
 }
 // The board rests vertically in the backpack's carry straps, and follows the torso's sway.
 const packSocket=new T.Group();packSocket.position.set(.018,1.20,-.413);packSocket.rotation.set(Math.PI/2,0,-.15,'YXZ');
 frame.add(packSocket);root.updateMatrixWorld(true);(bones.body??frame).attach(packSocket);
 const standing=Object.fromEntries(Object.entries(bones).filter(([,b])=>b).map(([key,b])=>[key,b.quaternion.clone()]));
 const idx=new T.Vector3(1,0,0), idy=new T.Vector3(0,1,0), idz=new T.Vector3(0,0,1), turn=new T.Quaternion();
 const pose=(name,r,p=0,y=0)=>{const bone=bones[name];if(!bone)return;bone.quaternion.copy(standing[name]).multiply(turn.setFromAxisAngle(idx,r)).multiply(turn.setFromAxisAngle(idy,p)).multiply(turn.setFromAxisAngle(idz,y));};
 const layer=(name,r,p=0,y=0)=>{const bone=bones[name];if(!bone)return;
  bone.quaternion.multiply(turn.setFromAxisAngle(idx,r)).multiply(turn.setFromAxisAngle(idy,p)).multiply(turn.setFromAxisAngle(idz,y));};
 const hands=[B('LeftHand'),B('RightHand')],upper=[bones.armL,bones.armR],lower=[bones.foreL,bones.foreR];
 const sh=new T.Vector3(),el=new T.Vector3(),wr=new T.Vector3(),goal=new T.Vector3(),direction=new T.Vector3(),pole=new T.Vector3(),desired=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3();
 const swing=new T.Quaternion(),parentQ=new T.Quaternion(),inverseQ=new T.Quaternion(),identity=new T.Quaternion(),handError=[0,0];
 function aimJoint(joint,origin,oldEnd,newEnd,strength){
  from.copy(oldEnd).sub(origin).normalize();to.copy(newEnd).sub(origin).normalize();
  swing.setFromUnitVectors(from,to);joint.parent.getWorldQuaternion(parentQ);
  swing.premultiply(inverseQ.copy(parentQ).invert()).multiply(parentQ);
  swing.slerp(identity,1-strength);joint.quaternion.premultiply(swing);joint.updateWorldMatrix(false,true);
 }
 function gripRoof(grip){
  if(hands.some(b=>!b)||lower.some(b=>!b)||upper.some(b=>!b))return;
  root.updateWorldMatrix(true,true);
  const a=upper[0].getWorldPosition(sh),b=upper[1].getWorldPosition(el);
  const leftSign=Math.sign((a.x-b.x)*grip.ux+(a.z-b.z)*grip.uz)||1;
  for(let i=0;i<2;i++){
   const side=leftSign*(i===0?1:-1);
   goal.set(grip.x+grip.ux*.23*side,grip.y,grip.z+grip.uz*.23*side);
   upper[i].getWorldPosition(sh);lower[i].getWorldPosition(el);hands[i].getWorldPosition(wr);
   const arm=sh.distanceTo(el),fore=el.distanceTo(wr),distance=clamp(sh.distanceTo(goal),Math.abs(arm-fore)+.002,arm+fore-.004);
   direction.copy(goal).sub(sh).normalize();pole.set(grip.ux*side*.65,-.8,grip.uz*side*.65);
   pole.addScaledVector(direction,-pole.dot(direction)).normalize();
   const along=(arm*arm-fore*fore+distance*distance)/(2*distance);
   desired.copy(sh).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,arm*arm-along*along)));
   aimJoint(upper[i],sh,el,desired,grip.strength);
   lower[i].getWorldPosition(el);hands[i].getWorldPosition(wr);aimJoint(lower[i],el,wr,goal,grip.strength);
   handError[i]=hands[i].getWorldPosition(wr).distanceTo(goal);
  }
 }
 const mixer=new T.AnimationMixer(model);
 const v=(name)=>asset.animations.find(a=>a.name.toLowerCase()===name);
 const walk=mixer.clipAction(v('walk')),run=mixer.clipAction(v('run'));
 for(const a of [walk,run])a.play().setEffectiveWeight(0);
 const geometryNames=['Hips.position'];
 // Keep mocap vertical weight shift, but prevent residual horizontal root drift.
 for(const a of [walk,run])for(const tr of a.getClip().tracks)if(geometryNames.some(n=>tr.name.endsWith(n))){const x=tr.values[0],z=tr.values[2];for(let i=0;i<tr.values.length;i+=3){tr.values[i]=x;tr.values[i+2]=z;}}
 const neutralHips=bones.hips.position.clone(),turnDebug={rate:0,pivot:0,left:0,right:0,lean:0,look:0};
 let weight=0,fast=0,gait=0,pivotPhase=0,twist=0,bank=0,pivot=0,brakePose=0,lastSpeed=0;
 const resetMotion=()=>{weight=fast=gait=pivotPhase=twist=bank=pivot=brakePose=lastSpeed=0;};
 return {root,packSocket,model:'rigged',setWardrobe:wardrobe.set,resetMotion,gaitPhase:()=>gait,turnPose:()=>({...turnDebug}),roofHandError:()=>hands.every(Boolean)?[...handError]:null,update(dt,speed,face,extras={}){
  const {mode='walk',lean=0,phase=0,swim=0,pushWeight=0,brake=0,roll=0,metres=0,deckTurn=0,packGesture=0,roofGrip=null,weaponHold=0,weaponSwing=0,sprintJump=0}=extras;
  let contact=false;
  const board=mode==='skate'||mode==='ollie'||mode==='kickflip'||mode==='grind'||mode==='skate-land';
  const special=board||mode==='vault'||mode==='climb'||mode==='mantle'||mode==='roof-grab'||mode==='roof-drop'||mode==='wall-run'||mode==='jump'||mode==='fence'||mode==='rail'||mode==='swim';
  const yawDelta=special?angleDifference(root.rotation.y,face)*(-Math.expm1(-16*dt)):turnStep(root.rotation.y,face,dt);
  root.rotation.y+=yawDelta;
  const turnRate=dt>0?yawDelta/dt:0,pace=clamp(speed/WALK_PACE,0,1);
  const shift=dt>0?clamp((lastSpeed-speed)*.014/dt,0,1):0;lastSpeed=speed;
  if(special){twist=bank=pivot=brakePose=pivotPhase=0;}
  else{
   const gap=angleDifference(root.rotation.y,face);
   twist=T.MathUtils.damp(twist,clamp(gap*.34+turnRate*.045,-.50,.50),17,dt);
   bank=T.MathUtils.damp(bank,clamp(-turnRate*.032,-.23,.23)*pace,12,dt);
   pivot=T.MathUtils.damp(pivot,clamp(Math.abs(turnRate)*.57,0,1)*(1-clamp(speed/.8,0,1)),17,dt);
   brakePose=T.MathUtils.damp(brakePose,shift,12,dt);
   if(pivot<.018&&Math.abs(turnRate)<.05)pivotPhase=0;
   else pivotPhase=(pivotPhase+Math.abs(yawDelta)*2.05)%(2*Math.PI);
  }
  let left=0,right=0;
  weight=T.MathUtils.damp(weight,special?0:clamp(speed/.8,0,1),13,dt);
  fast=T.MathUtils.damp(fast,clamp((speed-WALK_PACE*.92)/(SPRINT_PACE-WALK_PACE),0,1),8,dt);
  frame.rotation.set(0,0,0);frame.position.set(0,0,0);
  // Reset the idle skeleton before sampling tracks, then layer the non-gait modes below.
  bones.hips.position.copy(neutralHips);
  for(const [n,b] of Object.entries(bones))if(b)b.quaternion.copy(standing[n]);
  if(special){
   walk.setEffectiveWeight(0);run.setEffectiveWeight(0);mixer.update(0);
   if(mode==='skate'){
    const rolling=clamp(roll/5,0,1),push=pushWeight*Math.max(0,Math.sin(phase)),returning=pushWeight*Math.max(0,-Math.sin(phase));
    const crouch=brake*.38+push*.16+rolling*.09;
    frame.rotation.set(.05*rolling+.12*push-.09*brake,-.68,lean*.17);
    frame.position.set(lean*.047,.068-crouch*.079,0);
    pose('hips',-.07-crouch*.17,.08,lean*.07);pose('body',.15+push*.18-brake*.22,0,.13*lean);pose('head',-.08-.11*push,.30,.025*lean);
    pose('left',-.26-crouch*.27,0,.09);pose('kneeL',.40+crouch*.55);
    pose('right',-.10+push*.59-returning*.20-brake*.11,.12,-.10-push*.10);pose('kneeR',.32+returning*.59+brake*.30+push*.04);
    pose('armL',-.17+push*.22,0,-.19-lean*.14-brake*.15);pose('armR',.19-push*.26,0,.18-lean*.14+brake*.18);
    pose('foreL',-.12-.23*brake);pose('foreR',-.12-.21*brake);
   }else if(board){
    const tuck=mode==='kickflip'?1.14*Math.sin(Math.PI*phase):mode==='ollie'?Math.sin(Math.PI*phase):0,grind=mode==='grind'?1:0,hit=mode==='skate-land'?Math.sin(Math.PI*phase):0;
    const squat=.24+.74*tuck+.44*grind+.76*hit,reach=.57*tuck+.75*grind+.65*hit,rock=grind*Math.sin(phase*Math.PI*3)*.035;
    frame.rotation.set(.06+.12*hit,deckTurn-.68,rock);frame.position.set(0,.057-.18*squat,0);
    pose('hips',-.19*squat,.08,.11*rock);pose('body',.13+.18*squat,deckTurn*-.18,.11*rock);pose('head',-.14,.30-deckTurn*.27);
    pose('left',-.26-.68*squat,0,.12);pose('right',-.14-.57*squat,.12,-.13);
    pose('kneeL',.38+.92*squat);pose('kneeR',.33+.82*squat);
    pose('armL',.10+.70*reach,.04,-.27-.62*reach);pose('armR',.20+.45*reach,-.05,.28+.66*reach);
    pose('foreL',-.20-.18*reach);pose('foreR',-.25-.12*reach);
   }else if(mode==='swim'){
    const a=Math.sin(phase),b=Math.sin(phase+Math.PI),kick=Math.sin(phase*2),w=swim;
    frame.rotation.x=1.30*w;frame.position.y=-.16*w;
    pose('body',.10*w);pose('head',-.62*w);
    pose('armL',(2.6+1.2*a)*w,0,-.18*w);pose('armR',(2.6+1.2*b)*w,0,.18*w);
    pose('foreL',(-.35+.30*a)*w);pose('foreR',(-.35+.30*b)*w);
    pose('left',.30*kick*w);pose('right',-.30*kick*w);pose('kneeL',(.28+.18*kick)*w);pose('kneeR',(.28-.18*kick)*w);
   }else if(mode==='mantle'||mode==='roof-grab'){
    const ramp=(a,b)=>clamp((phase-a)/(b-a),0,1),reach=ramp(0,.24)*(1-ramp(.60,.83)),pull=ramp(.25,.51)*(1-ramp(.73,.95)),step=ramp(.42,.63)*(1-ramp(.75,.96));
    frame.rotation.x=.25*pull;pose('body',.18*pull);pose('head',-.21*reach);
    pose('armL',1.84*reach+.52*pull,0,-.16*reach);pose('armR',1.84*reach+.44*pull,0,.16*reach);
    pose('foreL',-.65*pull-.18*reach);pose('foreR',-.70*pull-.16*reach);
    pose('left',-1.45*step,0,.06*pull);pose('right',-.75*pull,0,-.06*pull);pose('kneeL',1.62*step);pose('kneeR',1.10*pull);if(roofGrip)gripRoof(roofGrip);
   }else if(mode==='fence'||mode==='rail'){
    const window=(a,b)=>Math.sin(Math.PI*clamp((phase-a)/(b-a),0,1)),tuck=window(.06,.92),lead=window(.10,.82),trail=window(.21,.94);
    frame.rotation.x=.41*tuck;pose('body',.12*tuck);pose('head',-.14*tuck);
    pose('left',-1.21*lead,0,.12*lead);pose('right',-.96*trail,0,-.08*trail);pose('kneeL',1.60*lead);pose('kneeR',1.38*trail);
    pose('armL',.72*tuck,0,-.16*tuck);pose('armR',.39*tuck,0,.20*tuck);pose('foreL',-.51*tuck);pose('foreR',-.46*tuck);
   }else if(mode==='jump'||mode==='roof-drop'){
    // A standing jump tucks both legs; a sprint jump drives one knee high and
    // lets the trailing leg fold behind, with the arms countering the drive.
    const arc=Math.sin(Math.PI*phase),land=clamp((phase-.72)/.28,0,1),run=clamp(sprintJump,0,1),air=arc*(1-land*.62);
    frame.rotation.x=(.10+.26*run)*air;
    pose('left',-(.62+.46*run)*air-.18*land,0,(.04+.03*run)*air);
    pose('right',(-.42+.92*run)*air+.16*land,0,-(.04+.02*run)*air);
    pose('kneeL',(1.04+.58*run)*air+.20*land);
    pose('kneeR',(.86+.34*run)*air+.16*land);
    pose('armL',(.77+.58*run)*air,0,-(.22+.10*run)*air);
    pose('armR',(.69-.96*run)*air,0,(.22+.10*run)*air);
    pose('foreL',-(.37+.32*run)*air);pose('foreR',-(.35+.18*run)*air);
    pose('body',(.06+.10*run)*air);pose('head',-(.05+.11*run)*air);
   }else if(mode==='wall-run'){
    // Running up a face: the chest stays close to the wall, both hands reach
    // ahead for the ledge, and the legs drive in quick alternating steps.
    const drive=Math.sin(phase*Math.PI*3);
    frame.rotation.x=.16;
    pose('body',.12);pose('head',-.26);
    pose('armL',1.62+.22*drive,0,-.22);pose('armR',1.48-.22*drive,0,.22);
    pose('foreL',-.52);pose('foreR',-.58);
    pose('left',-1.02-.38*drive,0,.10);pose('right',-.80+.38*drive,0,-.10);
    pose('kneeL',1.46+.34*drive);pose('kneeR',1.22-.34*drive);
   }else{
    const arc=Math.sin(phase*Math.PI),climb=mode==='climb',lead=Math.sin(Math.PI*Math.min(1,phase*1.30)),trail=Math.sin(Math.PI*Math.max(0,(phase-.16)/.84));
    frame.rotation.x=arc*(climb?.36:.34);
    pose('left',-1.16*lead,0,.08*arc);pose('right',-.72*trail,0,-.08*arc);pose('kneeL',1.42*lead);pose('kneeR',1.19*trail);
    pose('armL',.61*lead,0,-.23*arc);pose('armR',.47*trail,0,.23*arc);pose('foreL',-.49*lead);pose('foreR',-.43*trail);
   }
  } else {
   const step=advanceGait(gait,metres,fast);gait=step.phase;contact=step.contact&&speed>.55;
   // Align the two clips at left-foot touchdown before blending their poses.
   const cycle=(gait+5/24)%1;
   walk.time=cycle*walk.getClip().duration;run.time=cycle*run.getClip().duration;
   walk.setEffectiveWeight(weight*(1-fast));run.setEffectiveWeight(weight*fast);mixer.update(0);
   // Let the head and shoulders lead, bank into moving turns, and step around at walking speed zero.
   const wave=Math.sin(pivotPhase);
   left=Math.max(0,wave)*pivot;right=Math.max(0,-wave)*pivot;
   frame.rotation.z=bank;frame.position.x=bank*.13+wave*pivot*.021;
   frame.position.y=-brakePose*.045-Math.abs(wave)*pivot*.007;
   layer('body',brakePose*.15,twist*.43,-bank*.27);
   layer('head',-brakePose*.11,twist*.76,-bank*.56);
   layer('left',-.36*left,twist*.14,.032*left);
   layer('right',-.36*right,twist*.14,-.032*right);
   layer('kneeL',.68*left+brakePose*.19);layer('kneeR',.68*right+brakePose*.19);
   layer('armL',-.12*twist+brakePose*.17,0,-.10*pivot);layer('armR',.12*twist+brakePose*.17,0,.10*pivot);
  }
  if(packGesture>.005){layer('armR',.58*packGesture,.22*packGesture,.41*packGesture);layer('foreR',-.76*packGesture);layer('body',0,-.115*packGesture);}
  // Armed: the right arm comes up and forward so the weapon is carried at the
  // ready rather than dangling at the hip, and swings through a melee arc.
  if(weaponHold>.005){
   layer('armR',(.95-.9*weaponSwing)*weaponHold,.16*weaponHold,(.30-.1*weaponSwing)*weaponHold);
   layer('foreR',(-.42+.5*weaponSwing)*weaponHold);
   layer('body',0,-.07*weaponHold);
  }
  turnDebug.rate=turnRate;turnDebug.pivot=pivot;turnDebug.left=left;turnDebug.right=right;turnDebug.lean=bank;turnDebug.look=twist;
  return contact;
 }};
}
export function skateDeck(scene){
 const group=new T.Group(),parts=[];group.name='Skateboard';scene.add(group);
 function paint(g,c,x,y,z,rx=0,rz=0){
  const geo=g.index?g.toNonIndexed():g;if(geo!==g)g.dispose();geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);
  const color=new T.Color(c),n=geo.attributes.position.count,colors=new Float32Array(n*3);
  for(let i=0;i<n;i++)color.toArray(colors,i*3);geo.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geo);
 }
 const box=(w,h,d,x,y,z,c,rx)=>paint(new T.BoxGeometry(w,h,d),c,x,y,z,rx);
 box(.235,.022,.70,0,.096,0,0x694633);box(.222,.012,.70,0,.111,0,0x252829);
 box(.208,.002,.014,0,.118,-.217,0xba5b43);box(.203,.002,.007,0,.118,-.190,0xbdb09a);
 box(.159,.007,.25,0,.082,0,0xa25a45);box(.141,.004,.035,0,.077,.035,0xcab080);
 for(const z of [-.24,.24])box(.237,.018,.058,0,.056,z,0x879095);
 for(const z of [-.34,.34])box(.235,.035,.13,0,.109,z,0x4f4031,Math.sign(z)*-.23);
 for(const z of [-.24,.24])for(const x of [-.115,.115])paint(new T.CylinderGeometry(.033,.033,.045,11),0xd8cabb,x,.039,z,0,Math.PI/2);
 const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.80}));for(const g of parts)g.dispose();group.add(mesh);return group;
}
export function boardCarryStraps(socket){
 const group=new T.Group();group.name='Backpack skateboard straps';socket.add(group);
 const material=new T.MeshStandardMaterial({color:0x26282b,roughness:1});
 for(const z of [-.12,.13]){const band=new T.Mesh(new T.BoxGeometry(.26,.019,.041),material);band.position.set(0,.055,z);group.add(band);}
 return group;
}
