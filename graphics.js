export const qualityChoices=[{value:'auto',label:'Auto'},{value:'fast',label:'Fast'},{value:'high',label:'High'}];
export function qualityId(id){return qualityChoices.some(c=>c.value===id)?id:'auto';}
export const QUALITY_STORAGE_KEY='red-island-graphics-v1';
// The benchmark query pins normal/High pixel density so builds remain comparable.
export function baseRatio(mode,compact,dpr,software=false){
 if(mode==='fast')return Math.min(dpr,compact?.64:.70);
 if(software)return .70;
 return Math.min(dpr,compact?(mode==='high'?1.30:1.15):(mode==='high'?1.65:1.5));
}
// A lone hitch, a paused game, or one late browser frame cannot lower resolution.
// Keep the recovered resolution until the player resets Auto or picks High.
export function adaptiveResolution(){
 let hold=0,count=0,slow=0,time=0;
 const reset=(delay=950)=>{hold=delay;count=slow=time=0;};
 reset();
 return {reset,sample(ms){
  if(!Number.isFinite(ms)||ms<=0||ms>1800){count=slow=time=0;return false;}
  if(hold>0){hold-=ms;return false;}
  count++;time+=ms;if(ms>37)slow++;
  if(time<1700||count<5)return false;
  const cut=slow/count>.69&&time/count>41;count=slow=time=0;
  if(cut)reset(1350);
  return cut;
 }};
}
