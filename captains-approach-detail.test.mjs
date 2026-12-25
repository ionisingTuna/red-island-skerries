import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {shoreSites} from './coast-sites.js';
import {captainsConcreteTint,captainsPourRows,captainsRenderedDeckHeight,captainsWidthSamples} from './captains-approach-detail.js';

const data=JSON.parse(readFileSync(new URL('./osm-red-island.json',import.meta.url)));

test('surface panel seams keep the approach endpoints, existing grade samples and clear width',()=>{
 const {len,half}=shoreSites(data,()=>4).approach;
 const rows=captainsPourRows(len);
 assert.equal(rows[0].t,0);assert.equal(rows.at(-1).t,1);
 assert.ok(rows.every((row,i)=>i===0||row.t>rows[i-1].t));
 assert.ok(Array.from({length:31},(_,i)=>i/30).every(t=>rows.some(q=>Math.abs(t-q.t)<1e-7)));
 assert.ok(rows.some(q=>q.seam===1));
 assert.equal(captainsWidthSamples.at(-1)*half-captainsWidthSamples[0]*half,half*2);
});

test('the render profile follows the original grade samples and interpolates between them',()=>{
 const {walkY}=shoreSites(data,()=>4).approach;
 for(let i=0;i<=30;i++)assert.ok(Math.abs(captainsRenderedDeckHeight(i/30,walkY)-(walkY(i/30)-.024))<1e-8);
 for(let i=0;i<30;i++){
  const t=(i+.5)/30;
  assert.ok(Math.abs(captainsRenderedDeckHeight(t,walkY)-((walkY(i/30)+walkY((i+1)/30))*.5-.024))<1e-8);
 }
});

test('joint shading is darker than the panel and path edges are darker than its centre',()=>{
 for(const t of [0,.3,.67,1]){
  const mid=captainsConcreteTint(t,0,0),edge=captainsConcreteTint(t,1,0),joint=captainsConcreteTint(t,0,1);
  assert.ok(mid.every((v,i)=>v>edge[i]&&v>joint[i]));
  assert.deepEqual(edge,captainsConcreteTint(t,-1,0));
 }
});
