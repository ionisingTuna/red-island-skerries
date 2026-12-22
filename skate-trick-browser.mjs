import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {manowarOffset as at} from './manowar-layout.js';
const port='4197',addr=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR;
const srv=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'inherit'});
const err=[];let browser;
const read=p=>p.evaluate(()=>window.__walk);
const wait=(p,f,arg)=>p.waitForFunction(f,arg,{timeout:14500});
try{
 if(shots)await mkdir(shots,{recursive:true});
 for(let i=0;i<50;i++){try{if((await fetch(addr)).ok)break;}catch{}await new Promise(r=>setTimeout(r,120));}
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const open=async(options)=>{const p=await browser.newPage(options);p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push(m.text());});await p.goto(addr+'/?test&software');await wait(p,()=>window.__walk?.draws>0);return p;};
 const p=process.env.MOBILE_ONLY?null:await open({viewport:{width:920,height:600}});
 async function high(q,trigger,tag){
  const from=await read(q),sample=q.evaluate(y=>new Promise((resolve,reject)=>{
   let previous=-1,peak=0,takeoff=false,maxDiff=0,frames=0,last=null;const airSpeeds=[];const start=performance.now();
   function run(){const w=window.__walk;
    if(w.frames!==previous){previous=w.frames;if(w.skateMode==='ollie'){takeoff=true;peak=Math.max(peak,w.deckY-window.__sceneProbe(w.x,w.z).surface);maxDiff=Math.max(maxDiff,Math.abs(w.deckY-w.y));frames++;if(last&&w.simulationSeconds>last.t)airSpeeds.push(Math.hypot(w.x-last.x,w.z-last.z)/(w.simulationSeconds-last.t));last={x:w.x,z:w.z,t:w.simulationSeconds};}else if(w.skateMode==='skate'&&takeoff){resolve({peak,maxDiff,y:w.y,x:w.x,z:w.z,frames,speed:w.boardSpeed,airSpeeds});return;}}
    if(performance.now()-start>9000){reject(Error('Ollie never landed'));return;}requestAnimationFrame(run);
   }requestAnimationFrame(run);
  }),from.y);
  await trigger();await wait(q,()=>window.__walk.skateMode==='ollie');
  if(shots){await wait(q,y=>window.__walk.deckY-y>1.29,from.y);await q.screenshot({path:`${shots}/high-ollie-${tag}.png`});}
  const end=await sample,probe=await q.evaluate(({x,z})=>window.__sceneProbe(x,z),end);
  assert.ok(end.peak>1.36&&end.peak<1.52,`deck gained ${end.peak}m`);assert.ok(end.maxDiff<.001&&end.frames>=2);
  assert.ok(!probe.blocked&&Math.abs(end.y-probe.surface)<.17);
  if(from.boardSpeed>12){assert.ok(Math.abs(from.boardSpeed-end.speed)<.10);assert.ok(end.airSpeeds.length>=2&&end.airSpeeds.every(v=>Math.abs(v-from.boardSpeed)<.12));assert.ok(Math.hypot(end.x-from.x,end.z-from.z)>11);}
  console.log('PASS high ollie',tag,JSON.stringify({...end,before:from.boardSpeed}));
 }
 const done=q=>wait(q,()=>window.__walk?.skateMode==='skate');
 const play=async(kind,q=p)=>{
  const setup=await q.evaluate(k=>window.__findSkateFixture(k),kind);console.log('setup',kind,JSON.stringify(setup.fixture));assert.ok(setup,`found actual ${kind}`);
  await q.evaluate(f=>window.__setWalkFixture(...f),setup.fixture);return setup;
 };
 async function clip(q,kind,setup){
  await wait(q,()=>window.__walk.skateMode==='grind');
  const slide=await read(q);assert.equal(slide.skateTrick,kind);assert.ok(Math.abs(slide.deckY-slide.y)<.0001);
  const x=slide.x-setup.plan.track.x,z=slide.z-setup.plan.track.z;
  assert.ok(Math.abs(-x*setup.plan.track.uz+z*setup.plan.track.ux)<.001);
  if(shots)await q.screenshot({path:`${shots}/${kind}-${q.viewportSize().width}.png`});
  await done(q);const end=await read(q),probe=await q.evaluate(({x,z})=>window.__sceneProbe(x,z),end);
  assert.ok(!probe.blocked&&end.shore>.8&&Math.abs(end.y-probe.surface)<.32);
  console.log('PASS',kind,q.viewportSize().width,JSON.stringify({travel:Math.hypot(slide.x-setup.fixture[0],slide.z-setup.fixture[1]),slide:slide.deckY,landing:end.y,draws:slide.draws}));
 }
 if(p){
 const rail=await play('rail');
 await p.keyboard.press('b');await p.keyboard.down('w');await wait(p,()=>window.__walk.boardSpeed>1.72);await p.keyboard.press('Space');await p.keyboard.up('w');await clip(p,'rail',rail);
 await p.locator('#helpButton').click();await p.locator('#helpDialog .scene-options').nth(1).locator('summary').click();await p.getByRole('button',{name:'Noon',exact:true}).click();
 const wall=await play('wall');
 await p.keyboard.press('b');await p.keyboard.down('w');await wait(p,()=>window.__walk.boardSpeed>1.72);await p.keyboard.press('Space');await p.keyboard.up('w');await clip(p,'wall',wall);
 await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));await wait(p,()=>!window.__walk.skating&&Math.abs(window.__walk.x-45)<.1);await p.keyboard.press('b');await wait(p,()=>window.__walk.skating);
 await high(p,()=>p.keyboard.press('Space'),'keyboard');assert.equal((await read(p)).skateTrick,'ollie');
 await p.keyboard.press('b');await p.keyboard.press('Space');await wait(p,()=>window.__walk.parkour);await wait(p,()=>!window.__walk.parkour);console.log('PASS flat-ground ollie and ordinary jump after skating');
 await p.close();}
 const m=await open({viewport:{width:390,height:740},hasTouch:true,isMobile:true,deviceScaleFactor:1});const mr=await play('rail',m);
 await m.locator('#skateButton').tap();const button=m.locator('#jumpButton');assert.equal(await button.textContent(),'Ollie');assert.ok(await button.isEnabled());
 const c=await m.context().newCDPSession(m),pad=await m.locator('#movePad').boundingBox(),ollie=await button.boundingBox();
 const stick={x:pad.x+pad.width*.5,y:pad.y+pad.height*.13,id:1},tap={x:ollie.x+ollie.width*.5,y:ollie.y+ollie.height*.5,id:3};
 assert.equal(await m.evaluate(p=>document.elementFromPoint(p.x,p.y)?.closest('button')?.id,tap),'jumpButton');
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});await wait(m,()=>window.__walk.boardSpeed>1.72);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick,tap]});await wait(m,()=>window.__walk.skateMode==='ollie'||window.__walk.skateMode==='grind');await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await clip(m,'rail',mr);
 await m.evaluate(f=>window.__setWalkFixture(...f),[at.x+12.81,at.z-30.14,Math.atan2(-13.51,60.67),.09]);
 await wait(m,x=>!window.__walk.skating&&Math.abs(window.__walk.x-x)<.1,at.x+12.81);await m.locator('#skateButton').tap();await wait(m,()=>window.__walk.skating);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});await wait(m,()=>window.__walk.boardSpeed>=13.24);
 await high(m,()=>c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick,tap]}),'phone-at-top-speed');
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.deepEqual(err,[]);
}finally{await browser?.close();srv.kill();}
