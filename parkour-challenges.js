// These starts sit on mapped land alongside existing game obstacles. The same
// movement planners used by free roam validate each marker when a course starts.
export const PARKOUR_BEST_KEY='red-island-parkour-best-v1';
export const parkourCourses=Object.freeze([
 Object.freeze({id:'harbour',title:'Harbour rail',description:'Face the railing and jump across it.',start:Object.freeze({x:-182.6563512550138,z:-193.94655248259053,yaw:1.7015468485777894,id:'harbour'})}),
 Object.freeze({id:'roof',title:'Low roof round trip',description:'Grab the shed roof, then jump back to the ground on the marked side.',start:Object.freeze({x:-43.63790566478889,z:-113.8353808439932,yaw:-.12409181357204997,id:'roof'})}),
]);

const checkpoint=(move,plan,text,radius,roof=null)=>({move,x:plan.x,y:plan.y,z:plan.z,text,radius,roof});
export function planParkourCourse(id,{dry,rail,roof,depart}){
 const course=parkourCourses.find(c=>c.id===id);
 if(!course||!dry(course.start.x,course.start.z))return null;
 const {x,z,yaw}=course.start;
 if(id==='harbour'){
  const p=rail(x,z,yaw);
  if(p?.kind!=='rail'||!dry(p.x,p.z))return null;
  return {...course,steps:[checkpoint('rail',p,'Jump the rail and land in the ring.',.65)]};
 }
 const climb=roof(x,z,yaw),top=climb?.roofTarget;
 if(climb?.kind!=='roof-grab'||!top)return null;
 const out=depart(top,climb.x,climb.z,yaw+Math.PI);
 if(out?.kind!=='roof-drop'||!dry(out.x,out.z))return null;
 return {...course,steps:[checkpoint('roof-grab',climb,'Face the shed and jump to grab the roof.',.75,top.id),checkpoint('roof-drop',out,'Turn back toward the ground ring, then move and jump.',1.35)]};
}

export function createParkourChallenge(){
 let course=null,index=0,ms=0,done=false;
 return {
  get course(){return course;},get index(){return index;},get ms(){return ms;},get done(){return done;},
  get current(){return !done&&course?.steps[index]||null;},
  start(next){course=next;index=0;ms=0;done=false;},
  stop(){course=null;index=0;ms=0;done=false;},
  advance(elapsed){if(course&&!done&&Number.isFinite(elapsed)&&elapsed>0)ms+=elapsed;},
  land({move,x,y,z,roof=null}){
   const target=this.current;
   if(!target||move!==target.move||roof!==target.roof||![x,y,z].every(Number.isFinite))return false;
   if(Math.hypot(x-target.x,z-target.z)>target.radius||Math.abs(y-target.y)>.55)return false;
   done=++index===course.steps.length;return true;
  },
 };
}
