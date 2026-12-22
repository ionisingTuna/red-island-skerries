import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { manowarOffset as at,manowarStart,manowarNorthHouse } from './manowar-layout.js';
const port=4266,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR,root=process.env.MANOWAR_DIST??'dist';
if(shots) await mkdir(shots,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',root],{stdio:'ignore'});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];const shot=(p,name)=>shots?p.screenshot({path:`${shots}/${name}.png`}):Promise.resolve();
async function open(viewport,scene,mobile=false){
 const p=await b.newPage({viewport,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(base+`/?test&software&start=manowar${scene?'&scene='+scene:''}`);
 await p.waitForFunction(()=>window.__walk?.draws>0||!document.querySelector('#loading').hidden&&document.querySelector('#loadingStatus')?.textContent.match(/failed|undefined|property/i));
 assert.ok(await p.evaluate(()=>window.__walk?.draws>0),JSON.stringify([...errors,await p.locator('#loadingStatus').textContent()]));return p;
}
try{
 const desk=await open({width:1000,height:650},'noon');
 const start=await desk.evaluate(()=>window.__walk);assert.equal(start.region,'manowar');
 const walkFixture=(p,x,z,yaw,pitch)=>p.evaluate(([x,z,yaw,pitch])=>window.__setWalkFixture(x,z,yaw,pitch),[at.x+x,at.z+z,yaw,pitch]);
 for(const [name,x,z,yaw,pitch] of [['pub-north-turn',16.2,-5,-.20,.0],['north-lane-approach',0,-80,.45,.0],['house-roadside',-2.9,-100.5,1.55,.085],['house-entrance',6,-101,1.55,.075]]){await walkFixture(desk,x,z,yaw,pitch);await desk.waitForTimeout(360);await shot(desk,name);}
 const probe=await desk.evaluate(([x,z])=>[[17,-101],[-2.9,-100.5],[4,-101]].map(([a,b])=>window.__sceneProbe(x+a,z+b)),[at.x,at.z]);assert.deepEqual(probe.map(a=>a.blocked),[true,false,false]);assert.deepEqual(probe.slice(1).map(a=>a.boardGround),['asphalt','gravel']);
 await desk.locator('#flyButton').click();await desk.evaluate(([x,z])=>window.__setFlyFixture(x+44,z-76,-.73,.54,130),[at.x,at.z]);await desk.waitForTimeout(370);await shot(desk,'house-overhead');await desk.close();
 const phone=await open({width:390,height:740},null,true);const client=await phone.context().newCDPSession(phone);
 assert.equal(await phone.evaluate(()=>window.__walk.scene),'night');await walkFixture(phone,-2.9,-100.5,1.55,.07);await phone.waitForTimeout(320);await shot(phone,'house-roadside-night');
 const pad=await phone.locator('#movePad').boundingBox();await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width*.5,y:pad.y+pad.height*.14,id:1}]});
 await phone.waitForFunction(x=>window.__walk.x>x+1.4,manowarNorthHouse.x,{timeout:15000});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await phone.locator('#mapButton').tap();await shot(phone,'house-phone-map');await phone.getByRole('button',{name:'North roadside house',exact:true}).tap();assert.equal(await phone.locator('#targetName').textContent(),'North roadside house');
 await phone.locator('#mapButton').tap();await phone.getByText('Start somewhere else',{exact:true}).tap();await phone.locator('button[data-spawn=strand]').tap();await phone.waitForFunction(()=>window.__walk.spawn==='strand');assert.equal(await phone.evaluate(()=>window.__walk.region),'coast');assert.ok(await phone.locator('#target').isHidden());await phone.close();console.log('PASS north house footprint, asphalt and gravel approach, Night touch, north roadside waypoint, switch to Strand Street');
 const run=await open({width:390,height:740},'night',true);const samples=[];
 for(const [x,z] of [[19,-2.1],[14.4,-12],[13.8,-25.6],[9.3,-45.6],[4.8,-65.9],[.3,-86.3],[-2.9,-100.5]]){
  const target=[x+at.x,z+at.z],a=await run.evaluate(()=>window.__walk),dx=target[0]-a.x,dz=target[1]-a.z,d=Math.hypot(dx,dz);
  await run.evaluate(yaw=>window.__turnWalkFixture(yaw),Math.atan2(dx,-dz));const pre=await run.evaluate(()=>[performance.now(),window.__walk.frames]);
  await run.keyboard.down('Shift');await run.keyboard.down('w');await run.waitForFunction(([x,z,dx,dz,d])=>((window.__walk.x-x)*dx+(window.__walk.z-z)*dz)/d>d-.45,[a.x,a.z,dx,dz,d],{timeout:22000});
  const q=await run.evaluate(()=>({x:window.__walk.x,z:window.__walk.z,t:performance.now(),f:window.__walk.frames}));await run.keyboard.up('w');await run.keyboard.up('Shift');samples.push([q.t-pre[0],q.f-pre[1],Math.hypot(q.x-a.x,q.z-a.z)]);
 }
 const [ms,frames,metres]=samples.reduce((a,b)=>a.map((x,i)=>x+b[i]),[0,0,0]);
 console.log('COURTLOUGH ROUTE',JSON.stringify({ms,frames,metres,avgFps:frames*1000/ms,viewport:'390x740',scene:'Night',engine:'Chromium SwiftShader',pixelRatio:(await run.evaluate(()=>window.__walk)).ratio}));
 assert.deepEqual(errors,[]);
}finally{await b.close();server.kill();}
