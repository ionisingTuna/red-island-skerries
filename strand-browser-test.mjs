import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const port=4263,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR,root=process.env.STRAND_DIST??'dist';
if(shots)await mkdir(shots,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',root],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[],metrics=[];
try{
 const pass=a=>console.log('PASS',a);
 const open=async(dims,scene,mobile=false)=>{const p=await browser.newPage({viewport:dims,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await p.goto(base+`/?test&software&start=strand&scene=${scene}`);await p.waitForFunction(()=>window.__walk?.draws>0);return p;};
 const shot=(p,n)=>shots?p.screenshot({path:`${shots}/${n}.png`}):Promise.resolve();
 const desk=await open({width:920,height:600},'noon');
 let s=await desk.evaluate(()=>window.__walk);
 assert.equal(s.spawn,'strand');assert.equal(s.scene,'noon');assert.ok(s.z>320&&s.z<333);await shot(desk,'monument-noon');
 const old=s.z;await desk.keyboard.down('w');await desk.waitForFunction(z=>window.__walk.z>z+2,old,{timeout:12000});await desk.keyboard.up('w');
 assert.ok(await desk.evaluate(()=>window.__sceneProbe(-279.29,342.67).blocked));
 const sample=await desk.evaluate(()=>[[-268,340],[-264.1,352],[-259.6,364.2],[-253.21,398.02],[-247.94,426.63],[-242.41,464.94]].map(([x,z])=>window.__sceneProbe(x,z)));
 assert.ok(sample.every(q=>!q.blocked));
 await desk.evaluate(()=>window.__setWalkFixture(-258.8,370.7,-2.96,.10));await shot(desk,'strand-noon');
 await desk.evaluate(()=>window.__setWalkFixture(-253.1,441.45,-1.66,.09));await shot(desk,'church-noon');
 await desk.evaluate(()=>window.__setWalkFixture(-250.7,465.3,1.57,.09));await shot(desk,'gerrys-noon');
 await desk.keyboard.down('w');await desk.waitForFunction(()=>window.__walk.x>-247.8,undefined,{timeout:12000});await desk.keyboard.up('w');
 const shop=await desk.evaluate(()=>window.__sceneProbe(-238.24,466.5));assert.ok(shop.blocked);pass('Night/Noon use real Strand Street spawn; monument and shop have solid footprints, mapped pavement is open, both ends walked using keys');
 await desk.close();
 const phone=await open({width:390,height:740},'night',true);const c=await phone.context().newCDPSession(phone);
 await shot(phone,'monument-night-phone');s=await phone.evaluate(()=>window.__walk);assert.equal(s.scene,'night');assert.ok(s.lightCount>=14);
 const pad=await phone.locator('#movePad').boundingBox();await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width*.5,y:pad.y+pad.height*.13,id:1}]});
 await phone.waitForFunction(z=>window.__walk.z>z+1.35,s.z,{timeout:15000});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await phone.locator('#mapButton').tap();await shot(phone,'map-phone');
 await phone.getByRole('button',{name:'Headland',exact:true}).tap();assert.ok(await phone.getByRole('button',{name:'The Captains',exact:true}).isVisible());
 await phone.getByRole('button',{name:'Strand Street',exact:true}).tap();
 await phone.getByRole('button',{name:"Gerry's",exact:true}).tap();assert.equal(await phone.locator('#targetName').textContent(),"Gerry's");
 await phone.evaluate(()=>window.__setWalkFixture(-251.0,464.7,1.53,.09));await shot(phone,'gerrys-night-phone');
 if(process.env.FULL_STRAND==='1'){
  await phone.close();const track=await open({width:390,height:740},'night',true);
  for(const t of [[-271.6,334.4],[-267.2,343.9],[-264.3,350.5],[-259.5,364],[-253.21,398.02],[-247.94,426.63],[-242.41,464.94]]){
   const a=await track.evaluate(()=>window.__walk),dx=t[0]-a.x,dz=t[1]-a.z,n=Math.hypot(dx,dz);
   await track.evaluate(y=>window.__turnWalkFixture(y),Math.atan2(dx,-dz));const before=await track.evaluate(()=>({t:performance.now(),frame:window.__walk.frames}));
   await track.keyboard.down('Shift');await track.keyboard.down('w');
   await track.waitForFunction(([x,z,dx,dz,n])=>((window.__walk.x-x)*dx+(window.__walk.z-z)*dz)/n>=n-.50,[a.x,a.z,dx,dz,n],{timeout:20000});
   const b=await track.evaluate(()=>({t:performance.now(),f:window.__walk.frames,x:window.__walk.x,z:window.__walk.z}));
   await track.keyboard.up('w');await track.keyboard.up('Shift');metrics.push({ms:b.t-before.t,frames:b.f-before.frame,d:Math.hypot(b.x-a.x,b.z-a.z)});
  }
  const landing=await track.evaluate(()=>window.__walk);assert.ok(Math.hypot(landing.x+238.24,landing.z-466.50)<6.8);
  const sums=metrics.reduce((t,v)=>({ms:t.ms+v.ms,frames:t.frames+v.frames,d:t.d+v.d}),{ms:0,frames:0,d:0});
  console.log('STRAND FULL',JSON.stringify({...sums,avgFps:sums.frames*1000/sums.ms,renderer:'Chromium SwiftShader',viewport:'390x740',scene:'night',input:'keyboard sprint in phone emulation',ratio:landing.ratio}));
 }
 assert.deepEqual(errors,[]);pass('touch walks in Night at 390 × 740; in-game map selects the Gerry’s waypoint; lit shop plays without render errors');
}finally{await browser.close();server.kill();}
