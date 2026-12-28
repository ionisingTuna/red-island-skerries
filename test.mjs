import {turnStep} from './mobility.js';
import {touchOptions,stickAxes,thumbIntent,followHeading} from './touch-controls.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BOUNDS, WATER, angleDifference, cameraClearance, fenceSpan, gamePassable, renderedGround, makeGrid, places, playgroundEdges, pointInPolygon, segmentDistance } from './geography.js';
const geo=JSON.parse(fs.readFileSync(new URL('./osm-red-island.json',import.meta.url)));
const bin=fs.readFileSync(new URL('./red-island-height.bin',import.meta.url));
const grid=makeGrid(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
test('the offline data has the dimensions and channels expected by the runtime',()=>{
 assert.equal(bin.length,BOUNDS.width*BOUNDS.height*4);assert.throws(()=>makeGrid(new ArrayBuffer(8)));
 const {x0,x1,z0,z1}=BOUNDS;for(const [x,z] of [[x0,z0],[x1,z1],[0,-100],[215,-98]])assert.ok(Number.isFinite(grid.terrain(x,z)));
});
test('playable start and core viewpoints sit on mapped land with terrain above sea level',()=>{
 for(const p of places){assert.ok(grid.sample(p.x,p.z,1)>0,p.name);assert.ok(grid.terrain(p.x,p.z)>WATER,p.name);}
 assert.ok(gamePassable(grid,places[0].x,places[0].z));
});
test('water, map boundaries and solid objects cannot be walked through',()=>{
 assert.ok(grid.sample(241,-136,1)<0);assert.ok(!gamePassable(grid,241,-136));assert.ok(!gamePassable(grid,BOUNDS.x0+1,BOUNDS.z0+1));assert.ok(!gamePassable(grid,45,-125,()=>true));
});
test('named real footprint, mapped coastline and paths are present in the distributable vector snapshot',()=>{
 const tower=geo.buildings.find(f=>f[0]===299254958);assert.equal(tower[4],'Red Island Martello Tower');assert.ok(pointInPolygon(8,-101,tower[1]));assert.equal(geo.coast[0][0],362767944);assert.ok(geo.paths.some(f=>f[0]===23511530));assert.ok(geo.barriers.some(f=>f[0]===1363522590));assert.deepEqual(geo.islands.map(f=>f[0]).sort(),[23610837,23610841,917227026]);
});
test('walk geometry handles horizontal and degenerate segments',()=>{
 assert.equal(segmentDistance(2,2,[0,0],[3,0]),2);assert.equal(segmentDistance(2,0,[0,0],[0,0]),2);assert.ok(Math.abs(angleDifference(Math.PI-.1,-Math.PI+.1)-.2)<1e-9);
});

import { WALK_PACE, SPRINT_PACE, BOARD_TOP, walkRoutes, chooseSpawn, rideStep, pickVault, advanceGait, pathGround, makeSkateSurface, boardSurfaces } from './mobility.js';
import { pierApproach, pierSurface } from './harbour.js';
test('walk speed is preserved, sprint is faster and skating accelerates, coasts, and brakes',()=>{
 assert.equal(WALK_PACE,3.45);assert.equal(SPRINT_PACE,8.25);
 const {concrete,gravel,grass}=boardSurfaces;
 const roll=rideStep(0,1,concrete,.5);assert.ok(roll>0&&roll<BOARD_TOP);
 const coast=rideStep(roll,0,concrete,.2),loose=rideStep(roll,0,gravel,.2),soft=rideStep(roll,0,grass,.2),brake=rideStep(roll,-1,concrete,.2);
 assert.ok(roll>coast&&coast>loose&&loose>soft&&soft>brake);assert.equal(rideStep(roll,-1,concrete,2),0);
 assert.ok(rideStep(8,1,grass,.03)>grass.top,'surface changes scrub speed gradually, not by snapping to cap');
 assert.equal(BOARD_TOP,13.25);assert.equal(rideStep(0,1,concrete,3),BOARD_TOP);
 assert.ok(boardSurfaces.asphalt.push>6&&boardSurfaces.asphalt.brake>=14);
 assert.ok(concrete.top>gravel.top&&gravel.top>grass.top&&grass.top>boardSurfaces.sand.top);
 assert.ok(concrete.top>gravel.top&&gravel.top>grass.top&&concrete.turn>gravel.turn&&gravel.turn>grass.turn);
});
test('skate material follows the mapped way, paved area and land cover without painting over polygon holes',()=>{
 const p=[[0,0],[20,0],[20,20],[0,20]],hole=[[4,4],[6,4],[6,6],[4,6]];
 const classify=makeSkateSurface({paths:[[1,[[0,12],[32,12]],'footway','gravel'],[2,[[0,15],[32,15]],'footway','concrete']],areas:[[1,[[0,7],[3,7],[3,11],[0,11]],'parking','', 'asphalt']]},[[0,'rock',[p,hole]]]);
 assert.deepEqual([[5,5],[20,17],[3,14.3],[27,12],[1,8],[12,8]].map(([x,z])=>classify(x,z)),['grass','grass','concrete','gravel','asphalt','rock']);
 assert.equal(pathGround('footway','paved'),'asphalt');assert.equal(pathGround('footway',''),'gravel');
});
test('gait tracks actual travel, shares phase across walk and sprint, and reverses for backing up',()=>{
 const still=advanceGait(.28,0,0);assert.ok(Math.abs(still.phase-.28)<1e-9);assert.ok(!still.contact);
 const walk=advanceGait(.28,.50,0),run=advanceGait(.28,.50,1);
 assert.ok(walk.contact&&!run.contact&&walk.phase>run.phase);
 assert.ok(Math.abs(advanceGait(walk.phase,-.50,0).phase-.28)<1e-9);
 const boundary=advanceGait(.98,.11,0);assert.ok(boundary.contact&&boundary.phase<.04);
 const a=advanceGait(.22,.30,.4),b=advanceGait(advanceGait(.22,.12,.4).phase,.18,.4);assert.ok(Math.abs(a.phase-b.phase)<1e-9);
});
test('touch sticks keep the same default curve and tune sensitivity and the radial dead zone',()=>{
 assert.deepEqual(touchOptions(null),{move:100,look:100,dead:12,oneThumb:false});
 assert.deepEqual(touchOptions({move:0,look:900,dead:Infinity,oneThumb:'yes'}),{move:50,look:150,dead:12,oneThumb:false});
 assert.deepEqual(stickAxes(.1,.05,.12,1),[0,0]);
 assert.deepEqual(stickAxes(.25,.2,.35,1),[0,0]);
 assert.ok(Math.abs(stickAxes(.45,0,.12,1)[0]-(.45-.12)/.88)<1e-9);
 assert.ok(stickAxes(.45,0,.12,1.5)[0]>stickAxes(.45,0,.12,.5)[0]);
 assert.ok(Math.abs(Math.hypot(...stickAxes(1,1,.12,1.5))-1)<1e-9);
});
test('one-thumb anchors the screen direction, brakes straight back on a board, and follows across north',()=>{
 assert.equal(thumbIntent(.01,.01,1,false),null);
 assert.equal(thumbIntent(0,-.7,1.2,false).yaw,1.2);
 assert.ok(Math.abs(thumbIntent(.5,0,1.2,false).yaw-(1.2+Math.PI/2))<1e-9);
 assert.deepEqual(thumbIntent(0,.7,1.2,true),{yaw:null,amount:.7,brake:true});
 assert.equal(thumbIntent(.6,.7,0,false).brake,false);
 assert.ok(followHeading(Math.PI-.06,-Math.PI+.07,.03)>Math.PI-.06);
});
test('walkable spawns exclude the prior 22 m when a mapped alternative exists',()=>{
 const d={paths:[[23511530,[[-190,-110],[-155,-110],[-120,-110]]]]},g={terrain:()=>2,sample:()=>12};
 const routes=walkRoutes(d,g,()=>false),a=chooseSpawn(routes,null,()=>0),b=chooseSpawn(routes,a,()=>.95);
 assert.ok(a.x<0&&Math.hypot(a.x-b.x,a.z-b.z)>22);
});
test('parkour verifies a low wall and rejects deep water or a tall collision',()=>{
 const g={terrain:()=>2,sample:()=>12},wall=(x)=>x>1&&x<2;const good=pickVault(0,0,Math.PI/2,g,{blocks:wall,vaultable:x=>wall(x)?.74:0});
 assert.ok(good&&good.x>=2&&!good.climb);assert.equal(pickVault(0,0,Math.PI/2,g,{blocks:wall,vaultable:()=>0}),null);
 assert.equal(pickVault(0,0,Math.PI/2,{...g,sample:x=>x>=2?-4:12},{blocks:wall,vaultable:x=>wall(x)?.74:0}),null);
});
test('Skerries Pier uses the mapped footprint and does not extend beyond the terrain edge',()=>{
 const deck=pierSurface({areas:[[299252824,[[-365,0],[-300,0],[-300,10],[-365,10],[-365,0]]]]});
 assert.equal(deck.height(-350,5),null);assert.ok(deck.height(-322,5)>1);assert.equal(deck.height(-320,20),null);
});

test('the mapped road centre crosses the ramp continuously into the pier deck',()=>{
 const deck=pierSurface(geo),road=geo.paths.find(([id])=>id===23511978)[1];
 for(const quality of [false,true]){
  const land=(x,z)=>renderedGround(grid.terrain,x,z,quality),ramp=pierApproach(geo,deck,land);
  const [start]=road,at=(x,z)=>ramp.height(x,z)??deck.height(x,z)??land(x,z);
  assert.ok(ramp.rows.length>3);assert.ok(Math.abs(ramp.height(...start)-land(...start))<1e-9);
  assert.equal(ramp.height(-218,-170),null,'water-side lane is not extended');
  let last=land(...start);
  for(let seg=1;seg<=2;seg++){
   const a=road[seg-1],b=road[seg];for(let i=0;i<=100;i++){
    const t=i/100,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=at(x,z);
    assert.ok(y>1.18&&Math.abs(y-last)<.07,`continuity at ${x},${z}`);last=y;
   }
  }
  assert.equal(ramp.height(...road[2]),null);assert.equal(at(...road[2]),deck.height(...road[2]));
 }
});

test('fence rails share the exact ground height at each join and preserve independent way ends',()=>{
 const terrain=(x,z)=>4+x*.2+z*.067;
 const a=fenceSpan([-.03,1],[3,2],terrain),b=fenceSpan([3,2],[4,-.2],terrain);
 assert.deepEqual(a.at(-1),b[0]);assert.equal(a.length,3);assert.equal(a[0][1],terrain(-.03,1));
 const mapped=geo.barriers.filter(f=>f[2]==='fence');assert.equal(mapped.length,3);
 for(const [,way] of mapped){const points=way.slice(1).map((p,i)=>fenceSpan(way[i],p,grid.terrain)).filter(s=>s.length);for(let i=1;i<points.length;i++)assert.deepEqual(points[i-1].at(-1),points[i][0]);}
 assert.ok(Math.hypot(...mapped[1][1].at(-1).map((v,i)=>v-mapped[2][1][0][i]))>12);
});
test('shadow receiver samples the actual indexed terrain triangle, including phone mesh spacing',()=>{
 const heights=(x,z)=>x*x*.25+z*.5+3;
 for(const quality of [false,true]){
  const s=quality?2:4,{x0,z0}=BOUNDS;const x=x0+s*.25,z=z0+s*.50;
  assert.equal(renderedGround(heights,x,z,quality),heights(x0,z0)*.25+heights(x0+s,z0)*.25+heights(x0,z0+s)*.50);
 }
});

test('playground fence surrounds the mapped footprint without blocking the two mapped connections',()=>{
 const edges=playgroundEdges(geo),dist=(x,z)=>Math.min(...edges.map(([a,b])=>segmentDistance(x,z,a,b)));
 assert.equal(edges.length,13);assert.ok(dist(32.1,-216.9)>1.05);assert.ok(dist(48.07,-203.91)>1.05);
 assert.ok(dist(36.76,-179.54)<.001);assert.ok(dist(27.61,-186.88)<.001);
});

test('camera collision refines the obstruction boundary and samples the final distance',()=>{
 assert.equal(cameraClearance(5.25,()=>false),5.25);
 assert.equal(cameraClearance(5.25,()=>true),.78);
 const at=x=>cameraClearance(5.25,d=>d>=x&&d<x+.85);
 assert.ok(at(2.48)>2.25&&at(2.48)<2.28);
 assert.ok(Math.abs(at(2.50)-at(2.48))<.035);
 assert.ok(cameraClearance(5.25,d=>d>5.2)<5.1);
});

import {softenNoseColour} from './hiker-colour.js';
test('hiker nose edit reduces red on face islands without touching the coat, alpha or unsupported maps',()=>{
 const t=new Uint8ClampedArray(768*768*4),at=(x,y)=>(y*768+x)*4;
 for(const [x,y] of [[578,453],[668,628],[100,100],[570,448],[553,453]])t.set([207,107,89,255],at(x,y));
 t.set([122,65,12,251],at(580,455));
 assert.equal(softenNoseColour(t,768,768),true);
 for(const [x,y] of [[578,453],[668,628]]){const [r,g,b,a]=t.slice(at(x,y),at(x,y)+4);assert.ok(r-g<80&&r-g>47&&b>89);assert.equal(a,255);}
 for(const [x,y] of [[100,100],[553,453]])assert.deepEqual([...t.slice(at(x,y),at(x,y)+4)],[207,107,89,255]);
 assert.deepEqual([...t.slice(at(580,455),at(580,455)+4)],[122,65,12,251]);
 const unsupported=new Uint8ClampedArray([207,107,89,255]);assert.equal(softenNoseColour(unsupported,1,1),false);assert.deepEqual([...unsupported],[207,107,89,255]);
});

import {autoVaultPlan} from './mobility.js';
import {roadJunctions} from './road-junctions.js';
test('auto-vault requires fresh aligned input, a low contact and room to land',()=>{
 const g={terrain:()=>2,sample:()=>12},blocks=x=>x>.51&&x<1.41;
 const wall={blocks,vaultContact:(x,z,dx)=>dx>.59,vaultable:x=>blocks(x)?.74:0};
 assert.ok(autoVaultPlan(.40,0,3,0,3,0,g,wall,.54,0)?.x>1.40);
 assert.equal(autoVaultPlan(.40,0,3,0,0,0,g,wall,.54,0),null);
 assert.equal(autoVaultPlan(.40,0,3,0,-3,0,g,wall,.54,0),null);
 assert.equal(autoVaultPlan(.40,0,.8,2.2,.8,2.2,g,wall,.54,.17),null);
 assert.equal(autoVaultPlan(.40,0,3,0,3,0,g,{...wall,vaultContact:()=>false,vaultable:()=>0},.54,0),null);
 assert.equal(autoVaultPlan(.40,0,3,0,3,0,{...g,sample:x=>x>1.4?0:12},wall,.54,0),null);
});
test('the mapped Harbour crossing has rails either side of an unobstructed route; no gap cut onto submerged ground',()=>{
 const {junctions,rails}=roadJunctions(geo,grid);const j=junctions.get(1363522586);
 assert.deepEqual(j.center,[-179.77,-194.65]);assert.equal(j.pathId,103171681);assert.equal(rails.length,4);
 for(const [a,b] of rails){assert.ok(segmentDistance(...j.center,a,b)>1.35);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>2);}
 assert.equal(roadJunctions(geo,{terrain:()=>1,sample:()=>0}).junctions.size,0);
});

