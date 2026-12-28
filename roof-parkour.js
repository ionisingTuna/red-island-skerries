import {clamp,gamePassable,pointInPolygon,segmentDistance,WATER} from './geography.js';

const mix=(a,b,t)=>a+(b-a)*t;
const eased=(a,b,t)=>{const n=clamp((t-a)/(b-a),0,1);return n*n*(3-2*n);};
const footprint=[[0,0],[.24,0],[-.24,0],[0,.24],[0,-.24]];
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;

export function makeRoofSurface(id,vertices,heightAt,obstructions=[]){
 const edges=[];
 for(let i=0;i<vertices.length;i++){
  const a=vertices[i],b=vertices[(i+1)%vertices.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  if(length>.04)edges.push({a,b,dx,dz,length,ux:dx/length,uz:dz/length});
 }
 if(edges.length<3)return null;
 const inside=(x,z)=>pointInPolygon(x,z,vertices);
 const clear=(x,z)=>inside(x,z)&&!obstructions.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);
 return {id,edges,heightAt,inside,clear};
}

export function roofWalkable(roof,x,z,world){
 const y=roof.heightAt(x,z);
 return Number.isFinite(y)&&footprint.every(([a,b])=>{
  const u=x+a,v=z+b;
  // A mapped roof is treated as flat. A roof scanned from real pitched
  // geometry says so, and is allowed a slope of about 37 degrees across the
  // player's footprint, which is what a gable slope actually is.
  const slope=roof.pitched?.30:.126;
  return roof.clear(u,v)&&!world.unsafe?.(u,v)&&!world.blocksExceptRoof(u,v,roof.id)&&Math.abs(roof.heightAt(u,v)-y)<slope;
 });
}

export function pickRoofLedge(x,z,yaw,grid,world,sprint=false,feetY=null){
 const from=feetY??grid.terrain(x,z),onRoof=feetY!==null&&Math.abs(feetY-grid.terrain(x,z))>.05,vx=Math.sin(yaw),vz=-Math.cos(yaw);
 if(!onRoof&&(!gamePassable(grid,x,z,world.blocks)||world.unsafe?.(x,z)))return null;
 if(onRoof&&world.unsafe?.(x,z))return null;
 let best=null;
 for(const roof of world.roofsNear?.(x,z)??[]){
  if(roof.inside(x,z))continue;
  for(const {a,b,dx,dz,length,ux,uz} of roof.edges){
   if(length<1.12)continue;
   const det=cross(vx,vz,dx,dz);if(Math.abs(det)<length*.78)continue;
   const ax=a[0]-x,az=a[1]-z,d=cross(ax,az,dx,dz)/det,u=cross(ax,az,vx,vz)/det;
   if(d<.28||d>1.85||u*length<.43||(1-u)*length<.43||best&&d>=best.d)continue;
   const hx=x+vx*d,hz=z+vz*d;
   let nx=-uz,nz=ux;
   if(!roof.inside(hx+nx*.15,hz+nz*.15)){nx=-nx;nz=-nz;}
   if(vx*nx+vz*nz<.78||!roof.inside(hx+nx*.14,hz+nz*.14))continue;
   const top=roof.heightAt(hx,hz),rise=top-from;
   // A sprinting jump reaches higher: the expert parkour character can grab a
   // ledge at eye height on the way up, which is how the pub eaves come within reach.
   if(!Number.isFinite(top)||rise<1.34||rise>(sprint?3.24:2.94)||Math.abs(roof.heightAt(hx+ux*.20,hz+uz*.20)-roof.heightAt(hx-ux*.20,hz-uz*.20))>.14)continue;
   const gripX=hx-nx*.40,gripZ=hz-nz*.40,landX=hx+nx*.90,landZ=hz+nz*.90,y=roof.heightAt(landX,landZ);
   if(Math.abs(y-top)>(roof.pitched?.85:.49)||!roofWalkable(roof,landX,landZ,world))continue;
   // From a roof top the approach crosses open air, so only the far side has to be
   // ground the player could stand on.
   const safe=(p,q)=>[-.21,0,.21].every(s=>{
    const i=p+ux*s,j=q+uz*s;
    if(onRoof)return !roof.inside(i,j)&&!world.unsafe?.(i,j)&&!world.blocksExceptRoof(i,j,roof.id);
    return !roof.inside(i,j)&&!world.unsafe?.(i,j)&&gamePassable(grid,i,j,(a,b)=>world.blocksExceptRoof(a,b,roof.id))&&Math.abs(grid.terrain(i,j)-from)<.46;
   });
   const checks=Array.from({length:7},(_,i)=>i/6);
   if(!checks.every(t=>safe(mix(x,gripX,t),mix(z,gripZ,t))))continue;
   if(checks.some(t=>[-.23,0,.23].some(s=>{const a=mix(gripX,landX,t)+ux*s,b=mix(gripZ,landZ,t)+uz*s;return world.unsafe?.(a,b)||world.blocksExceptRoof(a,b,roof.id);})))continue;
   // Only advertise an entry if this same edge has a safe route back down.
   const outward=Math.atan2(-nx,nz);
   if(pickRoofDeparture(roof,landX,landZ,outward,3.45,grid,world,false).kind!=='roof-drop')continue;
   best={kind:'roof-grab',x:landX,z:landZ,y,d,top,gripX,gripZ,hx,hz,ux,uz,yaw:Math.atan2(nx,-nz),roofTarget:roof,duration:1.43};
  }
 }
 return best;
}

