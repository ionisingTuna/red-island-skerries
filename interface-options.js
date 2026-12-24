import {irish,translateStatic} from './irish-ui.js';
const KEY='red-island-interface-v1';
export function setupInterface(root,el){
 const os=matchMedia('(prefers-reduced-motion: reduce)');
 let state={};try{state=JSON.parse(localStorage.getItem(KEY)||'{}')??{};}catch{}
 const handlers=new Set();
 const text=s=>state.language==='ga'?(Object.hasOwn(irish,s)?irish[s]:s):s;
 const reduced=()=>!!state.motion||os.matches;
 function sync(){
  root.classList.toggle('large-controls',!!state.large);root.classList.toggle('contrast-hud',!!state.contrast);root.classList.toggle('motion-comfort',reduced());
  el('largeControls').checked=!!state.large;el('contrastHud').checked=!!state.contrast;el('motionComfort').checked=!!state.motion;
  el('interfaceLanguage').value=state.language==='ga'?'ga':'en';
  root.lang=el('interfaceLanguage').value;
  const tag=root.ownerDocument?.documentElement;if(root===root.ownerDocument?.body)tag.lang=root.lang;
  translateStatic(root,text);
  el('motionDevice').textContent=text(os.matches?'Device reduced motion is on. Comfort stays active.':'Device reduced motion is always respected.');
  for(const cb of handlers)cb();
 }
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}sync();};
 for(const [id,key] of [['largeControls','large'],['contrastHud','contrast'],['motionComfort','motion']])el(id).addEventListener('change',()=>{state[key]=el(id).checked;save();});
 el('interfaceLanguage').addEventListener('change',()=>{state.language=el('interfaceLanguage').value;save();});
 os.addEventListener('change',sync);sync();
 return {text,reduced,onChange:fn=>handlers.add(fn)};
}