test('starting place presets validate clearance and fall back to a different random route',async()=>{
 const {startingSpot,spawnChoices}=await import('./spawn-places.js');
 assert.deepEqual(spawnChoices.map(row=>row.value),['random','tower','harbour','green','wall','roof','strand','manowar','dublin']);
 const passable={sample:()=>10,terrain:()=>8},r=[[{},{},{x:10,z:-110,yaw:2},{x:80,z:-110,yaw:1},{},{}]];
 // The two inland presets need their own region grids, so they are checked below.
 for(const {value} of spawnChoices.slice(1,-2))assert.equal(startingSpot(value,r,passable,()=>false).id,value);
 const {inManowar,manowarHeight,toManowar,manowarBlocked,manowarSurface,manowarStart}=await import('./manowar-layout.js');
 const inland={...passable,inBounds:inManowar,terrain:(x,z)=>manowarHeight(...toManowar(x,z))};
 assert.equal(startingSpot('manowar',r,inland,(x,z)=>manowarBlocked(...toManowar(x,z))).id,'manowar');
 const {dublinStart,inDublin,dublinHeight,toDublin,dublinBlocked,dublinSurface}=await import('./dublin-layout.js');
 const city={...passable,inBounds:inDublin,terrain:(x,z)=>dublinHeight(...toDublin(x,z))};
 const citySpot=startingSpot('dublin',r,city,(x,z)=>dublinBlocked(...toDublin(x,z)));
 assert.equal(citySpot.id,'dublin');
 assert.ok(inDublin(dublinStart.x,dublinStart.z));
 assert.equal(dublinSurface(...toDublin(dublinStart.x,dublinStart.z)),'pavement');
 assert.ok(dublinHeight(...toDublin(dublinStart.x,dublinStart.z))>0.5);
 assert.equal(manowarSurface(14,-5),'asphalt');assert.equal(manowarBlocked(6,-7),true);assert.ok(inManowar(manowarStart.x,manowarStart.z));
 const previous={x:10,z:-110};
 for(const key of ['constructor','random',null,'tower'])assert.deepEqual(startingSpot(key,r,passable,()=>true,previous,()=>0),{x:80,z:-110,yaw:1,id:'random'});
 assert.equal(startingSpot('harbour',r,{...passable,terrain:(x)=>x>-199.6?9:5}).id,'random');
});

