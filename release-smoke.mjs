import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {verifyRelease} from './release.mjs';
import {readReleaseVersion} from './release-version.mjs';

assert.ok(process.argv[2],'Usage: npm run check:release -- <staged-release-directory>');
const dir=resolve(process.argv[2]),version=await readReleaseVersion();await verifyRelease(dir,version);
const server=await preview({build:{outDir:join(dir,'dist')},preview:{host:'127.0.0.1',port:0}});
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const options='?test&software&graphics=fast&start=harbour';
 const web=`http://127.0.0.1:${server.httpServer.address().port}/`;
 const offline=pathToFileURL(join(dir,'Red-Island-Skerries.html')).href;
 for(const [format,url] of [['web',web],['offline',offline]]){
  const p=await browser.newPage({viewport:format==='offline'?{width:390,height:740}:{width:920,height:620}}),errors=[],network=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
  await p.goto(url+options);await p.waitForFunction(()=>window.__walk?.draws>0);
  assert.equal(await p.locator('.hud-version').textContent(),`V${version}`);
  const start=await p.evaluate(()=>{const {spawn,scene,x,z}=window.__walk;return {spawn,scene,x,z};});
  assert.equal(start.spawn,'harbour');assert.equal(start.scene,'night');
  // The moving web check catches imported asset and listener failures after initial render.
  if(format==='web'){
   await p.keyboard.down('w');try{await p.waitForFunction(({x,z})=>Math.hypot(window.__walk.x-x,window.__walk.z-z)>.45,start);}finally{await p.keyboard.up('w');}
  }
  if(format==='offline')assert.deepEqual(network,[]);
  assert.deepEqual(errors,[]);await p.close();console.log(`PASS staged ${format} v${version}: Harbour, Night${format==='web'?', walks':', no HTTP requests'}`);
 }
}finally{await browser?.close();await new Promise((okay,bad)=>server.httpServer.close(e=>e?bad(e):okay()));}
