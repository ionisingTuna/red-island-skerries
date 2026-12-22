// Reference-inspired profiles, not a survey. Unlisted and irregular footprints stay flat.
// A zero rise changes just the finish. Several harbour blocks deliberately remain flat.
const frontages=new Map([
 [299252047,{rise:.95,finish:1,paint:0xc8b797}],
 [299252485,{rise:1.24,finish:0,paint:0xc9bea7}],
 [299252486,{rise:2.04,finish:2,paint:0xb1bcbd}],
 [966827689,{rise:0,finish:1,paint:0xc9bfad}],
 [299379069,{rise:0,finish:0,paint:0xbab7ae}],
 [299379066,{rise:0,finish:1,paint:0xd6cab0}],
 [539235636,{rise:1.63,finish:0,paint:0xbac3bc}],
 [594691018,{rise:1.68,finish:2,paint:0xc0a99c}]
]);
export const harbourFrontage=id=>frontages.get(id)||null;
const lerp=(a,b,f)=>a+(b-a)*f;
function nearEqual(a,b){return Math.hypot(a.x-b.x,a.z-b.z)<1e-6;}
// Follow the longer pair of edges on a mapped four-sided footprint. Splitting
// the roof on the ridge keeps both halves and all gable ends seam-aligned.
export function quayGable(vertices,rise){
 if(vertices.length!==4||!(rise>0))return null;
 const area=vertices.reduce((a,[x,z],i)=>{const [u,v]=vertices[(i+1)%4];return a+x*v-u*z;},0);
 if(Math.abs(area)<4)return null;
 const ring=(area>0?vertices:vertices.slice().reverse());
 const edges=ring.map(([x,z],i)=>{const d=ring[(i+1)%4],dx=d[0]-x,dz=d[1]-z;return {dx,dz,len:Math.hypot(dx,dz)};});
 if(edges.some((e,i)=>e.len<1||e.dx*edges[(i+1)%4].dz-e.dz*edges[(i+1)%4].dx<.4))return null;
 const axis=(edges[0].len+edges[2].len>=edges[1].len+edges[3].len)?0:1;
 const a=edges[axis],b=edges[(axis+2)%4],dx=a.dx/a.len-b.dx/b.len,dz=a.dz/a.len-b.dz/b.len,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l;
 const points=ring.map(([x,z])=>({x,z,v:-x*uz+z*ux})),vs=points.map(p=>p.v),min=Math.min(...vs),max=Math.max(...vs),mid=(min+max)/2;
 if(max-min<1.5)return null;
 const height=(x,z)=>rise*Math.max(0,1-Math.abs(-x*uz+z*ux-mid)/((max-min)/2));
 const cuts=[];
 const clip=side=>{
  const out=[];
  for(let i=0;i<4;i++){
   const p=points[i],q=points[(i+1)%4];
   if(side*(p.v-mid)>=0)out.push(p);
   if((p.v-mid)*(q.v-mid)<-1e-12){const f=(mid-p.v)/(q.v-p.v),cut={x:lerp(p.x,q.x,f),z:lerp(p.z,q.z,f),v:mid};out.push(cut);if(side>0)cuts.push({i,cut});}
  }
  return out.filter((p,i)=>!i||!nearEqual(p,out[i-1]));
 };
 const roofs=[clip(1),clip(-1)];
 if(roofs.some(s=>s.length<3))return null;
 const fascia=points.flatMap((p,i)=>[p,...cuts.filter(c=>c.i===i).map(c=>c.cut)]);
 const ridge=roofs[0].filter(p=>Math.abs(p.v-mid)<1e-6);
 if(ridge.length!==2)return null;
 return {roofs,fascia,height,ridge,along:(x,z)=>x*ux+z*uz};
}
