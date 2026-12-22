import * as T from 'three';
import { BOUNDS, WATER, places, clamp, gamePassable } from './geography.js';
import { makeGrid } from './geography.js';
import { lighting, surfaces, makeWorld } from './world.js';
import { sky, sea, SUN } from './atmosphere.js';
import { hiker } from './hiker.js';
import data from './osm-red-island.json';
const $=(id)=>document.getElementById(id);
const mapDialog=$('mapDialog'),help=$('helpDialog'),loading=$('loading'),status=$('loadingStatus');
const mapCanvas=$('mapCanvas'),ctx=mapCanvas.getContext('2d');
let target=null, toastTimer=0;
function toast(message){$('notice').textContent=message;$('notice').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').classList.remove('show'),1750);}
function compass(yaw){
 const deg=(Math.round(yaw*180/Math.PI)+360)%360;
 $('rose').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8];$('heading').textContent=String(deg).padStart(3,'0')+'°';
}
const width=640,height=395,mapArea={x0:-230,x1:231,z0:-298,z1:-35};
const toMap=(x,z)=>[(x-mapArea.x0)/(mapArea.x1-mapArea.x0)*width,(z-mapArea.z0)/(mapArea.z1-mapArea.z0)*height];
function makeFieldMap(grid){
 const bg=document.createElement('canvas');bg.width=width;bg.height=height;const bc=bg.getContext('2d');
 const pixels=bc.createImageData(width,height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=mapArea.x0+(mapArea.x1-mapArea.x0)*i/width,z=mapArea.z0+(mapArea.z1-mapArea.z0)*j/height,d=grid.sample(x,z,1),h=grid.terrain(x,z),o=4*(j*width+i);
  let c=d<0?d>-2.3?[49,93,94]:[27,65,71]:d<8?[132,130,106]:[74+h*3,103+h*2,83+h];
  const iso=h%2<.13&&d>10?.92:1;pixels.data.set([c[0]*iso,c[1]*iso,c[2]*iso,255],o);
 }
 bc.putImageData(pixels,0,0);bc.lineJoin='round';bc.lineCap='round';
 function line(points){bc.beginPath();for(let i=0;i<points.length;i++){const [a,b]=toMap(...points[i]);if(!i)bc.moveTo(a,b);else bc.lineTo(a,b);}}
 for(const [,ps,type] of data.paths){line(ps);bc.strokeStyle=type==='footway'||type==='path'?'#c9c4a4b5':'#e2d4afbf';bc.lineWidth=type==='footway'||type==='path'?1.65:3.25;bc.stroke();}
 for(const [,ps,type] of data.buildings){line(ps);bc.closePath();bc.fillStyle=type==='tower'?'#f4dfad':'#3e5250';bc.fill();}
 bc.font='italic 17px Georgia';bc.fillStyle='#a6c7c2';bc.fillText('Skerries Harbour',22,77);bc.fillText('Irish Sea',510,326);bc.font='bold 15px system-ui';bc.fillStyle='#e9d9ae';bc.fillText('N',610,26);bc.beginPath();bc.moveTo(614,34);bc.lineTo(614,58);bc.strokeStyle='#e9d9ae';bc.lineWidth=1.5;bc.stroke();bc.beginPath();bc.moveTo(609,39);bc.lineTo(614,33);bc.lineTo(619,39);bc.stroke();
 bc.beginPath();bc.moveTo(20,367);bc.lineTo(20+50*width/(mapArea.x1-mapArea.x0),367);bc.stroke();bc.font='11px system-ui';bc.fillText('50 m',20,384);
 return bg;
}
function mapOverlay(bg,x,z,yaw){
 ctx.clearRect(0,0,width,height);ctx.drawImage(bg,0,0);
 for(const p of places.slice(1)){
  const [xx,zz]=toMap(p.x,p.z),chosen=target?.id===p.id;ctx.save();ctx.translate(xx,zz);ctx.rotate(Math.PI/4);
  ctx.fillStyle=chosen?'#f8d394':'#192b29';ctx.strokeStyle='#f8d394';ctx.lineWidth=1.8;ctx.fillRect(-5,-5,10,10);ctx.strokeRect(-5,-5,10,10);ctx.restore();
  ctx.fillStyle='#fef3d5';ctx.font='bold 12px system-ui';ctx.strokeStyle='#182c29';ctx.lineWidth=3;let isRight=p.id==='captains'||p.id==='springers';ctx.textAlign=isRight?'right':'left';const label=p.id==='harbour'?'The Quay':p.name;const labelDy=p.id==='green'?15:-10;ctx.strokeText(label,xx+(isRight?-10:10),zz+labelDy);ctx.fillText(label,xx+(isRight?-10:10),zz+labelDy);
 }
 const [xx,zz]=toMap(x,z),mx=clamp(xx,13,width-13),mz=clamp(zz,13,height-13);
 ctx.save();ctx.translate(mx,mz);ctx.rotate(yaw);ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath();ctx.fillStyle='#f4ae71';ctx.strokeStyle='#172b2a';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();
}
function wireTargets(position){
 const buttons=$('mapActions');for(const p of places.slice(1)){
  const b=document.createElement('button');b.type='button';b.textContent=p.name;b.title=p.note;b.setAttribute('aria-pressed','false');buttons.append(b);
  b.addEventListener('click',()=>{const set=target?.id!==p.id;target=set?p:null;for(const el of buttons.children)el.setAttribute('aria-pressed',String(set&&el===b));$('target').hidden=!target;if(set){$('targetName').textContent=p.name;setWaypointDistance(position);mapDialog.close();toast('Waypoint set');}});
 }
}
function setWaypointDistance(pos){if(!target)return;const d=Math.round(Math.hypot(pos.x-target.x,pos.z-target.z));$('targetDistance').textContent=d<8?'Here':`${d} m`;}
function wireSound(){
 let audio=null,gain=null,lfoGain=null;
 const btn=$('soundButton');
 btn.addEventListener('click',async()=>{
  try{
   if(!audio){audio=new AudioContext();const rate=audio.sampleRate;const buffer=audio.createBuffer(1,rate*4,rate),a=buffer.getChannelData(0);let prev=0;for(let i=0;i<a.length;i++){prev=prev*.87+(Math.random()*2-1)*.13;a[i]=prev*.72;}
    const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;
    const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=440;filter.Q.value=.25;
    gain=audio.createGain();gain.gain.value=0;const sweep=audio.createOscillator();sweep.frequency.value=.145;lfoGain=audio.createGain();lfoGain.gain.value=0;sweep.connect(lfoGain);lfoGain.connect(gain.gain);source.connect(filter);filter.connect(gain);gain.connect(audio.destination);source.start();sweep.start();}
   const on=btn.getAttribute('aria-pressed')==='false';if(on)await audio.resume();gain.gain.setTargetAtTime(on?.27:0,audio.currentTime,.25);lfoGain.gain.setTargetAtTime(on?.12:0,audio.currentTime,.25);btn.setAttribute('aria-pressed',String(on));btn.textContent=on?'Mute coast audio':'Play coast audio';
  }catch{toast('Coast audio is not available in this browser');}
 });
}
async function start(){
 const query=new URLSearchParams(location.search);const debug=query.has('test');
 const compact=matchMedia('(pointer:coarse)').matches||innerWidth<750;
 const low=debug&&query.has('software');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:!compact&&!low,powerPreference:'high-performance',alpha:false});}
 catch{throw new Error('WebGL 2 is required. Try a current browser with hardware acceleration enabled.');}
 renderer.setClearColor(0x9caeac);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','Drag to look around the 3D scene');canvas.tabIndex=0;$('world').append(canvas);
 const scene=new T.Scene();scene.fog=new T.FogExp2(0xbcc7c5,.00074);
 const [raw,maps]=await Promise.all([fetch(new URL('./red-island-height.bin',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Terrain data could not be loaded.');return r.arrayBuffer();}),surfaces()]);
 const grid=makeGrid(raw),camera=new T.PerspectiveCamera(compact?63:57,1,.13,2700);
 const atmosphere=sky(scene),water=sea(scene,grid,BOUNDS),sun=lighting(scene,!compact&&!low);
 const world=makeWorld(scene,grid,data,maps,!compact&&!low),character=hiker(scene),bg=makeFieldMap(grid);
 wireSound();
 const startPoint=places[0],pos=new T.Vector3(startPoint.x,grid.terrain(startPoint.x,startPoint.z),startPoint.z);
 let yaw=-1.96,pitch=.20,zoom=5.25,displayYaw=yaw,displayPitch=pitch,face=Math.PI-yaw,movement=0,clock=0,cameraDistance=5.25;
 wireTargets(pos);
 const keys=new Set(),pointer={id:null,x:0,y:0},move={id:null,x:0,y:0};
 const halt=()=>{keys.clear();pointer.id=null;move.id=null;move.x=move.y=0;$('stick').style.transform='';};
 const blocked=()=>mapDialog.open||help.open;
 function reset(){pos.set(startPoint.x,grid.terrain(startPoint.x,startPoint.z),startPoint.z);yaw=-1.96;pitch=.20;displayYaw=yaw;displayPitch=pitch;face=Math.PI-yaw;character.root.rotation.y=face;zoom=5.25;cameraDistance=zoom;movement=0;forceShadow=true;halt();toast('Back at Red Island');}
 function open(dialog){if(!dialog.open){halt();dialog.showModal();}}
 $('mapButton').addEventListener('click',()=>open(mapDialog));$('helpButton').addEventListener('click',()=>open(help));$('creditsButton').addEventListener('click',()=>{open(help);$('sources').open=true;$('sources').scrollIntoView({block:'nearest'});});
 $('resetButton').addEventListener('click',()=>{help.close();reset();});
 const valid=new Set(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright','shift']);
 addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('a,button,input,summary')&&[' ','enter'].includes(k))return;
  if(k==='m'&&!e.repeat&&!help.open){e.preventDefault();mapDialog.open?mapDialog.close():open(mapDialog);return;}
  if(blocked())return;
  if(k==='r'&&!e.repeat){reset();return;}if(!valid.has(k))return;e.preventDefault();keys.add(k);
 });
 addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',halt);document.addEventListener('visibilitychange',halt);
 const invalidate=(e)=>{if(e.pointerId===pointer.id)pointer.id=null;};
 canvas.addEventListener('pointerdown',e=>{
  if(pointer.id!==null||e.pointerType==='mouse'&&e.button!==0)return;
  if(e.pointerType==='touch')document.body.classList.add('using-touch');
  canvas.setPointerCapture(e.pointerId);pointer.id=e.pointerId;pointer.x=e.clientX;pointer.y=e.clientY;
 });
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer.id)return;const factor=e.pointerType==='touch'?.0056:.0043;
  yaw-=factor*(e.clientX-pointer.x);pitch=clamp(pitch+(e.clientY-pointer.y)*factor*.80,-.48,1.01);pointer.x=e.clientX;pointer.y=e.clientY;
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,invalidate);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom+clamp(e.deltaY*.008,-1,1),2.65,10.5);},{passive:false});
 const pad=$('movePad');function moveUpdate(e){const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width*.5)/34,y=(e.clientY-r.top-r.height*.5)/34,n=Math.max(1,Math.hypot(x,y));move.x=x/n;move.y=y/n;$('stick').style.transform=`translate(${move.x*31}px,${move.y*31}px)`;}
 pad.addEventListener('pointerdown',e=>{if(move.id!==null)return;pad.setPointerCapture(e.pointerId);move.id=e.pointerId;moveUpdate(e);});
 pad.addEventListener('pointermove',e=>{if(move.id===e.pointerId)moveUpdate(e);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(move.id===e.pointerId){move.id=null;move.x=move.y=0;$('stick').style.transform='';}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();loading.hidden=false;status.textContent='The 3D graphics context was lost. Reload this page to restart.';renderer.setAnimationLoop(null);});
 function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(low?.7:Math.min(devicePixelRatio,compact?1.25:1.5));renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=compact&&w<h?65:56;camera.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);
 const aim=new T.Vector3(),ideal=new T.Vector3(),prev=new T.Vector3();let old=performance.now(),uiAt=0,frames=0,forceShadow=true;
 function update(ms){
  const frame=(ms-old)/1000,dt=clamp(frame,0,.105);old=ms;clock+=dt;frames++;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);let dx=0,dz=0;
  if(!blocked()){
   yaw+=((keys.has('e')?1:0)-(keys.has('q')?1:0))*dt*1.6;
   const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-move.y;
   const s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+move.x;
   const len=Math.max(1,Math.hypot(f,s)), pace=keys.has('shift')?5.4:2.8;
   dx=(sin*f+cos*s)*pace/len;dz=(-cos*f+sin*s)*pace/len;
  }
  prev.copy(pos);
  function pass(x,z){return gamePassable(grid,x,z,world.blocks)&&Math.abs(grid.terrain(x,z)-grid.terrain(pos.x,pos.z))<.40;}
  const steps=Math.max(1,Math.ceil(dt/.031));
  if(Math.abs(dx)+Math.abs(dz)>.01)for(let j=0;j<steps;j++){
   const xx=pos.x+dx*dt/steps,zz=pos.z+dz*dt/steps;
   if(pass(xx,zz)){pos.x=xx;pos.z=zz;}else{if(pass(xx,pos.z))pos.x=xx;if(pass(pos.x,zz))pos.z=zz;}
  }
  const change=Math.hypot(pos.x-prev.x,pos.z-prev.z);if(change>.0003)face=Math.atan2(pos.x-prev.x,pos.z-prev.z);
  movement=T.MathUtils.damp(movement,dt?change/dt:0,9,dt);pos.y=T.MathUtils.damp(pos.y,grid.terrain(pos.x,pos.z),18,dt);
  character.root.position.copy(pos);character.update(dt,movement,face);
  displayYaw=T.MathUtils.damp(displayYaw,yaw,18,dt);displayPitch=T.MathUtils.damp(displayPitch,pitch,19,dt);
  const sy=Math.sin(displayYaw),cy=Math.cos(displayYaw),sp=Math.sin(displayPitch),cp=Math.cos(displayPitch);
  const shoulder=compact&&camera.aspect<1?.42:.80;
  aim.set(pos.x+cy*shoulder,pos.y+1.36,pos.z+sy*shoulder);
  // Pull in smoothly when terrain or solid scenery is behind the walker.
  let distance=zoom;
  for(let i=.85;i<=zoom;i+=.33){const x=aim.x-sy*cp*i,z=aim.z+cy*cp*i,y=aim.y+sp*i;
   if(y<Math.max(grid.terrain(x,z),WATER)+.32||(y<grid.terrain(x,z)+1.85&&world.blocks(x,z))){distance=Math.max(.78,i-.33);break;}}
  cameraDistance=distance<cameraDistance?distance:T.MathUtils.damp(cameraDistance,distance,12,dt);
  ideal.set(aim.x-sy*cp*cameraDistance,aim.y+sp*cameraDistance,aim.z+cy*cp*cameraDistance);camera.position.copy(ideal);camera.lookAt(aim);
  if(forceShadow||movement>.008){forceShadow=false;sun.target.position.set(Math.round(pos.x/4)*4,Math.round(pos.y*2)/2,Math.round(pos.z/4)*4);sun.position.copy(sun.target.position).addScaledVector(SUN,175);renderer.shadowMap.needsUpdate=true;}
  atmosphere.uniforms.uTime.value=clock*(reduced?.22:1);water.uniforms.uTime.value=clock*(reduced?.25:1);world.plants.update(pos.x,pos.z,clock*(reduced?.3:1));
  if(ms>uiAt){uiAt=ms+95;compass(yaw);if(mapDialog.open)mapOverlay(bg,pos.x,pos.z,yaw);setWaypointDistance(pos);}
  if(debug)window.__walk={x:pos.x,z:pos.z,y:pos.y,yaw,pitch,zoom,cameraY:camera.position.y,speed:movement,shore:grid.sample(pos.x,pos.z,1),frames,draws:renderer.info.render.calls,frameMs:frame*1000,pressed:[...keys],modal:blocked(),water:WATER};
  renderer.render(scene,camera);
 }
 character.root.rotation.y=face;
 if(debug)window.__setWalkFixture=(x,z,newYaw,newPitch=.23)=>{
   if(!gamePassable(grid,x,z,world.blocks))throw new Error('Fixture is outside the playable land');
   halt();pos.set(x,grid.terrain(x,z),z);yaw=displayYaw=newYaw;pitch=displayPitch=newPitch;face=Math.PI-yaw;
   character.root.rotation.y=face;movement=0;zoom=cameraDistance=5.25;forceShadow=true;
 };
 renderer.setAnimationLoop(update);loading.hidden=true;
}
start().catch(err=>{console.error(err);status.textContent=err.message||'Cannot start the walk in this browser.';});
