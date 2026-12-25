const lerp=(a,b,u)=>a+(b-a)*u;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vec=(a,b,u)=>a.map((n,i)=>lerp(n,b[i],u));
const angle=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
function finite(value,name){if(typeof value!=='number'||!Number.isFinite(value))throw new TypeError(`${name} must be a finite number`);return value;}
function vector(value,name,n=3){if(!Array.isArray(value)||value.length!==n)throw new TypeError(`${name} needs ${n} numbers`);return value.map(v=>finite(v,name));}
function keys(list,kind,read){
 if(!Array.isArray(list)||!list.length)throw new TypeError(`${kind} needs keyframes`);
 let last=-1;
 return list.map((item,i)=>{const t=finite(item?.t,`${kind}.t`);if(t<=last||i===0&&t!==0)throw new RangeError(`${kind} must begin at 0 and increase in seconds`);last=t;return {t,...read(item)};});
}
export function prepareShot({camera,actor,light='night',exposure=1,fps=24,fill=null}={}){
 fps=finite(fps,'fps');if(!Number.isInteger(fps)||fps<10||fps>60)throw new RangeError('fps must be an integer from 10 to 60');
 exposure=finite(exposure,'exposure');if(exposure<.25||exposure>3)throw new RangeError('exposure must be between 0.25 and 3');
 if(fill!==null){
  const {offset=[2,2.5,-2],colour='#ffe4c3',intensity=9,distance=12}=fill;
  if(typeof colour!=='string'||!/^#[\da-f]{6}$/i.test(colour)||finite(intensity,'fill.intensity')<0||intensity>60||finite(distance,'fill.distance')<1||distance>35)throw new RangeError('Invalid fill light');
  fill={offset:vector(offset,'fill.offset'),colour,intensity,distance};
 }
 const cameras=keys(camera,'camera',({eye,look,fov=46,roll=0,linear=false})=>{
  if(fov<12||fov>100)throw new RangeError('vertical FOV must be between 12 and 100 degrees');
  eye=vector(eye,'eye');look=vector(look,'look');if(Math.hypot(...eye.map((n,i)=>n-look[i]))<.01)throw new RangeError('eye and look must differ');
  return {eye,look,fov:finite(fov,'fov'),roll:finite(roll,'roll'),linear:!!linear};
 });
 const actors=actor==null?null:keys(actor,'actor',({xz,heading=0,linear=true})=>({xz:vector(xz,'xz',2),heading:finite(heading,'heading'),linear:!!linear}));
 return {camera:cameras,actor:actors,light,exposure,fps,fill,duration:Math.max(cameras.at(-1).t,actors?.at(-1).t??0)};
}
function segment(track,time){
 const i=track.findIndex(k=>k.t>=time);
 if(i<0||track.length===1)return [track.at(-1),track.at(-1),0];
 const a=track[Math.max(0,i-1)],b=track[i===0?1:i];const u=clamp((time-a.t)/(b.t-a.t),0,1);
 return [a,b,b.linear?u:u*u*(3-2*u)];
}
export function sampleShot(shot,time){
 time=finite(time,'time');const [a,b,u]=segment(shot.camera,time);
 const camera={eye:vec(a.eye,b.eye,u),look:vec(a.look,b.look,u),fov:lerp(a.fov,b.fov,u),roll:angle(a.roll,b.roll,u)};
 if(!shot.actor)return {camera,actor:null};
 const [p,q,v]=segment(shot.actor,time);const xz=vec(p.xz,q.xz,v);
 return {camera,actor:{xz,heading:angle(p.heading,q.heading,v)}};
}
