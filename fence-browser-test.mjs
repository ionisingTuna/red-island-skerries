import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4245',dir=process.env.SHOT_DIR;
const daemon=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4245','--strictPort'],{stdio:'inherit'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
if(dir)await mkdir(dir,{recursive:true});
const state=p=>p.evaluate(()=>window.__walk);const frame=async(p,count=2)=>{const f=(await state(p)).frames;await p.waitForFunction(x=>window.__walk.frames>=x,f+count,{timeout:45000});};
const errors=[];
try{
 for(let n=0;n<40;n++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 for(const mode of ['keys','touch']){
  const touch=mode==='touch',viewport=touch?{width:390,height:740}:{width:920,height:600};
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
  const p=await context.newPage();p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
  await p.goto(url+'/?test&software&graphics=fast&start=green');await p.waitForFunction(()=>window.__walk?.draws>0,undefined,{timeout:45000});
  const q=await p.evaluate(()=>window.__findFenceFixture());assert.ok(q&&q.plan.kind==='fence','an in-game fence with safe landing exists');
  if(!touch)console.log(JSON.stringify({fixture:q}));
  await p.evaluate(f=>window.__setWalkFixture(...f),q.fixture);await frame(p);
  if(touch&&dir)await p.screenshot({path:dir+'/touch-fence.png'});
  if(!touch){
   await p.keyboard.down('w');await frame(p,12);await p.keyboard.up('w');const blocked=await state(p);assert.equal(blocked.lastVault,null,'walking alone does not cross the fence');assert.ok(Math.hypot(blocked.x-q.plan.x,blocked.z-q.plan.z)>1);
   await p.evaluate(f=>window.__setWalkFixture(...f),q.fixture);await frame(p);
  }
  const prior=await state(p);
  if(touch){
   const d=await context.newCDPSession(p),pad=await p.locator('#movePad').boundingBox(),jump=await p.locator('#jumpButton').boundingBox();
   const left={id:1,x:pad.x+pad.width*.5,y:pad.y+pad.height*.24},right={id:2,x:jump.x+jump.width*.5,y:jump.y+jump.height*.5};
   await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left]});await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left,right]});
   await p.waitForFunction(()=>window.__walk.parkour&&window.__walk.lastVault==='fence');assert.equal((await state(p)).joysticks[0],true);await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await p.keyboard.press('Space');
  await p.waitForFunction(y=>window.__walk.lastVault==='fence'&&window.__walk.y>y+.88,prior.y);
  if(!touch&&dir)await p.screenshot({path:dir+'/fence-vault.png'});
  await p.waitForFunction(()=>window.__walk.lastVault==='fence'&&!window.__walk.parkour);
  const after=await state(p);assert.ok(Math.hypot(after.x-q.plan.x,after.z-q.plan.z)<.62,'landed across fence');assert.ok(after.shore>3&&!after.flying&&!after.skating);
  if(!touch&&dir){
   await p.evaluate(()=>window.__setFlyFixture(-239,-165,0,.34,3.65));await frame(p);await p.screenshot({path:dir+'/pier-fittings.png'});
   await p.evaluate(()=>window.__setFlyFixture(-246,-163,.45,.35,4.25));await frame(p);await p.screenshot({path:dir+'/pier-fittings-side.png'});
  }
  console.log(JSON.stringify({mode,crossing:after.lastVault,passing:true}));await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();daemon.kill('SIGTERM');}
