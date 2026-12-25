import {clamp,mix,smooth} from './geography.js';

// Give the existing walkway the look of poured concrete panels, without
// moving any of the walkable surface or adding an overlay on top of it.
export function captainsPourRows(length,baseSegments=30){
 const rows=Array.from({length:baseSegments+1},(_,i)=>({t:i/baseSegments,seam:0}));
 for(let d=3.25;d<length-.30;d+=3.25){
  for(const [offset,seam] of [[-.038,0],[-.011,1],[.011,1],[.041,0]])rows.push({t:(d+offset)/length,seam});
 }
 return rows.sort((a,b)=>a.t-b.t||b.seam-a.seam).filter((q,i,a)=>i===0||q.t-a[i-1].t>1e-7);
}

export function captainsRenderedDeckHeight(t,walkY,segments=30){
 const part=clamp(t,0,1)*segments,i=Math.min(segments-1,Math.floor(part));
 return mix(walkY(i/segments),walkY((i+1)/segments),part-i)-.024;
}

export const captainsWidthSamples=Object.freeze([-1,-.72,0,.72,1]);

export function captainsConcreteTint(t,side,seam){
 const x=Math.abs(side),edge=smooth(.28,1,x),salt=smooth(.64,1,t),panel=1+.036*Math.cos(clamp(t,0,1)*64.6);
 const shade=panel*(1-.23*seam);
 return [mix(1.12,.78+salt*.08,edge)*shade,mix(1.10,.83+salt*.07,edge)*shade,mix(1.04,.74+salt*.10,edge)*shade];
}
