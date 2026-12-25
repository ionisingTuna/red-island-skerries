import {clamp,mix,WATER} from './geography.js';

// Shared by the collision surface and the scenery so the coping does not cut
// across the crest of the shallow ramp at the town end of the pier.
export const quayGradeBreaks=Object.freeze([-237,-221]);
export function quayDeckHeight(x){return 1.22+clamp((x-quayGradeBreaks[0])/(quayGradeBreaks[1]-quayGradeBreaks[0]),0,1)*.18;}
export function quayEdgePoints(a,b){
 const dx=b[0]-a[0];
 const cuts=dx===0?[]:quayGradeBreaks.map(x=>(x-a[0])/dx).filter(t=>t>0&&t<1).sort((x,y)=>x-y);
 return [a,...cuts.map(t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]),b];
}

export function quayCopingRows(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.2)return [];
 const nx=-dz*.1175/len,nz=dx*.1175/len;
 return quayEdgePoints(a,b).map(([x,z])=>{
  const lx=x+nx,lz=z+nz,rx=x-nx,rz=z-nz,l=quayDeckHeight(lx),r=quayDeckHeight(rx);
  return [[lx,l-.057,lz],[lx,l+.057,lz],[rx,r+.057,rz],[rx,r-.057,rz]];
 });
}

// Relative colour multipliers for the existing wall texture. Absolute height
// keeps the salt line continuous across joins and different deck heights.
const wash=[[-Infinity,[.59,.68,.66]],[WATER-.20,[.59,.68,.66]],[WATER+.035,[.62,.72,.61]],[WATER+.235,[.83,.85,.73]],[WATER+.43,[1.06,1.045,.96]],[WATER+.68,[1,1,1]]];
export const quayWashBreaks=Object.freeze(wash.slice(1).map(([height])=>height));
export function quayWashColour(y){
 if(y<=wash[1][0])return wash[1][1];
 for(let i=2;i<wash.length;i++)if(y<=wash[i][0]){
  const [low,a]=wash[i-1],[high,b]=wash[i],t=(y-low)/(high-low);
  return a.map((v,k)=>mix(v,b[k],t));
 }
 return [1,1,1];
}
