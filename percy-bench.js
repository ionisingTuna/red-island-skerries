import * as T from 'three';

export const percyBenchId=3043891353;
// OSM uses compass bearing; this mesh faces local -Z, so its yaw has the opposite sign.
export const percyBenchYaw=-5*Math.PI/180;
export const percyPlaque=Object.freeze({x:-38.28,z:-241.11});

export function percyMemorialClearance([bx,bz],x,z){
 return (x-bx)**2+(z-bz)**2<1.7**2||(x-percyPlaque.x)**2+(z-percyPlaque.z)**2<.70**2;
}

export function buildPercyBench(parent,addBox,finish){
 for(const x of [-.68,.68]){
  addBox(parent,.075,.46,.07,finish,x,.23,-.18);
  addBox(parent,.075,.89,.075,finish,x,.445,.20);
  addBox(parent,.045,.29,.05,finish,x,.52,-.17);
  addBox(parent,.075,.055,.42,finish,x,.66,0);
 }
 for(const z of [-.17,-.053,.064,.181])addBox(parent,1.36,.045,.105,finish,0,.46,z);
 for(const y of [.52,.61,.70,.79,.88])addBox(parent,1.36,.071,.048,finish,0,y,.203);
}

export function percyPlaqueMesh(ground,finish,stone){
 const {x,z}=percyPlaque,g=new T.Group();g.position.set(x,ground(x,z),z);
 g.rotation.y=percyBenchYaw;
 const c=Math.cos(percyBenchYaw),s=Math.sin(percyBenchYaw);
 const box=(w,h,d,m,dx,dz,offset)=>{
  const p=new T.Mesh(new T.BoxGeometry(w,h,d),m);
  p.position.set(dx,ground(x+dx*c+dz*s,z-dx*s+dz*c)-g.position.y+offset,dz);
  p.receiveShadow=true;g.add(p);
 };
 // Ground-set bronze marker and stone pavers, with no reproduced relief or text.
 box(.55,.027,.25,finish,0,0,.025);
 for(const dz of [-.27,.27])for(const dx of [-.18,.18])box(.34,.045,.23,stone,dx,dz,.013);
 return g;
}
