import {angleDifference,clamp,gamePassable,mix,smooth} from './geography.js';
import type { PassableGrid, Point3 } from './geography.js';

export const OLLIE_HEIGHT=1.45;
const OLLIE_AIR_TIME=.76;

/** Grindable edges the world can offer. */
export type TrackKind = 'rail' | 'wall' | 'ledge' | 'kerb';
/** What the skater can be doing mid-trick. */
export type TrickMode = 'ollie' | 'kickflip' | 'grind' | 'skate-land';

/** A grindable line taken from the visible rail, wall, ledge or kerb points. */
export interface SkateTrack {
  kind: TrackKind;
  owner: string;
  x: number;
  z: number;
  length: number;
  ux: number;
  uz: number;
  points: Point3[];
  stops: number[] | null;
  tops?: number[];
}

/** The world facts a trick plan needs. */
export interface SkateWorld {
  skateTracks?: SkateTrack[];
  blocks: (x: number, z: number) => boolean;
  skateBlocked: (x: number, z: number, owner: string) => boolean;
}

/** The swept ground path of an ollie, sampled forward from takeoff. */
export interface OlliePath {
  vx: number;
  vz: number;
  d: number;
  step: number;
  heights: number[];
  speed: number;
}

/** One resolved trick: either a grind down a track or an ollie / kickflip. */
export interface TrickPlan {
  kind: TrackKind | TrickMode;
  from: Point3;
  yaw: number;
  heading: number;
  pop: number;
  slide: number;
  out: number;
  speed: number;
  land: Point3;
  track?: SkateTrack;
  start?: number;
  ride?: number;
  dir?: number;
  take?: Point3;
  leave?: Point3;
  side?: number;
  cost?: number;
  path?: OlliePath;
  flipAt?: number;
}

/** Where the skater's body sits at one moment of a trick. */
export interface TrickPose {
  phase: number;
  mode: TrickMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  deckTurn: number;
  roll?: number;
}

interface TrackRule {
  length: number;
  edge: number;
  ride: number;
  rise: number;
  drop: number;
  lead: number;
}

