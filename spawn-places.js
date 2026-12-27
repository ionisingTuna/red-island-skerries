import {gamePassable,WATER} from './geography.js';
import {manowarStart} from './manowar-layout.js';
import {dublinStart} from './dublin-layout.js';
import {strandStart} from './strand-layout.js';
import {chooseSpawn} from './mobility.js';
export const spawnChoices=[{value:'random',label:'Random'},{value:'tower',label:'Tower'},{value:'harbour',label:'Harbour'},{value:'green',label:'Green'},{value:'wall',label:'Stone wall'},{value:'roof',label:'Low roof'},{value:'strand',label:'Strand Street'},{value:'manowar',label:"Man O'War pub"},{value:'dublin',label:'Dublin city centre'}];
// Game starts near the landmark, not on its marker: the tower itself is solid.
const presets=new Map([
 ['tower',{x:-10,z:-103,yaw:1.68}],
 ['harbour',{x:-200,z:-180.41,yaw:-1.835}],
 ['green',{x:35.4,z:-208.8,yaw:3.01}],
 ['wall',{x:2.37,z:-118.10,yaw:-.0876}],
 ['roof',{x:-43.64,z:-113.84,yaw:-.1241}],
 ['strand',strandStart],
 ['manowar',manowarStart],
 ['dublin',dublinStart],
]);
export function startingSpot(id,routes,grid,blocks,previous=null,random=Math.random){
 const p=presets.get(id);
 if(p){
  const {x,z,yaw}=p,s=Math.sin(yaw),c=Math.cos(yaw),y=grid.terrain(x,z);
  const checks=[[0,0],[-.44,0],[.44,0],[0,.62],[0,id==='roof'?.78:1.16],[0,-.53]];
  const clear=checks.every(([u,v])=>{const a=x+c*u+s*v,b=z+s*u-c*v;
   return grid.sample(a,b,1)>3&&gamePassable(grid,a,b,blocks)&&grid.terrain(a,b)>WATER+.35&&Math.abs(grid.terrain(a,b)-y)<.42;
  });
  if(clear)return {...p,id};
 }
 return {...chooseSpawn(routes,previous,random),id:'random'};
}
