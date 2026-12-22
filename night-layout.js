import { WATER,clamp,pointInPolygon,segmentDistance,smooth } from './geography.js';

// Representative fixtures beside mapped paths, not a lamp inventory or a navigation aid.
const street=[
 [-203,-178,-206,-181,8.2,5.8],[-187,-181,-188.7,-176.3,8.6,5.7],[-177,-184,-174.8,-184.6,8.6,5.7],
 [-157,-188,-156.6,-190.6,9,6.2],[-115,-186,-114.5,-189.4,9,6.1],[-92,-189,-91.7,-191.7,9,6.1],
 [-10,-99,-7.3,-101,7.0,4.6],[-27,-125,-25,-127.4,7.4,4.8],
];
const town=[[-285.4,333.4,-282.4,335.8,8.4,6.8],[-276.1,361.1,-273.5,362.6,9.2,6.4],[-270.3,392.3,-267.7,394,9.3,6.3],[-263,425.2,-260.6,427,9.6,6.4],[-245.0,458.8,-247.3,459.5,10.5,6.1],[-243.0,485.0,-246.1,484.1,9.1,6.5]];
const pier=[[-224,-173,-224,-175.5,4.1,3.2],[-239,-173.6,-239,-175.2,4.1,3.2]];
export function nightLayout(data,grid,pierHeight){
 const legal=(x,z)=>!data.buildings.some(([,ring])=>pointInPolygon(x,z,ring))&&
  !data.barriers.some(([,points])=>points.slice(1).some((q,i)=>segmentDistance(x,z,points[i],q)<.47));
 const add=(list,kind)=>list.flatMap(([x,z,lightX,lightZ,rx,rz])=>{
  const deck=pierHeight(x,z),y=deck??grid.terrain(x,z);
  if(y<WATER+.21||!legal(x,z)||(kind==='marker'?deck===null:grid.sample(x,z,1)<3))return [];
  return [{kind,x,z,lightX,lightZ,rx,rz,y}];
 });
 return [...add(street,'street'),...add(pier,'marker'),...add(town,'street')];
}
export const nightFieldBounds=Object.freeze({x0:-318,z0:-215,x1:10,z1:501,width:328,height:716});
export function bakeNightField(lights,isDry){
 const {x0,z0,x1,z1,width,height}=nightFieldBounds,out=new Uint8Array(width*height);
 const sx=(x1-x0)/width,sz=(z1-z0)/height;
 for(const f of lights){
  const i0=Math.max(0,Math.floor((f.lightX-f.rx-x0)/sx)),i1=Math.min(width-1,Math.ceil((f.lightX+f.rx-x0)/sx));
  const j0=Math.max(0,Math.floor((f.lightZ-f.rz-z0)/sz)),j1=Math.min(height-1,Math.ceil((f.lightZ+f.rz-z0)/sz));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const x=x0+sx*(i+.5),z=z0+sz*(j+.5),xx=(x-f.lightX)/f.rx,zz=(z-f.lightZ)/f.rz,d2=xx*xx+zz*zz;
   if(d2>=1)continue;
   const v=Math.round((1-smooth(.03,1,d2))*(f.kind==='street'?255:184)),k=j*width+i;
   if(v>out[k]&&isDry(x,z))out[k]=v;
  }
 }
 return out;
}
