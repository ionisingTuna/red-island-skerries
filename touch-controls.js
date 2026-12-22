import {angleDifference,clamp} from './geography.js';

export const TOUCH_DEFAULTS=Object.freeze({move:100,look:100,dead:12,oneThumb:false});
export const TOUCH_STORAGE_KEY='red-island-touch-controls-v1';
export function touchOptions(value){
 const valid=(key,lo,hi)=>Number.isFinite(value?.[key])?clamp(Math.round(value[key]),lo,hi):TOUCH_DEFAULTS[key];
 return {move:valid('move',50,150),look:valid('look',50,150),dead:valid('dead',0,35),oneThumb:value?.oneThumb===true};
}
export function stickAxes(x,y,dead,sensitivity){
 const m=Math.hypot(x,y);if(m<=dead)return [0,0];
 const amount=clamp((m-dead)/(1-dead)*sensitivity,0,1)/m;
 return [x*amount,y*amount];
}
export function thumbIntent(x,y,anchor,skating){
 const amount=Math.min(1,Math.hypot(x,y));
 if(amount<.06)return null;
 // On a board, the rear sector is the brake rather than reverse thrust.
 const brake=skating&&y>Math.abs(x)*1.12;
 return {yaw:brake?null:anchor+Math.atan2(x,-y),amount,brake};
}
export function followHeading(yaw,target,dt){
 return yaw+clamp(angleDifference(yaw,target)*4.8,-2.55,2.55)*dt;
}