test('solar clock is metre-frame aligned and preset hedges retain daylight, rain and night states',async()=>{
 const {solarDirection,lightPreset,DEFAULT_SCENE}=await import('./light-cycle.js');
 const unit=h=>Math.hypot(...solarDirection(h));
 for(const h of [0,6,12,18,23])assert.ok(Math.abs(unit(h)-1)<1e-12);
 const noon=solarDirection(12),east=solarDirection(6),west=solarDirection(lightPreset('golden').hour),night=solarDirection(23);
 assert.ok(Math.abs(noon[0])<1e-9&&noon[1]>.67&&noon[2]>.63);
 assert.ok(east[0]>.95&&west[0]<-.95&&west[1]>0&&west[1]<.15);
 assert.ok(night[1]<0&&lightPreset('night').direct===0);
 assert.ok(lightPreset('rain').wetness>.5&&lightPreset('rain').fog>lightPreset('noon').fog);
 assert.equal(lightPreset('constructor'),lightPreset(DEFAULT_SCENE));
 assert.equal(DEFAULT_SCENE,'golden');
});

test('graphics tiers cap scale and Auto reacts only to sustained load',async()=>{
 const {qualityId,baseRatio,adaptiveResolution}=await import('./graphics.js');
 assert.equal(qualityId('constructor'),'auto');
 assert.equal(baseRatio('auto',true,3),.95);
 assert.equal(baseRatio('fast',true,3),.64);
 assert.equal(baseRatio('fast',false,2),.70);
 assert.equal(baseRatio('auto',false,1,true),.70);
 assert.equal(baseRatio('auto',false,2),1.15);
 assert.equal(baseRatio('high',false,2),1.35);
 assert.ok(baseRatio('high',true,3)>baseRatio('auto',true,3));
 const a=adaptiveResolution();a.reset(0);
 assert.equal(a.sample(850),0);for(let i=0;i<100;i++)assert.equal(a.sample(16.6),0);
 a.reset(0);assert.equal(a.sample(1900),0);
 for(let i=0;i<13;i++)assert.equal(a.sample(120),0);
 assert.equal(a.sample(160),-1);
 for(let i=0;i<7;i++)assert.equal(a.sample(170),0);
 a.reset(0);for(let i=0;i<3;i++)assert.equal(a.sample(440),0);
 assert.equal(a.sample(480),0);assert.equal(a.sample(200),-1);
 a.reset(0);
 for(let i=0;i<200;i++)assert.equal(a.sample(20,true),0);
 assert.equal(a.sample(45,true),0);
 for(let i=0;i<399;i++)assert.equal(a.sample(20,true),0);
 assert.equal(a.sample(20,true),1);
 for(let i=0;i<13;i++)assert.equal(a.sample(100,true),0);
 for(let i=0;i<16;i++)assert.equal(a.sample(100,true),0);
 assert.equal(a.sample(100,true),-1);
 for(let i=0;i<900;i++)assert.equal(a.sample(20,true),0);

});

