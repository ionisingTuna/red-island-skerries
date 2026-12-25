// Detail follows the existing illustrative Strand Street crossing centres.
export const crossingHalfLength=1.45;
export const crossingSetback=2.05;
const rampReach=2.65;

export function crossingKerbLift(z,crossings){
 const distance=Math.min(...crossings.map(q=>Math.abs(q-z)));
 const t=Math.min(1,Math.max(0,(distance-crossingHalfLength)/(rampReach-crossingHalfLength)));
 return .023+(.069-.023)*t*t*(3-2*t);
}

export function markingClearOfCrossing(a,b,crossings){
 const first=Math.min(a,b),last=Math.max(a,b);
 return crossings.every(z=>last<z-crossingSetback||first>z+crossingSetback);
}

export function crossingRibbonCuts(a,b,crossings){
 const dz=b-a;if(Math.abs(dz)<.001)return [];
 return crossings.flatMap(z=>[-rampReach,-crossingHalfLength,0,crossingHalfLength,rampReach].map(d=>(z+d-a)/dz)).filter(t=>t>0&&t<1).sort((a,b)=>a-b);
}
