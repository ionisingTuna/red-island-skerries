import {wardrobeHex} from './hiker-wardrobe.js';
import * as T from 'three';
import {angleDifference} from './geography.js';
const mat=(color,roughness=.88)=>new T.MeshStandardMaterial({color,roughness});
const materials={coat:mat(0x985638),warm:mat(0xb66d4a),darkCoat:mat(0x694535),trim:mat(0xa47957),pack:mat(0x354744),straps:mat(0x253632),strapEdge:mat(0x536760),pants:mat(0x4f5353),pantsDark:mat(0x404545),boots:mat(0x47392e),sole:mat(0x292c2a),skin:mat(0xb88363),hair:mat(0x2f2723),cap:mat(0x343c38),capBand:mat(0x47524d),metal:mat(0xb0a38a,.47)};
const ball=new T.SphereGeometry(1,16,10),box=new T.BoxGeometry(1,1,1);
function m(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){const v=new T.Mesh(geo,material);v.position.set(x,y,z);v.scale.set(sx,sy,sz);v.castShadow=true; v.receiveShadow=true;parent.add(v);return v;}
const sph=(p,ma,x,y,z,a,b,c)=>m(p,ball,ma,x,y,z,a,b,c);
const cube=(p,ma,x,y,z,a,b,c)=>m(p,box,ma,x,y,z,a,b,c);
function joint(p,x,y,z){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
function seam(parent,ma,points,r=.003){const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));return m(parent,new T.TubeGeometry(path,12,r,5,false),ma,0,0,0);}
function shell(parent,ma,x,y,z,pts,sx=1,sz=1){return m(parent,new T.LatheGeometry(pts.map(v=>new T.Vector2(...v)),26),ma,x,y,z,sx,1,sz);}
export function hiker(scene,wetness={value:0}){
 const root=new T.Group(),main=joint(root,0,0,0),M={...materials};scene.add(root);
 for(const name of ['coat','warm','darkCoat','pack','strapEdge'])M[name]=M[name].clone();
 let lastWet=-1;const shoulderColour=M.warm.color.clone();
 function setWardrobe({coat,pack}){
  const a=wardrobeHex('coat',coat),b=wardrobeHex('pack',pack);
  for(const name of ['coat','warm','darkCoat']){const colour=M[name].color;colour.copy(materials[name].color);if(a!==null)colour.setHex(a).multiplyScalar(name==='warm'?1.08:name==='darkCoat'?.66:.87);}
  shoulderColour.copy(M.warm.color);lastWet=-1;
  for(const name of ['pack','strapEdge']){const colour=M[name].color;colour.copy(materials[name].color);if(b!==null)colour.setHex(b).multiplyScalar(name==='strapEdge'?1.14:.78);}
 }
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
 const packSocket=joint(pack,.015,-.045,-.202);packSocket.rotation.set(Math.PI/2,0,-.14,'YXZ');
 let phase=0, lastHalf=0, blend=0;
 // Two-link foot targets give the stance phase a firm heel-to-toe contact.
 const upper=.365, lower=.35, neutralHip=.94, saturate=T.MathUtils.clamp;
 return {root,packSocket,setWardrobe,update(dt,speed,yaw,{mode,phase:movePhase=0}={}){
  if(lastWet!==wetness.value){lastWet=wetness.value;M.warm.color.copy(shoulderColour).multiplyScalar(1.-lastWet*.32);}
  root.rotation.y += angleDifference(root.rotation.y,yaw)*(1-Math.exp(-13*dt));
  blend=T.MathUtils.damp(blend,saturate(speed/.92,0,1),13,dt);
  const sprint=saturate((speed-3.45)/2.9,0,1), cadence=1.12+speed*.34;
  if(blend>.10)phase+=dt*cadence*.5;
  const t=phase*Math.PI*2, reach=(.23+Math.min(speed,3.4)*.041+sprint*.175)*blend;
  const bob=(.023+sprint*.048)*blend, stance=.63-sprint*.20;
  main.position.y=-.037*blend+Math.sin(t*2-.4)*bob;
  main.position.x=Math.sin(t)*blend*.018;
  main.rotation.x=sprint*.17+.043*blend;main.rotation.z=Math.cos(t)*blend*.022;
  head.rotation.x=-sprint*.12;head.rotation.z=-main.rotation.z*.80;
  pack.rotation.x=Math.sin(t*2-.65)*blend*(.025+sprint*.042);pack.rotation.z=-main.rotation.z*.76;
  for(let j=0;j<2;j++){
   const a=axes[j],p=(phase+j*.5)%1, planted=p<stance, q=planted?p/stance:(p-stance)/(1-stance);
   const stride=planted?1-2*q:-Math.cos(q*Math.PI), lift=planted?0:Math.pow(Math.sin(q*Math.PI),1.18)*(.15+sprint*.17)*blend;
   const z=stride*reach, down=neutralHip-.208+main.position.y-lift, len=saturate(Math.hypot(z,down),.10,upper+lower-.001);
   const bend=Math.acos(saturate((len*len-upper*upper-lower*lower)/(2*upper*lower),-1,1));
   const hip=Math.atan2(z,down)+Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
   const strike=planted?.13*Math.max(0,1-q*6)-.22*Math.pow(q,4):-.24*Math.sin(q*Math.PI);
   a.hip.rotation.x=-hip*blend;a.knee.rotation.x=bend*blend;
   a.boot.rotation.x=-(a.hip.rotation.x+a.knee.rotation.x)+(strike-main.rotation.x)*blend;
   const arm=Math.cos(t+j*Math.PI);
   a.shoulder.rotation.x=arm*(.38+sprint*.52)*blend;
   a.elbow.rotation.x=-.08-(.20+sprint*.77+Math.max(0,-arm)*.20)*blend;
  }
  if(mode==='roof-grab'){
   const rise=saturate(movePhase/.25,0,1)*(1-saturate((movePhase-.66)/.27,0,1));
   const tuck=Math.sin(Math.PI*saturate((movePhase-.32)/.68,0,1));
   main.rotation.x=.23*tuck;
   for(const [i,a] of axes.entries()){a.shoulder.rotation.x=-2.32*rise;a.elbow.rotation.x=.38*rise;a.hip.rotation.x=-(.70+i*.16)*tuck;a.knee.rotation.x=.86*tuck;}
   return false;
  }
  if(mode==='jump'||mode==='roof-drop'){
   // Airborne: the lead knee drives up, the trailing leg folds behind, the arms
   // lift with the arc and reach for the landing in the last quarter.
   const p=saturate(movePhase??0,0,1), arc=Math.sin(Math.PI*Math.min(1,p*1.06));
   const reach=saturate((p-.72)/.28,0,1), air=(mode==='roof-drop'?.94:.84)*arc*(1-reach*.72);
   main.rotation.x=.19*air;main.rotation.z=Math.cos(t*2)*.045*(1-reach);
   head.rotation.x=-.10-.13*air;
   for(const [i,a] of axes.entries()){
    const lead=i===0;
    const hip=(lead?-.82:.44)*air+(lead?-.20:.16)*reach, knee=(lead?1.26:1.02)*air+.22*reach;
    a.hip.rotation.x=hip;a.knee.rotation.x=knee;a.boot.rotation.x=-(hip+knee)*.62-main.rotation.x*.35;
    a.shoulder.rotation.x=(lead?-.92:-.44)*air-(lead?.10:.18)*reach;
    a.elbow.rotation.x=-(.30+.72*air)-(lead?.14:.02)*reach;
   }
   return false;
  }
  const half=Math.floor(phase*2+.001), contact=half!==lastHalf&&speed>.55;lastHalf=half;
  return contact;
 }};
}
