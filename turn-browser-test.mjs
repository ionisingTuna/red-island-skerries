import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4247',shots=process.env.SHOT_DIR;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4247','--strictPort'],{stdio:'inherit'});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const yawGap=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
const state=p=>p.evaluate(()=>window.__walk),flush=async(p,n=1)=>{const start=(await state(p)).frames;await p.waitForFunction(t=>window.__walk.frames>=t,start+n,{timeout:30000});};
const errors=[];
async function take(p,name){if(shots)await p.screenshot({path:`${shots}/${name}.png`,timeout:30000});}
async function watch(p){await p.evaluate(()=>{
 const run=Symbol();window.__turnWatch=run;window.__turnLog=[];let last=-1;
 const sample=()=>{if(window.__turnWatch!==run)return;const w=window.__walk;if(last!==w.frames){last=w.frames;window.__turnLog.push([w.simulationSeconds,w.bodyYaw,w.face,w.turnPose.lean,w.x,w.z,w.turnPose.left,w.turnPose.right]);}requestAnimationFrame(sample);};sample();
});}
const finish=p=>p.evaluate(()=>{window.__turnWatch=null;return window.__turnLog;});
const smooth=rows=>{
 assert.ok(rows.length>=6,`too few frame samples: ${rows.length}`);
 for(let i=1;i<rows.length;i++)assert.ok(yawGap(rows[i-1][1],rows[i][1])<=8.51*(rows[i][0]-rows[i-1][0])+1e-6,'visual shell exceeds max angular speed');
};
try{
 for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 if(shots)await mkdir(shots,{recursive:true});
 for(const mobile of [false,true]){
  const c=await b.newContext({viewport:mobile?{width:390,height:740}:{width:840,height:600},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
  await p.goto(origin+'/?test&software&graphics=fast');await p.waitForFunction(()=>window.__walk?.draws>0);
  await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.22));await flush(p);
  if(!mobile){
   await p.keyboard.press('k');await p.waitForFunction(()=>window.__walk.keyboardSteering);
   await watch(p);const initial=await state(p);await p.keyboard.down('d');
   await p.waitForFunction(()=>window.__walk.turnPose.left>.68);await take(p,'keyboard-pivot-step');
   await p.waitForFunction(begin=>window.__walk.simulationSeconds>=begin+1.62,initial.simulationSeconds);
   await p.keyboard.up('d');await p.waitForFunction(()=>Math.abs(window.__walk.turnPose.rate)<.05&&window.__walk.turnPose.pivot<.035);const stop=await state(p),rows=await finish(p);
   assert.ok(Math.hypot(stop.x-initial.x,stop.z-initial.z)<.02,'turn-in-place must not move collision root');
   assert.ok(rows.some(r=>r[6]>.13)&&rows.some(r=>r[7]>.13),'both feet pick up in the pivot');smooth(rows);
   await p.keyboard.press('k');await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.22));await flush(p);
   await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.speed>2);const a=await state(p);await watch(p);
   await p.keyboard.down('s');await p.keyboard.up('w');await p.waitForFunction(v=>Math.cos(window.__walk.face-v)<-.94,a.face);
   await p.waitForFunction(()=>Math.abs(window.__walk.turnPose.lean)>.045);await take(p,'keyboard-reversal');
   await p.waitForFunction(v=>Math.cos(window.__walk.bodyYaw-v)<-.96,a.face);await p.keyboard.up('s');await flush(p,7);
   const rev=await finish(p);smooth(rev);assert.ok(rev.some(r=>Math.abs(r[3])>.045));
   console.log('PASS keyboard standing pivot with both feet, smooth 180-degree walking reversal, no position drift');
  }else{
   const pad=await p.locator('#movePad').boundingBox(),cdp=await c.newCDPSession(p);
   const at=(x,y)=>({x:pad.x+x*pad.width,y:pad.y+y*pad.height,id:1});
   const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   await touch('touchStart',[at(.50,.22)]);await p.waitForFunction(()=>window.__walk.speed>2);const a=await state(p);await watch(p);
   await touch('touchMove',[at(.75,.58)]);await p.waitForFunction(v=>Math.cos(window.__walk.face-v)<.48,a.face);
   await p.waitForFunction(()=>Math.abs(window.__walk.turnPose.lean)>.045);await take(p,'touch-moving-turn');
   await p.waitForFunction(v=>Math.cos(window.__walk.bodyYaw-v)<.57,a.face);await touch('touchEnd',[]);
   await p.waitForFunction(()=>window.__walk.speed<.12&&Math.abs(window.__walk.turnPose.lean)<.018);const stop=await state(p),rows=await finish(p);smooth(rows);
   assert.ok(Math.hypot(stop.x-a.x,stop.z-a.z)>.25);assert.ok(rows.some(r=>Math.abs(r[3])>.045));
   const phase=stop.gait;await flush(p,9);assert.equal((await state(p)).gait,phase,'released stick lets gait return to rest');
   assert.ok(yawGap(a.yaw,stop.yaw)<.001,'dual-stick direction change leaves view heading alone');
   await p.locator('#helpButton').tap();await p.locator('#oneThumb').tap();await p.locator('#closeHelp').tap();
   await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.22));await flush(p);
   await touch('touchStart',[at(.50,.22)]);await p.waitForFunction(()=>window.__walk.speed>2);const one=await state(p);await watch(p);
   await touch('touchMove',[at(.22,.52)]);await p.waitForFunction(v=>Math.abs(window.__walk.yaw-v)>.55,one.yaw);
   await p.waitForFunction(v=>Math.cos(window.__walk.bodyYaw-v)<.63,one.face);await touch('touchEnd',[]);
   await flush(p,9);smooth(await finish(p));assert.equal((await state(p)).oneThumb,true);
   console.log('PASS phone dual-stick turn leaves camera alone; one-thumb turn follows direction; both turn smoothly');
  }
  await c.close();
 }
 assert.deepEqual(errors,[]);
}finally{await b.close();server.kill();}