import {pickMantle,mantlePose,pickHop} from './mobility.js';
test('explicit mantle needs a reachable top and a whole safe landing, not only an empty center',()=>{
 const grid={terrain:()=>2,sample:()=>12},wall=(x,z)=>x>.78&&x<1.79;
 const target={blocks:wall,mantleContact:(x,z,dx)=>dx>.79?{id:1,top:3.68}:null};
 const choose=(land=grid,world=target,heading=Math.PI/2)=>pickMantle(0,0,heading,land,world);
 const plan=choose();assert.ok(plan&&plan.x>1.79);assert.ok(plan.gripX<.78);
 assert.equal(choose(grid,target,.65),null);
 assert.equal(choose(grid,{...target,mantleContact:()=>null}),null);
 assert.equal(choose(grid,{...target,mantleContact:()=>({id:2,top:4.2})}),null);
 assert.equal(choose({...grid,terrain:x=>x>=1.79?1.1:2}),null);
 assert.equal(choose({...grid,sample:(x,z)=>x>1.8&&z>.24?0:12}),null);
 assert.equal(choose(grid,{...target,blocks:(x,z)=>wall(x,z)||x>1.8&&z>.24,mantleContact:(x,z)=>z>.24&&x>1.8?null:{id:1,top:3.68}}),null);
 const shape={...plan,fromX:0,fromY:2,fromZ:0};
 assert.equal(mantlePose(shape,.30).stage,'pull');assert.ok(mantlePose(shape,.45).x<=plan.gripX+1e-5);
 for(let n=1;n<=100;n++){const at=mantlePose(shape,n/100);if(wall(at.x,at.z))assert.ok(at.y>=plan.top,`cleared wall at ${n/100}`);}
 assert.equal(mantlePose(shape,1).x,plan.x);assert.equal(mantlePose(shape,1).y,plan.y);
});
test('free jump stops short of ordinary collision and leaves stationary input stationary',()=>{
 const grid={terrain:()=>2,sample:()=>12},world={blocks:x=>x>.78&&x<1.79};
 assert.equal(pickHop(0,0,Math.PI/2,0,grid,world).x,0);
 const forward=pickHop(0,0,Math.PI/2,8,grid,world);assert.ok(forward.x>0&&forward.x<.78);assert.equal(forward.y,2);
});

