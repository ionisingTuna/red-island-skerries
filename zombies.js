// Shambling zombies for Red Island.
//
// Kept in its own module and its own group so the walk, the buildings and the
// living world stay independent of it: if anything here misbehaves the worst
// case is that the dead stop walking. They spawn on passable land near the
// player, shamble toward them, and can be shot with a short hitscan from the
// player's facing direction. No pathfinding: they walk in a straight line and
// give up on a blocked step, which is enough on open headland and keeps the
// frame cost flat.
import * as T from 'three';
import {gamePassable,WATER} from './geography.js';

const SKIN=[0x8b9b74,0x94a17d,0x7e8c6b];
const CLOTH=[0x3c4a44,0x4a3f38,0x2f3a46,0x554a3a,0x39403c];
const RANGE=36,CONE=Math.cos(.22),SPEED=1.05,LIMIT=6;

export function createZombies(scene,{grid,world,toast=()=>{},limit=LIMIT}={}){
 const root=new T.Group();root.name='zombies';scene.add(root);
 const sphere=new T.SphereGeometry(1,10,8),box=new T.BoxGeometry(1,1,1),limb=new T.CylinderGeometry(.062,.05,.66,7);
 const skin=SKIN.map(c=>new T.MeshStandardMaterial({color:c,roughness:.94}));
 const cloth=CLOTH.map(c=>new T.MeshStandardMaterial({color:c,roughness:.96}));
 const boot=new T.MeshStandardMaterial({color:0x2b2a26,roughness:.95});
 const eye=new T.MeshStandardMaterial({color:0xd8e9a2,emissive:0x86a04a,emissiveIntensity:1.35});
 const flash=new T.MeshBasicMaterial({color:0xffd08a,transparent:true,opacity:0});
 const tracer=new T.MeshBasicMaterial({color:0xffe2b0,transparent:true,opacity:0});

 const tracerMesh=new T.Mesh(box,tracer);tracerMesh.visible=false;root.add(tracerMesh);
 const flashMesh=new T.Mesh(sphere,flash);flashMesh.scale.setScalar(.16);flashMesh.visible=false;root.add(flashMesh);
 const puffMat=new T.MeshBasicMaterial({color:0x6d7a4e,transparent:true,opacity:0,depthWrite:false});
 const puffMesh=new T.Mesh(sphere,puffMat);puffMesh.visible=false;root.add(puffMesh);

 const list=[];let kills=0,spawnTimer=0,effectTimer=0,total=0;
 const rand=()=>Math.random();

 function build(){
  const group=new T.Group(),body=new T.Group();group.add(body);
  const coat=cloth[Math.floor(rand()*cloth.length)],face=skin[Math.floor(rand()*skin.length)];
  const torso=new T.Mesh(sphere,coat);torso.position.y=1.12;torso.scale.set(.24,.34,.17);body.add(torso);
  const shoulders=new T.Mesh(sphere,coat);shoulders.position.y=1.34;shoulders.scale.set(.27,.13,.16);body.add(shoulders);
  const head=new T.Mesh(sphere,face);head.position.set(0,1.56,.02);head.scale.set(.15,.17,.15);body.add(head);
  const jaw=new T.Mesh(box,face);jaw.position.set(0,1.47,.11);jaw.scale.set(.10,.05,.08);body.add(jaw);
  for(const side of [-1,1]){
   const e=new T.Mesh(sphere,eye);e.position.set(side*.055,1.585,.12);e.scale.setScalar(.022);body.add(e);
  }
  const arms=[],legs=[];
  for(const side of [-1,1]){
   const pivot=new T.Group();pivot.position.set(side*.20,1.31,0);body.add(pivot);
   const upper=new T.Mesh(limb,coat);upper.position.y=-.16;upper.scale.set(1,1,.9);pivot.add(upper);
   const hand=new T.Mesh(sphere,face);hand.position.y=-.36;hand.scale.setScalar(.06);pivot.add(hand);
   pivot.rotation.x=-1.15;arms.push(pivot);
   const hip=new T.Group();hip.position.set(side*.10,.86,0);body.add(hip);
   const thigh=new T.Mesh(limb,cloth[(cloth.indexOf(coat)+2)%cloth.length]);thigh.position.y=-.20;hip.add(thigh);
   const foot=new T.Mesh(box,boot);foot.position.set(0,-.40,.05);foot.scale.set(.11,.09,.22);hip.add(foot);
   legs.push(hip);
  }
  const rag=new T.Mesh(box,cloth[(cloth.indexOf(coat)+1)%cloth.length]);rag.position.set(.02,.92,.02);rag.scale.set(.28,.18,.19);rag.rotation.y=.4;body.add(rag);
  body.rotation.x=.11; // a permanent hunch
  const tear=new T.Mesh(box,cloth[(cloth.indexOf(coat)+3)%cloth.length]);tear.position.set(-.10,1.02,-.06);tear.scale.set(.16,.30,.10);tear.rotation.z=.35;body.add(tear);
  group.userData={body,arms,legs,head};
  return group;
 }

 function place(z,x,zz){
  const y=grid.terrain(x,zz);
  z.group.position.set(x,y,zz);
  z.x=x;z.z=zz;z.baseY=y;z.health=2;z.dead=false;z.deadFor=0;z.phase=rand()*6.28;z.speed=SPEED*(.82+rand()*.36);
  z.flinch=0;z.pause=0;z.fallAxis=rand()<.6?'x':'z';z.fallDir=rand()<.5?-1:1;z.group.rotation.set(0,0,0);
 }

 function spawnNear(pos){
  for(let attempt=0;attempt<14;attempt++){
   const angle=rand()*Math.PI*2,distance=20+rand()*13,x=pos.x+Math.sin(angle)*distance,z=pos.z-Math.cos(angle)*distance;
   if(!gamePassable(grid,x,z,world.blocks))continue;
   if(grid.terrain(x,z)<=WATER+.6)continue;
   if(grid.sample(x,z,1)<4)continue;
   let slot=list.find(item=>item.dead&&item.deadFor>3)??null;
   if(!slot&&list.length>=limit)return null;
   if(!slot){slot={group:build()};root.add(slot.group);list.push(slot);total++;}
   place(slot,x,z);
   slot.group.visible=true;
   return slot;
  }
  return null;
 }

 // Test and debug hook: drop one shambler at a known spot so a capture can be
 // framed on it without waiting for a random spawn.
 function spawnAt(x,z){
  let slot=list.find(item=>item.dead&&item.deadFor>3)??null;
  if(!slot){if(list.length>=limit)return null;slot={group:build()};root.add(slot.group);list.push(slot);total++;}
  place(slot,x,z);slot.group.visible=true;return slot;
 }

 function step(dt,{pos,yaw,active=true}={}){
  if(effectTimer>0){effectTimer-=dt;if(effectTimer<=0){tracerMesh.visible=false;flashMesh.visible=false;puffMesh.visible=false;}}
  if(puffMesh.visible){puffMesh.scale.multiplyScalar(1+dt*5.5);puffMat.opacity=Math.max(0,puffMat.opacity-dt*2.2);if(puffMat.opacity<=0)puffMesh.visible=false;}
  if(!active)return status();
  spawnTimer-=dt;
  const alive=list.filter(z=>!z.dead).length;
  if(alive<limit&&spawnTimer<=0){spawnNear(pos);spawnTimer=1.1+rand()*.9;}
  for(const z of list){
   if(z.dead){
    z.deadFor+=dt;
    const fall=Math.min(1,z.deadFor*3.4);
    z.group.rotation[z.fallAxis]=1.42*fall*z.fallDir;
    z.group.position.y=z.baseY-.06*fall;
    if(z.deadFor>5.5)z.group.visible=false;
    continue;
   }
   const dx=pos.x-z.x,dz=pos.z-z.z,distance=Math.hypot(dx,dz);
   if(distance>60){z.dead=true;z.deadFor=9;continue;}
   // A shot that does not drop them stops them dead for a moment and rocks
   // them back, so hits land even when the second round is needed.
   if(z.flinch>0)z.flinch=Math.max(0,z.flinch-dt);
   // Now and then a shambler stalls, which reads as lurching rather than a
   // constant glide.
   if(z.pause>0)z.pause=Math.max(0,z.pause-dt);
   else if(rand()<dt*.22)z.pause=.35+rand()*.5;
   const moving=z.flinch<=0&&z.pause<=0;
   z.phase+=dt*(moving?2.1+z.speed:0.7);
   if(distance>1.45&&moving){
    const step=Math.min(z.speed*dt,distance-1.4),nx=z.x+dx/distance*step,nz=z.z+dz/distance*step;
    if(gamePassable(grid,nx,nz,world.blocks)&&Math.abs(grid.terrain(nx,nz)-grid.terrain(z.x,z.z))<.75){z.x=nx;z.z=nz;}
   }
   const y=grid.terrain(z.x,z.z);
   z.baseY=y;
   z.group.position.set(z.x,y+Math.abs(Math.sin(z.phase))*.035,z.z);
   z.group.rotation.x=0;
   const facing=Math.atan2(pos.x-z.x,pos.z-z.z);
   z.group.rotation.y=facing;
   const swing=Math.sin(z.phase*.9);
   const flinchK=z.flinch>0?z.flinch/.34:0;
   z.group.userData.body.rotation.x=.11-.62*flinchK;
   z.group.userData.legs[0].rotation.x=swing*.55;z.group.userData.legs[1].rotation.x=-swing*.55;
   z.group.userData.arms[0].rotation.x=-1.15+swing*.16;z.group.userData.arms[1].rotation.x=-1.05-swing*.16;
   z.group.userData.head.rotation.z=Math.sin(z.phase*.5)*.14;
   z.group.userData.body.rotation.z=Math.sin(z.phase*.45)*.06;
  }
  return status();
 }

 function shoot(origin,yaw,range=RANGE){
  const fx=Math.sin(yaw),fz=-Math.cos(yaw);
  flashMesh.position.set(origin.x+fx*.35,origin.y+1.25,origin.z+fz*.35);
  flashMesh.visible=true;flash.opacity=.85;effectTimer=.09;
  let best=null,bestDistance=Infinity;
  for(const z of list){
   if(z.dead)continue;
   const dx=z.x-origin.x,dz=z.z-origin.z,distance=Math.hypot(dx,dz);
   if(distance>range||distance<.4)continue;
   if((dx*fx+dz*fz)/distance<CONE)continue;
   let blocked=false;
   const steps=Math.min(18,Math.max(3,Math.round(distance/1.6)));
   for(let i=1;i<steps;i++){
    const t=i/steps;
    if(world.blocks(origin.x+dx*t,origin.z+dz*t)){blocked=true;break;}
   }
   if(blocked)continue;
   if(distance<bestDistance){best=z;bestDistance=distance;}
  }
  const endX=best?best.x:origin.x+fx*Math.min(range,26),endZ=best?best.z:origin.z+fz*Math.min(range,26);
  const length=Math.hypot(endX-origin.x,endZ-origin.z);
  tracerMesh.position.set((origin.x+endX)/2,origin.y+1.2,(origin.z+endZ)/2);
  tracerMesh.scale.set(.03,.03,Math.max(.5,length));
  tracerMesh.rotation.y=Math.atan2(endX-origin.x,endZ-origin.z);
  tracerMesh.visible=true;tracer.opacity=.55;
  if(!best)return {hit:false,killed:false,remaining:status().alive};
  best.health-=1;
  const push=.42/(bestDistance||1);
  const nx=best.x+(best.x-origin.x)*push,nz=best.z+(best.z-origin.z)*push;
  if(gamePassable(grid,nx,nz,world.blocks)){best.x=nx;best.z=nz;}
  best.flinch=.34;
  puffMesh.position.set(best.x,best.baseY+1.15,best.z);
  puffMesh.scale.setScalar(.18);puffMesh.visible=true;puffMat.opacity=.55;effectTimer=Math.max(effectTimer,.24);
  if(best.health>0)return {hit:true,killed:false,remaining:status().alive};
  best.dead=true;best.deadFor=0;kills+=1;
  toast('Zombie down');
  return {hit:true,killed:true,remaining:status().alive};
 }

 function melee(origin,yaw,{range=2.4,arc=1.05,damage=3}={}){
  const fx=Math.sin(yaw),fz=-Math.cos(yaw),edge=Math.cos(arc);
  let hits=0,killsNow=0;
  for(const z of list){
   if(z.dead)continue;
   const dx=z.x-origin.x,dz=z.z-origin.z,distance=Math.hypot(dx,dz);
   if(distance>range||distance<.2)continue;
   if((dx*fx+dz*fz)/distance<edge)continue;
   z.health-=damage;hits+=1;z.flinch=.3;
   const push=.5/(distance||1);
   const nx=z.x+(z.x-origin.x)*push,nz=z.z+(z.z-origin.z)*push;
   if(gamePassable(grid,nx,nz,world.blocks)){z.x=nx;z.z=nz;}
   if(z.health<=0){z.dead=true;z.deadFor=0;kills+=1;killsNow+=1;}
  }
  if(killsNow)toast('Zombie down');
  return {hit:hits>0,hits,killed:killsNow>0,remaining:status().alive};
 }

 function status(){
  const alive=list.filter(z=>!z.dead).length;
  let nearest=Infinity;
  for(const z of list)if(!z.dead)nearest=Math.min(nearest,Math.hypot(z.x-lastPos.x,z.z-lastPos.z));
  return {alive,kills,spawned:total,nearest:Number.isFinite(nearest)?nearest:null};
 }
 const lastPos={x:0,z:0};
 const track=pos=>{lastPos.x=pos.x;lastPos.z=pos.z;};

 function clear(){for(const z of list){z.dead=true;z.deadFor=9;z.group.visible=false;}}

 return {
  root,
  update(dt,frame){if(frame?.pos)track(frame.pos);return step(dt,frame);},
  shoot,
  melee,
  status,
  clear,
  spawnAt,
  positions:()=>list.filter(z=>!z.dead).map(z=>[+z.x.toFixed(1),+z.z.toFixed(1)])
 };
}
