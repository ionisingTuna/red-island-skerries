import * as T from 'three';
import {LOCAL_DETAILS,MINI_GAMES,NPC_ROUTINES,POSTCARDS,dayPresetAt,miniGameResult,nearestPostcard,routinePoint,shouldCull,spatialCue,walkMinutes,weatherAt} from './living-world-state.js';

const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.88,...opts});
function mesh(parent,geo,color,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const m=new T.Mesh(geo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
}
function signTexture(title,body){
 const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
 x.fillStyle='#17312e';x.fillRect(0,0,512,256);x.strokeStyle='#ddbf87';x.lineWidth=10;x.strokeRect(14,14,484,228);
 x.fillStyle='#f6ead0';x.font='bold 44px Georgia';x.textAlign='center';x.fillText(title,256,105,460);
 x.fillStyle='#cfe0d6';x.font='30px system-ui';x.fillText(body,256,168,460);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function postcardTexture(title){
 const c=document.createElement('canvas');c.width=384;c.height=256;const x=c.getContext('2d');
 // Full bleed scene with a caption strip. The old card was a small print
 // floating in a wide cream border, which read as a blank pane from the
 // street; the artwork now runs to every edge so the card looks like a
 // postcard at ten metres.
 const sky=x.createLinearGradient(0,0,0,150);
 sky.addColorStop(0,'#8fb6cf');sky.addColorStop(.6,'#bfd6da');sky.addColorStop(1,'#e4ece6');
 x.fillStyle=sky;x.fillRect(0,0,384,256);
 const glow=x.createRadialGradient(296,52,4,296,52,124);
 glow.addColorStop(0,'rgba(255,238,200,.95)');glow.addColorStop(1,'rgba(255,238,200,0)');
 x.fillStyle=glow;x.fillRect(0,0,384,186);
 x.fillStyle='#2f6270';x.fillRect(0,148,384,64);
 x.fillStyle='#4f8272';x.beginPath();x.moveTo(0,152);x.quadraticCurveTo(92,94,198,150);x.lineTo(0,150);x.fill();
 x.fillStyle='#c9b891';x.beginPath();x.moveTo(198,152);x.quadraticCurveTo(284,118,384,150);x.lineTo(384,152);x.fill();
 x.fillStyle='#d9c9a4';x.fillRect(0,208,384,48);
 x.globalAlpha=.55;x.fillStyle='#ffffff';x.fillRect(0,203,384,7);x.globalAlpha=1;
 x.fillStyle='rgba(18,34,32,.84)';x.fillRect(0,222,384,34);
 x.fillStyle='#f6ead0';x.font='bold 24px Georgia';x.textAlign='center';x.fillText(title,192,246,352);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// A board read from both sides. One double sided plane shows its artwork
// mirrored from behind, so the text reads backwards; two single sided planes
// back to back each show the artwork the right way round.
function twoSidedBoard(w,h,texture){
 const g=new T.Group();
 for(const turn of [0,Math.PI]){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));
  m.rotation.y=turn;m.position.z=turn?-.004:.004;g.add(m);
 }
 return g;
}
function figure(parent,color,x,z){
 const g=new T.Group();g.position.set(x,0,z);parent.add(g);
 mesh(g,new T.SphereGeometry(.32,10,8),color,0,1.05,0,1,1.55,.72);
 mesh(g,new T.SphereGeometry(.21,10,8),0xd4a083,0,1.68,0);
 const armL=mesh(g,new T.CylinderGeometry(.07,.07,.72,7),color,-.38,1.12,0);
 const armR=mesh(g,new T.CylinderGeometry(.07,.07,.72,7),color,.38,1.12,0);
 armL.rotation.z=.45;armR.rotation.z=-.45;
 mesh(g,new T.CylinderGeometry(.09,.09,.78,7),0x2f3b40,-.15,.38,0);
 mesh(g,new T.CylinderGeometry(.09,.09,.78,7),0x2f3b40,.15,.38,0);
 return {group:g,armL,armR};
}

export function createLivingWorld(scene,{capture=false,grid,toast,subtitle,setLight,applyOneHand,quality=()=>'auto'}){
 const root=new T.Group();root.name='living-world';scene.add(root);
 const animated=[],cullGroups=[];
 const register=(group,x,z)=>{group.userData.centre={x,z};cullGroups.push(group);root.add(group);return group;};

 // 4: living harbour additions, separate from harbour.js.
 const harbour=register(new T.Group(),-105,-195);
 const boats=[];
 for(let i=0;i<3;i++){
  const b=new T.Group();b.position.set(-128+i*17,.48,-214-(i%2)*9);b.rotation.y=.25*i;harbour.add(b);
  mesh(b,new T.BoxGeometry(4.8,.75,1.55),[0x315d68,0x8c4b38,0x496b55][i],0,0,0);
  mesh(b,new T.CylinderGeometry(.06,.06,3.4,7),0x6b5138,-.5,1.7,0);
  mesh(b,new T.BoxGeometry(1.25,.8,1.05),0xe8e0ca,.95,.68,0);
  const rope=mesh(b,new T.CylinderGeometry(.025,.025,3.2,5),0xd8c9a3,1.8,.35,.8);rope.rotation.z=1.05;
  boats.push({group:b,rope,phase:i*1.7});
 }
 const crateGeo=new T.BoxGeometry(.72,.55,.72);
 const crates=new T.InstancedMesh(crateGeo,mat(0x8a6a44),36);
 const dummy=new T.Object3D();
 for(let i=0;i<36;i++){dummy.position.set(-122+(i%9)*3.1,grid.terrain(-122+(i%9)*3.1,-188+Math.floor(i/9)*2.2)+.3,-188+Math.floor(i/9)*2.2);dummy.rotation.y=i*.37;dummy.updateMatrix();crates.setMatrixAt(i,dummy.matrix);}
 harbour.add(crates);
 for(let i=0;i<8;i++){
  const pot=mesh(harbour,new T.TorusGeometry(.48,.09,7,16),0x35565c,-118+i*4.2,grid.terrain(-118+i*4.2,-181)+.45,-181);
  pot.rotation.x=Math.PI/2;
  const net=mesh(harbour,new T.TorusGeometry(.62,.035,5,18),0xc9b98d,-116+i*4.2,grid.terrain(-116+i*4.2,-184)+.25,-184);
  net.rotation.x=Math.PI/2.3;
 }
 const fishers=[figure(harbour,0xd0a94e,-112,-190),figure(harbour,0x4e7d8a,-101,-188)];
 fishers.forEach((f,i)=>{f.group.position.y=grid.terrain(f.group.position.x,f.group.position.z);animated.push(t=>{f.armL.rotation.x=Math.sin(t*2.2+i)*.75;f.armR.rotation.x=-Math.sin(t*2.2+i)*.75;f.group.position.y=grid.terrain(f.group.position.x,f.group.position.z)+Math.abs(Math.sin(t*2.2+i))*.05;});});

 // 5: pub interior peek at the Man O War frontage, ambience only.
 // The pub's own windows already glow warm at night through windowGain, so the
 // old row of fake interior panes and drinker silhouettes is gone. It was laid
 // out across the road instead of along the wall, which put four pale cream
 // rectangles floating over the carriageway.
 const pub=register(new T.Group(),-507,793);
 const pubLight=new T.PointLight(0xffbd72,0,34,1.8);pubLight.position.set(-507,grid.terrain(-507,793)+2.6,790);pub.add(pubLight);

 // 7: bike model, unlocked at a Strand Street rack in main.js.
 const bike=new T.Group();bike.visible=false;scene.add(bike);
 const wheels=[];
 for(const x of[-.62,.62]){
  const w=mesh(bike,new T.TorusGeometry(.36,.035,8,28),0x22282a,x,.36,0);w.rotation.y=Math.PI/2;wheels.push(w);
 }
 const frame=mesh(bike,new T.CylinderGeometry(.035,.035,1.25,7),0xb5563c,0,.62,0);frame.rotation.z=Math.PI/2.25;
 mesh(bike,new T.BoxGeometry(.42,.28,.34),0xc9a86a,.72,.78,0);
 mesh(bike,new T.CylinderGeometry(.03,.03,.62,7),0x333,.55,.86,0).rotation.z=-.35;
 mesh(bike,new T.SphereGeometry(.07,10,8),0xf0d48a,.58,1.08,.18);

 // 8: chip gulls plus a fed follower.
 const gulls=[];
 for(let i=0;i<7;i++){
  const g=new T.Group();root.add(g);
  mesh(g,new T.SphereGeometry(.24,10,8),0xf4f1e8,0,0,0,1.35,.72,.72);
  mesh(g,new T.SphereGeometry(.14,9,7),0xffffff,.32,.12,0);
  mesh(g,new T.ConeGeometry(.055,.24,7),0xe3a33d,.52,.10,0).rotation.z=-Math.PI/2;
  const wl=mesh(g,new T.BoxGeometry(.72,.035,.24),0xdfe6e8,0,.08,.38);const wr=mesh(g,new T.BoxGeometry(.72,.035,.24),0xdfe6e8,0,.08,-.38);
  gulls.push({group:g,wl,wr,phase:i*1.13,follower:i===0});
 }
 let chipEventAt=18,chipState='waiting';

 // 9: weather moods.
 const weatherGroup=register(new T.Group(),-180,80);
 const mist=[];
 for(let i=0;i<22;i++){
  const s=new T.Sprite(new T.SpriteMaterial({color:0xe8f0ee,transparent:true,opacity:.16,depthWrite:false}));
  s.position.set(-260+i*18,5+(i%5),-190+(i%7)*55);s.scale.set(34,8,1);weatherGroup.add(s);mist.push(s);
 }
 const rainbow=new T.Group();
 [0xe66a5e,0xe9a13b,0xf2d16b,0x69a86b,0x5b8fc4].forEach((c,i)=>{
  const arc=mesh(rainbow,new T.TorusGeometry(72-i*2.2,.55,6,48,Math.PI),c,80,2,-230);
  arc.material=new T.MeshBasicMaterial({color:c,transparent:true,opacity:.42});
 });
 weatherGroup.add(rainbow);
 const puddles=[];
 for(let i=0;i<14;i++){
  const x=-268+(i%4)*9,z=355+i*10;
  const p=mesh(weatherGroup,new T.CircleGeometry(1.5+(i%3)*.5,24),0x9fc4cf,x,grid.terrain(x,z)+.035,z);
  p.rotation.x=-Math.PI/2;p.material=new T.MeshStandardMaterial({color:0x9fc4cf,roughness:.08,metalness:.35,transparent:true,opacity:.72});puddles.push(p);
 }
 const squall=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xdcecf2,size:.09,transparent:true,opacity:.75}));
 {
  const pts=[];for(let i=0;i<650;i++)pts.push((Math.random()-.5)*90,Math.random()*28,(Math.random()-.5)*90);
  squall.geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));weatherGroup.add(squall);
 }

 // 10: routine NPCs with greetings.
 const npcs=NPC_ROUTINES.map((r,i)=>{
  const f=figure(root,[0x7d9b76,0xb5563c,0x695c75,0xd0a94e][i],r.route[0][0],r.route[0][1]);
  if(r.id==='dog'){
   const dog=new T.Group();dog.position.set(.65,0,.25);f.group.add(dog);
   mesh(dog,new T.SphereGeometry(.24,9,7),0x8a6544,0,.32,0,1.35,.75,.7);
   mesh(dog,new T.SphereGeometry(.14,8,6),0x8a6544,.34,.45,0);
  }
  return {...r,figure:f,lastGreet:-99};
 });

 // 11: postcard viewpoint markers.
 const postcardMarkers=POSTCARDS.map(p=>{
  const g=register(new T.Group(),p.x,p.z);
  const groundY=grid.terrain(p.x,p.z);
  const ring=mesh(g,new T.TorusGeometry(1.15,.07,8,32),0xddbf87,p.x,groundY+.16,p.z);
  ring.rotation.x=Math.PI/2;ring.material=new T.MeshBasicMaterial({color:0xddbf87});
  // The card used to float a metre and a half over the marker with nothing
  // holding it up, which read as a pale pane hanging beside the buildings.
  // It now sits on a short post at the edge of its ring.
  // The post stops at the bottom edge of the card. Run it any higher and it
  // passes through the card face and covers part of the name.
  const post=mesh(g,new T.CylinderGeometry(.045,.055,.88,7),0x6b6355,p.x+1.02,groundY+.44,p.z);
  // A plain cream rectangle on a post still read as a blank sheet from the
  // street, so the card now carries a painted front like a real postcard.
  const card=twoSidedBoard(1.05,.68,postcardTexture(p.name??'Red Island'));
  card.position.set(p.x+1.02,groundY+1.22,p.z);card.rotation.y=p.yaw??.6;g.add(card);
  void post;
  return {...p,group:g,ring,card};
 });

 // 14: mini game props.
 const miniGroup=register(new T.Group(),-80,-80);
 const skimStones=Array.from({length:6},(_,i)=>mesh(miniGroup,new T.SphereGeometry(.11,8,6),0x9aa39c,176+i*2,.55,-170-i));
 const crabs=Array.from({length:6},(_,i)=>{
  const c=new T.Group();c.position.set(-116+i*3.4,grid.terrain(-116+i*3.4,-184)+.16,-184+(i%2)*2);miniGroup.add(c);
  mesh(c,new T.SphereGeometry(.24,9,6),0xb5563c,0,0,0,1.25,.45,.8);
  mesh(c,new T.SphereGeometry(.11,8,6),0xd06a4e,.3,.05,.18);mesh(c,new T.SphereGeometry(.11,8,6),0xd06a4e,.3,.05,-.18);
  return c;
 });
 const bobber=mesh(miniGroup,new T.SphereGeometry(.14,10,8),0xe66a5e,-118,.58,-207);
 const rings=Array.from({length:3},(_,i)=>{
  const r=mesh(miniGroup,new T.TorusGeometry(.34,.045,8,24),[0xe66a5e,0xf2d16b,0x5b8fc4][i],-497+i*.8,grid.terrain(-497,789)+1.0,789);
  r.rotation.x=Math.PI/2;return r;
 });
 mesh(miniGroup,new T.CylinderGeometry(.06,.06,1.15,8),0x8a6a44,-496.2,grid.terrain(-496,789)+.58,789);

 // 18: seasonal instanced dressing, removed.
 // Ninety instanced flags were scattered on a fixed grid across the town at
 // 2.7 m with nothing holding them up, so they read as amber rectangles
 // floating over Strand Street. Grounding them turned them into amber blocks
 // lying on the carriageway, which is no better. They added nothing the
 // buildings and street furniture do not, so they are gone.
 const seasonal={};

 // 19: local detail signs and shop windows.
 const details=register(new T.Group(),-220,300);
 for(const d of LOCAL_DETAILS){
  const y=grid.terrain(d.x,d.z);
  mesh(details,new T.CylinderGeometry(.055,.055,1.7,7),0x4a3d31,d.x,y+.85,d.z);
  const board=twoSidedBoard(2.35,1.18,signTexture(d.title,d.body));
  board.position.set(d.x,y+1.85,d.z);board.rotation.y=d.x<-400?.5:-.35;details.add(board);
 }
 // Six 2.6 m x 1.7 m translucent panes used to hover 1.55 m over the ground
 // along the retail row with no frame, wall or support. Read from the street
 // they were a pale sheet hanging beside the buildings, which is what people
 // kept picking out. The shopfronts draw their own glazing in the wall shader
 // now, so the panes are gone.

 // 12: spatial sound walk, synthesised only after its own toggle gesture.
 let audioCtx=null,audioNodes=[];
 function stopSoundWalk(){for(const n of audioNodes){try{n.stop?.();n.disconnect?.();}catch{}}audioNodes=[];}
 function startSoundWalk(){
  if(audioCtx){audioCtx.resume();return true;}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
  audioCtx=new AC();
  const master=audioCtx.createGain();master.gain.value=.16;master.connect(audioCtx.destination);
  const zones=[
   {id:'waves',freq:180,type:'sine',x:-80,z:-220,range:190},
   {id:'gulls',freq:1320,type:'triangle',x:-105,z:-195,range:130},
   {id:'bell',freq:660,type:'sine',x:-270,z:390,range:180},
   {id:'pub',freq:392,type:'triangle',x:-507,z:793,range:95},
   {id:'skate',freq:240,type:'sawtooth',x:-250,z:430,range:80},
  ];
  audioNodes=zones.map(zone=>{
   const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),pan=audioCtx.createStereoPanner?.();
   osc.type=zone.type;osc.frequency.value=zone.freq;gain.gain.value=0;
   osc.connect(gain);if(pan){gain.connect(pan);pan.connect(master);}else gain.connect(master);
   osc.start();return {zone,osc,gain,pan,stop:()=>osc.stop(),disconnect:()=>gain.disconnect()};
  });
  return true;
 }
 function bell(){
  if(!audioCtx)return;
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.frequency.value=1560;g.gain.setValueAtTime(.12,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.35);
  o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.4);
 }

 let state=null,lastPreset='',lastWeather='',lastSubtitleAt=-99,miniAnim=null;
 function apply(next){
  state=next;
  for(const [name,group] of Object.entries(seasonal))group.visible=name===state.season;
  if(state.soundWalk)startSoundWalk();else stopSoundWalk();
  applyOneHand?.(state.oneHand);
 }
 function cue(text,time,force=false){
  if(state?.subtitles&&(force||time-lastSubtitleAt>7)){subtitle(text);lastSubtitleAt=time;}
 }
 function update({time,dt,pos,yaw,sceneKind,rainActive,fps,graphicsMode,skating,bikeRiding,boardGround}){
  if(!state)return {weather:'clear',culled:0};
  const motion=state.reducedMotion?.12:1;
  const baseWeather=weatherAt(time,state.weather);const weather=(rainActive??sceneKind==="rain")&&baseWeather==="clear"?"rain":baseWeather;
  if(weather!==lastWeather){lastWeather=weather;cue(`[Weather: ${weather}]`,time,true);}
  mist.forEach((s,i)=>{s.visible=weather==='mist';s.position.x+=Math.sin(time*.12+i)*dt*motion;s.material.opacity=weather==='mist'?.20:.05;});
  rainbow.visible=weather==='rainbow';
  squall.visible=weather==='squall';squall.position.set(pos.x,2,pos.z);squall.rotation.y=time*.08*motion;
  puddles.forEach(p=>p.visible=weather==='squall'||weather==='rainbow'||weather==='rain'||sceneKind==='rain');
  if(state.dayCycle){
   const preset=dayPresetAt(time);
   if(preset!==lastPreset){lastPreset=preset;setLight(preset);cue(preset==='noon'?'[Dawn chorus over the harbour]':preset==='night'?'[Street lamps flicker on]':'[Golden light over Strand Street]',time,true);}
  }
  const night=sceneKind==='night'||dayPresetAt(time)==='night'&&state.dayCycle;
  pubLight.intensity=night?28:3;
  if(night&&Math.hypot(pos.x+507,pos.z-793)<42)cue('[Pub music and low chatter]',time);
  boats.forEach(b=>{b.group.position.y=.48+Math.sin(time*1.15+b.phase)*.10*motion;b.group.rotation.z=Math.sin(time*.9+b.phase)*.035*motion;b.rope.rotation.x=Math.sin(time*1.4+b.phase)*.18*motion;});
  animated.forEach(fn=>fn(time));
  // Gulls circle, steal chips near the harbour, and one follows after feeding.
  if(time>chipEventAt){
   chipState=chipState==='waiting'?'stealing':'waiting';chipEventAt=time+(chipState==='stealing'?7:24);
   if(chipState==='stealing'&&Math.hypot(pos.x+105,pos.z+195)<70){toast('A gull has stolen the chips');cue('[Gulls squabbling over chips]',time,true);}
  }
  gulls.forEach((g,i)=>{
   const flap=Math.sin(time*9+i)*.65*motion;g.wl.rotation.x=flap;g.wr.rotation.x=-flap;
   if(g.follower&&state.gullFed){
    g.group.position.set(pos.x+Math.sin(time*.8)*3.2,pos.y+3.1+Math.sin(time*1.7)*.35*motion,pos.z+Math.cos(time*.8)*3.2);
   }else if(chipState==='stealing'&&i<3){
    const a=time*1.5+i*2.1;g.group.position.set(-105+Math.cos(a)*7,grid.terrain(-105,-190)+3.4+Math.sin(time*3+i)*.5,-190+Math.sin(a)*7);
   }else{
    const a=time*.22+i*1.4;g.group.position.set(-105+Math.cos(a)*(22+i*3),13+i*1.4+Math.sin(time+i)*1.2*motion,-205+Math.sin(a)*(18+i*2));
   }
   g.group.rotation.y=-time*.22-i;
  });
  // NPC routines and greetings.
  for(const npc of npcs){
   const p=routinePoint(npc.route,time*(state.reducedMotion?.35:1)+npc.id.length);
   npc.figure.group.position.set(p.x,grid.terrain(p.x,p.z),p.z);
   npc.figure.armL.rotation.x=Math.sin(time*4.4)*.45*motion;npc.figure.armR.rotation.x=-Math.sin(time*4.4)*.45*motion;
   const d=Math.hypot(pos.x-p.x,pos.z-p.z);
   if(d<5.5&&time-npc.lastGreet>28){npc.lastGreet=time;toast(`${npc.name}: ${npc.greeting}`);cue(`[${npc.name}] ${npc.greeting}`,time,true);}
  }
  // Postcards collect by standing at the viewpoint.
  let collected=null;
  const near=nearestPostcard(pos.x,pos.z,18);
  if(near&&!state.postcards.includes(near.id))collected=near;
  postcardMarkers.forEach(m=>{
   const done=state.postcards.includes(m.id);
   m.ring.material.color.set(done?0x69a86b:state.colourblind?0x56b4e9:0xddbf87);
   m.card.rotation.y=time*.55*motion;m.group.visible=!capture&&!shouldCull(Math.hypot(pos.x-m.x,pos.z-m.z),quality());
  });
  // Bike follows the rider and wheels turn with speed.
  bike.visible=Boolean(bikeRiding);
  if(bikeRiding){
   bike.position.set(pos.x,pos.y,pos.z);bike.rotation.y=Math.PI-yaw;
   wheels.forEach(w=>w.rotation.x+=dt*7*motion);
   if(Math.abs(pos.y-grid.terrain(pos.x+Math.sin(yaw)*4,pos.z-Math.cos(yaw)*4))>.55)cue('[Wind rushing downhill]',time);
  }
  // Mini game animation and ambient props.
  skimStones.forEach((s,i)=>{s.position.y=.55+Math.abs(Math.sin(time*2.4+i))*.28*motion;});
  crabs.forEach((c,i)=>{c.position.x+=Math.sin(time*.8+i*2)*dt*.35*motion;c.rotation.y=Math.sin(time+i)*.4;});
  bobber.position.y=.58+Math.sin(time*2.1)*.12*motion;
  rings.forEach((r,i)=>{r.rotation.z=time*(.4+i*.15)*motion;});
  if(miniAnim){
   miniAnim.t+=dt;const k=Math.min(1,miniAnim.t/1.25);
   if(miniAnim.game==='skim')skimStones.forEach((s,i)=>{s.position.x=176+k*(18+i*3);s.position.y=.55+Math.abs(Math.sin(k*Math.PI*(3+i)))*.7;});
   if(miniAnim.game==='fishing')bobber.position.y=.58+Math.sin(k*Math.PI*5)*.35;
   if(miniAnim.game==='rings')rings.forEach((r,i)=>{r.position.y=grid.terrain(-497,789)+1+Math.sin(k*Math.PI)*(1.2-i*.18);});
   if(k>=1)miniAnim=null;
  }
  // Spatial sound walk gains and pans.
  if(state.soundWalk&&audioCtx){
   for(const node of audioNodes){
    const cueState=spatialCue(pos,yaw,node.zone);
    const skateBoost=node.zone.id==='skate'&&skating?1.7:1;
    node.gain.gain.setTargetAtTime(cueState.gain*.055*skateBoost,audioCtx.currentTime,.12);
    if(node.pan)node.pan.pan.setTargetAtTime(cueState.pan,audioCtx.currentTime,.12);
   }
   if(skating)cue(`[Skate wheels on ${boardGround||'pavement'}]`,time);
   else if(Math.hypot(pos.x+105,pos.z+195)<55)cue('[Waves, gulls and harbour ropes]',time);
  }
  // 16: distance culling for living groups, instancing above, existing Auto
  // quality in main.js handles render scale, FPS is already in the HUD.
  let culled=0;
  for(const group of cullGroups){
   const c=group.userData.centre;if(!c)continue;
   const visible=capture||!shouldCull(Math.hypot(pos.x-c.x,pos.z-c.z),graphicsMode||quality());
   if(group.visible&&!visible)culled++;
   group.visible=visible;
  }
  harbour.visible=true;pub.visible=capture||Math.hypot(pos.x+507,pos.z-793)<240;
  return {weather,collected,culled,fps,gulls:gulls.length,npcs:npcs.length,postcards:state.postcards.length,chipState};
 }
 function playMini(game,time){
  const result=miniGameResult(game,time*.37);
  miniAnim={game,t:0};
  toast(`${MINI_GAMES[game].name}: ${result.label}, ${result.points} points`);
  cue(`[${MINI_GAMES[game].name}: ${result.label}]`,time,true);
  return result;
 }
 function drawMap(ctx,toMap,landmarks,visited,pin,pos){
  for(const p of landmarks){
   const [x,z]=toMap(p.x,p.z);if(x<0||x>640||z<0||z>700)continue;
   ctx.beginPath();ctx.arc(x,z,visited.includes(p.id)?7:4,0,Math.PI*2);
   ctx.fillStyle=visited.includes(p.id)?'#69a86b':state?.colourblind?'#56b4e9':'#ddbf87';ctx.fill();
  }
  if(pin){
   const [x,z]=toMap(pin.x,pin.z),d=Math.hypot(pos.x-pin.x,pos.z-pin.z);
   ctx.save();ctx.translate(x,z);ctx.fillStyle='#e66a5e';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(8,7);ctx.lineTo(-8,7);ctx.closePath();ctx.fill();ctx.restore();
   ctx.fillStyle='#fff4dc';ctx.font='bold 14px system-ui';ctx.fillText(`${Math.round(d)} m · ${walkMinutes(d)} min walk`,Math.min(470,x+12),z+24);
  }
  ctx.fillStyle='#fff4dc';ctx.font='bold 18px system-ui';ctx.fillText('↑',612,52);
 }
 return {root,apply,update,playMini,drawMap,bell,counts:{boats:boats.length,gulls:gulls.length,npcs:npcs.length,postcards:postcardMarkers.length,details:LOCAL_DETAILS.length}};
}
