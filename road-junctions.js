// Path nodes shared by a wall and a mapped pedestrian way. The rail style and offsets are game art.
import {lineDistance,mix} from './geography.js';
import {pathWidth} from './mobility.js';
const crossings=[[1363522586,103171681],[1363522581,1363522580]];
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
export function roadJunctions(data,grid){
 const junctions=new Map(),rails=[];
 for(const [wallId,pathId] of crossings){
  const wall=data.barriers.find(b=>b[0]===wallId)?.[1];const row=data.paths.find(p=>p[0]===pathId);
  if(!wall||!row)continue;
  const path=row[1],i=wall.findIndex((p,i)=>i>0&&i<wall.length-1&&path.slice(1,-1).some(q=>length(p,q)<.03));
  if(i<0)continue;
  const center=wall[i],j=path.findIndex(p=>length(p,center)<.03),left=wall[i-1],right=wall[i+1],a=path[j-1],b=path[j+1];
  const t=length(a,b);if(t<.01)continue;
  const dx=(b[0]-a[0])/t,dz=(b[1]-a[1])/t,half=Math.max(1.48,pathWidth(row[2])/2+.57);
  const edge=(tip)=>{const d=length(center,tip);if(d<.03)return null;const align=Math.abs((tip[0]-center[0])*dz-(tip[1]-center[1])*dx)/d;
   const cut=half/Math.max(.01,align);return align>.66&&d>cut+.2?between(center,tip,cut/d):null;};
  const l=edge(left),r=edge(right);if(!l||!r||grid.sample(...center,1)<2.1)continue;
  const grade=grid.terrain(...center);
  // Do not open a rendered crossing where the existing terrain is too steep or submerged.
  const shore=grid.accessible?.(...center)?1.0:2.1;
  const checks=[-.9,0,.9].map(d=>[center[0]+dx*d,center[1]+dz*d]);
  if(checks.some(p=>grid.sample(...p,1)<shore||Math.abs(grid.terrain(...p)-grade)>.43))continue;
  junctions.set(wallId,{node:i,left:l,right:r,center,pathId,tangent:[dx,dz]});
  for(const edge of [l,r]){
   // Each rail follows the track edge; neither rail crosses the middle of the opening.
   for(const dir of [-1,1]){
    const end=[edge[0]+dx*2.10*dir,edge[1]+dz*2.10*dir];
    if(grid.sample(...end,1)>shore&&Math.abs(grid.terrain(...end)-grid.terrain(...edge))<.63&&lineDistance(...end,path)>half-.23)rails.push([edge,end]);
   }
  }
 }
 return {junctions,rails};
}
