import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4236,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const context=await browser.newContext({viewport:{width:390,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
 const get=()=>p.evaluate(()=>window.__walk),tap=s=>p.locator(s).tap();
 const open=async()=>{await tap('#helpButton');const details=p.locator('.scene-options').filter({has:p.locator('#graphicsChoices')});
  if(!await details.evaluate(e=>e.open))await details.locator('summary').tap();
 };
 const shot=async(name)=>{if(shots)await p.screenshot({path:`${shots}/${name}.png`});};
 const mode=async(id)=>{await open();await tap(`[data-graphics=${id}]`);await p.waitForFunction(v=>window.__walk?.graphicsMode===v&&!window.__walk.modal,id);return get();};
 await p.goto(base+'/?test&start=green&scene=rain');await p.waitForFunction(()=>window.__walk?.draws>0);
 await p.waitForFunction(()=>window.__walk?.adaptiveStep>=1,undefined,{timeout:25000});
 const auto=await get();assert.ok(auto.ratio<1&&auto.scene==='rain'&&auto.wetness>0);
 await mode('high');assert.equal((await get()).ratio,1);
 // A shorter-lived slower frame does not affect the fixed High selection in software.
 await p.waitForTimeout(2200);const high=await get();assert.equal(high.ratio,1);assert.equal(high.adaptiveStep,0);
 const fast=await mode('fast');assert.equal(fast.ratio,.64);assert.equal(fast.fishCount,0);
 assert.equal(fast.scene,'rain');assert.ok(fast.wetness===high.wetness&&fast.grassCount<high.grassCount);
 assert.ok(Math.hypot(fast.x-high.x,fast.z-high.z)<.1);assert.equal(fast.geometryCount,high.geometryCount);
 const client=await context.newCDPSession(p),b=await p.locator('#movePad').boundingBox();
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height*.12,id:1}]});
 await p.waitForFunction(({x,z})=>Math.hypot(window.__walk.x-x,window.__walk.z-z)>1.2,fast);
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.setViewportSize({width:320,height:650});await open();await shot('graphics-320');
 const controls=await p.locator('[data-graphics]').evaluateAll(tags=>tags.map(e=>[e.offsetHeight,e.offsetWidth]));assert.ok(controls.every(([h,w])=>h>=44&&w>=44));
 await tap('#closeHelp');await p.setViewportSize({width:390,height:740});
 await p.goto(base+'/?test&software&start=harbour&graphics=fast');await p.waitForFunction(()=>window.__walk?.draws>0);await shot('harbour-fast');
 await mode('auto');await shot('harbour-auto');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({auto:{ratio:auto.ratio,step:auto.adaptiveStep},high:{ratio:high.ratio,grass:high.grassCount,triangles:high.triangles},fast:{ratio:fast.ratio,grass:fast.grassCount,triangles:fast.triangles},result:'PASS phone controls, sustained Auto, fixed High, Fast, wetness, movement and 320 px touch targets'}));
}finally{await browser.close();server.kill();}
