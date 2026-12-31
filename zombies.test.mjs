import assert from 'node:assert/strict';
import test from 'node:test';
import {createZombies} from './zombies.js';

const scene={add(){}};
const grid={terrain:()=>2,sample:()=>12,accessible:()=>false};
const world={blocks:()=>false};

test('the dead spawn on passable land, walk toward the player and can be shot down',()=>{
 const zombies=createZombies(scene,{grid,world});
 const start={x:0,z:0};
 zombies.update(.016,{pos:start,yaw:0});
 for(let i=0;i<400;i++)zombies.update(.05,{pos:start,yaw:0});
 const status=zombies.status();
 assert.ok(status.alive>0,'the dead walk in');
 assert.ok(status.alive<=6,'never more than the limit');
 assert.ok(status.nearest<30,'they close on the player');
 const [x,z]=zombies.positions().sort((a,b)=>Math.hypot(a[0]-start.x,a[1]-start.z)-Math.hypot(b[0]-start.x,b[1]-start.z))[0];
 const yaw=Math.atan2(x-start.x,-(z-start.z));
 const first=zombies.shoot({x:start.x,y:2,z:start.z},yaw);
 assert.equal(first.hit,true,'the nearest one is in the cone');
 let killed=false;
 for(let i=0;i<6&&!killed;i++)killed=zombies.shoot({x:start.x,y:2,z:start.z},yaw).killed;
 assert.equal(killed,true,'two hits put one down');
 assert.ok(zombies.status().kills>=1);
});

test('a shot with nothing in the cone misses',()=>{
 const zombies=createZombies(scene,{grid,world});
 zombies.update(.016,{pos:{x:0,z:0},yaw:0});
 // Spawns are random, so aim down whichever bearing is furthest from every
 // live zombie instead of a fixed one that a nearby spawn can sit inside.
 const spots=zombies.positions();
 assert.ok(spots.length>0,'expected zombies to spawn');
 let best={yaw:0,clear:-1};
 for(let i=0;i<180;i++){
  const yaw=i*Math.PI/90,fx=Math.sin(yaw),fz=-Math.cos(yaw);
  let clear=Math.PI;
  for(const [x,z] of spots){
   const d=Math.hypot(x,z);
   clear=Math.min(clear,Math.acos(Math.max(-1,Math.min(1,(x*fx+z*fz)/d))));
  }
  if(clear>best.clear)best={yaw,clear};
 }
 assert.ok(best.clear>0.3,`no empty lane to aim down (closest ${best.clear.toFixed(2)} rad)`);
 const shot=zombies.shoot({x:0,y:2,z:0},best.yaw);
 assert.equal(shot.hit,false);
});

test('zombies stay off when the game is paused or flying',()=>{
 const zombies=createZombies(scene,{grid,world});
 zombies.update(.016,{pos:{x:0,z:0},yaw:0,active:false});
 for(let i=0;i<40;i++)zombies.update(.05,{pos:{x:0,z:0},yaw:0,active:false});
 assert.equal(zombies.status().spawned,0);
});
