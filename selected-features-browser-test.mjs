import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdir} from 'node:fs/promises';
import {angleDifference} from './geography.js';
import {trialGates,TRIAL_BEST_KEY} from './skate-trial.js';
const s=await preview({preview:{host:'127.0.0.1',port:0}}),base=`http://127.0.0.1:${s.httpServer.address().port}/`,shots=process.env.SHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
let b;
try{
 b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 let p=await b.newPage({viewport:{width:390,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 function observe(){p.on('pageerror',e=>errors.push(e.message));p.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('favicon.ico'))errors.push(msg.text());});p.setDefaultTimeout(15000);}
 observe();
 const get=()=>p.evaluate(()=>window.__walk),tap=id=>p.locator('#'+id).tap(),shot=n=>shots?p.screenshot({path:`${shots}/${n}.png`}):Promise.resolve();
 await p.goto(base+'?test&software&graphics=fast&start=green&scene=noon');await p.waitForFunction(()=>window.__walk?.frames>6);
 const camera=await get();await p.keyboard.down('q');await p.waitForFunction(a=>window.__walk.yaw<a-.60,camera.yaw);await p.keyboard.up('q');
 assert.ok(Math.abs(angleDifference(camera.displayYaw,(await get()).displayYaw))>.20);
 await tap('compass');await p.waitForFunction(a=>Math.abs(Math.atan2(Math.sin(window.__walk.displayYaw-a),Math.cos(window.__walk.displayYaw-a)))<.075,camera.displayYaw);
 const recentered=await get();assert.equal(recentered.x,camera.x);assert.equal(recentered.z,camera.z);
 await p.evaluate(()=>window.__setWalkFixture(68.4,-210.73,-1.66,.20));await p.keyboard.down('d');
 await p.waitForFunction(()=>window.__walk.z<-211.55);const stride=await get();
 await tap('compass');await p.waitForFunction(z=>window.__walk.z<z-.78,stride.z);await p.keyboard.up('d');
 assert.ok(Math.abs((await get()).x-stride.x)<.27,'recentering does not redirect a held walking input');

 await tap('flyButton');assert.equal(await p.locator('#compass').isDisabled(),true);await tap('flyButton');assert.equal(await p.locator('#compass').isDisabled(),false);
 await tap('helpButton');await p.getByText('Green skate time trial',{exact:true}).tap();await tap('startTrial');
 await p.waitForFunction(()=>window.__walk.trialMode==='ready',{},{timeout:5000});const armed=await get();assert.equal(armed.trialMode,'ready');assert.ok(armed.skating);assert.equal(armed.trialMs,0);
 await p.waitForFunction(f=>window.__walk.frames>f+8,armed.frames);console.log('armed',(({x,z,yaw,face,cameraDistance})=>({x,z,yaw,face,cameraDistance}))(await get()));await shot('green-trial-portrait');
 if(shots){await p.setViewportSize({width:568,height:320});await shot('green-trial-landscape');await p.setViewportSize({width:390,height:740});}
 const touch=await p.context().newCDPSession(p),pad=await p.locator('#movePad').boundingBox();
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:pad.x+pad.width*.5,y:pad.y+pad.height*.12}]});
 await p.waitForFunction(()=>window.__walk.trialMode==='running');
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await tap('skateButton');
 await p.waitForFunction(()=>window.__walk.trialMode==='idle'&&!window.__walk.skating);assert.ok(await p.locator('#trialHud').isHidden());await p.close();
 p=await b.newPage({viewport:{width:920,height:600}});observe();
 await p.goto(base+'?test&software&graphics=fast&start=green&scene=noon');await p.waitForFunction(()=>window.__walk?.frames>4);
 await p.locator('#helpButton').click();await p.getByText('Green skate time trial',{exact:true}).click();await p.locator('#startTrial').click();
 await p.waitForFunction(()=>window.__walk.trialMode==='ready');
 await p.keyboard.press('k');await p.waitForFunction(()=>window.__walk.keyboardSteering);
 // The run uses actual keyboard steering, throttle and braking, not position fixtures.
 async function stop(){
  if((await get()).boardSpeed<.08)return;
  await p.keyboard.down('s');await p.waitForFunction(()=>window.__walk?.boardSpeed<.08);await p.keyboard.up('s');
 }
 async function aim(gx,gz){
  for(let i=0;i<8;i++){
   const {x,z,yaw}=await get(),wanted=Math.atan2(gx-x,z-gz),gap=angleDifference(yaw,wanted);
   if(Math.abs(gap)<.10)return;
   const k=gap>0?'d':'a';await p.keyboard.down(k);
   try{await p.waitForFunction(([wanted,gap])=>{const y=window.__walk.yaw,d=Math.atan2(Math.sin(wanted-y),Math.cos(wanted-y));return Math.abs(d)<.10||Math.sign(d)!==Math.sign(gap);},[wanted,gap],{timeout:5200});}catch(e){const {yaw,x,z,pressed,keyboardSteering,skating,oneThumb,trialMode}=await get();console.log({wanted,gap,yaw,x,z,pressed,keyboardSteering,skating,oneThumb,trialMode});throw e;}
   await p.keyboard.up(k);
  }
  assert.fail('Failed to line up the next gate');
 }
 let heardRoll=false,heardBrake=false;
 for(let i=0;i<trialGates.length;i++){
  let q=await get();if(q.trialGate>i||q.trialMode==='done')continue;
  await stop();q=await get();if(q.trialGate>i||q.trialMode==='done')continue;
  await aim(...trialGates[i]);await p.keyboard.down('w');
  try{await p.waitForFunction(i=>window.__walk.trialGate>i||window.__walk.trialMode==='done',i,{timeout:12000});}catch(e){console.log('gate failure',i,trialGates[i],(({x,z,yaw,boardGround,boardSpeed})=>({x,z,yaw,boardGround,boardSpeed}))(await get()));throw e;}finally{await p.keyboard.up('w');}
  const routed=await get();heardRoll||=routed.audio.wheels.roll>0;
  if(!heardBrake&&routed.boardSpeed>2){await p.keyboard.down('s');await p.waitForFunction(()=>window.__walk.audio.wheels.scrape>0,{},{timeout:6000});heardBrake=true;await p.keyboard.up('s');}
  console.log(`Passed gate ${i+1}/${trialGates.length}`);
 }
 assert.ok(heardRoll&&heardBrake,'wheel roll and brake signals');
 assert.equal((await get()).trialMode,'done');assert.equal(await p.locator('#trialProgress').textContent(),'New best');
 assert.ok(Number(await p.evaluate(k=>localStorage.getItem(k),TRIAL_BEST_KEY))>250);await shot('green-trial-finish');
 assert.equal(await p.locator('#soundButton').getAttribute('aria-pressed'),'true');await p.locator('#soundButton').click();await p.waitForFunction(()=>!window.__walk.audio.enabled&&window.__walk.audio.wheels.roll===0&&window.__walk.audio.wheels.scrape===0);
 await p.reload();await p.waitForFunction(()=>window.__walk?.frames>6);const again=await get();assert.equal(again.audio.preferred,false);
 await p.locator('#helpButton').click();await p.getByText('Green skate time trial',{exact:true}).click();assert.match(await p.locator('#trialBest').textContent(),/^Best: /);
 await p.locator('#startTrial').click();await p.locator('#skateButton').click();await p.waitForFunction(()=>window.__walk.trialMode==='idle'&&!window.__walk.skating);assert.ok(await p.locator('#trialHud').isHidden());
 assert.deepEqual(errors,[]);console.log('PASS compass, real-input Green run, repeat/cancel, sound and saved mute');
}finally{if(b)await b.close();await new Promise(r=>s.httpServer.close(r));}