test('short fences require explicit aligned jump with clear ground across them',()=>{
 const open={terrain:()=>2,sample:()=>12},fence=(x)=>x>.8&&x<1.84,heading=Math.PI/2;
 const world={blocks:fence,vaultContact:()=>false,fenceContact:(x,z,dx)=>dx>.75?1.17:0};
 const plan=pickVault(0,0,heading,open,world,true);assert.equal(plan.kind,'fence');assert.ok(plan.x>1.84&&plan.arc>1.35);
 assert.equal(pickVault(0,0,heading,open,world),null);
 assert.equal(autoVaultPlan(.6,0,3,0,3,0,open,world,.86,0),null);
 assert.equal(pickVault(0,0,heading,{...open,sample:x=>x>1.85?0:12},world,true),null);
 assert.equal(pickVault(0,0,heading,open,{...world,fenceContact:()=>1.62},true),null);
 assert.equal(pickVault(0,0,heading,open,{...world,blocks:(x,z)=>fence(x)||x>1.84&&z>.26},true),null);
 assert.equal(pickVault(0,0,.7,open,world,true),null);
});

test('visual turns take the wrapped shortest path and respect a time-based speed limit',()=>{
 const dt=1/60;assert.equal(turnStep(0,1,0),0);assert.equal(turnStep(1,1,dt),0);
 assert.ok(turnStep(Math.PI-.04,-Math.PI+.04,dt)>0);
 assert.ok(turnStep(-Math.PI+.04,Math.PI-.04,dt)<0);
 assert.ok(Math.abs(turnStep(0,3,dt)-8.5*dt)<1e-9);
 const settle=(t)=>{let yaw=0;for(let i=0;i<Math.round(.7/t);i++)yaw+=turnStep(yaw,Math.PI,t);return yaw;};
 assert.ok(Math.abs(settle(1/30)-settle(1/60))<.02);
 assert.ok(Math.abs(settle(1/30)-Math.PI)<.01);
});

