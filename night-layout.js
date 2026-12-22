import { WATER,clamp,pointInPolygon,segmentDistance,smooth } from './geography.js';

// Representative fixtures beside mapped paths, not a lamp inventory or a navigation aid.
const street=[
 [-203,-178,-206,-181,8.2,5.8],[-187,-181,-188.7,-176.3,8.6,5.7],[-177,-184,-174.8,-184.6,8.6,5.7],
 [-157,-188,-156.6,-190.6,9,6.2],[-115,-186,-114.5,-189.4,9,6.1],[-92,-189,-91.7,-191.7,9,6.1],
 [-10,-99,-7.3,-101,7.0,4.6],[-27,-125,-25,-127.4,7.4,4.8],
];
const pier=[[-224,-173,-224,-175.5,4.1,3.2],[-239,-173.6,-239,-175.2,4.1,3.2]];
export function nightLayout(data,grid,pierHeight){
 const legal=(x,z)=>!data.buildings.some(([,ring])=>pointInPolygon(x,z,ring))&&
  !data.barriers.some(([,points])=>points.slice(1).some((q,i)=>segmentDistance(x,z,points[i],q)<.47));
 const add=(list,kind)=>list.flatMap(([x,z,lightX,lightZ,rx,rz])=>{
  const deck=pierHeight(x,z),y=deck??grid.terrain(x,z);
  if(y<WATER+.21||!legal(x,z)||(kind==='marker'?deck===null:grid.sample(x,z,1)<3))return [];
  return [{kind,x,z,lightX,lightZ,rx,rz,y}];
 });
 return [...add(street,'street'),...add(pier,'marker')];
}
export const nightFieldBounds=Object.freeze({x0:-254,z0:-215,x1:8,z1:-85,width:256,height:128});
export function bakeNightField(lights,isDry){
 const {x0,z0,x1,z1,width,height}=nightFieldBounds,out=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=x0+(x1-x0)*(i+.5)/width,z=z0+(z1-z0)*(j+.5)/height;
  let light=0;
  for(const f of lights){
   const xx=(x-f.lightX)/f.rx,zz=(z-f.lightZ)/f.rz,d2=xx*xx+zz*zz;
   if(d2>=1)continue;
   light=Math.max(light,(1-smooth(.03,1,d2))*(f.kind==='street'?1:.72));
  }
  if(light>0&&isDry(x,z))out[j*width+i]=Math.round(clamp(light,0,1)*255);
 }
 return out;
}
