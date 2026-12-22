export const BOUNDS = Object.freeze({ x0:-336, x1:352, z0:-368, z1:516, width:345, height:443, step:2 });
export const ORIGIN = Object.freeze({ easting:725628, northing:760988 });
export const WATER = 0.40;
export const places = Object.freeze([
  { id:'approach', name:'Red Island', note:'An tOileán Rua', x:45, z:-125, yaw:-1.96 },
  { id:'tower', name:'Martello Tower', note:'Stone tower on the headland', x:8, z:-101 },
  { id:'captains', name:'The Captains', note:'Sea swimming spot', x:176, z:-170 },
  { id:'springers', name:'The Springboards', note:'The Springers', x:160, z:-48 },
  { id:'harbour', name:'Skerries Harbour', note:'View from the quay', x:-107, z:-193 },
  { id:'green', name:'Red Island Green', note:'Park and playground', x:44, z:-181 },
  { id:'monument', name:'The Monument', note:'Hamilton Obelisk, Strand Street', x:-279.29, z:342.67 },
  { id:'gerrys', name:"Gerry's", note:'Gerry’s Fresh Foods, 30–31 Strand Street', x:-238.24, z:466.50 },
]);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b-a)*t;
export function smooth(a,b,x) { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }
export const angleDifference=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function pointInPolygon(x,z,p) {
  let yes = false;
  for (let i=0,j=p.length-1;i<p.length;j=i++) {
    const [ax,az] = p[i], [bx,bz] = p[j];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) yes=!yes;
  }
  return yes;
}
export function segmentDistance(x,z,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], s=dx*dx+dz*dz;
  const t=s ? clamp(((x-a[0])*dx+(z-a[1])*dz)/s,0,1) : 0;
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
export function lineDistance(x,z,points) {
  let d=Infinity;
  for(let i=1;i<points.length;i++) d=Math.min(d,segmentDistance(x,z,points[i-1],points[i]));
  return d;
}
// One continuous centreline per mapped way. Never bridge across independent ways.
export function fenceSpan(a,b,terrain,spacing=2.15){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.02)return [];
 const n=Math.ceil(len/spacing);
 return Array.from({length:n+1},(_,i)=>{
  const x=i===n?b[0]:mix(a[0],b[0],i/n),z=i===n?b[1]:mix(a[1],b[1],i/n);
  return [x,terrain(x,z),z];
 });
}
// The boundary is mapped. Open passages at the two nodes shared by the mapped footway.
export function playgroundEdges(data){
 const ring=data.areas.find(([id])=>id===23511665)?.[1];
 const path=data.paths.find(([id])=>id===1363506961)?.[1];
 if(!ring||!path)return [];
 const shared=p=>path.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.03);
 return ring.slice(1).flatMap((b,i)=>{
  const a=ring[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.03)return [];
  const d0=shared(a)?Math.min(.48,1.22/l):0,d1=shared(b)?Math.min(.48,1.22/l):0;
  const cut=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  return [[cut(d0),cut(1-d1)]];
 });
}
export function renderedGround(terrain,x,z,quality){
 const step=BOUNDS.step*(quality?1:2),ix=clamp(Math.floor((x-BOUNDS.x0)/step),0,(BOUNDS.x1-BOUNDS.x0)/step-1)*step+BOUNDS.x0,iz=clamp(Math.floor((z-BOUNDS.z0)/step),0,(BOUNDS.z1-BOUNDS.z0)/step-1)*step+BOUNDS.z0;
 const u=clamp((x-ix)/step,0,1),v=clamp((z-iz)/step,0,1),ne=terrain(ix+step,iz),sw=terrain(ix,iz+step);
 return u+v<=1?(1-u-v)*terrain(ix,iz)+u*ne+v*sw:(u+v-1)*terrain(ix+step,iz+step)+(1-v)*ne+(1-u)*sw;
}
export function makeGrid(buffer) {
  const {x0,z0,width,height,step}=BOUNDS;
  if(buffer.byteLength!==width*height*4) throw new Error('Unexpected terrain data size');
  const view=new DataView(buffer);
  function sample(x,z,channel=0) {
    let cx=clamp((x-x0)/step,0,width-1), cz=clamp((z-z0)/step,0,height-1);
    const ix=Math.min(width-2,Math.floor(cx)), iz=Math.min(height-2,Math.floor(cz));
    const o=(iz*width+ix)*4+2*channel, row=width*4;
    cx-=ix; cz-=iz;
    return mix(mix(view.getInt16(o,true),view.getInt16(o+4,true),cx),mix(view.getInt16(o+row,true),view.getInt16(o+row+4,true),cx),cz)/10;
  }
  function terrain(x,z) {
    const source=sample(x,z), shore=sample(x,z,1);
    // Coastal fine-scale treatment is art, not a second elevation survey.
    const headland=smooth(-66,-30,x)*(1-smooth(-72,-53,z));
    const rough=(Math.sin(x*1.51+Math.sin(z*.73))*Math.sin(z*1.23+x*.34)*.18+Math.sin(x*.47+z*.76)*.15);
    const bulk=Math.max(1.34,source) + rough*(.18+headland*.78*(1-smooth(1,12,shore)));
    if(shore<0) return WATER-.19-Math.min(8,(-shore)*.061)+rough*.23;
    const shelf=smooth(1,3,shore)*.19+smooth(4,6.5,shore)*.12;
    const natural=mix(WATER-.19,bulk,smooth(0,headland>.25?7:12,shore));
    return natural+headland*shelf*(1-smooth(7,15,shore));
  }
  return { sample, terrain };
}
// Find the near side of the first obstruction while keeping the camera outside it.
// Refining inside the hit bracket avoids jumping a whole probe interval as we turn.
export function cameraClearance(want,isBlocked){
 const minimum=.78,step=.38;let clear=minimum;if(isBlocked(clear))return minimum;
 while(clear<want){
  const next=Math.min(want,clear+step);
  if(isBlocked(next)){
   let low=clear,high=next;
   for(let j=0;j<5;j++){const mid=(low+high)*.5;if(isBlocked(mid))high=mid;else low=mid;}
   return Math.max(minimum,low-.21);
  }
  clear=next;
 }
 return want;
}
export const inBounds=(x,z,gap=0)=>x>BOUNDS.x0+gap && x<BOUNDS.x1-gap && z>BOUNDS.z0+gap && z<BOUNDS.z1-gap;
export function gamePassable(grid,x,z,blocks=()=>false,water=WATER) {
  return (grid.inBounds??inBounds)(x,z,8) && (grid.accessible?.(x,z) || grid.sample(x,z,1)>.8) && grid.terrain(x,z)>water+.16 && !blocks(x,z);
}
