import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const server=await preview({preview:{host:'127.0.0.1',port:0}});let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:180,height:220},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const original=window.requestAnimationFrame;let synthetic=performance.now(),last=-1;
  window.renderInterval=75;
  window.requestAnimationFrame=handler=>original.call(window,t=>{
   if(t!==last){last=t;synthetic+=window.renderInterval;}
   handler(synthetic);
  });
 });
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test&graphics=auto&start=green`);
 await page.waitForFunction(()=>window.__walk?.adaptiveStep>=1,undefined,{timeout:30000});
 const lower=await page.evaluate(()=>{window.renderInterval=23;return {step:window.__walk.adaptiveStep,ratio:window.__walk.ratio,frames:window.__walk.frames};});
 await page.waitForFunction(({step,frames})=>window.__walk.frames>frames+60&&window.__walk.adaptiveStep===step,lower);
 await page.waitForFunction(step=>window.__walk.adaptiveStep<step,lower.step,{timeout:85000});
 const restored=await page.evaluate(()=>({step:window.__walk.adaptiveStep,ratio:window.__walk.ratio,frames:window.__walk.frames}));
 assert.equal(restored.step,lower.step-1);assert.ok(restored.ratio>lower.ratio);assert.ok(restored.frames-lower.frames>300);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({lower,restored,frames:'synthetic frame-time inputs, not a performance measurement'}));
}finally{if(browser)await browser.close();await new Promise(r=>server.httpServer.close(r));}
