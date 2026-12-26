import * as T from 'three';

// OSM node 3044381552 (centre); outer step within mapped bandstand way 1363522587.
// The height and profile are visual estimates from exterior photos, not survey measurements.
export const seaPoleSite=Object.freeze({x:-178.37,z:-211.02,radius:3.88,poleHeight:7.2});

export function seaPoleBlocker(site=seaPoleSite){
 const {x,z,radius:r}=site;
 return {minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,test:(a,b)=>(a-x)**2+(b-z)**2<r*r};
}

export function buildSeaPole(group,ground,blockers){
 const {x,z,radius,poleHeight}=seaPoleSite,y=ground(x,z)-.06;
 const finish=(color,roughness=.88)=>new T.MeshStandardMaterial({color,roughness});
 const stone=finish(0x80827f),step=finish(0xa6a7a0),deck=finish(0x3d4144);
 const white=finish(0xe1e5e2,.65),steel=finish(0x959eA1,.45);
 const at=(geo,mat,dx,dy,dz)=>{
  const m=new T.Mesh(geo,mat);m.position.set(x+dx,y+dy,z+dz);m.receiveShadow=true;group.add(m);return m;
 };
 const cylinder=(r1,r2,h,segments,mat,dy)=>at(new T.CylinderGeometry(r1,r2,h,segments),mat,0,dy,0);
 cylinder(radius,radius,.44,36,stone,.05);
 cylinder(radius,radius,.09,36,step,.30);
 cylinder(3.46,3.48,.30,36,stone,.49);
 cylinder(3.46,3.46,.055,36,deck,.635);
 const base=.663;
 cylinder(.14,.20,poleHeight,12,white,base+poleHeight/2);
 cylinder(.225,.22,.085,12,steel,base+poleHeight-.11);
 cylinder(.015,.19,.16,12,steel,base+poleHeight+.06);
 // Paired tapered footholds and the rim plaques are shapes only, not playable features.
 const foothold=new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(.11,0),new T.Vector2(.27,0),new T.Vector2(.37,.30),new T.Vector2(.11,.30)
 ]),{depth:.075,bevelEnabled:false});
 for(let i=0;i<6;i++)for(const side of [0,Math.PI]){
  const m=at(foothold,white,0,base+.44+i*.68,0);m.rotation.y=.24+side;
 }
 const plaque=new T.Shape([
  new T.Vector2(-.21,-.061),new T.Vector2(.14,-.061),new T.Vector2(.21,-.025),
  new T.Vector2(.21,.025),new T.Vector2(.14,.061),new T.Vector2(-.21,.061),new T.Vector2(-.165,0)
 ]);
 const plate=new T.ShapeGeometry(plaque);plate.rotateX(-Math.PI/2);
 for(let i=0;i<38;i++){
  const a=i*Math.PI*2/38;
  const m=at(plate,steel,3.66*Math.sin(a),.351,3.66*Math.cos(a));m.rotation.y=a;
 }
 blockers.push(seaPoleBlocker());
}
