import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {manowarOffset as at} from './manowar-layout.js';
const shots=process.env.SHOT_DIR,dir=process.argv[2]??'dist',baseline=process.env.BASELINE==='1',top=baseline?10.25:13.25;
if(shots)await mkdir(shots,{recursive:true});
const srv=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:0}});
const base=`http://127.0.0.1:${srv.httpServer.address().port}/?test&software&start=manowar`;
let b;const err=[],state=p=>p.evaluate(()=>window.__walk),wait=(p,f,a)=>p.waitForFunction(f,a,{timeout:14000});
const fixture=(p,x,z,yaw,pitch=.12)=>p.evaluate(f=>window.__setWalkFixture(...f),[at.x+x,at.z+z,yaw,pitch]);
const shot=(p,name)=>shots?p.screenshot({path:`${shots}/${name}.png`}):Promise.resolve();
async function open(phone,scene){
 const p=await b.newPage({viewport:phone?{width:390,height:740}:{width:1050,height:668},isMobile:phone,hasTouch:phone,deviceScaleFactor:1});
 p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))err.push(m.text());});
 await p.goto(base+(scene?'&scene='+scene:''));await wait(p,()=>window.__walk?.draws>0);return p;
}
try{
 b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 if(shots&&!baseline){
  const p=await open(false,'noon');
  for(const [name,x,z,yaw,pitch] of [['frontage-noon',18.1,3.9,-1.58,.06],['porch-detail',13.1,-9.3,-1.44,-.035],['slate-rooflights',19.2,10.7,-1.66,.045]]){
   await fixture(p,x,z,yaw,pitch);await p.waitForTimeout(290);await shot(p,name);
  }
  const probe=await p.evaluate(([x,z])=>[[10,0],[11.5,-3.8],[14,-5]].map(([a,b])=>window.__sceneProbe(x+a,z+b)),[at.x,at.z]);
  assert.deepEqual(probe.map(q=>q.blocked),[true,false,false]);assert.equal(probe[1].boardGround,'concrete');assert.equal(probe[2].boardGround,'asphalt');
  await p.close();
 }
 const p=await open(true,null);assert.equal((await state(p)).scene,'night');
 await fixture(p,18.4,4,-1.62,.08);await p.waitForTimeout(260);await shot(p,'frontage-night-phone');
 const c=await p.context().newCDPSession(p),pad=await p.locator('#movePad').boundingBox(),x=pad.x+pad.width*.50;
 const points=y=>[{id:1,x,y:pad.y+pad.height*y}];
 const touch=(type,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:y===undefined?[]:points(y)});
 await fixture(p,12.81,-30.14,Math.atan2(-13.51,60.67));await p.locator('#skateButton').tap();await wait(p,()=>window.__walk.skating&&window.__walk.boardGround==='asphalt');
 const start=await p.evaluate(()=>({t:performance.now(),f:window.__walk.frames,x:window.__walk.x,z:window.__walk.z,sim:window.__walk.simulationSeconds}));
 await touch('touchStart',.14);await wait(p,v=>window.__walk.boardSpeed>=v-.012,top);
 const peak=await p.evaluate(()=>({t:performance.now(),f:window.__walk.frames,x:window.__walk.x,z:window.__walk.z,sim:window.__walk.simulationSeconds,speed:window.__walk.boardSpeed}));
 assert.equal((await state(p)).boardGround,'asphalt');assert.ok(peak.sim-start.sim<2.6);await wait(p,t=>window.__walk.simulationSeconds>t+1.10,peak.sim);
 const cruise=await p.evaluate(()=>({t:performance.now(),f:window.__walk.frames,x:window.__walk.x,z:window.__walk.z}));
 const before=await state(p);await touch('touchMove',.86);await wait(p,()=>window.__walk.boardSpeed<.05);
 const end=await state(p);await touch('touchEnd');const brake=Math.hypot(end.x-before.x,end.z-before.z);assert.ok(brake>2.0&&brake<7.8);
 console.log(JSON.stringify({baseline,top:peak.speed,secondsToTop:peak.sim-start.sim,metres:Math.hypot(cruise.x-start.x,cruise.z-start.z),ms:cruise.t-start.t,frames:cruise.f-start.f,avgFps:(cruise.f-start.f)*1000/(cruise.t-start.t),brakeMetres:brake,viewport:'390x740',renderer:'Chromium SwiftShader',scene:end.scene,ratio:end.ratio}));
 await shot(p,'faster-skate-night-phone');
 await p.locator('#mapButton').tap();await p.getByRole('button',{name:'North roadside house',exact:true}).tap();assert.equal(await p.locator('#targetName').textContent(),'North roadside house');
 await p.close();assert.deepEqual(err,[]);
 console.log('PASS Courtlough Night, real phone skate acceleration and braking, frontage collision and surfaces, north house waypoint');
}finally{await b?.close();await new Promise(r=>srv.httpServer.close(r));}
