import rawData from './manowar-data.json' with {type:'json'};

/**
 * One mapped feature: a source id, its ring or line of local points, and an
 * optional classification (road class, land use, building kind).
 * @typedef {[id: number, points: number[][], kind?: string]} MappedEntry
 */

/**
 * The baked Courtlough / Man O'War mapping data.
 * @typedef {{
 *   bounds: number[],
 *   origin: number[],
 *   heights: number[],
 *   areas: MappedEntry[],
 *   paths: MappedEntry[],
 *   buildings: MappedEntry[],
 *   barriers: MappedEntry[]
 * }} ManowarData
 */

/** @type {ManowarData} */
const data = /** @type {any} */ (rawData);
import { ORIGIN, clamp, mix, smooth, pointInPolygon, segmentDistance } from './geography.js';
import { linkNearest, linkLength, linkHeight } from './link-layout.js';
const [x0,z0,x1,z1,step]=data.bounds,w=(x1-x0)/step+1,h=(z1-z0)/step+1;
// Compressed geography: Courtlough sits at the south-west end of the
// link road from Strand Street instead of its real position about 6 km
// away, so both mapped areas form one continuous walk. Local mapped
// layout, collision and heights relative to the pub are unchanged.
const ox=-520,oz=800;
export const manowarOffset={x:ox,z:oz};
export const manowarBounds={x0:x0+ox,x1:x1+ox,z0:z0+oz,z1:z1+oz};
export const toManowar=(x,z)=>[x-ox,z-oz];
export const manowarMap={x0:ox-104,x1:ox+163,z0:oz-159,z1:oz+133};
export const inManowar=(x,z,pad=0)=>{
 if(!(x>=x0+ox+pad&&x<=x1+ox-pad&&z>=z0+oz+pad&&z<=z1+oz-pad))return false;
 // The link road corridor crosses the Courtlough bounds rectangle.
 // Link terrain and collision win until the road reaches the junction.
 const near=linkNearest(x,z);
 return !(near.distance<42&&near.along<linkLength-25);
};
export const manowarStart={x:ox+30.7,z:oz-2.65,yaw:-1.34};
export const manowarMarker={id:'manowar',name:"Man O'War pub",note:'Public roadside in front of the pub, Old Coach Road',x:ox+13,z:oz-7};
export const manowarGarden={id:'pub-garden',name:'Pub garden',note:'Picnic tables and festoon lights opposite the Man O War',x:ox+23.5,z:oz-11};
export const manowarRange={id:'shooting-range',name:'Courtlough shooting grounds',note:'Clay target layouts, covered stands and the high tower, north-west of the pub',x:ox-505,z:oz+855};
export const manowarJunction={id:'coach-junction',name:'Old Coach Road junction',note:'The lane east of the pub',x:ox+18.8,z:oz-2.1};
// First standalone north house. Keep the target on the public road rather than at a door.
export const northHouseId=1225663222;
export const manowarNorthHouse={id:'coach-north-house',name:'North roadside house',note:'Old Coach Road beside the first house north of the pub',x:ox-2.9,z:oz-100.5};
export const northHouseApproach=[[-3.1,-101.5],[3.8,-101.0],[8.6,-102.7],[14.15,-102.4]];
export const manowarStops=[manowarStart,{x:ox+18.65,z:oz+29.6,yaw:-.29},{x:ox+18.3,z:oz-34,yaw:2.98},{x:ox+53,z:oz+1.5,yaw:-1.62}];
export function inlandRandom(x,z,random=Math.random){const pool=manowarStops.filter(p=>Math.hypot(p.x-x,p.z-z)>19);return (pool.length?pool:manowarStops)[Math.floor(random()*(pool.length||manowarStops.length))];}
// The Courtlough extract reaches about 900 m north-west to the shooting
// grounds. The -88 m datum shift that joins the map to the coastal frame at the
// link road leaves that higher ground below sea level, so the northern fields
// are graded up over 540 m. The pub and the link road keep their exact heights.
export const manowarLift=z=>26*smooth(-80,-620,z);
export function manowarHeight(x,z){
 const tx=clamp((x-x0)/step,0,w-1),tz=clamp((z-z0)/step,0,h-1),i=Math.min(w-2,Math.floor(tx)),j=Math.min(h-2,Math.floor(tz)),a=j*w+i,d=data.heights;
 // Datum shifted so Courtlough height joins the coastal height frame
 // at the link road instead of sitting about 88 m above it.
 return mix(mix(d[a],d[a+1],tx-i),mix(d[a+w],d[a+w+1],tx-i),tz-j)/10-88+manowarLift(z);
}
// Playable and rendered terrain share this blend where the link road
// enters Courtlough. Surveyed Courtlough height wins at the junction and
// away from the road corridor, graded link height wins on the road before
// the junction, and the change is spread over the last 58 m of route and
// 28 m laterally so no movement step meets a terrain cliff at the seam.
export function courtloughLinkHeight(x,z){
 const near=linkNearest(x,z),local=toManowar(x,z);
 const inside=local[0]>=x0&&local[0]<=x1&&local[1]>=z0&&local[1]<=z1;
 if(!inside)return linkHeight(x,z);
 const along=smooth(linkLength-64,linkLength-6,near.along);
 const corridor=1-smooth(16,44,near.distance);
 const weight=1-(1-along)*corridor;
 return mix(linkHeight(x,z),manowarHeight(local[0],local[1]),weight);
}
export function roadWidth(kind){return kind==='service'?2.7:kind==='track'?2.15:['path','footway'].includes(kind)?1.15:5.25;}
const pathEdges=data.paths.flatMap(([,ps,kind])=>ps.slice(1).map((p,i)=>[ps[i],p,roadWidth(kind)*.5,kind]));
const limits=(p,pad=0)=>[Math.min(...p.map(q=>q[0]))-pad,Math.max(...p.map(q=>q[0]))+pad,Math.min(...p.map(q=>q[1]))-pad,Math.max(...p.map(q=>q[1]))+pad];
const inside=(p,x,z)=>x>=p[0]&&x<=p[1]&&z>=p[2]&&z<=p[3];
const solids=data.buildings.filter(([,p,kind])=>kind!=='ruins').map(([,ps])=>[limits(ps),ps]);
const ruins=data.buildings.filter(([,p,kind])=>kind==='ruins').flatMap(([,p])=>p.slice(1).map((b,i)=>[limits([p[i],b],.27),p[i],b]));
const walls=data.barriers.filter(([,p,kind])=>kind==='wall').flatMap(([,p])=>p.slice(1).map((b,i)=>[limits([p[i],b],.24),p[i],b]));
export function manowarBlocked(x,z){return solids.some(([b,p])=>inside(b,x,z)&&pointInPolygon(x,z,p))||ruins.some(([b,a,c])=>inside(b,x,z)&&segmentDistance(x,z,a,c)<.27)||walls.some(([b,a,c])=>inside(b,x,z)&&segmentDistance(x,z,a,c)<.24);}
export function manowarSurface(x,z){
 let rough=false;
 for(const [a,b,r,kind] of pathEdges){if(x<Math.min(a[0],b[0])-r||x>Math.max(a[0],b[0])+r||z<Math.min(a[1],b[1])-r||z>Math.max(a[1],b[1])+r||segmentDistance(x,z,a,b)>r)continue;if(kind!=='track'&&kind!=='path')return 'asphalt';rough=true;}
 if(northHouseApproach.slice(1).some((b,i)=>segmentDistance(x,z,northHouseApproach[i],b)<1.25))return 'gravel';
 if(x>10.2&&x<12.15&&z>-19&&z<20.2)return 'concrete';return rough?'gravel':'grass';
}
export {data as manowarData};
