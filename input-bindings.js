export const INPUT_STORAGE_KEY='red-island-input-v1';
export const bindings=Object.freeze(Object.fromEntries(Object.entries({
 w:['KeyW','ArrowUp'],a:['KeyA','ArrowLeft'],s:['KeyS','ArrowDown'],d:['KeyD','ArrowRight'],
 q:['KeyQ'],e:['KeyE'],shift:['ShiftLeft','ShiftRight'],slow:['KeyJ'],' ':['Space'],
 b:['KeyB'],f:['KeyF'],m:['KeyM'],r:['KeyR'],k:['KeyK'],v:['KeyV'],t:['KeyY'],g:['KeyG'],lookout:['KeyZ'],mood:['KeyT'],share:['KeyL'],shoulder:['KeyC'],rest:['KeyX'],shoot:['KeyH'],manual:['KeyN'],pistol:['Digit1'],axe:['Digit2'],reload:['KeyI'],holster:['Digit0'],'+':['Equal','NumpadAdd'],'-':['Minus','NumpadSubtract']
}).map(([action,codes])=>[action,Object.freeze(codes)])));
const actions=Object.keys(bindings);
const assignable=/^(Key[A-Z]|Digit[0-9]|Numpad(?:[0-9]|Add|Subtract|Decimal|Multiply|Divide)|Arrow(?:Up|Down|Left|Right)|Shift(?:Left|Right)|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen)$/;
export function canBind(code){return typeof code==='string'&&assignable.test(code);}
export function activeCodes(action,custom={}){return Object.hasOwn(bindings,action)?(custom[action]?[custom[action]]:bindings[action]):[];}
export function conflictFor(action,code,custom={}){return actions.find(other=>other!==action&&activeCodes(other,custom).includes(code))??null;}
export function readBindings(raw){
 const result=Object.create(null);
 for(const action of actions){const code=raw?.[action];if(canBind(code)&&!(bindings[action].length===1&&bindings[action][0]===code)&&!Object.values(result).includes(code))result[action]=code;}
 let changed=true;while(changed){changed=false;for(const action of actions){if(result[action]&&conflictFor(action,result[action],result)){delete result[action];changed=true;}}}
 return result;
}
export function matchKey(event,custom={}){
 let {code}=event;
 if(!code||code==='Unidentified'){
  const key=event.key??'';
  code=/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():/^\d$/.test(key)?'Digit'+key:({' ':'Space','+':'Equal','-':'Minus',Shift:'ShiftLeft'})[key]??key;
 }
 return {code,action:actions.find(action=>activeCodes(action,custom).includes(code))??null};
}
export function labelCode(code,layout){
 if(!code)return '';
 const mark=({ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→',Equal:'+',Minus:'−',NumpadAdd:'Num +',NumpadSubtract:'Num −',ShiftLeft:'⇧ L',ShiftRight:'⇧ R',Space:'Space'})[code];
 const letter=layout?.get(code)??code.replace(/^(Key|Digit)/,'');
 return mark??(letter.length===1?letter.toUpperCase():letter.replace(/^Numpad/,'Num '));
}
export function stickVector(x,y,dead=.20){
 x=Number.isFinite(x)?Math.max(-1,Math.min(x,1)):0;y=Number.isFinite(y)?Math.max(-1,Math.min(y,1)):0;
 const mag=Math.hypot(x,y);if(mag<=dead)return [0,0];const scale=(Math.min(1,mag)-dead)/(1-dead)/mag;return [x*scale,y*scale];
}
export const padControls=Object.freeze({' ':0,b:2,f:3,shift:5,slow:4,m:9,'+':7,'-':6});
const xbox=['A','B','X','Y','LB','RB','LT','RT','View','Menu','L3','R3','↑','↓','←','→'];
const ps=['×','○','□','△','L1','R1','L2','R2','Create / Share','Options','L3','R3','↑','↓','←','→'];
const generic=['A / ×','B / ○','X / □','Y / △','LB / L1','RB / R1','LT / L2','RT / R2','View / Share','Menu / Options','L3','R3','↑','↓','←','→'];
export function buttonLabel(index,id=''){
 const names=/playstation|dualsense|dualshock|054c|wireless controller \(standard gamepad vendor: 054c/i.test(id)?ps:/xbox|xinput|045e/i.test(id)?xbox:generic;
 return names[index]??String(index+1);
}
export const idleAxes=Object.freeze([0,0]);
const EMPTY_PAD=Object.freeze({connected:false,id:'',index:null,buttons:Object.freeze([]),move:idleAxes,look:idleAxes});
export function samplePad(gamepad){
 if(!gamepad?.connected||gamepad.mapping!=='standard')return EMPTY_PAD;
 const buttons=Array.from(gamepad.buttons??[],b=>!!b&&(b.pressed||b.value>.55));
 const [x,y]=stickVector(gamepad.axes?.[0],gamepad.axes?.[1]);
 return {connected:true,id:gamepad.id??'',index:gamepad.index??0,buttons,move:stickVector((buttons[14]||buttons[15])?Number(!!buttons[15])-Number(!!buttons[14]):x,(buttons[12]||buttons[13])?Number(!!buttons[13])-Number(!!buttons[12]):y,0),look:stickVector(gamepad.axes?.[2],gamepad.axes?.[3])};
}
export const padNeutral=pad=>!pad.buttons.some(Boolean)&&!pad.move.some(Boolean)&&!pad.look.some(Boolean);
export function readGamepad(preferred,nav=globalThis.navigator){
 try{const devices=nav?.getGamepads?.();let first=null;for(let i=0;i<(devices?.length??0);i++){const p=devices[i];if(!p?.connected||p.mapping!=='standard')continue;if(p.index===preferred)return samplePad(p);first??=p;}return samplePad(first);}catch{return EMPTY_PAD;}
}
