import assert from 'node:assert/strict';
import test from 'node:test';
import {scanSurfaces} from './surface-scan.js';

const flat=(y)=>(x,z)=>x>=-2&&x<=4&&z>=-1&&z<=3?y:null;
const bounds={minX:-6,maxX:8,minZ:-6,maxZ:8,step:.5};

test('a flat patch of geometry becomes one walkable surface with a boundary edge',()=>{
 const [s]=scanSurfaces('flat',{...bounds,probe:flat(6),minY:2});
 assert.ok(s);
 assert.equal(s.inside(0,1),true);
 assert.equal(s.inside(10,1),false);
 assert.ok(Math.abs(s.heightAt(0,1)-6)<.001);
 assert.ok(s.edges.some(e=>e.length>=3.9&&Math.abs(e.a[0]-(-2))<.01));
 assert.ok(s.clear(0,1));
 assert.ok(!s.clear(0,1)===false);
});

test('a steep step splits into two surfaces instead of one ramp',()=>{
 const probe=(x,z)=>x<=0?3:(x>0&&x<=4?9:null);
 const out=scanSurfaces('step',{...bounds,probe,minY:2,maxRise:1.6});
 assert.equal(out.length,2);
 assert.deepEqual(out.map(s=>Math.round(s.low)).sort((a,b)=>a-b),[3,9]);
});

test('obstructions keep a spot on the roof unstandable',()=>{
 const [s]=scanSurfaces('blocked',{...bounds,probe:flat(6),minY:2,obstructions:[[1,1,.8]]});
 assert.equal(s.inside(1,1),true);
 assert.equal(s.clear(1,1),false);
 assert.equal(s.clear(3,2),true);
});

test('geometry below the floor is ignored',()=>{
 const out=scanSurfaces('low',{...bounds,probe:flat(1.2),minY:4});
 assert.equal(out.length,0);
});
