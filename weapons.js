// The player's weapons: a pistol and a fire axe.
//
// The state machine here is plain data and pure functions so the ammo, reload
// and swing timing can be tested without a renderer. The models are built from
// boxes and cylinders and hung off the right hand bone, so they follow the walk
// cycle and the arm poses for free.
import * as T from 'three';

export const WEAPONS=Object.freeze({
 pistol:Object.freeze({id:'pistol',name:'Pistol',magazine:12,reload:1.15,cooldown:.16,range:40}),
 axe:Object.freeze({id:'axe',name:'Axe',melee:true,cooldown:.62,swing:.42,range:2.4,arc:1.05,damage:3})
});

// Nothing is drawn until the player asks for it: the world stays a quiet walk
// by default, and a weapon is what starts the zombie round.
export function initialWeapon(){
 return {held:null,ammo:WEAPONS.pistol.magazine,reloadingUntil:0,nextShotAt:0,swingFrom:null};
}

// A finished reload refills the magazine the next time the state is read.
export function settle(state,time){
 const weapon=WEAPONS[state.held];
 if(!weapon)return state;
 if(!weapon.melee&&state.ammo<=0&&state.reloadingUntil&&time>=state.reloadingUntil)
  return {...state,ammo:weapon.magazine,reloadingUntil:0};
 return state;
}

export function canFire(state,time){
 state=settle(state,time);
 const weapon=WEAPONS[state.held];
 if(!weapon)return {ok:false,reason:'Nothing in hand'};
 if(time<state.reloadingUntil)return {ok:false,reason:'Reloading'};
 if(time<state.nextShotAt)return {ok:false,reason:'Wait'};
 if(!weapon.melee&&state.ammo<=0)return {ok:false,reason:'Empty, reloading'};
 return {ok:true,weapon};
}

export function afterFire(state,time){
 const weapon=WEAPONS[state.held];
 if(!weapon)return state;
 if(weapon.melee)return {...state,nextShotAt:time+weapon.cooldown,swingFrom:time};
 const ammo=Math.max(0,state.ammo-1);
 return {...state,ammo,nextShotAt:time+weapon.cooldown,reloadingUntil:ammo===0?time+weapon.reload:state.reloadingUntil};
}

export function afterReload(state,time){
 const weapon=WEAPONS[state.held];
 if(!weapon||weapon.melee)return state;
 return {...state,ammo:weapon.magazine,reloadingUntil:time+weapon.reload};
}

export function cycleWeapon(state){
 return {...state,held:state.held==='pistol'?'axe':'pistol',nextShotAt:0,swingFrom:null};
}

// Draw a weapon, or put everything away when the id is not one we hold.
export function selectWeapon(state,id){
 if(!WEAPONS[id])return {...state,held:null,reloadingUntil:0,nextShotAt:0,swingFrom:null};
 return {...state,held:id,ammo:WEAPONS[id].magazine,reloadingUntil:0,nextShotAt:0,swingFrom:null};
}

// 0 before the swing starts, rises to 1 at the middle of the arc, back to 0.
export function swingAmount(state,time){
 const weapon=WEAPONS[state.held];
 if(!weapon)return 0;
 if(!weapon.swing||state.swingFrom===null||state.swingFrom===undefined)return 0;
 const t=(time-state.swingFrom)/weapon.swing;
 if(t<=0||t>=1)return 0;
 return Math.sin(t*Math.PI);
}

function metal(color,roughness=.42){return new T.MeshStandardMaterial({color,roughness,metalness:.62});}

function pistolModel(){
 const g=new T.Group();
 const body=new T.Mesh(new T.BoxGeometry(.052,.062,.21),metal(0x4b5359));
 body.position.set(0,.028,-.075);g.add(body);
 const grip=new T.Mesh(new T.BoxGeometry(.045,.12,.062),new T.MeshStandardMaterial({color:0x3b2a20,roughness:.85}));
 grip.position.set(0,-.038,.014);grip.rotation.x=-.24;g.add(grip);
 const barrel=new T.Mesh(new T.CylinderGeometry(.014,.014,.1,10),metal(0x343b40,.35));
 barrel.rotation.x=Math.PI/2;barrel.position.set(0,.036,-.19);g.add(barrel);
 const sight=new T.Mesh(new T.BoxGeometry(.012,.014,.016),metal(0x111314,.5));
 sight.position.set(0,.064,-.15);g.add(sight);
 const flash=new T.Mesh(new T.SphereGeometry(.055,8,6),new T.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:0}));
 flash.position.set(0,.036,-.25);g.add(flash);
 g.userData={flash,muzzle:flash.position.clone()};
 return g;
}

