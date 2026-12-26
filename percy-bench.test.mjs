import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {percyBenchId,percyBenchYaw,percyMemorialClearance,percyPlaque,percyPlaqueMesh} from './percy-bench.js';

const data=JSON.parse(readFileSync(new URL('osm-red-island.json',import.meta.url)));
test('the mapped bench faces the sea with the mapped plaque in front of it',()=>{
 const [,type,[x,z]]=data.props.find(([id])=>id===percyBenchId);
 assert.equal(type,'bench');
 const front=[-Math.sin(percyBenchYaw),-Math.cos(percyBenchYaw)],dx=percyPlaque.x-x,dz=percyPlaque.z-z;
 assert.ok(front[0]*dx+front[1]*dz>1.5);
 assert.ok(percyMemorialClearance([x,z],x+.9,z));
 assert.ok(percyMemorialClearance([x,z],percyPlaque.x+.3,percyPlaque.z));
 assert.ok(!percyMemorialClearance([x,z],x+3,z));
 assert.ok(Math.abs(front[1]*dx-front[0]*dz)<.15);
});
test('the plaque and its pavers follow the ground, without a sign post',()=>{
 const m=new T.MeshStandardMaterial(),g=percyPlaqueMesh((x,z)=>4+(x-percyPlaque.x)*.2+(z-percyPlaque.z)*.14,m,m);
 assert.equal(g.children.length,5);
 assert.equal(g.position.y,4);
 const bounds=new T.Box3().setFromObject(g);
 assert.ok(bounds.max.y-bounds.min.y<.2);
 assert.ok(bounds.max.y<4.13);
});
