import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {HARBOUR_PROP_MODELS,HARBOUR_PROP_PLACEMENTS,harbourPropBudget} from './harbour-props-layout.js';

test('harbour props pilot stays within a small phone budget',()=>{
 const budget=harbourPropBudget();
 assert.equal(budget.sourceModels,3);
 assert.equal(budget.instances,8);
 assert.ok(budget.triangles<3000,budget);
 assert.ok(budget.modelBytes<160000,budget);
});

test('placements stay on the pier south edge and clear the service road',()=>{
 for(const p of HARBOUR_PROP_PLACEMENTS){
  assert.ok(p.x>=-270&&p.x<=-228,p);
  assert.ok(p.z>=-178&&p.z<=-175.8,p);
  assert.ok(p.scale>=.4&&p.scale<=.56,p);
 }
});

test('bundled models are text glTF with embedded buffers and CC0 licence',async()=>{
 const licence=await readFile(new URL('./assets/kaykit-dungeon-remastered/LICENSE.txt',import.meta.url),'utf8');
 assert.match(licence,/Creative Commons Zero, CC0/);
 assert.match(licence,/Kay Lousberg/);
 for(const [name,meta] of Object.entries(HARBOUR_PROP_MODELS)){
  const file={barrel:'barrel_large',box:'box_large',table:'table_medium'}[name];
  const text=await readFile(new URL(`./assets/kaykit-dungeon-remastered/${file}.gltf`,import.meta.url),'utf8');
  assert.equal(Buffer.byteLength(text),meta.bytes);
  const gltf=JSON.parse(text);
  assert.match(gltf.buffers[0].uri,/^data:application\/octet-stream;base64,/);
  assert.equal(gltf.asset.extras.licence,'CC0 1.0');
  assert.equal(gltf.meshes[0].primitives[0].indices!==undefined,true);
 }
});
