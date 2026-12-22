import {angleDifference,clamp,gamePassable,mix,smooth} from './geography.js';

// Tracks come from the same points as the visible rails and wall tops.
export function skateTrack(kind,points,owner){
 const [x,,z]=points[0],end=points.at(-1),length=Math.hypot(end[0]-x,end[2]-z);
 if(length<3.15||Math.abs(end[1]-points[0][1])>length*.28)return null;
 const ux=(end[0]-x)/length,uz=(end[2]-z)/length;
 return {kind,owner,x,z,length,ux,uz,points};
}
const point=(p,d)=>{
 const i=clamp(Math.floor(d/p.length*(p.points.length-1)),0,p.points.length-2),t=clamp(d/p.length*(p.points.length-1)-i,0,1);
 return [p.x+p.ux*d,p.tops?p.tops[i]:mix(p.points[i][1],p.points[i+1][1],t),p.z+p.uz*d];
};
function lineClear(a,b,check){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.19));
 for(let i=1;i<=n;i++)if(!check(mix(a[0],b[0],i/n),mix(a[2],b[2],i/n)))return false;
 return true;
}
export function planSkateTrick(from,yaw,speed,grid,world){
 const [x,y,z]=from,vx=Math.sin(yaw),vz=-Math.cos(yaw);
 const dry=(a,b)=>gamePassable(grid,a,b,world.blocks);
 let best=null;
 if(speed>=1.25)for(const track of (world.skateTracks||[])){
  const {ux,uz,length}=track,normalX=-uz,normalZ=ux,off=(x-track.x)*normalX+(z-track.z)*normalZ;
  const along=(x-track.x)*ux+(z-track.z)*uz,dot=vx*ux+vz*uz,dir=Math.sign(dot);
  if(Math.abs(dot)<.65||Math.abs(off)<.72||Math.abs(off)>1.58||along<-.60||along>length+.60)continue;
  const lead=clamp(.80+speed*.24,1.07,2.0),start=along+dir*lead;
  if(start<.68||start>length-.68)continue;
  const ride=Math.min(dir>0?length-.68-start:start-.68,1.25+speed*.59,4.45);
  if(ride<1.32)continue;
  const take=point(track,start),leave=point(track,start+dir*ride);
  if(take[1]-y<.36||take[1]-y>1.36||Math.abs(leave[1]-take[1])>.42)continue;
  // Stay on the approach side, and require a full dry landing off the wall.
  const side=Math.sign(off),nx=normalX*side,nz=normalZ*side,uxDir=ux*dir,uzDir=uz*dir;
  const lx=leave[0]+nx*1.05+uxDir*.30,lz=leave[2]+nz*1.05+uzDir*.30,land=[lx,grid.terrain(lx,lz),lz];
  if(![[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]].every(([a,b])=>dry(lx+a,lz+b)))continue;
  if(land[1]<leave[1]-1.55||land[1]>leave[1]-.27)continue;
  // Keep coastal safety barriers out of the trick line, even when one side is dry.
  if(!gamePassable(grid,take[0]-nx*.88,take[2]-nz*.88)||!gamePassable(grid,leave[0]-nx*.88,leave[2]-nz*.88))continue;
  const across=(a,b)=>gamePassable(grid,a,b,(xx,zz)=>world.skateBlocked(xx,zz,track.owner));
  if(!lineClear(from,take,across)||!lineClear(take,leave,across)||!lineClear(leave,land,across))continue;
  const heading=Math.atan2(uxDir,-uzDir),cost=Math.abs(off)+Math.abs(angleDifference(yaw,heading))*.40;
  if(!best||cost<best.cost)best={track,start,ride,dir,from,take,leave,land,yaw,heading,side,cost};
 }
 if(best)return {...best,pop:.45,slide:Math.min(1.52,best.ride/Math.max(2.0,speed*.9)),out:.35,kind:best.track.kind,speed};
 let distance=0;
 const limit=Math.min(3.0,speed*.59);
 for(let d=.16;d<=limit;d+=.16){const a=x+vx*d,b=z+vz*d;if(!dry(a,b)||Math.abs(y-grid.terrain(a,b))>.31)break;distance=d;}
 const a=x+vx*distance,b=z+vz*distance;
 return {kind:'ollie',from,land:[a,grid.terrain(a,b),b],heading:yaw,yaw,pop:.61,slide:0,out:.13,speed:distance<limit*.6?0:speed};
}
export function skateTrickPose(p,t){
 if(t<p.pop){
  const k=clamp(t/p.pop,0,1),q=p.take?smooth(.25,1,k):smooth(0,1,k),end=p.take||p.land;
  const height=p.take?.[1]??p.land[1],arc=Math.sin(Math.PI*k)*(p.take ? .46 : .49);
  return {phase:k,mode:'ollie',x:mix(p.from[0],end[0],q),y:mix(p.from[1],height,p.take?smooth(0,.62,k):q)+arc,z:mix(p.from[2],end[2],q),yaw:p.yaw+angleDifference(p.yaw,p.heading)*q,pitch:-.22*Math.sin(Math.PI*2*k),deckTurn:p.track?p.side*.82*smooth(.42,1,k):0};
 }
 if(p.track&&t<p.pop+p.slide){
  const k=clamp((t-p.pop)/p.slide,0,1),[x,y,z]=point(p.track,p.start+p.dir*p.ride*k);
  return {phase:k,mode:'grind',x,y,z,yaw:p.heading,pitch:0,deckTurn:p.side*.82};
 }
 const k=clamp((t-p.pop-p.slide)/p.out,0,1),a=p.leave||p.land,b=p.land,q=smooth(0,1,k);
 return {phase:k,mode:'skate-land',x:mix(a[0],b[0],q),y:mix(a[1],b[1],p.track?smooth(.34,1,k):q)+Math.sin(Math.PI*k)*(p.track ? .19 : 0),z:mix(a[2],b[2],q),yaw:p.heading,pitch:.12*Math.sin(Math.PI*k),deckTurn:p.track?p.side*.82*(1-q):0};
}
