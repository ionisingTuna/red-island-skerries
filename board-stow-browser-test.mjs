import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { manowarOffset as at } from './manowar-layout.js';
const dir=process.argv[2]??'dist',shots=process.env.SHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
const server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:0}}),url=`http://127.0.0.1:${server.httpServer.address().port}/?test&software&start=manowar`;
const errors=[],state=p=>p.evaluate(()=>window.__walk),wait=(p,fn,a)=>p.waitForFunction(fn,a,{timeout:16000});
const shot=(p,name)=>shots?p.screenshot({path:`${shots}/${name}.png`}):Promise.resolve();
const fixture=p=>p.evaluate(f=>window.__setWalkFixture(...f),[at.x+12.81,at.z-30.14,Math.atan2(-13.51,60.67),.12]);
let browser;
async function open(phone=false,reducedMotion='no-preference'){
 const p=await browser.newPage({viewport:phone?{width:390,height:740}:{width:940,height:640},hasTouch:phone,isMobile:phone,deviceScaleFactor:1,reducedMotion});
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
 await p.goto(url+(phone?'':'&scene=noon'));await wait(p,()=>window.__walk?.draws>0);return p;
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const p=await open();let a=await state(p);assert.equal(a.boardPlacement,'backpack');assert.equal(a.deckVisible,true);await p.waitForTimeout(280);await shot(p,'board-packed-day');
 await fixture(p);await wait(p,x=>Math.abs(window.__walk.x-x)<.02,at.x+12.81);
 await p.keyboard.down('KeyW');await wait(p,()=>window.__walk.speed>2.6);a=await state(p);
 await p.keyboard.press('KeyB');await wait(p,()=>window.__walk.skating&&window.__walk.boardOut>0&&window.__walk.boardOut<.99);
 let change=await state(p);assert.ok(change.boardSpeed>2.5&&Math.abs(change.boardSpeed-a.speed)<2.2);assert.ok(Math.abs(change.yaw-a.yaw)<.01);
 await wait(p,()=>window.__walk.boardPlacement==='ground');await shot(p,'board-riding-day');
 await p.keyboard.press('KeyB');await wait(p,()=>!window.__walk.skating&&window.__walk.boardOut<1&&window.__walk.boardOut>0);
 change=await state(p);assert.ok(change.speed>2.5);await wait(p,()=>window.__walk.boardPlacement==='backpack');await p.keyboard.up('KeyW');await shot(p,'board-restowed-day');
 await p.keyboard.press('KeyB');await wait(p,()=>window.__walk.skating&&window.__walk.boardOut===1);await p.keyboard.press('Space');await wait(p,()=>window.__walk.skateMode==='ollie');await p.keyboard.press('KeyB');
 await wait(p,()=>window.__walk.skating&&window.__walk.pendingDisembark&&window.__walk.skateMode==='ollie');
 await wait(p,()=>!window.__walk.skating&&window.__walk.boardPlacement==='backpack');assert.equal((await state(p)).pendingDisembark,false);
 await p.keyboard.press('KeyF');await wait(p,()=>window.__walk.flying&&!window.__walk.deckVisible);await p.keyboard.press('KeyF');await wait(p,()=>!window.__walk.flying&&window.__walk.deckVisible&&window.__walk.boardPlacement==='backpack');
 await p.close();
 const m=await open(true),c=await m.context().newCDPSession(m),pad=await m.locator('#movePad').boundingBox(),toggle=await m.locator('#skateButton').boundingBox();
 const move={x:pad.x+pad.width*.5,y:pad.y+pad.height*.15,id:1},tap={x:toggle.x+toggle.width*.5,y:toggle.y+toggle.height*.5,id:2};
 await fixture(m);await wait(m,x=>Math.abs(window.__walk.x-x)<.02,at.x+12.81);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});await wait(m,()=>window.__walk.speed>2.4);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move,tap]});
 await wait(m,()=>window.__walk.skating&&window.__walk.boardPlacement==='ground'&&window.__walk.joysticks[0]);
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});await wait(m,()=>window.__walk.boardSpeed>3);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move,tap]});
 await wait(m,()=>!window.__walk.skating&&window.__walk.boardPlacement==='backpack'&&window.__walk.joysticks[0]&&window.__walk.speed>2.4);
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await shot(m,'board-restowed-phone');await m.close();
 const quiet=await open(false,'reduce');await quiet.keyboard.press('KeyB');await wait(quiet,()=>window.__walk.skating);assert.equal((await state(quiet)).boardOut,1);
 await quiet.keyboard.press('KeyB');await wait(quiet,()=>!window.__walk.skating);assert.equal((await state(quiet)).boardOut,0);await quiet.close();
 assert.deepEqual(errors,[]);console.log('PASS smooth keyboard mount and dismount, held touch stick, deferred ollie dismount, flight and reduced motion');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
