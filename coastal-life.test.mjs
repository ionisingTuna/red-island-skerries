import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {visitorCycle} from './visitors.js';
import {gullPose} from './harbour.js';
import {footProfile,gullInterval,nextVolume,VOLUME_STEPS} from './audio.js';

test('visitors pause at both route ends, look around, then reverse',()=>{
 const out=visitorCycle(100,2,5,25);
 assert.equal(out.paused,false);assert.equal(out.distance,50);
 const end=visitorCycle(100,2,5,52);
 assert.equal(end.paused,true);assert.equal(end.distance,100);assert.ok(Math.abs(end.look)>.1);
 const back=visitorCycle(100,2,5,60);
 assert.equal(back.reverse,true);assert.equal(back.distance,90);
 const start=visitorCycle(100,2,5,107);
 assert.equal(start.paused,true);assert.equal(start.distance,0);
 for(let t=0;t<220;t+=.37){
  const s=visitorCycle(100,2,5,t);
  assert.ok(s.distance>=0&&s.distance<=100);
  assert.ok(s.amount>=0&&s.amount<=1.01);
 }
});

test('harbour gulls stay over the water and alternate flap with glide',()=>{
 let flapping=0,gliding=0;
 for(let i=0;i<6;i++)for(let t=0;t<90;t+=.5){
  const p=gullPose(t,i);
  assert.ok(p.x>-340&&p.x<-200&&p.z>-230&&p.z<-100);
  assert.ok(p.y>7&&p.y<20);
  assert.ok(Math.abs(p.wing)<1.05);
  if(p.flap>.45)flapping++;else if(p.flap<.05)gliding++;
 }
 assert.ok(flapping>40&&gliding>40);
});

test('footsteps differ by surface and unknown ground stays safe',()=>{
 const surfaces=['asphalt','concrete','rock','gravel','grass','sand'];
 const profiles=surfaces.map(footProfile);
 assert.equal(new Set(profiles.map(p=>p.frequency)).size,surfaces.length);
 assert.ok(footProfile('sand').duration>footProfile('asphalt').duration);
 assert.ok(footProfile('gravel').scrape>footProfile('concrete').scrape);
 assert.ok(footProfile('mystery').frequency>0);
});

test('gull calls are shore-led and volume steps wrap',()=>{
 assert.ok(gullInterval(1,.5)<gullInterval(0,.5));
 assert.ok(gullInterval(1,0)>3);
 assert.deepEqual(VOLUME_STEPS.map(nextVolume),[.5,.75,1,.25]);
 assert.equal(nextVolume(.6),.75);
});

test('audio starts only from a gesture and honours saved mute and volume',async()=>{
 const source=await readFile(new URL('./audio.js',import.meta.url),'utf8');
 assert.match(source,/red-island-audio-muted/);
 assert.match(source,/red-island-audio-volume/);
 assert.match(source,/createDynamicsCompressor/);
 assert.match(source,/long-press or right-click/);
 assert.doesNotMatch(source,/\.start\(\)\s*;\s*show\(true\)/);
});

test('night sky and sea carry stars, moon glitter and whitecaps',async()=>{
 const source=await readFile(new URL('./atmosphere.js',import.meta.url),'utf8');
 assert.match(source,/starHash/);
 assert.match(source,/moonGlint/);
 assert.match(source,/whitecaps/);
 assert.match(source,/uNight\*\(1\.-uOvercast/);
});