export function roofClimbPose(p,t){
 const up=eased(0,.27,t),pull=eased(.36,.69,t),over=eased(.63,.87,t),land=eased(.82,1,t);
 const held=p.top-1.72,clear=Math.max(p.top,p.y)+.17;
 const grip=eased(.19,.29,t)*(1-eased(.56,.66,t));
 return {x:mix(mix(p.fromX,p.gripX,up),p.x,over),z:mix(mix(p.fromZ,p.gripZ,up),p.z,over),y:mix(mix(mix(p.fromY,held,up),clear,pull),p.y,land),
  grip,stage:t<.27?'jump':t<.36?'hang':t<.65?'pull':t<.86?'over':'land'};
}

// A sprint at a wall with a ledge above the grab ceiling is a wall run: the
// player runs up the face, and the jump handler then tries the ledge again from
// the higher feet position.
export function pickWallRun(x,z,yaw,grid,world,sprint,feetY=null){
 if(!sprint)return null;
 const from=feetY??grid.terrain(x,z),vx=Math.sin(yaw),vz=-Math.cos(yaw);
 if(!Number.isFinite(from)||world.unsafe?.(x,z))return null;
 let wall=null;
 for(let d=.40;d<=1.10;d+=.05){
  const px=x+vx*d,pz=z+vz*d;
  if(world.unsafe?.(px,pz)||world.blocks(px,pz)){wall=[px,pz,d];break;}
 }
 if(!wall)return null;
 const [wx,wz,wd]=wall,endX=x+vx*(wd-.45),endZ=z+vz*(wd-.45),top=from+1.95;
 // The run only exists if it finishes on a ledge: the grab is planned at press
 // time, from the height the run reaches, so the move never leaves the player
 // hanging on a wall with nothing above it.
 const grab=pickRoofLedge(endX,endZ,yaw,grid,world,true,top);
 if(!grab||!(grab.roofTarget||grab.top>top))return null;
 return {kind:'wall-run',x:endX,z:endZ,y:top,yaw,arc:0,duration:.52,wallX:wx,wallZ:wz,wallTop:grab.top,grab};
}

