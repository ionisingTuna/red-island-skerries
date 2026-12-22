import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {manowarOffset as at} from './manowar-layout.js';
const outDir=process.argv[2]??'dist',shots=process.env.SHOT_DIR;if(shots)await mkdir(shots,{recursive:true});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}}),url=`http://127.0.0.1:${server.httpServer.address().port}/?test&software&start=manowar`;
const fixture=[at.x+12.81,at.z-30.14,Math.atan2(-13.51,60.67),.09];
const wait=(p,f,arg)=>p.waitForFunction(f,arg,{timeout:12000});let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 for(const [name,phone,reduced] of [['desktop',false,false],['touch',true,false],['reduced',false,true]]){
  const p=await browser.newPage({viewport:phone?{width:390,height:740}:{width:780,height:540},hasTouch:phone,isMobile:phone,deviceScaleFactor:1,reducedMotion:reduced?'reduce':'no-preference'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text());});
  await p.goto(url+(phone?'':'&scene=noon'));await wait(p,()=>window.__walk?.draws>0);
  await p.evaluate(f=>window.__setWalkFixture(...f),fixture);
  const cd=phone?await p.context().newCDPSession(p):null;
  let jump,hold,release;
  if(phone){
   await p.locator('#skateButton').tap();
   const pad=await p.locator('#movePad').boundingBox(),ollie=await p.locator('#jumpButton').boundingBox();
   const stick={x:pad.x+pad.width*.5,y:pad.y+pad.height*.13,id:1},key={x:ollie.x+ollie.width*.5,y:ollie.y+ollie.height*.5,id:3};
   const send=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
   hold=()=>send('touchStart',[stick]);release=()=>send('touchEnd',[]);
   jump=async()=>{await send('touchStart',[stick,key]);await release();};
  }else{
   await p.keyboard.press('KeyB');hold=()=>p.keyboard.down('KeyW');release=()=>p.keyboard.up('KeyW');jump=()=>p.keyboard.press('Space');
  }
  await hold();await wait(p,()=>window.__walk.boardSpeed>=13.24);
  const begin=await p.evaluate(()=>window.__walk);
  const samples=p.evaluate(()=>new Promise((resolve,reject)=>{
   const since=performance.now(),series=[];let started=false,frame=-1;
   function sample(){const w=window.__walk;if(w.frames!==frame){frame=w.frames;if(['ollie','kickflip','skate-land'].includes(w.skateMode)){started=true;series.push({mode:w.skateMode,x:w.x,y:w.y,z:w.z,roll:w.deckRoll,speed:w.boardSpeed,t:w.simulationSeconds,air:w.deckY-window.__sceneProbe(w.x,w.z).surface});}else if(started){resolve({series,end:w});return;}}
    if(performance.now()-since>8000){reject(Error('Kickflip did not land'));return;}requestAnimationFrame(sample);
   }requestAnimationFrame(sample);
  }));
  await jump();await wait(p,()=>window.__walk.skateMode==='ollie');await jump();
  await wait(p,()=>window.__walk.skateTrick==='kickflip');
  if(shots&&!reduced){await wait(p,()=>window.__walk.deckRoll<-.65&&window.__walk.skateMode==='kickflip');await p.screenshot({path:`${shots}/kickflip-${name}.png`});}
  const {series,end}=await samples;if(!phone)await release();
  const spins=series.filter(s=>s.mode==='kickflip');assert.ok(spins.length>=2);assert.ok(Math.max(...series.map(s=>s.air))>1.36);
  if(reduced)assert.ok(spins.every(s=>s.roll===0));else{assert.ok(spins.some(s=>s.roll< -Math.PI));assert.ok(spins.some(s=>s.roll> -Math.PI));}
  assert.ok(series.some(s=>s.mode==='skate-land'&&Math.abs(s.roll)<.001));
  assert.ok(Math.abs(begin.boardSpeed-end.boardSpeed)<.20);assert.ok(Math.hypot(end.x-begin.x,end.z-begin.z)>10.8);
  assert.deepEqual(errors,[]);console.log(name,JSON.stringify({peak:Math.max(...series.map(s=>s.air)),minRoll:Math.min(...spins.map(s=>s.roll)),before:begin.boardSpeed,after:end.boardSpeed,metres:Math.hypot(end.x-begin.x,end.z-begin.z),frames:series.length}));await p.close();
 }
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
