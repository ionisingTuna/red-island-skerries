import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {preview} from 'vite';

// Build both targets first. Usage: node startup-browser-test.mjs dist offline.html
const offline=pathToFileURL(resolve(process.argv[3]??'red-island-offline.html'));
const server=await preview({build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}});
const hosted=new URL(`http://127.0.0.1:${server.httpServer.address().port}/`);
let browser;
try {
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 for(const mode of ['hosted','fallback','offline']){
  const page=await browser.newPage({viewport:{width:390,height:740},hasTouch:true,isMobile:true});
  const crashes=[],external=[];
  page.on('pageerror',error=>crashes.push(error.message));
  page.on('request',request=>{if(!/^(data|blob):/.test(request.url()))external.push(request.url());});
  if(mode==='fallback')await page.route('**/red-hiker-*.glb',route=>route.abort());
  const url=new URL(mode==='offline'?offline:hosted);url.search='?test&software&graphics=fast&start=harbour';
  await page.goto(url.href);
  await page.waitForFunction(()=>window.__walk?.harbourProps?.placed===8&&window.__walk.coastalExtras.loaded,{},{timeout:45000});
  const game=await page.evaluate(()=>({scene:window.__walk.scene,model:window.__walk.model}));
  assert.deepEqual(game,{scene:'night',model:mode==='fallback'?'fallback':'rigged'});
  assert.deepEqual(crashes,[]);
  if(mode==='offline')assert.deepEqual(external,[url.href]);
  console.log(`PASS ${mode}: Night, ${game.model} hiker, eight harbour props and coastal details`);
  await page.close();
 }
} finally {
 await browser?.close();await new Promise(done=>server.httpServer.close(done));
}
