import {BOUNDS, WATER, clamp, gamePassable} from './geography.js';
export const WALK_PACE=3.45, SPRINT_PACE=8.25, BOARD_TOP=10.25;

// Advance the visual gait by distance that survived collision, not time or input.
export function advanceGait(phase, metres, runBlend){
 const stride=2.05+(3.15-2.05)*clamp(runBlend,0,1);
 const next=phase+metres/stride;
 return {phase:((next%1)+1)%1,contact:metres!==0&&Math.floor(next*2)!==Math.floor(phase*2)};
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
export function rideStep(speed, thrust, hard, dt) {
 if(thrust<-.12) return Math.max(0,speed-dt*(3.5+6*Math.abs(thrust)));
 const target=thrust>.10?(hard?BOARD_TOP:4.2)*thrust:0;
 const rate=thrust>.10?4.05:(hard?.82:2.9);
 if(target>speed)return Math.min(target,speed+dt*rate);
 return Math.max(target,speed-dt*rate);
}
export function pickVault(x,z,yaw,grid,world){
 const vx=Math.sin(yaw),vz=-Math.cos(yaw),y=grid.terrain(x,z);
 let crossing=null;
 for(let d=.25;d<3.7;d+=.19){
  const a=x+vx*d,b=z+vz*d;if(a<=BOUNDS.x0+9||a>=BOUNDS.x1-9||b<=BOUNDS.z0+9||b>=BOUNDS.z1-9||grid.sample(a,b,1)<3)return null;
  const wall=world.vaultable?.(a,b)??0, solid=world.blocks(a,b),step=grid.terrain(a,b)-y;
  if(solid&&!wall)return null;
  if(!crossing&&((wall&&wall<=1.25)||(step>.39&&step<1.24))){if(d>1.60)return null;crossing={d,high:Math.max(wall,step),stepped:!wall};}
  if(crossing&&wall)crossing.high=Math.max(wall,crossing.high);
  if(crossing&&d>crossing.d+.64&&!solid&&step<1.24&&step>-.57&&grid.terrain(a,b)>WATER+.35){
   // Reserve an actual standing buffer, not merely a free point on a collider edge.
   const safe=[[-.28,.17],[.28,.17],[0,.34]].every(([u,v])=>gamePassable(grid,a+vz*u+vx*v,b-vx*u+vz*v,world.blocks));
   if(safe)return {x:a,z:b,y:y+step,arc:clamp(crossing.high+.35,.69,1.48),duration:crossing.stepped?.59:.48,climb:crossing.stepped||step>.36};
  }
 }
 return null;
}
