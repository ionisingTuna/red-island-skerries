import * as T from 'three';
import {angleDifference} from './geography.js';
const mat=(color,roughness=.88)=>new T.MeshStandardMaterial({color,roughness});
const materials={coat:mat(0x985638),warm:mat(0xb66d4a),darkCoat:mat(0x694535),trim:mat(0xa47957),pack:mat(0x354744),straps:mat(0x253632),strapEdge:mat(0x536760),pants:mat(0x4f5353),pantsDark:mat(0x404545),boots:mat(0x47392e),sole:mat(0x292c2a),skin:mat(0xb88363),hair:mat(0x2f2723),cap:mat(0x343c38),capBand:mat(0x47524d),metal:mat(0xb0a38a,.47)};
const ball=new T.SphereGeometry(1,22,14),box=new T.BoxGeometry(1,1,1);
function m(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){const v=new T.Mesh(geo,material);v.position.set(x,y,z);v.scale.set(sx,sy,sz);v.castShadow=true; v.receiveShadow=true;parent.add(v);return v;}
const sph=(p,ma,x,y,z,a,b,c)=>m(p,ball,ma,x,y,z,a,b,c);
const cube=(p,ma,x,y,z,a,b,c)=>m(p,box,ma,x,y,z,a,b,c);
function joint(p,x,y,z){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
function seam(parent,ma,points,r=.003){const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));return m(parent,new T.TubeGeometry(path,12,r,5,false),ma,0,0,0);}
function shell(parent,ma,x,y,z,pts,sx=1,sz=1){return m(parent,new T.LatheGeometry(pts.map(v=>new T.Vector2(...v)),26),ma,x,y,z,sx,1,sz);}
export function hiker(scene){
 const root=new T.Group(),main=joint(root,0,0,0),M=materials;scene.add(root);
 shell(main,M.coat,0,1.0,0,[[0,0],[.153,.00],[.182,.055],[.174,.140],[.192,.246],[.213,.342],[.219,.426],[.201,.474],[.114,.500],[0,.500]],1,.67);
 const hem=sph(main,M.darkCoat,0,1.045,-.005,.181,.036,.122);hem.scale.y=.034;
 sph(main,M.warm,0,1.415,-.075,.157,.120,.104);
 sph(main,M.darkCoat,0,1.445,-.098,.116,.063,.079);
 seam(main,M.trim,[[-.115,1.427,-.147],[-.083,1.385,-.178],[0,1.368,-.186],[.088,1.391,-.172],[.114,1.434,-.142]],.004);
 seam(main,M.darkCoat,[[0,1.052,.119],[0,1.177,.120],[0,1.34,.142],[0,1.45,.125]],.0047);
 sph(main,M.pants,0,.945,.004,.163,.135,.109);
 sph(main,M.skin,0,1.505,.011,.067,.068,.063);
 const head=joint(main,0,1.639,.012);
 sph(head,M.skin,0,-.008,.013,.102,.128,.096);sph(head,M.hair,0,.034,-.039,.103,.098,.068);
 for(const s of [-1,1])sph(head,M.skin,s*.091,-.009,.008,.019,.033,.018);
 sph(head,M.skin,0,-.026,.105,.02,.024,.022);
 shell(head,M.cap,0,.027,0,[[.106,0],[.109,.03],[.107,.063],[.089,.103],[.051,.126],[0,.132]],1,1.01);
 shell(head,M.capBand,0,.02,0,[[.108,0],[.112,.004],[.111,.034],[.107,.039]],1,1.02);
 for(let i=0;i<26;i++){const a=i/26*Math.PI*2;const r=(y)=>y===.084?.100:y===.103?.088:.112;seam(head,M.capBand,[.027,.053,.084,.103].map(y=>[Math.sin(a)*r(y),y,Math.cos(a)*r(y)]),.0017);}
 const pack=joint(main,0,1.231,-.168);
 sph(pack,M.pack,0,.002,-.056,.152,.187,.079);sph(pack,M.straps,0,-.133,-.052,.147,.046,.083);
 sph(pack,M.strapEdge,0,-.017,-.105,.113,.097,.037);sph(pack,M.pack,0,-.026,-.107,.11,.085,.04);
 const rail=[[-.106,-.06,-.132],[-.112,.029,-.13],[-.08,.073,-.127],[0,.079,-.134],[.081,.072,-.127],[.112,.023,-.13],[.106,-.06,-.129]];
 seam(pack,M.strapEdge,rail,.0034);cube(pack,M.metal,.098,.032,-.142,.011,.015,.003);
 seam(pack,M.straps,[[-.056,.16,-.011],[-.05,.205,-.015],[.045,.205,-.015],[.054,.162,-.011]],.009);
 for(const s of [-1,1]){
  seam(main,M.straps,[[s*.12,1.415,-.123],[s*.146,1.477,-.009],[s*.14,1.423,.106],[s*.144,1.305,.112],[s*.162,1.155,.008],[s*.145,1.113,-.155]],.025);
  cube(main,M.strapEdge,s*.145,1.283,.128,.055,.035,.014);
 }
 const bottle=sph(pack,mat(0x6d7b75,.45),.138,-.065,-.038,.034,.077,.033);bottle.rotation.z=.26;sph(pack,M.sole,.131,.009,-.038,.026,.022,.025);
 const axes=[];
 for(const s of [-1,1]){
  const hip=joint(main,s*.085,.94,.012);
  sph(hip,M.pants,0,-.166,0,.084,.227,.093);sph(hip,M.pantsDark,s*.028,-.087,-.053,.059,.105,.04);
  seam(hip,M.pantsDark,[[s*.070,-.04,-.024],[s*.083,-.16,-.023],[s*.064,-.32,-.022]],.004);
  const knee=joint(hip,0,-.365,0);sph(knee,M.pants,0,-.16,.007,.066,.196,.068);
  const boot=joint(knee,0,-.350,.009);sph(boot,M.boots,0,-.067,.04,.072,.103,.108);sph(boot,M.boots,0,-.111,.109,.071,.054,.084);
  sph(boot,M.sole,0,-.153,.064,.077,.027,.139);sph(boot,M.boots,0,-.025,-.014,.063,.051,.063);
  const shoulder=joint(main,s*.200,1.407,.002);shoulder.rotation.z=s*.11;
  sph(shoulder,M.coat,s*.028,-.109,0,.076,.173,.086);sph(shoulder,M.warm,s*.022,-.022,.002,.076,.079,.076);
  const elbow=joint(shoulder,s*.033,-.255,0);sph(elbow,M.coat,0,-.101,.009,.057,.129,.065);
  sph(elbow,M.darkCoat,0,-.207,.011,.047,.032,.054);sph(elbow,M.skin,s*.004,-.241,.015,.042,.058,.038);
  axes.push({hip,knee,boot,shoulder,elbow});
 }
 let step=0;
 return {root,update(dt,speed,yaw){
  root.rotation.y += angleDifference(root.rotation.y,yaw)*(1-Math.exp(-13*dt));
  const walking=Math.min(speed/1.35,1),run=Math.max(0,(speed-2.2)/2.1);
  step+=dt*(walkPower(speed));
  const bob=walking*(.018+run*.028);main.position.y=Math.cos(step*2)*bob;main.rotation.x=-run*.16;main.rotation.z=Math.sin(step)*walking*.025;head.rotation.z=-main.rotation.z*.8;head.rotation.x=run*.07;
  for(let j=0;j<2;j++){
   const a=axes[j],phase=step+j*Math.PI,s=Math.sin(phase);
   a.hip.rotation.x=s*(.52+run*.24)*walking;a.knee.rotation.x=-Math.max(0,-Math.sin(phase-.14))*(.73+run*.40)*walking;a.boot.rotation.x=-a.hip.rotation.x*.33-a.knee.rotation.x*.35;
   a.shoulder.rotation.x=-s*walking*(.35+run*.24);a.elbow.rotation.x=-.04+walking*(.23+run*.38+Math.max(0,s)*.16);
  }
 }};
}
function walkPower(speed){return speed<.018 ? 0 : 4.0+speed*1.1;}
