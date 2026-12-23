import {pointInPolygon,segmentDistance} from './geography.js';
export const strandLandmarks=Object.freeze({
 monument:{id:2807890396,x:-279.29,z:342.67,half:3.18},
 gerrys:{id:3011362780,x:-238.24,z:466.50,building:1222366339},
});
export const strandStart=Object.freeze({x:-279.35,z:326.45,yaw:Math.PI-.012});
export const strandFootway=1512019932;
const ids=new Set([23404923,23404933,515236645,1496821589,6167651]);
export function strandRoads(data){return data.paths.filter(p=>ids.has(p[0]));}
export function strandDistance(x,z,roads){
 let d=Infinity;
 for(const [,line] of roads)for(let i=1;i<line.length;i++)d=Math.min(d,segmentDistance(x,z,line[i-1],line[i]));
 return d;
}
export function monumentBlocked(x,z){
 const {x:a,z:b,half}=strandLandmarks.monument,dx=Math.abs(x-a),dz=Math.abs(z-b);
 return dx<half+.28&&dz<half+.28&&dx+dz<half*2-.27;
}
export function storefrontFace(ring){
 // West, road-facing edge of the address-31 OSM footprint.
 const cx=strandLandmarks.gerrys.x-12,cz=strandLandmarks.gerrys.z;
 let best=null;
 for(let i=1;i<ring.length;i++){
  const [a,b]=[ring[i-1],ring[i]],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
  if(w<7.7)continue;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,side=pointInPolygon(x-dz/w*.24,z+dx/w*.24,ring)?-1:1,nx=-dz/w*side,nz=dx/w*side;
  const face=nx*(cx-x)+nz*(cz-z);
  if(face>0&&(!best||face>best.score))best={x,z,w,nx,nz,yaw:Math.atan2(nx,nz),score:face};
 }
 return best;
}

// Illustrative street furniture on the outer edge of the rendered footways.
// It stays clear of the carriageway, monument island and shop frontage, and
// adds no collision, so mapped walking routes remain exactly as they were.
export function strandStreetLife(data){
 const centreline=strandRoads(data)
  .filter(([id])=>id===1496821589||id===6167651)
  .flatMap(([,line])=>line)
  .sort((a,b)=>a[1]-b[1]);
 const at=z=>{
  for(let i=1;i<centreline.length;i++){
   const a=centreline[i-1],b=centreline[i];
   if(z<a[1]||z>b[1])continue;
   const t=(z-a[1])/(b[1]-a[1]),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   return {x:a[0]+dx*t,z,yaw:Math.atan2(dx,dz),nx:dz/l,nz:-dx/l};
  }
  return null;
 };
 const plan=[
  ['planter',362,-1],['bench',368,1],['bin',376,-1],['tree',384,1],
  ['bikeRack',394,-1],['planter',402,1],['bench',412,-1],['bin',420,1],
  ['tree',428,-1],['planter',436,1],['bench',446,-1],['bikeRack',454,1],
  ['planter',462,-1],['bin',474,1],['bench',482,-1],['tree',490,1],
 ];
 return plan.flatMap(([kind,z,side])=>{
  const c=at(z);if(!c)return [];
  const offset=4.78;
  return [{kind,side,x:c.x+c.nx*side*offset,z:c.z+c.nz*side*offset,yaw:c.yaw+(side>0?-Math.PI/2:Math.PI/2),roadYaw:c.yaw}];
 });
}
export const strandCrossings=Object.freeze([382,458]);
