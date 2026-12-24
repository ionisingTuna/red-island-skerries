// A short point-to-point run on the existing paved path at Red Island Green.
// No changes to ground, obstacles, movement, or the map.
export const trialStart=Object.freeze({x:89.4,z:-209.83});
export const trialGates=Object.freeze([
 [83.24,-211.61],[72.0,-211.06],[62.04,-210.16],[55.44,-211.04],[47.94,-212.79],
].map(Object.freeze));
export const TRIAL_BEST_KEY='red-island-green-skate-v1';
export const trialGateRadius=2.25;
export function trialBest(raw){
 const ms=Number(raw);return Number.isSafeInteger(ms)&&ms>=250&&ms<=3600000?ms:0;
}
export function trialTime(ms){
 const tenths=Math.floor(ms/100),seconds=Math.floor(tenths/10)%60;
 return `${Math.floor(tenths/600)}:${String(seconds).padStart(2,'0')}.${tenths%10}`;
}
// Check the swept segment so a checkpoint is not missed at low frame rates.
function crossed(x,z,fromX,fromZ,gx,gz,radius){
 const dx=x-fromX,dz=z-fromZ,l2=dx*dx+dz*dz;
 if(l2<1e-6)return false;
 const t=Math.max(0,Math.min(1,((gx-fromX)*dx+(gz-fromZ)*dz)/l2));
 return (fromX+dx*t-gx)**2+(fromZ+dz*t-gz)**2<=radius**2;
}
export function createSkateTrial(gates=trialGates,radius=trialGateRadius){
 let mode='idle',index=0,elapsed=0,oldX=0,oldZ=0;
 return {
  get mode(){return mode;},get index(){return index;},get ms(){return elapsed;},
  arm(x,z){mode='ready';index=0;elapsed=0;oldX=x;oldZ=z;},
  stop(){mode='idle';index=0;elapsed=0;},
  update(x,z,deltaMs){
   if(mode!=='ready'&&mode!=='running')return false;
   if(mode==='running'&&Number.isFinite(deltaMs)&&deltaMs>0)elapsed+=deltaMs;
   const [gx,gz]=gates[index],passed=crossed(x,z,oldX,oldZ,gx,gz,radius);oldX=x;oldZ=z;
   if(!passed)return false;
   if(mode==='ready')mode='running';
   if(++index===gates.length)mode='done';
   return true;
  },
 };
}
