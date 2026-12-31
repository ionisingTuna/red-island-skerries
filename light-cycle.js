// Reference presets, not live weather or a simulation of a specific date.
// X is east, Y is up, and Z is south in the metre-based terrain frame.
export const SKERRIES_LATITUDE=53.58;
const rad=Math.PI/180;
export function solarDirection(solarHour,latitude=SKERRIES_LATITUDE,declination=9){
 const a=latitude*rad,d=declination*rad,h=(solarHour-12)*15*rad;
 return [-Math.cos(d)*Math.sin(h),Math.sin(a)*Math.sin(d)+Math.cos(a)*Math.cos(d)*Math.cos(h),Math.sin(a)*Math.cos(d)*Math.cos(h)-Math.cos(a)*Math.sin(d)];
}
export const DEFAULT_SCENE='golden';
export const lightPresets=Object.freeze({
 noon:{name:'Noon',hour:12,direct:2.29,fill:1.95,exposure:1.0,overcast:.10,wetness:0,night:0,windows:0,features:0,colour:0xffeee1,fog:.00074},
 golden:{name:'Golden hour',hour:18.18,direct:1.87,fill:1.42,exposure:1.03,overcast:.12,wetness:0,night:0,windows:.16,features:.14,colour:0xffc694,fog:.00089},
 rain:{name:'Rain',hour:13,direct:.23,fill:2.18,exposure:.93,overcast:.94,wetness:.82,night:0,windows:0,features:0,colour:0xe2eaff,fog:.00153},
 night:{name:'Night',hour:23,direct:0,fill:.94,exposure:1.02,overcast:.22,wetness:0,night:1,windows:1,features:1,colour:0xd7e4ff,fog:.00095},
});
export function lightPreset(id){return Object.hasOwn(lightPresets,id)?lightPresets[id]:lightPresets[DEFAULT_SCENE];}

// This is art direction, not live occupancy or a record of any household.
export function windowGlow(id,wall,row,col,type){
 if(['container','shed','toilets'].includes(type))return 0;
 let n=(id^Math.imul(wall+1,13518921)^Math.imul(row+1,8413307)^Math.imul(col+1,5038891))>>>0;
 n=Math.imul(n^(n>>>16),16777619)>>>0;n=Math.imul(n^(n>>>13),524287)>>>0;n=(n^(n>>>16))>>>0;
 const a=(n&255)/255,b=((n>>>8)&255)/255;
 if(a<(type==='retail'?.54:.64))return 0;
 return .58+b*.42;
}
