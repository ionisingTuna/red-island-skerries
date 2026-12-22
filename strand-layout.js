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
