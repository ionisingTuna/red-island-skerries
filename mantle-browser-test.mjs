import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4240',dir=process.env.SHOT_DIR,flags=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'];
const daemon=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4240','--strictPort'],{stdio:'inherit'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:flags});
if(dir)await mkdir(dir,{recursive:true});
const frame=async(p,n=2)=>{const f=await p.evaluate(()=>window.__walk.frames);await p.waitForFunction(x=>window.__walk.frames>=x,f+n,{timeout:45000});};
const errors=[];
try{
 for(const mode of ['keys','touch','one-thumb']){
  const touch=mode!=='keys',viewport=touch?{width:320,height:680}:{width:920,height:600};
  const c=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
  const p=await c.newPage();p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url+'/?test&software&graphics=fast&start=wall');await p.waitForFunction(()=>window.__walk?.draws>0,undefined,{timeout:45000});
  if(mode==='one-thumb'){await p.locator('#helpButton').tap();await p.locator('#oneThumb').tap();await p.locator('#closeHelp').tap();}
  const q=await p.evaluate(()=>window.__findMantleFixture());assert.ok(q,'real mapped wall has a safe approach');
  assert.equal(await p.evaluate(()=>window.__walk.spawn),'wall');
  if(mode==='keys')console.log(JSON.stringify(q));
  await p.evaluate(f=>window.__setWalkFixture(...f),q.fixture);await frame(p);
  if(touch){
   const hit=await p.locator('#jumpButton').boundingBox(),pad=await p.locator('#movePad').boundingBox();assert.ok(hit.width>=44&&hit.height>=44&&hit.x>=pad.x+pad.width&&hit.y>=0&&hit.y+hit.height<=viewport.height);
   if(dir&&mode==='touch')await p.screenshot({path:dir+'/phone-jump.png'});
  }
  await p.evaluate(()=>{window.__parkourLog=[];const record=()=>{const q=window.__walk;window.__parkourLog.push({f:q.frames,s:q.parkourStage,x:q.x,y:q.y,z:q.z});if(window.__parkourLog.length<240)requestAnimationFrame(record);};requestAnimationFrame(record);});
  if(touch){
   const d=await c.newCDPSession(p),pad=await p.locator('#movePad').boundingBox(),jump=await p.locator('#jumpButton').boundingBox();
   const left={id:1,x:pad.x+pad.width*.5,y:pad.y+pad.height*.24},right={id:2,x:jump.x+jump.width*.5,y:jump.y+jump.height*.5};
   await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left]});
   await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left,right]});
   await p.waitForFunction(()=>window.__walk.parkour&&window.__walk.lastVault==='mantle');
   assert.equal(await p.evaluate(()=>window.__walk.joysticks[0]),true);
   await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await p.keyboard.press('Space');
  await p.waitForFunction(()=>window.__walk.parkour&&window.__walk.lastVault==='mantle');
  if(dir&&mode==='keys'){
   await p.waitForFunction(()=>window.__walk.parkourStage==='pull');
   await p.screenshot({path:dir+'/wall-pull.png'});
  }
  await p.waitForFunction(()=>!window.__walk.parkour&&window.__walk.lastVault==='mantle');
  const got=await p.evaluate(()=>({state:window.__walk,log:window.__parkourLog}));const stages=[...new Set(got.log.map(a=>a.s).filter(Boolean))];
  assert.deepEqual(stages,['reach','pull','over','land']);assert.ok(Math.hypot(got.state.x-q.plan.x,got.state.z-q.plan.z)<.75);assert.ok(Math.abs(got.state.y-q.plan.y)<.35);
  assert.ok(Math.max(...got.log.map(r=>r.y))>q.plan.top+.08);
  if(mode==='keys'){
   await p.reload();await p.waitForFunction(()=>window.__walk?.spawn==='wall');
   await p.keyboard.down('w');await p.waitForFunction(z=>window.__walk.z<z+0.14,q.fixture[1]);await p.keyboard.up('w');
   await p.keyboard.press('Space');await p.waitForFunction(()=>!window.__walk.parkour&&window.__walk.lastVault==='mantle');
   await p.evaluate(f=>window.__setWalkFixture(...f),q.fixture);await frame(p);
   await p.keyboard.down('w');await frame(p,10);await p.keyboard.up('w');assert.equal(await p.evaluate(()=>window.__walk.lastVault),null);
   await p.keyboard.press('b');await frame(p);assert.ok(await p.locator('#jumpButton').isDisabled());await p.keyboard.press('Space');await frame(p);assert.equal(await p.evaluate(()=>window.__walk.lastVault),null);
   await p.keyboard.press('f');await frame(p);assert.ok(await p.locator('#jumpButton').isDisabled());await p.keyboard.press('Space');await frame(p);assert.equal(await p.evaluate(()=>window.__walk.lastVault),null);
  }
  console.log(JSON.stringify({mode,stages,top:q.plan.top,landing:[got.state.x,got.state.y,got.state.z],passing:true}));await c.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();daemon.kill('SIGTERM');}
