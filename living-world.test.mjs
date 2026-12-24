import test from 'node:test';
import assert from 'node:assert/strict';
import {POSTCARDS,bailResult,bikePace,comboScore,dayPresetAt,livingState,mergeLivingState,miniGameResult,nearestPostcard,routinePoint,shouldCull,spatialCue,walkMinutes,weatherAt} from './living-world-state.js';

test('living state preserves unknown fields and sanitises known fields',()=>{
 const s=livingState({future:{keep:1},season:'nope',postcards:['harbour','bad','harbour'],pin:{x:1,z:2},scores:{skim:9}});
 assert.deepEqual(s.future,{keep:1});assert.equal(s.season,'summer');
 assert.deepEqual(s.postcards,['harbour']);assert.equal(s.scores.skim,9);assert.equal(s.scores.crab,0);
 assert.equal(mergeLivingState(s,{weather:'mist'}).future.keep,1);
});
test('weather and day cycle cover the requested moods',()=>{
 assert.equal(weatherAt(0,'mist'),'mist');
 assert.ok(['clear','mist','golden','squall','rainbow'].includes(weatherAt(400)));
 assert.equal(dayPresetAt(0),'noon');assert.equal(dayPresetAt(80),'golden');assert.equal(dayPresetAt(130),'night');
});
test('skate combo and bail scoring',()=>{
 const one=comboScore({combo:0,score:0,best:0},'ollie',2);
 const two=comboScore(one,'grind',3);
 assert.equal(two.combo,2);assert.ok(two.score>one.score);
 assert.deepEqual(bailResult(two),{combo:0,score:two.score,best:2,bailed:true});
});
test('bike pace is faster on roads and downhill',()=>{
 assert.ok(bikePace('asphalt')>bikePace('grass'));
 assert.ok(bikePace('asphalt',-.4)>bikePace('asphalt',.4));
});
test('mini games, postcards and routines',()=>{
 assert.equal(POSTCARDS.length,12);
 assert.ok(miniGameResult('skim',.5).points>miniGameResult('skim',0).points);
 assert.equal(nearestPostcard(-107,-193).id,'harbour');
 const p=routinePoint([[0,0],[10,0]],.5,1);assert.equal(p.x,5);
});
test('spatial cue, culling and walk time',()=>{
 const cue=spatialCue({x:0,z:0},0,{x:10,z:-10,range:90});
 assert.ok(cue.pan>0&&cue.gain>0);
 assert.equal(shouldCull(200,'fast'),true);assert.equal(shouldCull(200,'high'),false);
 assert.equal(walkMinutes(164),2);
});
