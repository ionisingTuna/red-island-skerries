import assert from 'node:assert/strict';
import test from 'node:test';
import {cloudMode,cloudStrength,rainFinish} from './visual-weather.js';
import {lightPresets} from './light-cycle.js';
test('daylight cloud shadow defaults and cost tiers',()=>{
 assert.equal(cloudMode(null,true),'light');assert.equal(cloudMode(null,false),'full');assert.equal(cloudMode('off',true),'off');
 assert.equal(cloudStrength(lightPresets.night,'full'),0);assert.equal(cloudStrength(lightPresets.rain,'full'),0);
 assert.ok(cloudStrength(lightPresets.noon,'full')>cloudStrength(lightPresets.noon,'light'));
 assert.ok(cloudStrength(lightPresets.noon,'full',true)<cloudStrength(lightPresets.noon,'full'));
});
test('each wet finish shares one wetness uniform but has a distinct shader cache key',()=>{
 const wetness={value:.6},keys=new Set();for(const kind of ['plaster','slate','metal']){
  const mat=rainFinish({onBeforeCompile:s=>{s.sentinel=true;}},kind,wetness);keys.add(mat.customProgramCacheKey());
  const shader={uniforms:{},fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>'};mat.onBeforeCompile(shader);
  assert.equal(shader.sentinel,true);assert.equal(shader.uniforms.uFinishWet,wetness);assert.match(shader.fragmentShader,/rainRim/);
 }
 assert.equal(keys.size,3);
});
