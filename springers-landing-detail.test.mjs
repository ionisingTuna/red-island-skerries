import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {WATER} from './geography.js';
import {springersEdgeRuns,springersFaceRows,springersFaceTint} from './springers-landing-detail.js';

const data=JSON.parse(readFileSync(new URL('./osm-red-island.json',import.meta.url)));

test('texture walks the same Springers perimeter with a whole-repeat closure',()=>{
 const ring=data.areas.find(([id])=>id===299487739)[1].slice(0,-1),runs=springersEdgeRuns(ring);
 assert.equal(runs.length,ring.length);
 for(let i=0;i<runs.length;i++){
  const {a,b,u0,u1}=runs[i];
  assert.equal(a,ring[i]);assert.equal(b,ring[(i+1)%ring.length]);
  assert.ok(u1>u0);
  if(i>0)assert.equal(u0,runs[i-1].u1);
 }
 assert.equal(runs[0].u0,0);
 assert.ok(Math.abs(runs.at(-1).u1-Math.round(runs.at(-1).u1))<1e-8);
 assert.ok(springersEdgeRuns([[0,1],[1,0],[2,2]])[0].u1>0);
});

test('weathering reads from sea height without changing top or bottom height',()=>{
 const rows=springersFaceRows(.05,1.25);
 assert.equal(rows[0],.05);assert.equal(rows.at(-1),1.25);
 assert.ok(rows.every((y,i)=>i===0||y>rows[i-1]));
 assert.ok(springersFaceTint(WATER).every((v,i)=>v<springersFaceTint(WATER+.31)[i]));
 assert.deepEqual(springersFaceTint(1.25),[1,1,1]);
});
