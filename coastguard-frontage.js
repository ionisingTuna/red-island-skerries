import {pointInPolygon} from './geography.js';

export const coastGuardId=492149198;
export function coastGuardFrontage(building,paths){
 const roadEnd=paths.find(([id])=>id===1363522597)?.[1]?.[0];
 if(!roadEnd||building?.length!==7)return null;
 let face=null;
 for(let i=0;i<building.length-1;i++){
  const [a,b]=[building[i],building[i+1]],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
  if(w<6.5||w>8.5)continue;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  let nx=-dz/w,nz=dx/w;
  if(pointInPolygon(x+nx*.22,z+nz*.22,building)){nx=-nx;nz=-nz;}
  const toward=(roadEnd[0]-x)*nx+(roadEnd[1]-z)*nz;
  const distance=Math.hypot(roadEnd[0]-x,roadEnd[1]-z);
  if(toward<1||distance>6||face&&distance>face.distance)continue;
  face={i,x,z,nx,nz,yaw:Math.atan2(nx,nz),width:w,distance};
 }
 return face;
}