import {lightPreset,windowGlow} from './light-cycle.js';
test('window emission is stable, varies by pane, and respects the scene preset',()=>{
 const seq=()=>Array.from({length:24},(_,i)=>windowGlow(299252486,i%4,i%2,i,'yes'));
 const a=seq();assert.deepEqual(a,seq());assert.ok(a.some(x=>x===0)&&a.filter(x=>x>.5).length>=4);
 assert.ok(a.filter(x=>x>0).every(x=>x>=.58&&x<=1));assert.equal(windowGlow(1,2,3,4,'shed'),0);
 assert.equal(lightPreset('noon').windows,0);assert.equal(lightPreset('rain').windows,0);
 assert.ok(lightPreset('golden').windows>0&&lightPreset('golden').windows<lightPreset('night').windows);
});

import { nightLayout,bakeNightField,nightFieldBounds } from './night-layout.js';
test('night fixtures sit on dry ground or supported pier surfaces; baked illumination stays local',()=>{
 const pier=pierSurface(geo),lights=nightLayout(geo,grid,pier.height);
 assert.equal(lightPreset('night').features,1);assert.equal(lightPreset('noon').features,0);
 assert.equal(lights.filter(f=>f.kind==='street'&&f.z<300).length,8);assert.ok(lights.filter(f=>f.kind==='street'&&f.z>320).length>=4);assert.equal(lights.filter(f=>f.kind==='marker').length,2);
 for(const f of lights){assert.ok(f.y>WATER);assert.ok(f.kind==='street'?grid.sample(f.x,f.z,1)>3:pier.height(f.x,f.z)!==null);}
 const map=bakeNightField(lights,(x,z)=>pier.height(x,z)!==null||grid.sample(x,z,1)>.6);
 assert.equal(map.length,nightFieldBounds.width*nightFieldBounds.height);
 assert.ok(map.some(n=>n>250));assert.ok(map.filter(n=>n>1).length<map.length*.28);
 assert.ok(bakeNightField(lights,()=>false).every(v=>v===0));
});

