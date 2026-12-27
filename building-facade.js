// Street-level detail for the mapped building shells.
//
// The shells come from OSM footprints extruded to eaves height, which leaves
// every facade a bare plane. This module adds the parts a person reads at
// walking distance: a stone plinth, an eaves overhang with fascia and gutter,
// a downpipe, a front door with surround and step, and sills and lintels on
// the windows. Everything is boxes on the existing palette, so nothing here
// needs a new texture or a network request, and the merged scenery batch
// keeps the draw-call cost flat.
import {pointInPolygon} from './geography.js';

// Sample the paths and roads once, then answer "how far is the nearest road"
// from a hashed grid. Cheap enough for every footprint at load time.
export function roadDistanceIndex(data,townRoads,step=2.2){
 const size=12,cells=new Map();
 const add=(x,z)=>{
  const k=`${Math.floor(x/size)},${Math.floor(z/size)}`;
  let arr=cells.get(k);if(!arr)cells.set(k,arr=[]);arr.push(x,z);
 };
 const line=points=>{
  for(let i=1;i<points.length;i++){
   const [ax,az]=points[i-1],[bx,bz]=points[i],l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(l/step));
   for(let k=0;k<=n;k++)add(ax+(bx-ax)*k/n,az+(bz-az)*k/n);
  }
 };
 for(const entry of data.paths)line(entry[1]);
 for(const entry of townRoads)line(entry[1]);
 return (x,z)=>{
  const cx=Math.floor(x/size),cz=Math.floor(z/size);let best=Infinity;
  for(let ring=0;ring<=5;ring++){
   for(let ix=cx-ring;ix<=cx+ring;ix++)for(let iz=cz-ring;iz<=cz+ring;iz++){
    if(ring&&Math.abs(ix-cx)<ring&&Math.abs(iz-cz)<ring)continue;
    const arr=cells.get(`${ix},${iz}`);if(!arr)continue;
    for(let k=0;k<arr.length;k+=2)best=Math.min(best,Math.hypot(x-arr[k],z-arr[k+1]));
   }
   if(best<=ring*size)break;
  }
  return best;
 };
}

