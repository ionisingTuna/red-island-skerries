import {WATER, smooth, mix} from './geography.js';

// Repeat the stone by distance around the outline, not by its diagonal
// projection, which flattens the grain on some sides of the landing.
export function springersEdgeRuns(ring){
 const runs=[];let perimeter=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(length<.001)continue;
  runs.push({a,b,length,start:perimeter});perimeter+=length;
 }
 const tiles=Math.max(1,Math.round(perimeter*.49));
 return runs.map(({a,b,length,start})=>({a,b,u0:start*tiles/perimeter,u1:(start+length)*tiles/perimeter}));
}

export function springersFaceRows(bottom,top){
 return [bottom,...[WATER-.05,WATER+.14,WATER+.31,WATER+.52].filter(y=>y>bottom&&y<top),top];
}

export function springersFaceTint(y){
 const dry=smooth(WATER-.05,WATER+.52,y),salt=smooth(WATER+.07,WATER+.30,y)*(1-smooth(WATER+.31,WATER+.52,y));
 return [mix(.63,1,dry)+salt*.07,mix(.71,1,dry)+salt*.055,mix(.69,1,dry)+salt*.036];
}
