import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareShot,sampleShot} from './cinematic-shot.js';
const camera=[{t:0,eye:[0,2,0],look:[0,1,2],fov:50},{t:2,eye:[6,4,0],look:[2,2,2],fov:40}];
const actor=[{t:0,xz:[0,1],heading:Math.PI-.1},{t:2,xz:[0,3],heading:-Math.PI+.1}];
test('camera dollies and eases with indexed time; the actor track follows its own pace',()=>{
 const s=prepareShot({camera,actor});const q=sampleShot(s,.5);
 assert.deepEqual(q.camera.eye,[.9375,2.3125,0]);assert.equal(q.camera.fov,48.4375);assert.deepEqual(q.actor.xz,[0,1.5]);
 assert.ok(Math.abs(sampleShot(s,1).actor.heading-Math.PI)<1e-9);
 assert.deepEqual(sampleShot(s,999).camera.eye,camera.at(-1).eye);
 assert.deepEqual(sampleShot(s,-2).camera.eye,camera[0].eye);
});
test('a static lens and an independent linear rig can render without an actor',()=>{
 const still=prepareShot({camera:[camera[0]],fill:{colour:'#f0d3aa'}});assert.equal(still.duration,0);
 assert.deepEqual(sampleShot(still,.5),{camera:{eye:camera[0].eye,look:camera[0].look,fov:50,roll:0},actor:null});
 assert.equal(still.fill.colour,'#f0d3aa');
 const linear=prepareShot({camera:[camera[0],{...camera[1],linear:true}]});assert.equal(sampleShot(linear,.5).camera.eye[0],1.5);
});
test('rejects invalid keys, lenses, frame rates and fill',()=>{
 assert.throws(()=>prepareShot({camera:[]}));assert.throws(()=>prepareShot({camera:[camera[1]]}));
 assert.throws(()=>prepareShot({camera:[camera[0],camera[0]]}));
 assert.throws(()=>prepareShot({camera:[{...camera[0],look:camera[0].eye}]}));
 assert.throws(()=>prepareShot({camera:[{...camera[0],fov:110}]}));
 assert.throws(()=>prepareShot({camera,fps:120}));assert.throws(()=>prepareShot({camera,fill:{intensity:1000}}));
});