export function makeFacadeDetail({box,mats,nearestRoad}){
 const place=(w,h,d,mat,x,y,z,rot)=>{const m=box(w,h,d,mat,x,y,z);if(rot)m.rotation.y=rot;return m;};
 return {
  // Per-building trim. `vertices` is the mapped footprint without its
  // closing point; `eaves` is the top of the wall.
  building({vertices,base,eaves,h,id,type,quality,detail}){
   const n=vertices.length;
   if(n<3)return;
   const edges=[];
   for(let i=0;i<n;i++){
    const a=vertices[i],b=vertices[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    if(l<1.7)continue;
    const ux=dx/l,uz=dz/l,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
    // Outward normal: the side of the edge that is outside the footprint.
    const side=pointInPolygon(mx-uz*.22,mz+ux*.22,vertices)?-1:1;
    edges.push({a,b,l,ux,uz,mx,mz,nx:-uz*side,nz:ux*side,rot:-Math.atan2(dz,dx)+(side<0?Math.PI:0),road:nearestRoad(mx,mz)});
   }
   if(!edges.length)return;
   const tall=h>2.7;
   for(const e of edges){
    // Damp stone plinth: every wall gets one, sheds included.
    place(e.l+.02,.34,.10,mats.plinth,e.mx+e.nx*.028,base+.17,e.mz+e.nz*.028,e.rot);
    if(!tall)continue;
    // Eaves: soffit board, painted fascia, then a cast-iron gutter.
    place(e.l+.30,.07,.34,mats.soffit,e.mx+e.nx*.12,eaves+.015,e.mz+e.nz*.12,e.rot);
    place(e.l+.24,.17,.075,mats.fascia,e.mx+e.nx*.028,eaves-.085,e.mz+e.nz*.028,e.rot);
    place(e.l+.24,.105,.145,mats.gutter,e.mx+e.nx*.055,eaves+.10,e.mz+e.nz*.055,e.rot);
   }
   if(detail){
    const cx=vertices.reduce((a,p)=>a+p[0],0)/n,cz=vertices.reduce((a,p)=>a+p[1],0)/n;
    // Dressed stone quoins on every corner, alternating long and short blocks
    // so the corner reads as built rather than extruded.
    for(let i=0;i<n;i++){
     const here=vertices[i],next=vertices[(i+1)%n];
     const dx=next[0]-here[0],dz=next[1]-here[1],l=Math.hypot(dx,dz);
     if(l<1.2)continue;
     const rot=-Math.atan2(dz,dx);
     let step=0;
     for(let y=base+.36;y<eaves-.30;y+=.52,step++){
      const long=step%2===0;
      const w=long?.42:.26;
      // Sit each block into the corner so it reads as dressed stone rather
      // than a box stuck on the outside.
      const inx=(cx-here[0]),inz=(cz-here[1]),il=Math.hypot(inx,inz)||1;
      place(w,.40,.22,mats.quoin,here[0]+inx/il*.05,y,here[1]+inz/il*.05,rot);
     }
    }
    if(h>5){
     // First-floor string course between the window rows.
     for(const e of edges)place(e.l+.04,.10,.10,mats.quoin,e.mx+e.nx*.035,base+2.62,e.mz+e.nz*.035,e.rot);
    }
   }
   // Front edge: the facade nearest a road or path, so the door faces the street.
   const front=edges.reduce((best,e)=>e.road<(best?.road??Infinity)?e:best,null);
   if(!tall||!front||front.road>17)return;
   const doorType=['retail','commercial','bank','office'].includes(type);
   const t=.5,px=front.a[0]+(front.b[0]-front.a[0])*t,pz=front.a[1]+(front.b[1]-front.a[1])*t;
   const at=(dy,out)=>[px+front.nx*out,base+dy,pz+front.nz*out];
   const width=Math.min(1.24,Math.max(.96,front.l*.28));
   let [x,y,z]=at(1.20,.02);place(width+.20,2.42,.10,mats.doorStone,x,y,z,front.rot);
   [x,y,z]=at(1.10,.085);place(width,2.16,.06,mats.door[(id%mats.door.length+mats.door.length)%mats.door.length],x,y,z,front.rot);
   [x,y,z]=at(2.30,.075);place(width*.72,.30,.05,mats.doorGlass,x,y,z,front.rot);
   [x,y,z]=at(2.50,.05);place(width+.32,.13,.14,mats.sill,x,y,z,front.rot);
   [x,y,z]=at(.07,.21);place(width+.34,.15,.46,mats.plinth,x,y,z,front.rot);
   // Downpipe at the near corner, with a shoe at the bottom.
   const corner=front.a,dir=front.ux*.12;
   place(.075,eaves-base-.24,.075,mats.gutter,corner[0]+front.nx*.10-dir,base+(eaves-base)*.5,corner[1]+front.nz*.10-dir,0);
   place(.115,.16,.115,mats.gutter,corner[0]+front.nx*.11-dir,base+.10,corner[1]+front.nz*.11-dir,0);
   if(doorType){
    place(width+.9,.14,.20,mats.fascia,px+front.nx*.04,base+2.62,pz+front.nz*.04,front.rot);
    // Shopfront: a glazed bay either side of the door, on a stall riser, under
    // a painted fascia. Retail units otherwise read as houses with a wide door.
    const bayW=(front.l-width-1.55)/2;
    if(bayW>1.0){
     for(const s of [-1,1]){
      const along=s*(width/2+.30+bayW/2);
      const bx=px+front.ux*along,bz=pz+front.uz*along;
      const out=o=>[bx+front.nx*o,bz+front.nz*o];
      let q=out(.07);place(bayW,.52,.11,mats.shopRiser,q[0],base+.30,q[1],front.rot);
      q=out(.055);place(bayW-.12,1.50,.045,mats.shopGlass,q[0],base+1.33,q[1],front.rot);
      q=out(.075);place(bayW+.06,.09,.13,mats.sill,q[0],base+.575,q[1],front.rot);
      q=out(.075);place(bayW,.09,.11,mats.fascia,q[0],base+2.10,q[1],front.rot);
      for(const f of [-.5,.5]){
       const mx2=bx+front.ux*f*bayW+front.nx*.07,mz2=bz+front.uz*f*bayW+front.nz*.07;
       place(.07,1.50,.09,mats.fascia,mx2,base+1.33,mz2,front.rot);
      }
     }
     // Fascia board across the front with a plain sign panel, no lettering.
     const sign=mats.shopSigns[Math.abs(id)%mats.shopSigns.length];
     place(front.l*.88,.40,.16,mats.fascia,px+front.nx*.05,base+2.52,pz+front.nz*.05,front.rot);
     place(front.l*.80,.24,.05,sign,px+front.nx*.105,base+2.52,pz+front.nz*.105,front.rot);
    }
   }
  },
  // Sill and lintel around a placed window plane. The plane is 1 unit wide
  // and 1.22 tall before its scale, so the trim sits just outside it.
  window({x,y,z,rot,width}){
   const w=width+.17;
   place(w,.075,.15,mats.sill,x,y-.645,z,rot);
   place(w+.05,.10,.12,mats.sill,x,y+.665,z,rot);
  }
 };
}
