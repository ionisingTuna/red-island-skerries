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
 const root=new T.Group();scene.add(root);const shirt=coats[i%coats.length],tone=skin[i%skin.length],accent=accents[i%accents.length];
 root.scale.setScalar(.94+(i%4)*.035);
 part(root,cap,shirt,0,1.19,0,.193,.32,.12);part(root,cap,tone,0,1.62,0,.093,.119,.085);part(root,cap,0x322d28,0,1.675,-.018,.094,.067,.087);
 if(i%3===0){part(root,cyl,accent,0,1.735,0,.145,.025,.145);part(root,cap,accent,0,1.78,-.01,.095,.07,.095);}
 else if(i%3===1)part(root,cap,accent,0,1.71,-.03,.105,.085,.105);
 if(i%2===0)part(root,cap,accent,0,1.47,.015,.115,.055,.115);
 else part(root,box,accent,0,1.20,-.17,.24,.34,.11);
 const ankles=[],shoulders=[];for(const s of [-1,1]){
  const l=new T.Group(),a=new T.Group();root.add(l,a);l.position.set(s*.095,.82,0);a.position.set(s*.197,1.384,0);
  part(l,cap,0x364247,0,-.32,0,.063,.325,.071);part(l,box,0x343130,0,-.693,.059,.118,.113,.222);
  part(a,cap,shirt,s*.014,-.23,.01,.057,.245,.061);part(a,cap,tone,s*.016,-.468,.025,.039,.056,.045);
  ankles.push(l);shoulders.push(a);
 }
 const companion=i%2===0?dog(root,i):null;
 return {root,companion,step(phase,amount,time){
  for(let j=0;j<2;j++){const s=Math.sin(phase+j*Math.PI);ankles[j].rotation.x=s*.47*amount;shoulders[j].rotation.x=-s*.33*amount;}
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
  if(root.visible)a.figure.step(d*4.36,amount,t);
 }}
 return {update,positions:()=>group.map(a=>({x:a.figure.root.position.x,z:a.figure.root.position.z,visible:a.figure.root.visible,paused:a.state.paused,dog:Boolean(a.figure.companion)}))};
}
