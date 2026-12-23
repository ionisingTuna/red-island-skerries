import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as T from 'three';
import {fixtureMeshes} from './night-features.js';

test('lamp halos are one additive instanced billboard draw driven by the lit uniform',()=>{
 const group=new T.Group(),haloRoot=new T.Group(),lit={value:1};
 const lights=[
  {kind:'street',x:0,y:2,z:0,lightX:1,lightZ:0,rx:5,rz:5},
  {kind:'marker',x:4,y:1,z:4,lightX:4,lightZ:4,rx:3,rz:3},
 ];
 fixtureMeshes(group,{lights,lit},new T.MeshStandardMaterial(),null,haloRoot);
 const points=haloRoot.children.filter(o=>o.isInstancedMesh);
 assert.equal(points.length,1);
 assert.equal(points[0].count,2);
 assert.equal(points[0].material.blending,T.AdditiveBlending);
 assert.equal(points[0].material.uniforms.uLit,lit);
 assert.match(points[0].material.fragmentShader,/tonemapping_fragment/);
});

test('rendering pass keeps its shader hooks and quality guards',async()=>{
 const [world,sea,main]=await Promise.all([
  readFile(new URL('./world.js',import.meta.url),'utf8'),
  readFile(new URL('./atmosphere.js',import.meta.url),'utf8'),
  readFile(new URL('./main.js',import.meta.url),'utf8'),
 ]);
 for(const marker of ['groundNoise','perturbGround','gWetSand','sun.shadow.radius'])assert.ok(world.includes(marker),marker);
 for(const marker of ['caustic webs','sun streak','uLite'])assert.ok(sea.includes(marker),marker);
 assert.ok(main.includes('ACESFilmicToneMapping'));
 assert.ok(main.includes('FogExp2'));
});
