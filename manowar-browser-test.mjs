import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { manowarOffset as at,manowarStart } from './manowar-layout.js';
const port=4265,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR,root=process.env.MANOWAR_DIST??'dist';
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
 const desk=await open({width:920,height:610},'noon');
 const p=await desk.evaluate(()=>window.__walk);assert.equal(p.region,'manowar');assert.equal(p.spawn,'manowar');assert.ok(p.y>2&&p.y<15);await shot(desk,'pub-noon');
 const probed=await desk.evaluate(([x,z])=>[[6,-7],[15,-4],[36,0],[10,48]].map(([a,b])=>window.__sceneProbe(x+a,z+b)),[at.x,at.z]);
 assert.deepEqual(probed.map(a=>a.blocked),[true,false,false,false]);assert.ok(probed.slice(1).every(a=>a.boardGround==='asphalt'));
 await desk.evaluate(([x,z])=>window.__setWalkFixture(x+23,z+29,-.50,.09),[at.x,at.z]);await shot(desk,'pub-approach');
 await desk.evaluate(([x,z])=>window.__setWalkFixture(x+38,z+3.5,-1.57,.075),[at.x,at.z]);await shot(desk,'pub-junction');
 await desk.locator('#flyButton').click();await desk.evaluate(([x,z])=>window.__setFlyFixture(x+92,z+70,-.86,.61,167),[at.x,at.z]);await shot(desk,'pub-overview');await desk.close();
 const phone=await open({width:390,height:740},null,true);const client=await phone.context().newCDPSession(phone);
 assert.equal(await phone.evaluate(()=>window.__walk.scene),'night');await shot(phone,'pub-night-phone');
 const pad=await phone.locator('#movePad').boundingBox();await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width*.5,y:pad.y+pad.height*.14,id:1}]});
 await phone.waitForFunction(x=>window.__walk.x<x-1.7,manowarStart.x,{timeout:15000});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await phone.locator('#mapButton').tap();await shot(phone,'pub-map-phone');
 await phone.getByRole('button',{name:"Man O'War pub",exact:true}).tap();
 assert.equal(await phone.locator('#targetName').textContent(),"Man O'War pub");
 await phone.evaluate(([x,z])=>window.__setWalkFixture(x+13,z-7,-1.34,.09),[at.x,at.z]);
 await phone.waitForFunction(()=>document.querySelector('#targetDistance').textContent==='Here');
 await phone.locator('#mapButton').tap();
 assert.ok(await phone.getByRole('button',{name:'Courtlough',exact:true}).isVisible());assert.ok(await phone.getByRole('button',{name:'Road to Courtlough',exact:true}).isVisible());
 await phone.getByRole('button',{name:'Old Coach Road junction',exact:true}).tap();assert.equal(await phone.locator('#targetName').textContent(),'Old Coach Road junction');
 await phone.locator('#resetButton').tap();assert.equal(await phone.evaluate(()=>window.__walk.region),'manowar');
 await phone.locator('#mapButton').tap();await phone.getByText('Start somewhere else',{exact:true}).tap();await phone.locator('button[data-spawn=strand]').tap();
 await phone.waitForFunction(()=>window.__walk.spawn==='strand');assert.equal(await phone.evaluate(()=>window.__walk.region),'coast');assert.ok(await phone.locator('#target').isVisible());
 await phone.locator('#mapButton').tap();assert.ok(await phone.locator('#mapMode-strand').isVisible());assert.ok(await phone.locator('#mapMode-manowar').isVisible());
 if(!(await phone.locator('.spawn-picker').evaluate(e=>e.open)))await phone.getByText('Start somewhere else',{exact:true}).tap();await phone.locator('button[data-spawn=manowar]').tap();await phone.waitForFunction(()=>window.__walk.spawn==='manowar');
 await phone.close();console.log('PASS pub footprint, mapped junction, Night touch, map waypoint, and switching back to Strand Street and Courtlough');
 const run=await open({width:390,height:740},'night',true);const samples=[];
 for(const [x,z] of [[37,0],[21,-2],[16,9],[14.9,22],[13,48],[6.1,85]]){
  const target=[x+at.x,z+at.z],a=await run.evaluate(()=>window.__walk),dx=target[0]-a.x,dz=target[1]-a.z,d=Math.hypot(dx,dz);
  await run.evaluate(yaw=>window.__turnWalkFixture(yaw),Math.atan2(dx,-dz));const pre=await run.evaluate(()=>[performance.now(),window.__walk.frames]);
  await run.keyboard.down('Shift');await run.keyboard.down('w');await run.waitForFunction(([x,z,dx,dz,d])=>((window.__walk.x-x)*dx+(window.__walk.z-z)*dz)/d>d-.45,[a.x,a.z,dx,dz,d],{timeout:22000});
  const q=await run.evaluate(()=>({x:window.__walk.x,z:window.__walk.z,t:performance.now(),f:window.__walk.frames}));await run.keyboard.up('w');await run.keyboard.up('Shift');samples.push([q.t-pre[0],q.f-pre[1],Math.hypot(q.x-a.x,q.z-a.z)]);
 }
 const [ms,frames,metres]=samples.reduce((a,b)=>a.map((x,i)=>x+b[i]),[0,0,0]);
 console.log('COURTLOUGH ROUTE',JSON.stringify({ms,frames,metres,avgFps:frames*1000/ms,viewport:'390x740',scene:'Night',engine:'Chromium SwiftShader',pixelRatio:(await run.evaluate(()=>window.__walk)).ratio}));
 assert.deepEqual(errors,[]);
}finally{await b.close();server.kill();}
