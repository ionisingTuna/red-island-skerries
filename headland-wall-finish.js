import * as T from 'three';

// A small repeatable sheet for the existing mapped headland walls. One material
// covers the sides and coping. It adds no collision shape, light or overlay mesh.
export const wallSheetSize=Object.freeze({width:512,height:256});
const repeatMetres=4.8;
const unit=x=>Math.max(0,Math.min(1,x));
const fract=x=>x-Math.floor(x);
const wrap=(x,n)=>(x%n+n)%n;
const mix=(a,b,t)=>a+(b-a)*t;
const turn=2*Math.PI;

function hash(x,y){
 let n=Math.imul(x,0x1b873593)^Math.imul(y,0x85ebca6b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967295;
}

export function wallSheetUV(distance,height,face){
 const u=distance/repeatMetres;
 return [u,face==='top'?.86+.10*unit(height):.016+.704*unit(height/2.08)];
}

export function wallSheetColour(u,v,grain=0){
 u=fract(u);
 if(v>=.79){
  const width=(v-.86)/.10,course=u*8+.24,edge=Math.min(fract(course),1-fract(course));
  const block=wrap(Math.floor(course),8),tone=hash(block,101);
  const seam=unit((edge-.013)/.059),rim=unit((Math.min(width,1-width)+.018)/.105);
  const value=mix(80,129+27*tone+grain*10,seam)*mix(.79,1,rim);
  return [value+4,value+3,value-1,255];
 }
 const y=Math.max(0,(v-.016)/.704*2.08),course=y/.279+.045*Math.sin(turn*u*5.0+y*2.1)+.023*Math.cos(turn*u*13-y*2.25);
 const row=Math.floor(course),lay=fract(course),pos=u*9+(row%2?.46:.07)+.083*Math.sin(turn*u*5+row*.7)+.048*Math.cos(lay*4+row*.9);
 const stone=wrap(Math.floor(pos),9),s=fract(pos),vertical=Math.min(s,1-s),horizontal=Math.min(lay,1-lay);
 const joint=Math.min(unit((vertical-.014)/.057),unit((horizontal-.016)/.068));
 const tone=hash(stone,row+13),cold=hash(stone,row+82),baseDamp=1-unit(y/.45),speck=grain*(15+tone*6);
 const erosion=5*Math.sin(turn*(u*18+y*1.6))+4*Math.cos(turn*(u*23-y*4.3));
 const bevel=5*unit((lay-.70)/.20)-5*(1-unit((lay-.04)/.18));
 const value=mix(71+grain*9,119+37*tone+speck+erosion+bevel,joint)-baseDamp*16;
 return [value+3-cold*5,value+3+baseDamp*1.8,value-2+cold*4-baseDamp*5,255];
}

export function headlandWallMaterial(night,quality){
 const width=quality?wallSheetSize.width:wallSheetSize.width/2,height=quality?wallSheetSize.height:wallSheetSize.height/2,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=wallSheetColour((x+.5)/width,(y+.5)/height,hash(x,y)*2-1);
  const k=4*(y*width+x);data[k]=a[0];data[k+1]=a[1];data[k+2]=a[2];data[k+3]=255;
 }
 const map=new T.DataTexture(data,width,height);map.name='headland stone and coping';
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.anisotropy=2;map.needsUpdate=true;
 const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.94});
 material.onBeforeCompile=shader=>{
  shader.uniforms.uWallNight=night;
  shader.fragmentShader='uniform float uWallNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // A small reflected sky component, using the albedo already sampled above.
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(.047,.053,.066)*uWallNight;`);
 };
 return material;
}
