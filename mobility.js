import {BOUNDS, WATER, angleDifference, clamp, gamePassable, pointInPolygon, segmentDistance} from './geography.js';
export const WALK_PACE=3.45, SPRINT_PACE=8.25, BOARD_TOP=13.25;

// Advance the visual gait by distance that survived collision, not time or input.
export function advanceGait(phase, metres, runBlend){
 const stride=2.05+(3.15-2.05)*clamp(runBlend,0,1);
 const next=phase+metres/stride;
 return {phase:((next%1)+1)%1,contact:metres!==0&&Math.floor(next*2)!==Math.floor(phase*2)};
}

// Keep visual rotation on the shortest arc without a one-frame about-face.
export function turnStep(current, target, dt, maxRadians=8.5){
 const gap=angleDifference(current,target), factor=-Math.expm1(-13*dt);
 return clamp(gap*factor,-maxRadians*dt,maxRadians*dt);
}

// Sampling real path lines gives reachable, varied starts and keeps visitors off roads.
export function walkRoutes(data,grid,blocks){
 const primary=[23511530,230811579,299487825,1363506961,103171679,300038706];
 const permitted=(x,z)=>x>-218&&x<195&&z>-248&&z<-30&&grid.sample(x,z,1)>3.5&&gamePassable(grid,x,z,blocks);
 const routes=[];
 for(const id of primary){const line=data.paths.find(p=>p[0]===id)?.[1];if(!line)continue;
  let chain=[];
  const add=()=>{if(chain.length>=9)routes.push(chain);chain=[];};
  for(let i=1;i<line.length;i++){
   const [x,z]=line[i-1],[xx,zz]=line[i],dx=xx-x,dz=zz-z,l=Math.hypot(dx,dz),n=Math.ceil(l/2.5);
   if(l<.08)continue;
   for(let j=0;j<n;j++){
    const a=x+dx*j/n,b=z+dz*j/n,yaw=Math.atan2(dx,-dz),last=chain.at(-1);
    if((last&&Math.hypot(a-last.x,b-last.z)>4)||!permitted(a,b))add();
    if(permitted(a,b))chain.push({x:a,z:b,yaw});
   }
  }
  add();
 }
 return routes;
}
export function chooseSpawn(routes,previous=null,random=Math.random){
 const all=routes.flatMap(r=>r.slice(2,-2));
 const candidates=previous?all.filter(p=>Math.hypot(p.x-previous.x,p.z-previous.z)>22):all;
 const pool=candidates.length?candidates:all;
 return pool.length?pool[Math.min(pool.length-1,Math.floor(random()*pool.length))]:{x:45,z:-125,yaw:-1.96};
}
const narrowKinds=new Set(['footway','path','steps','pedestrian']);
export function pathGround(kind,tag){
 if(['concrete','paving_stones','sett','cobblestone'].includes(tag))return 'concrete';
 if(['asphalt','paved','chipseal'].includes(tag))return 'asphalt';
 if(['gravel','fine_gravel','compacted','dirt','ground','unpaved'].includes(tag))return 'gravel';
 if(tag==='grass'||tag==='sand')return tag;
 // An untagged footway is still a footway: without this it fell through to
 // gravel and painted a red earth strip along the town pavement.
 if(kind==='footway'||kind==='pedestrian')return 'concrete';
 return narrowKinds.has(kind)||kind==='track'?'gravel':'asphalt';
}
export function pathWidth(kind){return narrowKinds.has(kind)?kind==='path'?1.02:1.8:kind==='service'?3.8:kind==='secondary'?6.55:5.10;}
export function makeSkateSurface(data, cover){
 const tiles=new Map(),size=16,at=(v)=>Math.floor(v/size),key=(x,z)=>x+','+z;
 function insert(values,edges,tilesKey,add=0){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const [x,z] of edges){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  for(let x=at(x0-add);x<=at(x1+add);x++)for(let z=at(z0-add);z<=at(z1+add);z++){
   const k=key(x,z);if(!tiles.has(k))tiles.set(k,{way:[],area:[],cover:[]});tiles.get(k)[tilesKey].push(values);
  }
 }
 for(const [,line,kind,tag] of data.paths){
  const label=pathGround(kind,tag),radius=pathWidth(kind)*.5;
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];insert({a,b,label,radius},[a,b],'way',radius);}
 }
 for(const [,poly,kind,,tag] of data.areas)if(['parking','playground','pedestrian','breakwater'].includes(kind)){
  const explicit=tag?pathGround(kind,tag):null;
  insert({poly,label:explicit||(kind==='playground'?'gravel':kind==='parking'?'asphalt':'concrete')},poly,'area');
 }
 for(const [,kind,rings] of cover){
  const label=({hard:'asphalt',rock:'rock',sand:'sand',grass:'grass',wetGrass:'grass'})[kind];
  if(label&&rings[0]?.length)insert({rings,label},rings[0],'cover');
 }
 return (x,z)=>{
  const t=tiles.get(key(at(x),at(z)));if(!t)return 'grass';
  // Match the way/area drawing order at intersections; later mapped ways overlay earlier ones.
  for(let i=t.way.length-1;i>=0;i--){const p=t.way[i];if(segmentDistance(x,z,p.a,p.b)<p.radius)return p.label;}
  for(let i=t.area.length-1;i>=0;i--){const a=t.area[i];if(pointInPolygon(x,z,a.poly))return a.label;}
  for(let i=t.cover.length-1;i>=0;i--){const a=t.cover[i];let inside=false;for(const ring of a.rings)if(pointInPolygon(x,z,ring))inside=!inside;if(inside)return a.label;}
  return 'grass';
 };
}
const asphalt={top:BOARD_TOP,push:6.05,roll:.80,brake:14.5,turn:1};
const concrete={top:BOARD_TOP,push:6.15,roll:.72,brake:14.5,turn:1};
const gravel={top:7.4,push:4.05,roll:1.75,brake:9.9,turn:.84};
const grass={top:4.5,push:3.15,roll:3.10,brake:8.5,turn:.70};
const sand={top:2.5,push:2.15,roll:4.05,brake:7.3,turn:.58};
const rock={top:3.05,push:2.4,roll:3.6,brake:7.6,turn:.64};
export const boardSurfaces={asphalt,concrete,gravel,grass,sand,rock};
export function rideStep(speed, thrust, ground, dt) {
 if(thrust<-.12)return Math.max(0,speed-dt*(ground.brake*.45+ground.brake*.55*-thrust));
 const target=thrust>.10?ground.top*thrust:0;
 if(target>speed)return Math.min(target,speed+dt*ground.push);
 return Math.max(target,speed-dt*ground.roll);
}
export function pickVault(x,z,yaw,grid,world,fenceOnly=false,manualLowWall=false,railOnly=false){
 const vx=Math.sin(yaw),vz=-Math.cos(yaw),y=grid.terrain(x,z);
 const contact=(a,b)=>fenceOnly?((railOnly?world.railContact?.(a,b,vx,vz):world.fenceContact?.(a,b,vx,vz))??0):manualLowWall&&!world.vaultContact?.(a,b,vx,vz)?0:(world.vaultable?.(a,b)??0);
 let crossing=null,previous=y;
 for(let d=.25;d<3.7;d+=.19){
  const a=x+vx*d,b=z+vz*d;if(a<=BOUNDS.x0+9||a>=BOUNDS.x1-9||b<=BOUNDS.z0+9||b>=BOUNDS.z1-9||grid.sample(a,b,1)<3)return null;
  const wall=contact(a,b),solid=world.blocks(a,b),step=grid.terrain(a,b)-y;
  if(world.unsafe?.(a,b)||solid&&!wall||wall>1.25||railOnly&&grid.sample(a,b,1)<4.5)return null;
  if((manualLowWall||railOnly)&&[-.26,.26].some(u=>{const xx=a+vz*u,zz=b-vx*u;return world.unsafe?.(xx,zz)||world.blocks(xx,zz)&&!contact(xx,zz)||railOnly&&grid.sample(xx,zz,1)<4.5;}))return null;
  const lip=step>.39&&step<1.24&&(!manualLowWall||y+step-previous>.20&&[-.23,.23].every(u=>Math.abs(grid.terrain(a+vz*u,b-vx*u)-y-step)<.23));
  previous=y+step;
  if(!crossing&&(wall||!fenceOnly&&lip)){if(d>1.60)return null;crossing={d,high:Math.max(wall,step),stepped:!wall};}
  if(crossing&&wall)crossing.high=Math.max(wall,crossing.high);
  if(crossing&&d>crossing.d+.64&&!solid&&step<1.24&&step>-.57&&grid.terrain(a,b)>WATER+.35){
   // Reserve an actual standing buffer, not merely a free point on a collider edge.
   const safe=standingFootprint(grid,world,a,b,vx,vz,[[0,0],[-.28,.17],[.28,.17],[0,.34],...(manualLowWall?[[-.27,0],[.27,0]]:[])]);
   if(crossing.stepped&&manualLowWall&&(step<crossing.high-.22||[-.28,.28].some(u=>Math.abs(grid.terrain(a+vz*u,b-vx*u)-y-step)>.25)))continue;
   if(railOnly&&[-.28,0,.28].some(u=>grid.sample(a+vz*u+vx*.36,b-vx*u+vz*.36,1)<4.5))continue;
   if(safe&&(!fenceOnly||[-.27,.27].every(u=>!world.blocks(a+vz*u,b-vx*u))))return {x:a,z:b,y:y+step,arc:clamp(crossing.high+.35,.69,1.48),duration:fenceOnly?.61:crossing.stepped?.59:.48,climb:!fenceOnly&&(crossing.stepped||step>.36),kind:railOnly?'rail':fenceOnly?'fence':undefined};
  }
 }
 return null;
}
const standingFootprint=(grid,world,x,z,vx,vz,offsets)=>offsets.every(([u,v])=>{
 const a=x+vz*u+vx*v,b=z-vx*u+vz*v;
 return !world.unsafe?.(a,b)&&gamePassable(grid,a,b,world.blocks);
});

