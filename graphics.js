export const qualityChoices=[{value:'auto',label:'Auto'},{value:'fast',label:'Fast'},{value:'high',label:'High'}];
export function qualityId(id){return qualityChoices.some(c=>c.value===id)?id:'auto';}
export const QUALITY_STORAGE_KEY='red-island-graphics-v1';
// The benchmark query pins normal/High pixel density so builds remain comparable.
export function baseRatio(mode,compact,dpr,software=false){
 if(mode==='fast')return Math.min(dpr,compact?.64:.70);
 if(software)return .70;
 // Retina screens ask for two device pixels per CSS pixel, which quadruples the
 // shading cost for very little visible gain on a heavy scene. Cap the internal
 // resolution so a 2018 laptop GPU still holds 60.
 return Math.min(dpr,compact?(mode==='high'?1.05:.95):(mode==='high'?1.35:1.15));
}
// Lower quality promptly under pressure, but only try a higher quality after
// a long smooth spell. A failed recovery waits longer before trying again.
export function adaptiveResolution(){
 let hold=0,count=0,slow=0,time=0,smooth=0,probing=false;
 const clear=()=>{count=slow=time=smooth=0;};
 const reset=(delay=950)=>{hold=delay;probing=false;clear();};
 reset();
 return {reset,sample(ms,canRecover=false){
  if(!Number.isFinite(ms)||ms<=0||ms>1800){clear();return 0;}
  if(hold>0){hold-=ms;return 0;}
  smooth=canRecover&&ms<=25?smooth+ms:0;
  count++;time+=ms;if(ms>37)slow++;
  if(time>=1700&&count>=5){
   const cut=slow/count>.69&&time/count>41;
   if(cut){reset(probing?15000:1350);return -1;}
   count=slow=time=0;
  }
  if(smooth>=8000){reset(1300);probing=true;return 1;}
  return 0;
 }};
}