// Tracks come from the same points as the visible rails, walls and kerbs.
const trackRules: Record<TrackKind, TrackRule> = {
 rail:{length:2.05,edge:.38,ride:.83,rise:.36,drop:.27,lead:.78},
 wall:{length:2.45,edge:.49,ride:1,rise:.29,drop:.20,lead:.88},
 ledge:{length:2.35,edge:.45,ride:.92,rise:.15,drop:.10,lead:.85},
 kerb:{length:3.15,edge:.60,ride:1.12,rise:.046,drop:.026,lead:.90},
};
export function skateTrack(kind: TrackKind, points: Point3[], owner: string): SkateTrack | null {
 const [x,,z]=points[0],end=points.at(-1)!,length=Math.hypot(end[0]-x,end[2]-z),rules=trackRules[kind];
 if(!rules||length<rules.length||Math.abs(end[1]-points[0][1])>length*.28)return null;
 const ux=(end[0]-x)/length,uz=(end[2]-z)/length;
 const stops=kind==='kerb'?points.map(([px,,pz])=>(px-x)*ux+(pz-z)*uz):null;
 return {kind,owner,x,z,length,ux,uz,points,stops};
}
const point=(p: SkateTrack, d: number): Point3 => {
 let i=clamp(Math.floor(d/p.length*(p.points.length-1)),0,p.points.length-2),t=clamp(d/p.length*(p.points.length-1)-i,0,1);
 if(p.stops){
  while(i>0&&d<p.stops[i])i--;
  while(i<p.stops.length-2&&d>p.stops[i+1])i++;
  t=clamp((d-p.stops[i])/(p.stops[i+1]-p.stops[i]),0,1);
 }
 return [p.x+p.ux*d,p.tops?p.tops[i]:mix(p.points[i][1],p.points[i+1][1],t),p.z+p.uz*d];
};
function lineClear(a: Point3, b: Point3, check: (x: number, z: number) => boolean): boolean {
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.19));
 for(let i=1;i<=n;i++)if(!check(mix(a[0],b[0],i/n),mix(a[2],b[2],i/n)))return false;
 return true;
}
export function planSkateTrick(from: Point3, yaw: number, speed: number, grid: PassableGrid, world: SkateWorld): TrickPlan {
 const [x,y,z]=from,vx=Math.sin(yaw),vz=-Math.cos(yaw);
 const dry=(a: number, b: number): boolean => gamePassable(grid,a,b,world.blocks);
 let best: TrickPlan | null = null;
 if(speed>=1.25)for(const track of (world.skateTracks||[])){
  const {ux,uz,length}=track,normalX=-uz,normalZ=ux,off=(x-track.x)*normalX+(z-track.z)*normalZ;
  const along=(x-track.x)*ux+(z-track.z)*uz,dot=vx*ux+vz*uz,dir=Math.sign(dot);
  const rules=trackRules[track.kind];if(!rules||along<-.60||along>length+.60||Math.abs(dot)<.65||Math.abs(off)<.72||Math.abs(off)>1.58)continue;
  const compact=length<3.65||track.kind==='kerb',low=track.kind==='kerb'||track.kind==='ledge';
  const edge=compact?rules.edge:.68,lead=compact?clamp(rules.lead+speed*.12,.97,1.57):clamp(.80+speed*.24,1.07,2.0),start=along+dir*lead;
  if(start<edge||start>length-edge)continue;
  const ride=Math.min(dir>0?length-edge-start:start-edge,1.25+speed*.59,4.45);
  if(ride<(compact||low?rules.ride:1.32))continue;
  const take=point(track,start),leave=point(track,start+dir*ride);
  if(take[1]-y<rules.rise||take[1]-y>1.36||Math.abs(leave[1]-take[1])>(low?.30:.42))continue;
  // Stay on the approach side and require a full dry, low-grade runout.
  const side=Math.sign(off),nx=normalX*side,nz=normalZ*side,uxDir=ux*dir,uzDir=uz*dir;
  const lx=leave[0]+nx*1.05+uxDir*.30,lz=leave[2]+nz*1.05+uzDir*.30,land: Point3 = [lx,grid.terrain(lx,lz),lz];
  if(![[0,0],[.26,0],[-.26,0],[0,.26],[0,-.26],[uxDir*.72,uzDir*.72],[uxDir*.72+nx*.23,uzDir*.72+nz*.23],[uxDir*.72-nx*.23,uzDir*.72-nz*.23]].every(([a,b])=>dry(lx+a,lz+b)&&Math.abs(grid.terrain(lx+a,lz+b)-land[1])<=.23))continue;
  if(land[1]<leave[1]-(track.kind==='kerb'?.32:low?1.20:1.55)||land[1]>leave[1]-rules.drop)continue;
  // Keep safety barriers out, including lines with a dry but steep drop beyond them.
  const sideDry=(a: number, b: number): boolean => gamePassable(grid,a,b),farTake: Point3 = [take[0]-nx*.88,take[1],take[2]-nz*.88],farLeave: Point3 = [leave[0]-nx*.88,leave[1],leave[2]-nz*.88];
  if(!sideDry(farTake[0],farTake[2])||!lineClear(farTake,farLeave,sideDry))continue;
  if(low&&[take,leave].some(([a,,b])=>Math.abs(grid.terrain(a-nx*.88,b-nz*.88)-grid.terrain(a+nx*.88,b+nz*.88))>.49))continue;
  const across=(a: number, b: number): boolean => gamePassable(grid,a,b,(xx,zz)=>world.skateBlocked(xx,zz,track.owner));
  if(!lineClear(from,take,across)||!lineClear(take,leave,across)||!lineClear(leave,land,across))continue;
  const heading=Math.atan2(uxDir,-uzDir),cost=Math.abs(off)+Math.abs(angleDifference(yaw,heading))*.40;
  if(!best||cost<(best.cost??Infinity))best={track,start,ride,dir,from,take,leave,land,yaw,heading,side,cost,kind:track.kind,pop:.45,slide:Math.min(1.52,ride/Math.max(2.0,speed*.9)),out:.35,speed};
 }
 if(best)return best;
 const pop=OLLIE_AIR_TIME,out=.17,limit=speed*(pop+out),count=Math.ceil(limit/.16),step=count?limit/count:0;
 // Sweep the whole forward path before takeoff, including the ground roll during landing.
 // A clear ollie keeps its horizontal velocity. A hazard truncates travel and stops the board.
 const heights=[y];
 for(let i=1;i<=count;i++){
  const a=x+vx*step*i,b=z+vz*step*i;if(!dry(a,b))break;
  const h=grid.terrain(a,b);if(Math.abs(h-heights.at(-1)!)>.16||Math.abs(h-y)>1.25)break;
  heights.push(h);
 }
 const d=step*(heights.length-1),path: OlliePath = {vx,vz,d,step,heights,speed};
 const plan: TrickPlan = {kind:'ollie',from,heading:yaw,yaw,pop,slide:0,out,path,speed:heights.length===count+1?speed:0,land:[x,y,z]};
 return {...plan,land:olliePoint(plan,pop)};
}
function olliePoint(p: TrickPlan, time: number): Point3 {
 const {vx,vz,d,step,heights,speed}=p.path!,travel=Math.min(d,Math.max(0,time)*speed),idx=step?travel/step:0;
 const k=Math.min(heights.length-1,Math.floor(idx)),y=mix(heights[k],heights[k+1]??heights[k],idx-k);
 return [p.from[0]+vx*travel,y,p.from[2]+vz*travel];
}
// The second press upgrades only a clear flat ollie, never a rail/wall slide
// or a jump whose swept path stops at an obstacle. Timing is simulation time.
export function beginKickflip(p: TrickPlan | null | undefined, t: number): boolean {
 if(!p||p.track||p.kind!=='ollie'||p.speed<1.25||t<0||t>p.pop*.55)return false;
 p.kind='kickflip';p.flipAt=t;return true;
}
export function skateTrickPose(p: TrickPlan, t: number): TrickPose {
 if(!p.track){
  const [x,y,z]=olliePoint(p,Math.min(t,p.pop+p.out)),air=t<p.pop,k=air?clamp(t/p.pop,0,1):clamp((t-p.pop)/p.out,0,1);
  const flip=p.kind==='kickflip',roll=flip&&air?-2*Math.PI*smooth(p.flipAt??0,p.pop*.94,t):0;
  return {phase:k,mode:air?(flip?'kickflip':'ollie'):'skate-land',x,y:y+(air?Math.sin(Math.PI*k)*OLLIE_HEIGHT:0),z,yaw:p.yaw,pitch:air?-.22*Math.sin(Math.PI*2*k):.12*Math.sin(Math.PI*k),deckTurn:0,roll};
 }
 if(t<p.pop){
  const k=clamp(t/p.pop,0,1),q=smooth(.25,1,k),end=p.take!;
  const height=p.take![1],arc=Math.sin(Math.PI*k)*.46;
  return {phase:k,mode:'ollie',x:mix(p.from[0],end[0],q),y:mix(p.from[1],height,smooth(0,.62,k))+arc,z:mix(p.from[2],end[2],q),yaw:p.yaw+angleDifference(p.yaw,p.heading)*q,pitch:-.22*Math.sin(Math.PI*2*k),deckTurn:p.side!*.82*smooth(.42,1,k)};
 }
 if(t<p.pop+p.slide){
  const k=clamp((t-p.pop)/p.slide,0,1),[x,y,z]=point(p.track,p.start!+p.dir!*p.ride!*k);
  return {phase:k,mode:'grind',x,y,z,yaw:p.heading,pitch:0,deckTurn:p.side!*.82};
 }
 const k=clamp((t-p.pop-p.slide)/p.out,0,1),a=p.leave!,b=p.land,q=smooth(0,1,k);
 return {phase:k,mode:'skate-land',x:mix(a[0],b[0],q),y:mix(a[1],b[1],smooth(.34,1,k))+Math.sin(Math.PI*k)*.19,z:mix(a[2],b[2],q),yaw:p.heading,pitch:.12*Math.sin(Math.PI*k),deckTurn:p.side!*.82*(1-q)};
}