// The button uses the same obstacle types as auto-vault, but never guesses a
// direction or climbs an unmarked obstacle. Try the specialised moves first.
export function pickObstacleJump(x,z,yaw,grid,world){
 return pickMantle(x,z,yaw,grid,world)??pickVault(x,z,yaw,grid,world,true)??pickVault(x,z,yaw,grid,world,true,false,true)??pickVault(x,z,yaw,grid,world,false,true);
}

// Only spend time looking for a landing at a wall contact or a step that stopped walking.
// Fresh intent prevents momentum after release, skimming sideways and turning on the spot from vaulting.
export function autoVaultPlan(x,z,dx,dz,intentX,intentZ,grid,world,xx,zz){
 const speed=Math.hypot(dx,dz),intent=Math.hypot(intentX,intentZ);
 if(speed<.75||intent<1.12||(dx*intentX+dz*intentZ)/(speed*intent)<.83)return null;
 const wall=world.blocks(xx,zz),y=grid.terrain(x,z),rise=grid.terrain(xx,zz)-y;
 if(wall&&!(world.vaultContact?.(xx,zz,dx/speed,dz/speed)??world.vaultable?.(xx,zz)))return null;
 if(!wall&&rise<.39)return null;
 return pickVault(x,z,Math.atan2(dx,-dz),grid,world);
}

