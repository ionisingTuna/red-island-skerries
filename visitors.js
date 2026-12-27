import * as T from 'three';
const skin=[0x8e5c44,0xc98965,0xd4a083,0x8e654d],coats=[0x395663,0x7f5944,0x6c7056,0x31453f,0x695c75],accents=[0xb5563c,0xd0a94e,0x7d9b76,0x9c5b78,0x4e7d8a];
const cap=new T.SphereGeometry(1,9,6),box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,8),mat=new Map();
function part(p,g,c,x,y,z,w,h,d){if(!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,roughness:.91}));const m=new T.Mesh(g,mat.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m;}
// A walker travels the route, pauses at each end to look around, then returns.
// Pure and exported so the pause, reversal and stride timing stay testable.
export function visitorCycle(total,speed,pause,time,offset=0){
 const travel=total/Math.max(speed,.01),cycle=2*travel+2*pause;
 let t=((time+offset)%cycle+cycle)%cycle;
 if(t<travel)return {distance:t*speed,reverse:false,paused:false,amount:Math.min(1,t/.6,(travel-t)/.6+.25)};
 t-=travel;
 if(t<pause)return {distance:total,reverse:false,paused:true,amount:Math.max(0,1-t/.55),look:Math.sin(t*.9)*.55};
 t-=pause;
 if(t<travel)return {distance:total-t*speed,reverse:true,paused:false,amount:Math.min(1,t/.6,(travel-t)/.6+.25)};
 t-=travel;
 return {distance:0,reverse:true,paused:true,amount:Math.max(0,1-t/.55),look:Math.sin(t*.9+2)*.55};
}
function dog(root,i){
 const g=new T.Group();g.position.set(.58,0,-.18);root.add(g);
 const fur=[0x6b4a33,0x2f2c2a,0xb08a5e][i%3],pale=0xd8cbb8;
 part(g,cap,fur,0,.34,0,.13,.15,.30);part(g,cap,fur,0,.47,.34,.105,.105,.13);
 part(g,cap,pale,0,.42,.47,.055,.05,.09);part(g,cap,0x1d1a18,0,.45,.56,.028,.025,.03);
 for(const s of [-1,1])part(g,cap,fur,s*.075,.60,.30,.035,.085,.045);
 part(g,cap,accents[i%accents.length],0,.43,.27,.105,.035,.105);
 const legs=[];
 for(const [x,z] of [[-.08,.20],[.08,.20],[-.08,-.20],[.08,-.20]]){
  const leg=new T.Group();leg.position.set(x,.30,z);g.add(leg);
  part(leg,cap,fur,0,-.14,0,.035,.15,.04);part(leg,box,0x2b2724,0,-.285,.025,.055,.035,.10);legs.push(leg);
 }
 const tail=new T.Group();tail.position.set(0,.43,-.29);g.add(tail);
 part(tail,cap,fur,0,.07,-.10,.032,.045,.15);
 const lead=part(root,cyl,0x3a3430,.40,.82,.02,.012,.78,.012);lead.rotation.z=.52;lead.rotation.x=.18;
 return {group:g,legs,tail,step(phase,amount,time){
  legs.forEach((leg,j)=>{leg.rotation.x=Math.sin(phase+(j%2?Math.PI:0)+(j>1?.35:0))*.62*amount;});
  tail.rotation.y=Math.sin(time*7+i)*.55;g.position.y=Math.abs(Math.sin(phase))*.025*amount;
 }};
}
function figure(scene,i){
 const root=new T.Group();scene.add(root);const shirt=coats[i%coats.length],tone=skin[i%skin.length],accent=accents[i%accents.length],hairTone=[0x2f2723,0x4a3527,0x6b4a33,0x8a7256,0x3b3330][i%5];
 root.scale.setScalar(.94+(i%4)*.035);
 part(root,cap,shirt,0,1.19,0,.193,.32,.12);
 // The head is its own joint so a walker can turn to look at whoever is near.
 const head=new T.Group();head.position.set(0,1.545,0);root.add(head);
 part(head,cap,tone,0,.075,0,.093,.119,.085);
 part(head,cap,tone,0,.056,.084,.026,.038,.030);
 for(const s of [-1,1]){
  part(head,cap,0x241f1d,s*.037,.094,.070,.020,.021,.014);
  part(head,cap,tone,s*.093,.072,0,.019,.032,.019);
 }
 part(head,box,0x7a4a44,0,.008,.077,.036,.009,.010);
 part(head,cap,hairTone,0,.137,-.020,.095,.070,.089);
 if(i%3===0){part(head,cyl,accent,0,.196,-.004,.150,.026,.150);part(head,cap,accent,0,.240,-.014,.100,.072,.100);}
 else if(i%3===1){part(head,cap,hairTone,0,.150,-.072,.088,.085,.088);part(head,cap,hairTone,0,.178,-.106,.056,.052,.056);}
 else part(head,cap,hairTone,0,.108,.040,.098,.052,.086);
 if(i%5===0){for(const s of [-1,1])part(head,box,0x2b2a28,s*.037,.092,.079,.052,.036,.010);part(head,box,0x2b2a28,0,.092,.081,.020,.008,.008);}
 if(i%2===0)part(root,cap,accent,0,1.47,.015,.115,.055,.115);
 else part(root,box,new T.Color(accent).multiplyScalar(.5).getHex(),0,1.14,-.15,.19,.24,.09);
 const hips=[],knees=[],shoulders=[],elbows=[];
 for(const s of [-1,1]){
  const hip=new T.Group();hip.position.set(s*.095,.82,0);root.add(hip);
  part(hip,cap,0x364247,0,-.16,0,.063,.325,.071);
  const knee=new T.Group();knee.position.set(0,-.33,0);hip.add(knee);
  part(knee,cap,0x364247,0,-.17,0,.058,.310,.066);
  part(knee,box,0x343130,0,-.36,.059,.118,.113,.222);
  const a=new T.Group();a.position.set(s*.197,1.384,0);root.add(a);
  part(a,cap,shirt,s*.014,-.115,.01,.057,.245,.061);
  const e=new T.Group();e.position.set(0,-.23,0);a.add(e);
  part(e,cap,shirt,0,-.12,.005,.052,.205,.056);
  part(e,cap,tone,0,-.255,.020,.039,.056,.045);
  hips.push(hip);knees.push(knee);shoulders.push(a);elbows.push(e);
 }
 const companion=i%2===0?dog(root,i):null;
 return {root,head,companion,greet:0,step(phase,amount,time,look=0,dt=1/60){
  const sw=Math.sin(phase);
  for(let j=0;j<2;j++){
   const s=j?-1:1;
   hips[j].rotation.x=s*sw*.47*amount;
   knees[j].rotation.x=Math.max(0,-s*Math.sin(phase-.55))*.95*amount;
   shoulders[j].rotation.x=-s*sw*.33*amount;
   elbows[j].rotation.x=.16+.10*amount+Math.max(0,-s*sw)*.55*amount;
   shoulders[j].rotation.z=-s*(.06+.05*Math.sin(time*1.1+i*1.7))*(1-amount*.5);
  }
  // One arm comes up to wave when somebody walks up close.
  const wave=Math.max(0,Math.min(1,this.greet));
  if(wave>0){
   shoulders[1].rotation.z=2.15*wave;shoulders[1].rotation.x=-.16*wave;
   elbows[1].rotation.x=.12*wave;elbows[1].rotation.z=.42*Math.sin(time*7)*wave;
  }
  const wantY=Math.max(-.85,Math.min(.85,look)),wantX=amount>.3?.05:(wave>0?-.06:0);
  const turn=1-Math.exp(-8*dt);
  head.rotation.y+=(wantY-head.rotation.y)*turn;
  head.rotation.x+=(wantX-head.rotation.x)*turn;
  companion?.step(phase*1.7,amount,time);
 }};
}
export function walkers(scene,routes,grid,compact){
 const usable=routes.filter(r=>r.length>=10).sort((a,b)=>b.length-a.length).slice(0,5);
 const n=Math.min(compact?3:5,usable.length+1),group=[];
 if(!usable.length)return {update(){},positions:()=>[]};
 for(let i=0;i<n;i++){
  const line=usable[(i+1)%usable.length],cum=[0];for(let j=1;j<line.length;j++)cum.push(cum.at(-1)+Math.hypot(line[j].x-line[j-1].x,line[j].z-line[j-1].z));
  group.push({line,cum,figure:figure(scene,i),offset:(i*.307+.11)*cum.at(-1),speed:1.28+(i%3)*.18,pause:4+(i%3)*1.5,state:{paused:false}});
 }
 function update(t,eye,retain=false){for(const a of group){
  const total=a.cum.at(-1),state=visitorCycle(total,a.speed,a.pause,t,a.offset/a.speed);a.state=state;
  const d=Math.max(0,Math.min(total,state.distance));
  const k=Math.min(a.cum.length-2,Math.max(0,a.cum.findIndex(v=>v>d)-1));
  const p=a.line[k],q=a.line[k+1],w=Math.max(0,Math.min(1,(d-a.cum[k])/(a.cum[k+1]-a.cum[k]))),x=p.x+(q.x-p.x)*w,z=p.z+(q.z-p.z)*w;
  const root=a.figure.root,amount=Math.max(0,Math.min(1,state.amount));
  root.position.set(x,grid.terrain(x,z)+Math.abs(Math.sin(d*4.36))*.028*amount,z);
  root.visible=retain||eye.distanceToSquared(root.position)<(compact?96:158)**2;
  const yaw=Math.atan2(q.x-p.x,q.z-p.z)+(state.reverse?Math.PI:0)+(state.look||0);
  root.rotation.y+=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))*(state.paused?.045:.19);
  root.rotation.x=amount*.035;
  // Notice whoever is close: turn the head towards them, and if they are
  // standing right there and the walker is paused, raise a hand.
  const dx=eye.x-x,dz=eye.z-z,away=Math.hypot(dx,dz);
  let look=0,near=false;
  if(away<16&&away>.001){
   const local=Math.atan2(dx,dz)-root.rotation.y;
   const wrapped=Math.atan2(Math.sin(local),Math.cos(local));
   if(Math.abs(wrapped)<2.7)look=wrapped;
   // The eye sits a few metres behind the player, so these are generous.
   near=state.paused&&(away<4.8||(away<6.6&&Math.abs(wrapped)<1.2));
  }
  const dt=Math.min(.1,Math.max(0,t-(a.lastT??t)));a.lastT=t;
  a.figure.greet+=((near?1:0)-a.figure.greet)*Math.min(1,dt*3.2);
  if(root.visible)a.figure.step(d*4.36,amount,t,look,dt);
 }}
 return {update,positions:()=>group.map(a=>({x:a.figure.root.position.x,z:a.figure.root.position.z,visible:a.figure.root.visible,paused:a.state.paused,dog:Boolean(a.figure.companion),greet:+a.figure.greet.toFixed(2),head:+a.figure.head.rotation.y.toFixed(2)}))};
}
