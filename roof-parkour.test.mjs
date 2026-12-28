import assert from 'node:assert/strict';
import test from 'node:test';
import {makeRoofSurface,pickRoofDeparture,pickRoofLeap,pickRoofLedge,pickWallRun,roofClimbPose,roofDropPose,roofWalkable} from './roof-parkour.js';

const wall=[[-2,0],[2,0],[2,4],[-2,4]];
const grid={terrain:()=>2,sample:()=>12};
const south=Math.PI;
function setup(height=()=>4.62,unsafe=()=>false,foreign=()=>false,shapes=[]){
 const roof=makeRoofSurface(71,wall,height,shapes);
 const world={blocks:(x,z)=>Math.abs(x)<2.36&&z>-.37&&z<4.37||foreign(x,z),blocksExceptRoof:foreign,unsafe,roofsNear:()=>[roof]};
 const plan=(x=0,z=-1.30,yaw=south,sprint=false)=>pickRoofLedge(x,z,yaw,grid,world,sprint);
 return {roof,world,plan};
}

test('a reachable straight-on grab pins the hands outside the wall and lands on the same roof',()=>{
 const {plan,roof}=setup(),move=plan();
 assert.ok(move);assert.equal(move.roofTarget,roof);assert.ok(move.gripZ<-.35&&move.z>.86);
 const p={...move,fromX:0,fromY:2,fromZ:-1.3};
 const hanging=roofClimbPose(p,.31);
 assert.equal(hanging.stage,'hang');assert.equal(hanging.grip,1);assert.ok(hanging.z<-.35);
 const after=roofClimbPose(p,1);assert.equal(after.y,4.62);assert.equal(after.z,move.z);
 for(let i=0;i<=100;i++){const q=roofClimbPose(p,i/100);if(q.z>=0)assert.ok(q.y>=move.top-1e-6);}
 assert.equal(plan(0,-2.05),null);assert.equal(plan(1.85,-1.30),null);assert.equal(plan(0,-1.30,south-.75),null);
});

test('low roofs must have interior grip clearance, a walkable landing, and be within hand reach',()=>{
 assert.equal(setup(()=>5.27).plan(0,-1.3,south,true),null);
 assert.equal(setup(()=>5.11).plan(),null);assert.ok(setup(()=>5.11).plan(0,-1.3,south,true));
 assert.equal(setup((_x,z)=>4.4+.80*z).plan(),null);
 assert.equal(setup(()=>4.62,(x,z)=>z>.55).plan(),null);
 assert.equal(setup(()=>4.62,()=>false,(x,z)=>z>-.78&&z<-.42&&x>.1).plan(),null);
 assert.equal(setup(()=>4.62,()=>false,()=>false,[[0,.88,.52]]).plan(),null);
 const {roof,world}=setup(()=>4.62,()=>false,()=>false,[[.7,1,.43]]);
 assert.equal(roofWalkable(roof,1.9,2,world),false);
 assert.equal(roofWalkable(roof,.35,1,world),false);assert.equal(roofWalkable(roof,-.65,1,world),true);
});

test('jump out toward a verified landing, but stay on top when an edge drops into hazards or another facade',()=>{
 const {roof,world}=setup();
 const drop=pickRoofDeparture(roof,0,.72,0,3.45,grid,world,false);
 assert.equal(drop.kind,'roof-drop');assert.equal(drop.roofTarget,null);assert.ok(drop.z<-.60);
 const p={...drop,fromX:0,fromY:4.62,fromZ:.72};assert.equal(roofDropPose(p,1).y,2);
 for(let i=0;i<=100;i++){const q=roofDropPose(p,i/100);if(q.z>=0)assert.ok(q.y>=4.62);}
 const unsafe=pickRoofDeparture(roof,0,.72,0,3.45,grid,{...world,unsafe:(x,z)=>z<-.12},false);
 const solid=pickRoofDeparture(roof,0,.72,0,3.45,grid,{...world,blocksExceptRoof:(x,z)=>z<-.10},false);
 for(const safe of [unsafe,solid]){assert.equal(safe.kind,'jump');assert.equal(safe.roofTarget,roof);assert.ok(safe.z>.23);}
 const hop=pickRoofDeparture(roof,0,1.4,0,0,grid,world,false);assert.equal(hop.kind,'jump');assert.equal(hop.z,1.4);
});

function pair(bHeight){
 const a=makeRoofSurface(81,wall,()=>4.62,[]);
 const b=makeRoofSurface(82,[[3.2,0],[7.2,0],[7.2,4],[3.2,4]],bHeight,[]);
 const world={blocks:(x,z)=>Math.abs(x)<2.36&&z>-.37&&z<4.37,blocksExceptRoof:()=>false,unsafe:()=>false,roofsNear:()=>[a,b]};
 return {a,b,world};
}

test('a flat gap between two roofs is a leap onto the neighbouring roof',()=>{
 const {a,b,world}=pair(()=>5.9),move=pickRoofLeap(a,0,2,Math.PI/2,grid,world,false);
 assert.ok(move);assert.equal(move.kind,'jump');assert.equal(move.roofTarget,b);
 assert.ok(move.x>3.2&&move.x<7.2);assert.ok(Math.abs(move.y-5.9)<.05);assert.ok(move.arc>1.2);
});

test('a roof far above or far below the edge is not a leap',()=>{
 const high=pair(()=>9.4),low=pair(()=>.4);
 assert.equal(pickRoofLeap(high.a,0,2,Math.PI/2,grid,high.world,false),null);
 assert.equal(pickRoofLeap(low.a,0,2,Math.PI/2,grid,low.world,false),null);
});

test('a wall run only exists when the run finishes on a ledge',()=>{
 const grid={terrain:()=>2,sample:()=>12};
 const roof=makeRoofSurface(91,[[1.2,0],[5.2,0],[5.2,4],[1.2,4]],()=>5.32,[]);
 const world={blocks:(x)=>x>.9,blocksExceptRoof:()=>false,unsafe:()=>false,roofsNear:()=>[roof]};
 const run=pickWallRun(0,2,Math.PI/2,grid,world,true,2);
 assert.ok(run);assert.equal(run.kind,'wall-run');assert.ok(run.y>3.8&&run.y<4.1);
 assert.ok(run.grab&&run.grab.kind==='roof-grab');assert.equal(run.grab.roofTarget,roof);
 assert.equal(pickWallRun(0,2,Math.PI/2,grid,world,false,2),null);
 const noRoof={...world,roofsNear:()=>[]};
 assert.equal(pickWallRun(0,2,Math.PI/2,grid,noRoof,true,2),null);
 assert.equal(pickWallRun(0,2,-Math.PI/2,grid,world,true,2),null);
});

