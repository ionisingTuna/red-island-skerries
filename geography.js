export const BOUNDS = Object.freeze({ x0:-336, x1:352, z0:-368, z1:332, width:345, height:351, step:2 });
export const ORIGIN = Object.freeze({ easting:725628, northing:760988 });
export const WATER = 0.40;
export const places = Object.freeze([
  { id:'approach', name:'Red Island', note:'An tOileán Rua', x:45, z:-125, yaw:-1.96 },
  { id:'tower', name:'Martello Tower', note:'Stone tower on the headland', x:8, z:-101 },
  { id:'captains', name:'The Captains', note:'Sea swimming spot', x:176, z:-170 },
  { id:'springers', name:'The Springboards', note:'The Springers', x:160, z:-48 },
  { id:'harbour', name:'Skerries Harbour', note:'View from the quay', x:-107, z:-193 },
  { id:'green', name:'Red Island Green', note:'Park and playground', x:44, z:-181 },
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
export const inBounds=(x,z,gap=0)=>x>BOUNDS.x0+gap && x<BOUNDS.x1-gap && z>BOUNDS.z0+gap && z<BOUNDS.z1-gap;
export function gamePassable(grid,x,z,blocks=()=>false,water=WATER) {
  return inBounds(x,z,8) && (grid.accessible?.(x,z) || grid.sample(x,z,1)>.8) && grid.terrain(x,z)>water+.16 && !blocks(x,z);
}
