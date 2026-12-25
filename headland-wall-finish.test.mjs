import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {headlandWallMaterial,wallSheetColour,wallSheetUV} from './headland-wall-finish.js';

test('wall face and coping use distinct bands on a physically repeating sheet',()=>{
 const base=wallSheetUV(0,0,'side'),next=wallSheetUV(4.8,0,'side');
 assert.equal(next[0]-base[0],1);
 const topOfSide=wallSheetUV(0,2.0,'side')[1],startOfCoping=wallSheetUV(0,0,'top')[1];
 assert.ok(topOfSide<.74&&startOfCoping>.83);
 assert.ok(wallSheetUV(0,1,'top')[1]<.98);
 for(const u of [.0625,.1875,.4375,.8125])for(const v of [.13,.44,.91]){
  assert.deepEqual(wallSheetColour(u,v),wallSheetColour(1+u,v));
  assert.ok(wallSheetColour(u,v).every(n=>n>=0&&n<=255));
 }
});

test('compact wall material uses a quarter-size sheet and reuses its albedo at night',()=>{
 const night={value:1},compact=headlandWallMaterial(night,false),full=headlandWallMaterial(night,true);
 assert.equal(compact.map.image.data.length*4,full.map.image.data.length);
 assert.equal(compact.map.wrapS,T.RepeatWrapping);
 assert.equal(compact.map.minFilter,T.LinearMipmapLinearFilter);
 assert.equal(compact.map.generateMipmaps,true);
 const shader={uniforms:{},fragmentShader:'#include <emissivemap_fragment>'};
 compact.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uWallNight,night);
 assert.match(shader.fragmentShader,/diffuseColor\.rgb.*uWallNight/);
 assert.doesNotMatch(shader.fragmentShader,/texture2D\(/);
 compact.map.dispose();full.map.dispose();compact.dispose();full.dispose();
});
