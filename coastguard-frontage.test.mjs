import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pointInPolygon} from './geography.js';
import {coastGuardId,coastGuardFrontage} from './coastguard-frontage.js';
const d=JSON.parse(readFileSync(new URL('./osm-red-island.json',import.meta.url),'utf8'));
const ring=d.buildings.find(([id])=>id===coastGuardId)[1];
test('service bay faces the mapped access rather than the opposite street',()=>{
 const {i,x,z,nx,nz,width}=coastGuardFrontage(ring,d.paths);
 assert.equal(i,5);assert.ok(width>7&&width<7.4);
 assert.ok(pointInPolygon(x-nx*.22,z-nz*.22,ring));
 assert.ok(!pointInPolygon(x+nx*.22,z+nz*.22,ring));
 assert.ok(nz<-.97);
});
test('unmapped approach or unknown footprint keeps the original shell',()=>{
 assert.equal(coastGuardFrontage(ring,[]),null);
 assert.equal(coastGuardFrontage(ring.slice(0,4),d.paths),null);
});
