import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {pointInPolygon} from './geography.js';
import {lifeboatStationId,lifeboatStationSite} from './lifeboat-station.js';

const map=JSON.parse(readFileSync(new URL('./osm-red-island.json',import.meta.url),'utf8'));
const ring=map.buildings.find(([id])=>id===lifeboatStationId)[1];
test('the twin gables fit the mapped station and face the existing slipway approach',()=>{
 const site=lifeboatStationSite(ring);
 const world=(x,z)=>[site.x+x*Math.cos(site.yaw)+z*Math.sin(site.yaw),site.z-x*Math.sin(site.yaw)+z*Math.cos(site.yaw)];
 const [boat,office]=site.wings;
 assert.equal(boat.b,office.a);
 assert.ok(boat.eaves+boat.rise>office.eaves+office.rise);
 assert.ok(office.front-boat.front>2&&office.front-boat.front<2.2);
 for(const {a,b,back,front} of site.wings){
  assert.ok(pointInPolygon(...world((a+b)/2,(back+front)/2),ring));
  assert.ok(!pointInPolygon(...world((a+b)/2,front+1),ring));
 }
 const approach=map.paths.find(([id])=>id===1363511329)[1][0];
 const [dx,dz]=world(boat.b/2,boat.front);
 assert.ok(Math.hypot(dx-approach[0],dz-approach[1])<3);
});
test('unrecognized station footprints avoid replacing the generic shell',()=>{
 assert.equal(lifeboatStationSite(ring.slice(0,-1)),null);
 assert.equal(lifeboatStationSite(ring.map(([x,z])=>[x+200,z*2])),null);
});
