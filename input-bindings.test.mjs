import test from 'node:test';
import assert from 'node:assert/strict';
import {activeCodes,buttonLabel,canBind,conflictFor,matchKey,padControls,padNeutral,readBindings,readGamepad,samplePad,stickVector} from './input-bindings.js';

test('physical keyboard positions retain arrows and Shift aliases',()=>{
 assert.equal(matchKey({code:'KeyW',key:'Z'}).action,'w');
 assert.equal(matchKey({code:'ArrowUp'}).action,'w');
 assert.equal(matchKey({code:'ShiftRight'}).action,'shift');
 assert.equal(matchKey({code:'Unidentified',key:' '}).action,' ');
 assert.equal(matchKey({code:'KeyJ'}).action,'slow');
});
test('individual rebinding does not shadow a different action or reserve system keys',()=>{
 const custom=readBindings({w:'KeyI',m:'KeyF',slow:'Tab',k:'KeyI','__proto__':'KeyM'});
 assert.deepEqual({...custom},{w:'KeyI'});
 assert.deepEqual(activeCodes('w',custom),['KeyI']);
 assert.equal(matchKey({code:'KeyW'},custom).action,null);
 assert.equal(matchKey({code:'KeyI'},custom).action,'w');
 assert.equal(conflictFor('q','KeyI',custom),'w');
 assert.equal(canBind('Escape'),false);
 assert.equal(canBind('Digit1'),true);
});
test('pad dead zone, analog diagonal, standard button indices and device labels',()=>{
 assert.deepEqual(stickVector(.11,.11),[0,0]);
 assert.equal(Math.hypot(...stickVector(1,1)).toFixed(6),'1.000000');
 const pad={connected:true,mapping:'standard',id:'DualSense',index:4,axes:[.12,.15,0,1],buttons:Array.from({length:17},(_,i)=>({pressed:i===padControls.b||i===12,value:0}))};
 const state=samplePad(pad);
 assert.deepEqual(state.move,[0,-1]);assert.deepEqual(state.look,[0,1]);
 assert.equal(buttonLabel(2,state.id),'□');
 assert.equal(state.buttons[padControls.b],true);assert.equal(padNeutral(state),false);
 assert.equal(readGamepad(4,{getGamepads:()=>[null,{...pad,index:1},pad]}).index,4);
 assert.equal(readGamepad(4,{getGamepads:()=>[{...pad,mapping:''}]}).connected,false);
 assert.equal(padNeutral(samplePad(null)),true);
});
