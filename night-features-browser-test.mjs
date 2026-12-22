import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4251',shots=process.env.SHOT_DIR,flags=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'];
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4251','--strictPort'],{stdio:'inherit'});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:flags});
const sceneDetails='.scene-options:has(#scenePresets)';
try{
 for(let n=0;n<45;n++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,90));}
 if(shots)await mkdir(shots,{recursive:true});
 for(const phone of [false,true]){
  const c=await b.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
  const p=await c.newPage(),errors=[],samples=[];p.on('pageerror',x=>{errors.push(x.message);console.error(x.stack);});p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico')){errors.push(m.text());console.error(m.text());}});
  const press=s=>p.locator(s)[phone?'tap':'click'](),state=()=>p.evaluate(()=>window.__walk),tag=phone?'phone':'desktop';
  const wait=async()=>{const a=await state();await p.waitForFunction(n=>window.__walk.frames>=n+3,a.frames);};
  const shot=async kind=>{if(shots)await p.screenshot({path:`${shots}/${tag}-${kind}.png`,timeout:35000});};
  await p.goto(url+'/?test&software&graphics=fast&start=harbour');await p.waitForFunction(()=>window.__walk?.draws>0,undefined,{timeout:6000}).catch(async e=>{console.error((await p.locator('body').innerText()).slice(0,1500));throw e;});const boot=await state();
  assert.equal(boot.scene,'night');assert.equal(boot.spawn,'harbour');assert.equal(boot.localLightGain,1);assert.equal(boot.lightCount,10);
  await shot('harbour-default');
  const preset=async kind=>{if((await state()).scene!==kind){await press('#helpButton');if(!await p.locator(sceneDetails).evaluate(e=>e.open))await press(sceneDetails+' summary');await press(`[data-scene=${kind}]`);}await p.waitForFunction(k=>window.__walk?.scene===k&&!window.__walk.modal,kind);await wait();};
  await preset('rain');
  for(const [kind,gain] of [['night',1],['noon',0],['golden',.14],['rain',0],['night',1]]){
   await preset(kind);const s=await state();assert.equal(s.localLightGain,gain);samples.push([s.geometryCount,s.textureCount,s.lightCount]);await shot(kind);
  }
  assert.deepEqual(samples[0],samples.at(-1),'no geometry/texture growth after warm preset switches');
  if(!phone){
   await p.evaluate(()=>window.__setFlyFixture(19,-92,-.82,.12,13.1));await wait();await shot('martello');
   await p.evaluate(()=>window.__setFlyFixture(-248,-169,1.99,.18,5.0));await wait();await shot('pier-markers');
   await p.goto(url+'/?test&software&graphics=fast&scene=noon');await p.waitForFunction(()=>window.__walk?.draws>0);assert.equal((await state()).scene,'noon','explicit daytime entry still works');
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({tag,nightDefault:true,lights:boot.lightCount,warm:samples[0]}));await c.close();
 }
 if(process.env.TEST_STANDALONE){
  const p=await b.newPage({viewport:{width:470,height:670}}),network=[],errors=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const link=pathToFileURL(resolve(process.env.TEST_STANDALONE)).href;
  await p.goto(link+'?test&software&graphics=fast&start=harbour');await p.waitForFunction(()=>window.__walk?.draws>0);
  assert.equal(await p.evaluate(()=>window.__walk.scene),'night');assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS standalone default Night and no HTTP requests');await p.close();
 }
}finally{await b.close();server.kill();}
