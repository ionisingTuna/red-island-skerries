import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import barrelAsset from './assets/kaykit-dungeon-remastered/barrel_large.gltf?url';
import boxAsset from './assets/kaykit-dungeon-remastered/box_large.gltf?url';
import tableAsset from './assets/kaykit-dungeon-remastered/table_medium.gltf?url';

// Issue #47 pilot: one CC0 pack, KayKit Dungeon Remastered 1.0 by
// Kay Lousberg. Three source models are instanced as harbour storage
// props along the south edge of Skerries Pier. Visual only. Mapped
// footprints, collision, layout and surface classification are untouched,
// and every placement leaves the mapped service road clear.
import {HARBOUR_PROP_PLACEMENTS,harbourPropBudget} from './harbour-props-layout.js';
async function loadModel(url){
 const loader=new GLTFLoader();
 // The hosted game sandbox permits data: images but not GLTFLoader's
 // blob: image fetches, same constraint as the hiker model.
 loader.register(parser=>({name:'RedIslandInlineTexture',async beforeRoot(){
  parser.textureLoader=new T.TextureLoader(parser.options.manager);
  await Promise.all((parser.json.images||[]).map(async image=>{
   if(image.bufferView===undefined)return;
   const bytes=new Uint8Array(await parser.getDependency('bufferView',image.bufferView));let encoded='';
   for(let i=0;i<bytes.length;i+=12288)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)));
   image.uri=`data:${image.mimeType};base64,${encoded}`;delete image.bufferView;
  }));
 }}));
 if(url.startsWith('data:')){
  const raw=atob(url.slice(url.indexOf(',')+1));
  return loader.parseAsync(raw,'');
 }
 return loader.loadAsync(url);
}
export async function makeHarbourProps(parent,pierHeight){
 const root=new T.Group();root.name='KayKit harbour props pilot';parent.add(root);
 const loaded=await Promise.all([
  loadModel(barrelAsset),loadModel(boxAsset),loadModel(tableAsset),
 ]);
 const sources={barrel:loaded[0].scene,box:loaded[1].scene,table:loaded[2].scene};
 for(const placement of HARBOUR_PROP_PLACEMENTS){
  const y=pierHeight(placement.x,placement.z);
  if(y===null)continue;
  const prop=sources[placement.model].clone(true);
  prop.name=`KayKit ${placement.model} harbour prop`;
  prop.position.set(placement.x,y+(placement.lift||0),placement.z);
  prop.rotation.y=placement.yaw;
  prop.scale.setScalar(placement.scale);
  prop.traverse(object=>{
   if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}
  });
  root.add(prop);
 }
 return {root,counts:{...harbourPropBudget(),placed:root.children.length}};
}
