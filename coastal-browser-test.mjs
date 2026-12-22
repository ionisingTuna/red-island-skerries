import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const dir=resolve(process.argv[2]||'dist'),url='http://127.0.0.1:4287',shots=process.env.SHOT_DIR;
const server=spawn('python3',['-m','http.server','4287','--bind','127.0.0.1','--directory',dir],{stdio:'ignore'});
let browser;
try{
 if(shots)await mkdir(shots,{recursive:true});
 for(let k=0;k<35;k++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,75));}
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 for(const [phone,scene] of [[false,'noon'],[true,'night'],[false,'rain']]){
  const label=(phone?'phone-':'desktop-')+scene;
  const context=await browser.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},isMobile:phone,hasTouch:phone,deviceScaleFactor:1});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text());});
  await page.goto(url+`/?test&software&start=harbour&scene=${scene}`);
  await page.waitForFunction(()=>window.__walk?.draws>0);
  // No audio before a gesture, then the music note unlocks it.
  let state=await page.evaluate(()=>window.__walk);
  assert.equal(state.audio.enabled,false,`${label}: silent before gesture`);
  await page.locator('#soundButton').click();
  await page.waitForFunction(()=>window.__walk?.audio.enabled===true,{timeout:8000});
  state=await page.evaluate(()=>window.__walk);
  assert.equal(state.audio.status,'running',`${label}: audio running`);
  const before=state.audio.volume;
  await page.locator('#soundButton').click({button:'right'});
  await page.waitForFunction(v=>window.__walk?.audio.volume!==v,before);
  state=await page.evaluate(()=>window.__walk);
  assert.notEqual(state.audio.volume,before,`${label}: volume changed`);
  assert.equal(state.audio.enabled,true,`${label}: right-click volume does not mute`);
  // Harbour viewpoint with boats, buoys and gulls in frame.
  const frames=await page.evaluate(()=>{const n=window.__walk.frames;window.__setFlyFixture(-226,-168,-1.35,.42,10);return n;});
  await page.waitForFunction(n=>window.__walk?.frames>=n+4,frames);
  if(shots)await page.screenshot({path:`${shots}/${label}-harbour.png`});
  state=await page.evaluate(()=>window.__walk);
  assert.ok(state.npc.some(n=>n.dog),`${label}: a walker has a dog`);
  assert.ok(state.draws>0&&state.triangles>0,`${label}: rendered`);
  assert.deepEqual(errors,[],`${label}: no page errors`);
  console.log(JSON.stringify({label,audio:state.audio,npc:state.npc,draws:state.draws,triangles:state.triangles}));
  await context.close();
 }
}finally{await browser?.close();server.kill('SIGTERM');}