function axeModel(){
 const g=new T.Group();
 const haft=new T.Mesh(new T.CylinderGeometry(.019,.023,.62,8),new T.MeshStandardMaterial({color:0x7a5a37,roughness:.9}));
 haft.position.set(0,-.16,0);g.add(haft);
 const head=new T.Mesh(new T.BoxGeometry(.038,.11,.17),metal(0x6e7679,.5));
 head.position.set(0,.17,-.06);g.add(head);
 const blade=new T.Mesh(new T.CylinderGeometry(.115,.115,.028,3),metal(0x8a9296,.42));
 blade.rotation.z=Math.PI/2;blade.position.set(0,.17,-.15);g.add(blade);
 const collar=new T.Mesh(new T.CylinderGeometry(.026,.026,.05,8),metal(0x4a4f52,.5));
 collar.position.set(0,.16,0);g.add(collar);
 return g;
}

export function createWeapons(scene,{character,zombies,toast=()=>{}}={}){
 let state=initialWeapon();
 const models={pistol:pistolModel(),axe:axeModel()};
 const socket=new T.Group();
 const hand=character?.root?.getObjectByName?.('RightHand')??null;
 if(hand){
  // The rig is authored at a hundredth of world scale, so the socket has to
  // undo that or a 20 cm pistol renders two millimetres across.
  const worldScale=new T.Vector3();hand.getWorldScale(worldScale);
  socket.scale.setScalar(1/(worldScale.x||1));
  socket.position.set(.012,.016,-.015);socket.rotation.set(0,0,-.15);hand.add(socket);
 }
 else{scene.add(socket);socket.position.set(.2,1.0,.1);}
 socket.add(models.pistol,models.axe);
 // The third-person camera sits about three metres back, so both weapons get a
 // small lift over life size to stay readable against the street.
 models.pistol.scale.setScalar(1.4);models.axe.scale.setScalar(1.25);
 const flashUntil={pistol:0};
 let shown=state.held,lastTime=0;

 function refresh(){
  for(const [id,model] of Object.entries(models))model.visible=id===state.held;
  socket.visible=state.held!==null;
  const flash=models.pistol.userData.flash;
  if(flash)flash.material.opacity=0;
 }
 refresh();

 function fire(time,origin,yaw){
  const ready=canFire(state,time);
  if(!ready.ok)return {fired:false,reason:ready.reason};
  const weapon=WEAPONS[state.held];
  const before={...state};
  state=afterFire(state,time);
  if(weapon.melee){
   const hit=zombies?.melee?zombies.melee(origin,yaw,{range:weapon.range,arc:weapon.arc,damage:weapon.damage}):null;
   return {fired:true,weapon:weapon.id,hit:Boolean(hit?.hit),killed:Boolean(hit?.killed),ammo:state.ammo};
  }
  const shot=zombies?.shoot?zombies.shoot(origin,yaw,weapon.range):null;
  if(models.pistol.userData.flash){models.pistol.userData.flash.material.opacity=.95;flashUntil.pistol=time+.06;}
  return {fired:true,weapon:weapon.id,hit:Boolean(shot?.hit),killed:Boolean(shot?.killed),ammo:state.ammo,reloading:before.ammo-1===0};
 }

 function update(dt,time,ctx={}){
  lastTime=time;
  const settled=settle(state,time);
  if(settled!==state)state=settled;
  if(state.held!==shown){shown=state.held;refresh();}
  const flash=models.pistol.userData.flash;
  if(flash)flash.material.opacity=time<flashUntil.pistol?.95:0;
  // Axe swings forward and down through the arc.
  const swing=swingAmount(state,time);
  models.axe.rotation.x=-swing*1.9;
  models.axe.position.set(0,-swing*.1,swing*.12);
  models.pistol.position.set(0,-swing*0,0);
  models.pistol.rotation.x=-Math.min(.28,(state.nextShotAt-time)*1.6>0?(state.nextShotAt-time)*.9:0);
  const hidden=ctx.hidden??false;
  socket.visible=!hidden&&state.held!==null;
 }

 return {
  fire,update,
  cycle(){state=cycleWeapon(state);refresh();toast(WEAPONS[state.held].name);return WEAPONS[state.held].name;},
  select(id){if(WEAPONS[id]&&state.held===id)return WEAPONS[id].name;state=selectWeapon(state,id);refresh();const name=WEAPONS[state.held]?.name;toast(name??'Stowed');return name??'Stowed';},
  socketScale(){const v=new T.Vector3();socket.getWorldScale(v);return [+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)];},
  reload(time){const weapon=WEAPONS[state.held];if(!weapon)return 'Nothing in hand';if(weapon.melee)return 'The axe does not need reloading';state=afterReload(state,time);return 'Reloading';},
  get held(){return state.held;},
  get swing(){return swingAmount(state,lastTime);},
  status(){const weapon=WEAPONS[state.held];return {held:state.held,armed:!!weapon,name:weapon?.name??'Unarmed',ammo:weapon?state.ammo:0,magazine:weapon?.magazine??null,reloading:0<state.reloadingUntil,reloadLeft:Math.max(0,state.reloadingUntil)}},
  models,socket
 };
}
