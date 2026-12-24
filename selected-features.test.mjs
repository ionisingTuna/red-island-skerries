import assert from 'node:assert/strict';
import test from 'node:test';
import {wheelSound} from './audio.js';
import {createSkateTrial,trialBest,trialTime} from './skate-trial.js';

test('wheel roll varies by surface, and brake scrape fades out at rest',()=>{
 const smooth=wheelSound('concrete',8,0),rough=wheelSound('gravel',8,0);
 assert.ok(rough.roll>smooth.roll&&rough.frequency>smooth.frequency);
 assert.equal(rough.scrape,0);assert.ok(wheelSound('concrete',8,1).scrape>0);
 assert.deepEqual([wheelSound('rock',.2,1).roll,wheelSound('rock',0,1).scrape],[0,0]);
 assert.equal(wheelSound('asphalt',5,.5).scrape,wheelSound('asphalt',5,1).scrape*.5);
});

test('the Green run starts on the opening gate, requires order and only times a single run',()=>{
 const trial=createSkateTrial([[0,0],[5,0],[5,5],[0,0]],.5);
 trial.arm(-2,0);assert.equal(trial.mode,'ready');assert.equal(trial.ms,0);
 assert.equal(trial.update(-2,0,600),false);
 assert.equal(trial.update(1,0,4800),true,'swept movement crosses start even when both points miss');
 assert.equal(trial.ms,0);assert.equal(trial.index,1);
 assert.equal(trial.update(5,5,100),false,'cannot skip the first checkpoint');
 assert.equal(trial.update(5,0,500),true);assert.equal(trial.index,2);
 assert.equal(trial.update(5,5,200),true);assert.equal(trial.mode,'running');
 assert.equal(trial.update(0,0,300),true);assert.equal(trial.mode,'done');assert.equal(trial.ms,1100);
 assert.equal(trial.update(0,0,600),false);assert.equal(trial.ms,1100);
 trial.arm(-2,0);trial.stop();assert.equal(trial.update(0,0,500),false);
});

test('Green run best time validates persisted values and formats minutes and tenths',()=>{
 for(const raw of ['',null,'no','-52','Infinity','500.9','3600001'])assert.equal(trialBest(raw),0);
 assert.equal(trialBest('63817'),63817);assert.equal(trialTime(63817),'1:03.8');
});