import { harbourFrontage,quayGable } from './harbour-roofs.js';
test('quay gables keep their exact footprints, share a ridge and leave flat blocks alone',()=>{
 const signed=poly=>poly.reduce((a,[x,z],i)=>{const [u,v]=poly[(i+1)%poly.length];return a+x*v-u*z;},0)/2;
 let n=0;
 for(const [id,closed] of geo.buildings){const spec=harbourFrontage(id);if(!spec||!spec.rise)continue;
  const ring=closed.slice(0,-1),g=quayGable(ring,spec.rise);assert.ok(g,id);n++;
  const area=g.roofs.reduce((acc,face)=>acc+signed(face.map(({x,z})=>[x,z])),0);
  assert.ok(Math.abs(area-Math.abs(signed(ring)))<1e-7);
  assert.equal(g.ridge.length,2);
  for(const {x,z} of g.ridge)assert.ok(Math.abs(g.height(x,z)-spec.rise)<1e-7);
  for(const {x,z} of g.fascia)assert.ok(g.height(x,z)>=0&&g.height(x,z)<=spec.rise);
 }
 assert.equal(n,5);assert.equal(harbourFrontage(299379069).rise,0);
 assert.equal(quayGable([[0,0],[1,1],[2,0],[1,.1]],2),null);
});

