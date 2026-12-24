import {activeCodes,bindings,buttonLabel,canBind,conflictFor,INPUT_STORAGE_KEY,labelCode,matchKey,padControls,padNeutral,readBindings,readGamepad} from './input-bindings.js';

const noop=()=>{};
const actionLabels={w:'Forward',a:'Left',s:'Back',d:'Right',q:'Look left',e:'Look right',shift:'Sprint',slow:'Slow walk',' ':'Jump / Ollie',b:'Skate / Walk',f:'Fly / Land',m:'Map',r:'Spawn again',k:'Keyboard steering',v:'Bike',t:'Feed / interact',g:'Bell / skate trick',lookout:'Lookout zoom',mood:'Cycle mood',share:'Copy spot link',shoulder:'Swap camera shoulder',rest:'Sit or stand',manual:'Skate manual','+':'Zoom in','-':'Zoom out'};
const hints={moveKeys:['w','a','s','d'],lookKeys:['q','e'],flyKey:['f'],mapKey:['m'],spawnKey:['r'],skateKey:['b'],steerKey:['k'],bikeKey:['v'],interactKey:['t'],bellKey:['g'],slowKey:['slow'],sprintKey:['shift'],jumpKey:[' '],zoomKeys:['+','-'],moveHintKeys:['w','a','s','d'],sprintHintKey:['shift'],jumpHintKey:[' '],steerHintKeys:['a','d'],forwardHintKeys:['w','s'],steerSprintHintKey:['shift'],steerJumpHintKey:[' '],pushHintKey:['w'],skateSteerHintKeys:['a','d'],brakeHintKey:['s'],ollieHintKey:[' ']};
const padContinuous=new Set(['slow','shift']);
const minSeconds=.1;
export function setupInput({el,keys,onAction,active,blocked,halt,t=(s)=>s,onPrompts=noop}){
 let custom=readBindings(null),layout=null,capture=null,message='',lastKey=null,pressed=new Map(),padIndex=null,padId='',usingPad=false,buttons=[],padReady=false,lastTester=-Infinity;
 try{custom=readBindings(JSON.parse(localStorage.getItem(INPUT_STORAGE_KEY)||'null'));}catch{}
 const panel=el('inputBindings'),rows=el('bindingRows'),testing=el('inputTest'),output=el('inputTestOutput'),controls=el('helpDialog'),padHint=el('padHint');
 const rowsByAction=new Map();
 function showKeys(){
  const lookout=el('lookoutButton');if(lookout)lookout.title=t('Toggle lookout zoom')+' ('+t(labelCode(activeCodes('lookout',custom)[0],layout))+')';
  for(const [id,actions] of Object.entries(hints)){const span=el(id);if(span)span.textContent=actions.map(a=>t(labelCode(activeCodes(a,custom)[0],layout))).join(' / ');}
  for(const [action,btn] of rowsByAction){const name=t(actionLabels[action]),key=activeCodes(action,custom).map(c=>t(labelCode(c,layout))).join(' / ');btn.textContent=capture===action?t('Press a key'):key;btn.setAttribute('aria-label',name+': '+btn.textContent);btn.setAttribute('aria-pressed',String(capture===action));}
  el('inputBindingStatus').textContent=message;
  renderPadHint();onPrompts(usingPad);
 }
 function renderPadHint(){
  const labels=[padControls[' '],padControls.b,padControls.shift,padControls.m].map(i=>buttonLabel(i,padId));
  el('controllerDetails').textContent=[...Object.entries(padControls).map(([action,i])=>`${buttonLabel(i,padId)}: ${t(actionLabels[action])}`)].join(' · ');
  padHint.textContent=`${t('Left stick')}: ${t('Move')} · ${t('Right stick')}: ${t('Look')} · ${labels[0]}: ${t('Jump / Ollie')} · ${labels[1]}: ${t('Skate / Walk')} · ${labels[2]}: ${t('Sprint')} · ${labels[3]}: ${t('Map')}`;
 }
 for(const action of Object.keys(bindings)){
  const label=document.createElement('span');label.dataset.inputActionLabel=action;label.textContent=t(actionLabels[action]);
  const button=document.createElement('button');button.type='button';button.dataset.binding=action;
  button.addEventListener('click',()=>{halt();capture=capture===action?null:action;message=capture?t('Press a key, or Escape to cancel.'):'';showKeys();});
  rows.append(label,button);rowsByAction.set(action,button);
 }
 const save=()=>{try{localStorage.setItem(INPUT_STORAGE_KEY,JSON.stringify(custom));}catch{}};
 el('resetKeys').addEventListener('click',()=>{halt();capture=null;custom=readBindings(null);save();message=t('Default keys restored.');showKeys();});
 controls.addEventListener('close',()=>{capture=null;message='';showKeys();});
 panel.addEventListener('toggle',()=>{if(!panel.open&&capture){capture=null;message='';showKeys();}});
 Promise.resolve().then(()=>navigator.keyboard?.getLayoutMap?.()).then(map=>{layout=map;showKeys();}).catch(noop);
 function inputMode(next){if(next!==usingPad){usingPad=next;showKeys();}}
 function recordKey(info){lastKey=info;}
 function keyDown(e){
  const info=matchKey(e,custom),action=info.action;
  if(capture&&controls.open){
   if(e.key==='Tab'){capture=null;message='';showKeys();return;}
   e.preventDefault();
   if(e.repeat)return;
   if(e.key==='Escape'){capture=null;message='';showKeys();return;}
   if(e.ctrlKey||e.metaKey||e.altKey||!canBind(info.code)){message=t('That key cannot be used.');showKeys();return;}
   const conflict=conflictFor(capture,info.code,custom);
   if(conflict){message=t('Already assigned to')+' '+t(actionLabels[conflict])+'.';showKeys();return;}
   const next={...custom,[capture]:info.code};if(bindings[capture].length===1&&bindings[capture][0]===info.code)delete next[capture];
   custom=next;save();capture=null;message=t('Key saved.');showKeys();return;
  }
  if(controls.open&&testing.open&&!e.repeat)recordKey(info);
  if(!action||!active()||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.target.closest?.('a,button,input,summary,select,textarea,[contenteditable]')&&(e.key===' '||e.key==='Enter'||e.target.closest?.('input,select,textarea,[contenteditable]')))return;
  if(blocked()&&action!=='m')return;
  inputMode(false);
  if(onAction(action,e.repeat)){e.preventDefault();return;}
  if(blocked()||!(action in actionLabels)||Object.hasOwn(padControls,action)&&!padContinuous.has(action)||['r','k'].includes(action))return;
  e.preventDefault();pressed.set(info.code,action);keys.add(action);
 }
 function keyUp(e){const {code}=matchKey(e,custom),action=pressed.get(code);pressed.delete(code);if(action&&![...pressed.values()].includes(action))keys.delete(action);}
 window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);
 function clear(){pressed.clear();padReady=false;}
 function tick(seconds){
  const pad=readGamepad(padIndex);if(pad.index!==padIndex||pad.id!==padId){padReady=false;buttons=[];padIndex=pad.index;padId=pad.id;if(!pad.connected)inputMode(false);renderPadHint();}
  if(testing.open&&controls.open&&seconds-lastTester>=minSeconds){
   lastTester=seconds;
   const current=pad.buttons.flatMap((on,i)=>on?[buttonLabel(i,padId)]:[]).join(' / ');
   const stick=axes=>axes.map(axis=>Math.round(axis*100)).join(', ');
   const status=pad.connected?`${t('Controller buttons')}: ${current||'–'} · ${t('Left stick')} ${stick(pad.move)} · ${t('Right stick')} ${stick(pad.look)}`:t('No standard controller detected. Press a button to connect one.');
   const keyName=lastKey?t(labelCode(lastKey.code,layout))+(lastKey.action?' · '+t(actionLabels[lastKey.action]):''):'–';
   const next=`${t('Last key')}: ${keyName}\n${status}`;if(output.textContent!==next)output.textContent=next;
  }
  const prev=buttons;buttons=pad.buttons;
  if(!active()||!pad.connected)return null;
  if(!padReady){if(padNeutral(pad))padReady=true;return null;}
  if(blocked()){if(buttons[padControls.m]&&!prev[padControls.m])onAction('m',false);return null;}
  if(!padNeutral(pad))inputMode(true);
  for(const [action,i] of Object.entries(padControls))if(!padContinuous.has(action)&&buttons[i]&&!prev[i])onAction(action,false);
  return blocked()?null:{move:pad.move,look:pad.look,sprint:!!buttons[padControls.shift],slow:!!buttons[padControls.slow]};
 }
 showKeys();
 return {tick,clear,showKeys,label:action=>t(labelCode(activeCodes(action,custom)[0],layout)),useKeyboard:()=>inputMode(false),translate(){for(const item of rows.querySelectorAll('[data-input-action-label]'))item.textContent=t(actionLabels[item.dataset.inputActionLabel]);showKeys();}};
}
