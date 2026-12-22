import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4249',shots=process.env.SHOT_DIR;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4249','--strictPort'],{stdio:'inherit'});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const sceneDetails='.scene-options:has(#scenePresets)';
const fixture=[-193,-201,2.27,.12,5.5];
const gains={night:1,noon:0,golden:.16,rain:0};
try{
 for(let n=0;n<45;n++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,80));}
 if(shots)await mkdir(shots,{recursive:true});
 for(const phone of [false,true]){
  const c=await b.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
  const p=await c.newPage(),errors=[],samples=[];p.on('pageerror',x=>errors.push(x.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
  const press=s=>p.locator(s)[phone?'tap':'click'](),state=()=>p.evaluate(()=>window.__walk);
  await p.goto(base+'/?test&software&graphics=fast&start=harbour&scene=night');await p.waitForFunction(()=>window.__walk?.draws>0);
  await p.evaluate(f=>window.__setFlyFixture(...f),fixture);
  const preset=async kind=>{
   if((await state()).scene!==kind){await press('#helpButton');if(!await p.locator(sceneDetails).evaluate(e=>e.open))await press(sceneDetails+' summary');await press(`[data-scene=${kind}]`);}
   await p.waitForFunction(k=>window.__walk?.scene===k&&!window.__walk.modal,kind);
   const start=await state();await p.waitForFunction(n=>window.__walk.frames>=n+3,start.frames);
  };
  // The first rainy frame lazily uploads the pre-existing drizzle geometry.
  await preset('rain');
  for(const kind of ['night','noon','golden','rain','night']){
   await preset(kind);
   const s=await state();assert.equal(s.windowGain,gains[kind]);assert.equal(s.wetness>0,kind==='rain');
   const record={device:phone?'phone':'desktop',kind,ratio:s.ratio,draws:s.draws,triangles:s.triangles,geometry:s.geometryCount,textures:s.textureCount,windowGain:s.windowGain};samples.push(record);console.log(JSON.stringify(record));
   if(shots)await p.screenshot({path:`${shots}/${record.device}-${kind}.png`,timeout:35000});
  }
  assert.deepEqual(samples[0],samples.at(-1),'warm renderer counters return after a full preset cycle');
  assert.deepEqual(errors,[]);await c.close();
 }
}finally{await b.close();server.kill();}