import { Scene, Vector3, Matrix4, PerspectiveCamera } from 'three';
import { shoals } from './harbour.js';
test('shoals batch bodies and tails locally while preserving profiles, motion and visibility',()=>{
 const ocean={sample:()=>-8,terrain:()=>WATER-2};
 for(const [compact,perSchool] of [[true,5],[false,8]]){
  const scene=new Scene(),fish=shoals(scene,ocean,compact),eye=new Vector3(-239,WATER+6,-158),near=fish.update(0,eye);
  assert.equal(near,perSchool*3);
  const active=scene.children.filter(o=>o.visible);
  assert.equal(active.length,3);
  assert.ok(active.every(o=>o.children.length===2&&o.children.every(m=>m.isInstancedMesh&&m.count===perSchool)));
  const body=active[0].children[0],mat=new Matrix4();body.getMatrixAt(0,mat);const before=new Vector3().setFromMatrixPosition(mat);
  fish.update(.5,eye);body.getMatrixAt(0,mat);assert.ok(before.distanceTo(new Vector3().setFromMatrixPosition(mat))>.25);
  assert.equal(fish.update(.5,new Vector3(-239,35,-158)),0);
  assert.equal(fish.update(.5,eye,false),0);assert.ok(scene.children.every(o=>!o.visible));
  assert.equal(fish.update(1,eye),near);
 }
 const scene=new Scene(),shore=shoals(scene,{sample:()=>-4,terrain:()=>WATER+1},true);
 assert.equal(shore.update(0,new Vector3(-239,6,-158)),0);assert.ok(scene.children.every(o=>!o.visible));
});

test('shoal frustum skips hidden school work and restores it on a turn with a conservative edge',()=>{
 const scene=new Scene();let probes=0;
 const groups=shoals(scene,{sample:()=>{probes++;return -8;},terrain:()=>WATER-2},true);
 const c=new PerspectiveCamera(58,1,.13,900);c.position.set(-239,6,-152);c.lookAt(-239,WATER,-162);
 assert.ok(groups.update(2,c.position,true,c)>0);assert.ok(probes>0);
 c.lookAt(-239,WATER,-142);probes=0;assert.equal(groups.update(2.3,c.position,true,c),0);assert.equal(probes,0);
 c.lookAt(-232,WATER,-162);assert.ok(groups.update(3,c.position,true,c)>0,'overlapping edge must stay visible');
});


test('north roadside house waypoint stops on Old Coach Road outside the mapped cottage',async()=>{
 const {manowarNorthHouse,manowarOffset:o,manowarBlocked,manowarSurface,toManowar}=await import('./manowar-layout.js');
 const [x,z]=toManowar(manowarNorthHouse.x,manowarNorthHouse.z);
 assert.equal(manowarSurface(x,z),'asphalt'); assert.ok(!manowarBlocked(x,z));
 assert.equal(manowarSurface(4,-101),'gravel'); assert.ok(!manowarBlocked(13.8,-102));
 assert.ok(manowarBlocked(17,-101)); assert.ok(Math.hypot(x,z)>99&&Math.hypot(x,z)<103);
});

// The pub waypoint must be reachable from the public lane, not inside the building.
test('Man O’War waypoint is on passable roadside ground',async()=>{
 const {manowarMarker,manowarOffset,toManowar,manowarBlocked,manowarSurface}=await import('./manowar-layout.js');
 const [x,z]=toManowar(manowarMarker.x,manowarMarker.z);
 assert.equal(manowarBlocked(x,z),false);
 assert.equal(manowarSurface(x,z),'asphalt');
 assert.ok(Math.hypot(x-6.4,z+7)<8,'roadside target stays near pub frontage');
});