// Two flat roofs at a similar height with a gap between them is a leap, not a
// climb: run off the edge and land on the neighbouring roof.
export function pickRoofLeap(roof,x,z,yaw,grid,world,sprint=false){
 if(!roof)return null;
 const start=roof.heightAt(x,z),vx=Math.sin(yaw),vz=-Math.cos(yaw);
 if(!Number.isFinite(start)||world.unsafe?.(x,z))return null;
 const maxGap=sprint?3.6:2.4;
 let edge=0;
 for(let d=.1;d<=12;d+=.1){
  const px=x+vx*d,pz=z+vz*d;
  if(roof.inside(px,pz)){edge=d;continue;}
  if(!edge)return null;
  const gap=d-edge;
  if(gap<.2)continue;
  if(gap>maxGap)break;
  for(const other of world.roofsNear?.(px,pz)??[]){
   if(other===roof||!other.inside(px,pz))continue;
   const top=other.heightAt(px,pz),rise=top-start;
   if(!Number.isFinite(top)||rise>1.45||rise<-3.3)continue;
   if(!roofWalkable(other,px,pz,world))continue;
   if(world.unsafe?.(px,pz))continue;
   return {kind:'jump',x:px,z:pz,y:top,yaw,arc:Math.max(sprint?1.62:1.32,rise+.42),duration:sprint?.81:.70,sprintHop:Boolean(sprint),roofTarget:other};
  }
 }
 return null;
}

// The edge is firm under normal walking. Jump inward for a hop, or jump
// outward to a verified dry landing; falling through a blocked wall is never an exit.
export function pickRoofDeparture(roof,x,z,yaw,pace,grid,world,sprint){
 const start=roof.heightAt(x,z),vx=Math.sin(yaw),vz=-Math.cos(yaw);
 const forward=(d,u=0)=>[x+vx*d+vz*u,z+vz*d-vx*u];
 const maxHop=clamp(pace*(sprint?.56:.43),0,sprint?4.6:2.1);
 let near=0,edge=0;
 const safeDry=(a,b)=>grid.terrain(a,b)>WATER+.31&&!world.unsafe?.(a,b)&&gamePassable(grid,a,b,world.blocks);
 for(let d=.10;d<=Math.max(maxHop,pace>.7?3.2:0);d+=.10){
  const [a,b]=forward(d);
  if(world.unsafe?.(a,b)||[-.24,0,.24].some(u=>world.blocksExceptRoof(...forward(d,u),roof.id)))break;
  if(roof.inside(a,b)){
   if(edge||!roof.clear(a,b))break;
   if(d<=maxHop&&roofWalkable(roof,a,b,world))near=d;
   continue;
  }
  if(!edge)edge=d;
  if(d>3.2||d-edge>1.48)break;
  if(d-edge<.72||!worldSafeFootprint(safeDry,a,b))continue;
  const y=grid.terrain(a,b);
  // A roof can be higher than a hop down and still be a way off: six metres onto
  // safe ground is a drop an expert parkour runner takes, and without it every
  // roof above three metres would be refused as a dead end.
  if(start-y<.28||start-y>6.0)continue;
  const footprintHeight=footprint.every(([u,v])=>Math.abs(grid.terrain(a+u,b+v)-y)<.27);
  if(!footprintHeight)continue;
  const [outX,outZ]=forward(edge+.48);
  return {kind:'roof-drop',x:a,z:b,y,yaw,outX,outZ,duration:.85,roofTarget:null};
 }
 const [a,b]=forward(near);
 return {kind:'jump',x:a,z:b,y:roof.heightAt(a,b),yaw,arc:sprint?1.62:1.32,duration:sprint?.81:.70,sprintHop:sprint,roofTarget:roof};
}
function worldSafeFootprint(probe,x,z){return footprint.every(([u,v])=>probe(x+u,z+v));}
export function roofDropPose(p,t){
 const clear=eased(0,.37,t),landing=eased(.34,1,t);
 return {x:mix(mix(p.fromX,p.outX,clear),p.x,landing),z:mix(mix(p.fromZ,p.outZ,clear),p.z,landing),y:mix(p.fromY+.30*Math.sin(Math.PI*clear*.5),p.y,landing)};
}

export function closeToRoofEdge(roof,x,z,margin=.44){return roof.edges.some(({a,b})=>segmentDistance(x,z,a,b)<margin);}
