export const cloudModes=Object.freeze(['off','light','full']);
export function cloudMode(saved,compact){return cloudModes.includes(saved)?saved:compact?'light':'full';}
export function cloudStrength({direct=0,night=0,overcast=0},mode,reduced=false){
 if(mode==='off'||night||direct<.65)return 0;
 return (mode==='light'?.10:.21)*(1-overcast)*(reduced?.75:1);
}
// Modify lighting response on the existing surface; no extra transparent panels or meshes.
const wetFinishes={plaster:[.23,.02,.78],slate:[.13,.04,.73],metal:[.055,.12,.55]};
export function rainFinish(mat,kind,wetness){
 const [dark,shine,wetRoughness]=wetFinishes[kind],parent=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>`red-rain-finish-${kind}`;
 mat.onBeforeCompile=shader=>{
  parent.call(mat,shader);shader.uniforms.uFinishWet=wetness;
  shader.fragmentShader='uniform float uFinishWet;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=1.-uFinishWet*${dark.toFixed(3)};`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${wetRoughness.toFixed(3)},uFinishWet);`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\nfloat rainRim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);totalEmissiveRadiance+=vec3(.29,.33,.37)*rainRim*uFinishWet*${shine.toFixed(3)};`);
 };
 return mat;
}
