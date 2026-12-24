import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const dir=resolve(process.argv[2]||'dist'),url='http://127.0.0.1:4291',shots=process.env.SHOT_DIR;
const server=spawn('python3',['-m','http.server','4291','--bind','127.0.0.1','--directory',dir],{stdio:'ignore'});
let browser;
try{
 if(shots)await mkdir(shots,{recursive:true});
 for(let k=0;k<40;k++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,75));}
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 for(const phone of process.env.ONLY_PHONE?[true]:process.env.ONLY_DESKTOP?[false]:[false,true]){
  const label=phone?'phone':'desktop';
  const context=await browser.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},isMobile:phone,hasTouch:phone});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text());});
  await page.goto(url+'/?test&software&start=harbour&scene=noon&graphics=fast');
  await page.waitForFunction(()=>window.__walk?.draws>0&&window.__walk?.living?.counts?.postcards===12);
  await page.evaluate(()=>window.__setWalkFixture(-107,-193,0));await page.waitForFunction(()=>window.__walk?.living?.postcards?.includes('harbour'));
  let state=await page.evaluate(()=>window.__walk);
  assert.equal(state.living.counts.boats,3,label+' boats');
  assert.ok(state.living.counts.gulls>=7,label+' gulls');
  assert.ok(state.living.postcards.includes('harbour'),label+' harbour postcard collected');
  await page.locator('#livingButton').click();
  await page.waitForSelector('#livingDialog[open]');
  await page.locator('[data-mini="crab"]').click();
  await page.locator('#feedGull').click();
  await page.locator('[data-weather="rainbow"]').click();
  await page.locator('[data-season="winter"]').click();
  await page.locator('#largeLabels').check();
  await page.locator('#colourblind').check();
  await page.locator('#soundWalk').check();
  if(shots)await page.screenshot({path:`${shots}/${label}-living-panel.png`});
  await page.locator('#closeLiving').click();
  await page.evaluate(()=>window.__setWalkFixture(-262,398,0));
  await page.keyboard.press('v');
  await page.waitForFunction(()=>window.__walk?.living?.bikeRiding===true);
  await page.keyboard.press('g');
  await page.evaluate(()=>window.__setWalkFixture(-107,-193,0));await page.locator('#mapButton').click({force:true});await page.waitForSelector('#mapDialog[open]',{timeout:5000});
  await page.locator('#pinHere').click({force:true});
  if(shots)await page.screenshot({path:`${shots}/${label}-map-pin.png`});
  await page.locator('#closeMap').click();
  const frames=await page.evaluate(()=>{const n=window.__walk.frames;window.__setFlyFixture(-226,-168,-1.35,.42,12);return n;});
  await page.waitForFunction(n=>window.__walk?.frames>=n+4,frames);
  if(shots)await page.screenshot({path:`${shots}/${label}-harbour-living.png`});
  state=await page.evaluate(()=>window.__walk);
  assert.equal(state.living.weather,'rainbow',label+' weather');
  assert.equal(state.living.season,'winter',label+' season');
  assert.equal(state.living.gullFed,true,label+' gull fed');
  assert.ok(state.living.scores.crab>0,label+' mini score');
  assert.ok(state.living.pin,label+' custom pin');
  assert.deepEqual(errors,[],label+' no page errors: '+errors.join('; '));
  console.log(JSON.stringify({label,living:state.living,draws:state.draws}));
  await context.close();
 }
}finally{await browser?.close();server.kill('SIGTERM');}
