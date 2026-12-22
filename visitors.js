import * as T from 'three';
const skin=[0x8e5c44,0xc98965,0xd4a083,0x8e654d],coats=[0x395663,0x7f5944,0x6c7056,0x31453f,0x695c75];
const cap=new T.SphereGeometry(1,9,6),box=new T.BoxGeometry(1,1,1),mat=new Map();
function part(p,g,c,x,y,z,w,h,d){if(!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,roughness:.91}));const m=new T.Mesh(g,mat.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m;}
function figure(scene,i){
 const root=new T.Group();scene.add(root);const shirt=coats[i%coats.length],tone=skin[i%skin.length];
 part(root,cap,shirt,0,1.19,0,.193,.32,.12);part(root,cap,tone,0,1.62,0,.093,.119,.085);part(root,cap,0x322d28,0,1.675,-.018,.094,.067,.087);
 const ankles=[],shoulders=[];for(const s of [-1,1]){
  const l=new T.Group(),a=new T.Group();root.add(l,a);l.position.set(s*.095,.82,0);a.position.set(s*.197,1.384,0);
  part(l,cap,0x364247,0,-.32,0,.063,.325,.071);part(l,box,0x343130,0,-.693,.059,.118,.113,.222);
  part(a,cap,shirt,s*.014,-.23,.01,.057,.245,.061);part(a,cap,tone,s*.016,-.468,.025,.039,.056,.045);
  ankles.push(l);shoulders.push(a);
 }
 return {root,step(speed,time){for(let i=0;i<2;i++){const s=Math.sin(time*7.7+i*Math.PI);ankles[i].rotation.x=s*.47*speed;shoulders[i].rotation.x=-s*.33*speed;}}};
}
export function walkers(scene,routes,grid,compact){
 const usable=routes.filter(r=>r.length>=10).sort((a,b)=>b.length-a.length).slice(0,5);
 const n=Math.min(compact?3:5,usable.length+1),group=[];
 if(!usable.length)return {update(){},positions:()=>[]};
 for(let i=0;i<n;i++){
  const line=usable[(i+1)%usable.length],cum=[0];for(let j=1;j<line.length;j++)cum.push(cum.at(-1)+Math.hypot(line[j].x-line[j-1].x,line[j].z-line[j-1].z));
  group.push({line,cum,figure:figure(scene,i),offset:(i*.307+.11)*cum.at(-1),speed:1.28+(i%3)*.18});
 }
 function update(t,eye){for(const a of group){
  const total=a.cum.at(-1),cycle=(a.offset+t*a.speed)%(2*total),reverse=cycle>total,d=reverse?2*total-cycle:cycle;
  const k=Math.min(a.cum.length-2,Math.max(0,a.cum.findIndex(v=>v>d)-1));
  const p=a.line[k],q=a.line[k+1],w=Math.max(0,Math.min(1,(d-a.cum[k])/(a.cum[k+1]-a.cum[k]))),x=p.x+(q.x-p.x)*w,z=p.z+(q.z-p.z)*w;
  const root=a.figure.root;root.position.set(x,grid.terrain(x,z),z);root.visible=eye.distanceToSquared(root.position)<(compact?96:158)**2;
  const yaw=Math.atan2(q.x-p.x,q.z-p.z)+(reverse?Math.PI:0);root.rotation.y+=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))*.19;
  if(root.visible)a.figure.step(.92,t);
 }}
 return {update,positions:()=>group.map(a=>({x:a.figure.root.position.x,z:a.figure.root.position.z,visible:a.figure.root.visible}))};
}
