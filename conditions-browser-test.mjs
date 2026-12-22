import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4237,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR??'/tmp/red-light-test';
await mkdir(shots,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 for(const mobile of (process.env.CONDITION_DEVICE==='phone'?[true]:process.env.CONDITION_DEVICE==='desktop'?[false]:[false,true])){
  const context=await browser.newContext({viewport:mobile?{width:390,height:740}:{width:920,height:600},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
  const get=()=>p.evaluate(()=>window.__walk),click=s=>p.locator(s)[mobile?'tap':'click']();
  await p.goto(base+'/?test&start=harbour'+(mobile?'&software':'')+'&graphics='+encodeURIComponent(process.env.CONDITION_QUALITY??'high'));await p.waitForFunction(()=>window.__walk?.draws>0,undefined,{timeout:55000});
  const name=mobile?'phone':'desktop',reports=[],mode=process.env.CONDITION_QUALITY??'high';
  const sceneDetails='.scene-options:has(#scenePresets)';
  const set=async(kind)=>{await click('#helpButton');if(!await p.locator(sceneDetails).evaluate(e=>e.open))await click(sceneDetails+' summary');await click(`[data-scene=${kind}]`);await p.waitForFunction(k=>window.__walk?.scene===k&&!window.__walk.modal,kind);};
  for(const kind of ['golden','rain','night','noon']){await set(kind);const before=await get();await p.waitForFunction(n=>window.__walk.frames>=n+2,before.frames);}
  for(const kind of ['noon','golden','rain','night','noon']){
   await set(kind);
   const start=await p.evaluate(()=>({at:performance.now(),frames:window.__walk.frames}));
   await p.waitForFunction(a=>performance.now()-a>=2300,start.at,{timeout:40000});
   const endTime=await p.evaluate(()=>performance.now()),report=await get();
   assert.equal(report.wetness>0,kind==='rain');assert.ok(report.draws>0&&report.geometryCount>0&&report.textureCount>0);
   reports.push({name,kind,mode,fps:(report.frames-start.frames)*1000/(endTime-start.at),draws:report.draws,triangles:report.triangles,renderRatio:report.ratio,geometries:report.geometryCount,textures:report.textureCount,programs:report.programCount});
   await p.screenshot({path:`${shots}/${name}-${kind}.png`,timeout:60000});console.log(JSON.stringify(reports.at(-1)));
  }
  assert.equal(reports[0].geometries,reports[4].geometries,'no geometry growth after toggles');assert.equal(reports[0].textures,reports[4].textures,'no texture growth after toggles');
  if(mobile){
  await set('rain');await click('#helpButton');await click('#sceneRain');await click('#closeHelp');
  const pre=await get();await p.waitForFunction(n=>window.__walk.frames>n+2,pre.frames);const post=await get();
  await click('#helpButton');await click('#sceneRain');await click('#closeHelp');await p.waitForFunction(n=>window.__walk?.draws===n+1,post.draws);
  }
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();server.kill();}
