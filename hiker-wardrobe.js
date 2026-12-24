import {Color} from 'three';
const coats=Object.freeze({original:null,amber:0xe5a64b,seaBlue:0x66a9ce,coral:0xeb7866});
const packs=Object.freeze({original:null,amber:0xdcac5d,seaBlue:0x6499be,seaGreen:0x7cb5a0});
const normal=(palette,id)=>Object.hasOwn(palette,id)?id:'original';
export function wardrobeOptions(raw={}){return {coat:normal(coats,raw?.coat),pack:normal(packs,raw?.pack)};}
export function wardrobeHex(kind,id){const palette=kind==='coat'?coats:packs;return palette[normal(palette,id)];}
const key='red-island-wardrobe-v1';
export function wardrobeSettings(el,apply){
 let values=wardrobeOptions();try{values=wardrobeOptions(JSON.parse(localStorage.getItem(key)||'null'));}catch{}
 function update(){el('coatColour').value=values.coat;el('packColour').value=values.pack;apply(values);}
 for(const [id,kind] of [['coatColour','coat'],['packColour','pack']])el(id).addEventListener('change',()=>{values=wardrobeOptions({...values,[kind]:el(id).value});try{localStorage.setItem(key,JSON.stringify(values));}catch{}update();});
 update();return ()=>values;
}
// The atlas is shared by clothing, skin and accessories. Preserve its original
// per-pixel seams and shading; bind-pose positions separate the backpack from trousers.
export function rigWardrobe(wetness){
 const coat={value:new Color()},pack={value:new Color()},tint={value:[0,0]},marked=new WeakSet();
 return {mark(material){
  if(!material?.map||marked.has(material))return;marked.add(material);
  const parent=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'red-rig-wardrobe-v1';
  material.onBeforeCompile=s=>{
   parent.call(material,s);
   Object.assign(s.uniforms,{uCoatColour:coat,uPackColour:pack,uWardrobe:tint,uCoatWet:wetness});
   s.vertexShader='varying vec3 vOutfitPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOutfitPos=position;');
   s.fragmentShader=`varying vec3 vOutfitPos;uniform vec3 uCoatColour;uniform vec3 uPackColour;uniform vec2 uWardrobe;uniform float uCoatWet;\n`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 cloth=diffuseColor.rgb;
    float redDye=smoothstep(.46,.67,(cloth.r-max(cloth.g,cloth.b))/(cloth.r+.015));
    float jacket=redDye*smoothstep(-.015,.073,vOutfitPos.y)*(1.-smoothstep(.69,.79,vOutfitPos.y));
    float bag=(1.-smoothstep(-.20,-.126,vOutfitPos.z))*smoothstep(.12,.23,vOutfitPos.y)*(1.-smoothstep(.75,.83,vOutfitPos.y))*(1.-smoothstep(.19,.245,abs(vOutfitPos.x)));
    float grain=max(max(cloth.r,cloth.g),cloth.b);
    diffuseColor.rgb=mix(cloth,uCoatColour*(.29+grain*1.18),jacket*uWardrobe.x*.92);
    diffuseColor.rgb=mix(diffuseColor.rgb,uPackColour*(.22+grain*1.72),bag*uWardrobe.y*.88);
    float shoulder=smoothstep(.43,.57,vOutfitPos.y)*(1.-smoothstep(.68,.78,vOutfitPos.y))*(.65+.35*smoothstep(.09,.30,abs(vOutfitPos.x)));
    diffuseColor.rgb*=1.-uCoatWet*shoulder*jacket*(1.-bag)*.34;
   `);
  };
 },set(values){const a=wardrobeHex('coat',values.coat),b=wardrobeHex('pack',values.pack);tint.value[0]=Number(a!==null);tint.value[1]=Number(b!==null);if(a!==null)coat.value.setHex(a);if(b!==null)pack.value.setHex(b);}};
}
