import assert from 'node:assert/strict';
import test from 'node:test';
import {adaptiveResolution,baseRatio} from './graphics.js';

const feed=(adapt,ms,n,canRecover=false)=>{let out=0;for(let i=0;i<n;i++){const r=adapt.sample(ms,canRecover);if(r)out=r;}return out;};

test('a machine at 24 to 28 frames a second now steps the render down',()=>{
 const adapt=adaptiveResolution();adapt.reset(0);
 assert.equal(feed(adapt,40,60),-1);
});

test('a machine holding 60 frames a second is left alone',()=>{
 const adapt=adaptiveResolution();adapt.reset(0);
 assert.equal(feed(adapt,16.7,300),0);
});

test('a machine at 45 frames a second steps down, then recovers once it is smooth',()=>{
 const adapt=adaptiveResolution();adapt.reset(0);
 assert.equal(feed(adapt,22,120),-1);
 assert.equal(feed(adapt,16,120,false),0);
 assert.equal(feed(adapt,16,600,true),1);
});

test('the retina cap keeps High under two device pixels per pixel',()=>{
 assert.equal(baseRatio('high',false,2),1.35);
 assert.equal(baseRatio('auto',false,2),1.15);
 assert.equal(baseRatio('high',true,2),1.05);
});