// A short, explicit mantle needs a climbable wall perpendicular to the approach,
// open takeoff space and a clear standing footprint on the far side.
export function pickMantle(x,z,yaw,grid,world){
 const vx=Math.sin(yaw),vz=-Math.cos(yaw),y=grid.terrain(x,z),probe=(d,u=0)=>[x+vx*d+vz*u,z+vz*d-vx*u];
 const land=(a,b)=>!world.unsafe?.(a,b)&&gamePassable(grid,a,b,world.blocks)&&grid.sample(a,b,1)>=3;
 let first=0,wallId,top=-Infinity;
 for(let n=1;n<=23;n++){
  const d=n*.13,p=probe(d),hit=world.mantleContact?.(...p,vx,vz),solid=world.blocks(...p);
  if(world.unsafe?.(...p)||grid.sample(...p,1)<3||!Number.isFinite(grid.terrain(...p)))return null;
  if(!first&&d>1.56)return null;
  if(solid){
   if(!hit||hit.top-y<1.24||hit.top-y>2.15||wallId!==undefined&&hit.id!==wallId)return null;
   if(!first){first=d;wallId=hit.id;}
   for(const u of [-.25,.25]){const side=probe(d,u);if(world.blocks(...side)){const edge=world.mantleContact?.(...side,vx,vz);if(!edge||edge.id!==wallId||edge.top-y>2.15)return null;top=Math.max(top,edge.top);}}
   top=Math.max(top,hit.top);continue;
  }
  if(!first){if(!land(...p)||Math.abs(grid.terrain(...p)-y)>.43||[-.25,.25].some(u=>!land(...probe(d,u))))return null;continue;}
  if([-.25,.25].some(u=>{const side=probe(d,u);return world.blocks(...side)&&world.mantleContact?.(...side,vx,vz)?.id!==wallId;}))return null;
  if(d<first+.76)continue;
  const [a,b]=p,endY=grid.terrain(a,b);
  if(endY-y<-.65||endY-y>.7||d-first>1.91)return null;
  const clear=[[-.30,0],[.30,0],[-.30,.35],[.30,.35],[0,.40]].every(([u,v])=>{const q=probe(d+v,u);return land(...q)&&Math.abs(grid.terrain(...q)-endY)<.34;});
  if(clear){const [gripX,gripZ]=probe(Math.max(0,first-.22));return {kind:'mantle',x:a,z:b,y:endY,top,gripX,gripZ,yaw,duration:1.13};}
 }
 return null;
}
const blend=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function mantlePose(p,t){
 if(t>=1)return {x:p.x,z:p.z,y:p.y,stage:'land'};
 const a=ease(t/.30),b=ease((t-.30)/.33),c=ease((t-.61)/.24),d=ease((t-.85)/.15);
 const hold=p.top-1.30,clear=p.top+.19;
 return {x:blend(blend(p.fromX,p.gripX,a),p.x,c),z:blend(blend(p.fromZ,p.gripZ,a),p.z,c),y:blend(blend(blend(p.fromY,hold,a),clear,b),p.y,d),stage:t<.30?'reach':t<.63?'pull':t<.85?'over':'land'};
}

// A free jump cannot bypass a fence, building, seawall or slope. Trace the same
// passable floor as walking, then run the animation only along the verified segment.
export function pickHop(x,z,yaw,pace,grid,world,sprintHeld=false){
 const sprintHop=sprintHeld&&pace>WALK_PACE*1.35;
 const vx=Math.sin(yaw),vz=-Math.cos(yaw),y=grid.terrain(x,z),distance=clamp(pace*(sprintHop?.56:.43),0,sprintHop?4.6:2.1);
 let a=x,b=z,previous=y;
 for(let d=.12;d<=distance;d+=.12){
  const xx=x+vx*d,zz=z+vz*d,next=grid.terrain(xx,zz);
  const fits=[0,-.22,.22].every(side=>gamePassable(grid,xx+vz*side,zz-vx*side,world.blocks));
  if(!fits||Math.abs(next-y)>.38||Math.abs(next-previous)>.19)break;
  a=xx;b=zz;previous=next;
 }
 return {kind:'jump',x:a,z:b,y:previous,yaw,arc:sprintHop?1.62:1.32,duration:sprintHop?.81:.70,sprintHop};
}
