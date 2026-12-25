// OpenStreetMap way 50459583 links the roundabout at the Monument to
// South Strand (23404955). Its endpoints are road junctions, not beach access.
export const strandLaneWay=50459583;
export const southStrandWay=23404955;
export const strandMapBounds=Object.freeze({x0:-312,x1:-157,z0:295,z1:501});
const touches=(point,line)=>line?.some(p=>p[0]===point[0]&&p[1]===point[1]);

export function strandLane(data){
 const lane=data.paths.find(([id])=>id===strandLaneWay);
 const south=data.paths.find(([id])=>id===southStrandWay)?.[1];
 const roundabout=data.paths.find(([id])=>id===23404933)?.[1];
 if(lane?.[2]!=='footway'||lane[3]!=='paved'||lane[1].length<3)return null;
 const raw=lane[1],forward=touches(raw[0],roundabout)&&touches(raw.at(-1),south);
 if(!forward&&!(touches(raw.at(-1),roundabout)&&touches(raw[0],south)))return null;
 const points=forward?raw:[...raw].reverse();
 const [west,fork,inner]=points;
 const dx=fork[0]-west[0],dz=fork[1]-west[1],length=Math.hypot(dx,dz);
 if(length<.1)return null;
 // The marker stands on the town side of the footway, away from the
 // carriageway and the centre of the walking route. No new collision.
 const u=dx/length,v=dz/length;
 const sign={x:fork[0]-.60*u+1.85*v,z:fork[1]-.60*v-1.85*u,yaw:Math.atan2(-u,-v)};
 return {
  points,west,east:points.at(-1),sign,
  target:{id:'mcloughlins-lane',name:lane[4],note:'Paved lane between the Monument and South Strand',x:inner[0],z:inner[1]},
 };
}
