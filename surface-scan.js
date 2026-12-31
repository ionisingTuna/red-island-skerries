// Turns the geometry around the player into walkable roof surfaces, so parkour
// does not depend on a hand-written list of roofs. The caller supplies a probe
// that returns the top of whatever solid surface sits at a point, and this
// module groups the samples into flat-ish patches and gives each one the same
// shape a mapped roof has: inside, heightAt, clear and edges.

const key=(i,j)=>i+','+j;

function mergeRuns(runs){
 // Join touching collinear boundary segments so a long wall edge stays one edge
 // and clears the minimum edge length the ledge planner asks for.
 const byLine=new Map();
 for(const s of runs){
  const line=s.horizontal?s.z:s.x;
  const a=s.horizontal?s.x0:s.z0,b=s.horizontal?s.x1:s.z1;
  const k=(s.horizontal?'h':'v')+line;
  if(!byLine.has(k))byLine.set(k,[]);
  byLine.get(k).push([Math.min(a,b),Math.max(a,b),s]);
 }
 const out=[];
 for(const list of byLine.values()){
  list.sort((p,q)=>p[0]-q[0]);
  let cur=null;
  for(const [lo,hi,s] of list){
   if(cur&&lo<=cur[1]+1e-6){cur[1]=Math.max(cur[1],hi);continue;}
   if(cur)out.push({s:cur[2],lo:cur[0],hi:cur[1]});
   cur=[lo,hi,s];
  }
  if(cur)out.push({s:cur[2],lo:cur[0],hi:cur[1]});
 }
 return out.map(({s,lo,hi})=>{
  if(s.horizontal){
   const a=[lo,s.z],b=[hi,s.z],dx=b[0]-a[0],dz=0,length=hi-lo;
   return {a,b,dx,dz,length,ux:length?dx/length:1,uz:0};
  }
  const a=[s.x,lo],b=[s.x,hi],dx=0,dz=b[1]-a[1],length=hi-lo;
  return {a,b,dx,dz,length,ux:0,uz:length?dz/length:1};
 }).filter(e=>e.length>.05);
}

export function scanSurfaces(prefix,{minX,maxX,minZ,maxZ,step=.5,probe,minY=0,maxRise=1.6,obstructions=[],minCells=4}){
 const nx=Math.max(1,Math.floor((maxX-minX)/step)+1),nz=Math.max(1,Math.floor((maxZ-minZ)/step)+1);
 const h=new Float64Array(nx*nz).fill(NaN);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const y=probe(minX+i*step,minZ+j*step);
  if(Number.isFinite(y)&&y>=minY)h[j*nx+i]=y;
 }
 const at=(i,j)=>(i<0||j<0||i>=nx||j>=nz?NaN:h[j*nx+i]);
 const seen=new Uint8Array(nx*nz);
 const surfaces=[];
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const start=j*nx+i;
  if(seen[start]||!Number.isFinite(h[start]))continue;
  const stack=[start],cells=[];
  seen[start]=1;
  while(stack.length){
   const c=stack.pop(),ci=c%nx,cj=(c-ci)/nx;
   cells.push(c);
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const ni=ci+di,nj=cj+dj;
    if(ni<0||nj<0||ni>=nx||nj>=nz)continue;
    const n=nj*nx+ni;
    if(seen[n]||!Number.isFinite(h[n]))continue;
    if(Math.abs(h[n]-h[c])>maxRise)continue;
    seen[n]=1;stack.push(n);
   }
  }
  if(cells.length<minCells)continue;
  const inCell=new Set(cells);
  // A patch is standable over any cell it owns, including the half cell at its
  // rim: a climb that ends on the edge of a roof still has to count as standing
  // on it, and that rim is exactly where a mantle lands.
  const inside=(x,z)=>{
   const i=Math.floor((x-minX)/step),j=Math.floor((z-minZ)/step);
   if(i<0||j<0||i>=nx||j>=nz)return false;
   return inCell.has(j*nx+i);
  };
  const heightAt=(x,z)=>{
   const fi=Math.max(0,Math.min(nx-1.0001,(x-minX)/step)),fj=Math.max(0,Math.min(nz-1.0001,(z-minZ)/step));
   const i=Math.floor(fi),j=Math.floor(fj),fx=fi-i,fz=fj-j;
   const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);
   const corners=[[a,(1-fx)*(1-fz)],[b,fx*(1-fz)],[c,(1-fx)*fz],[d,fx*fz]];
   let sum=0,weight=0;
   for(const [y,w] of corners)if(Number.isFinite(y)){sum+=y*w;weight+=w;}
   return weight>.001?sum/weight:NaN;
  };
  const runs=[];
  for(const c of cells){
   const ci=c%nx,cj=(c-ci)/nx,x=minX+ci*step,z=minZ+cj*step;
   if(!inCell.has(cj*nx+ci-1)||ci===0)runs.push({horizontal:false,x,z0:z,z1:z+step});
   if(!inCell.has(cj*nx+ci+1)||ci===nx-1)runs.push({horizontal:false,x:x+step,z0:z,z1:z+step});
   if(!inCell.has((cj-1)*nx+ci)||cj===0)runs.push({horizontal:true,z,x0:x,x1:x+step});
   if(!inCell.has((cj+1)*nx+ci)||cj===nz-1)runs.push({horizontal:true,z:z+step,x0:x,x1:x+step});
  }
  const edges=mergeRuns(runs);
  if(edges.length<3)continue;
  let lo=Infinity,hi=-Infinity;
  for(const c of cells){const y=h[c];if(y<lo)lo=y;if(y>hi)hi=y;}
  const clear=(x,z)=>inside(x,z)&&!obstructions.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);
  surfaces.push({id:`${prefix}:${cells.length}:${Math.round(minX+cells[0]%nx*step)}`,edges,heightAt,inside,clear,low:lo,high:hi,cells:cells.length,pitched:true});
 }
 return surfaces;
}
