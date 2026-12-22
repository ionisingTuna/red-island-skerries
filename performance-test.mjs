import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

// Compare two local production builds on the same repeatable viewpoints and inputs.
// Chrome/SwiftShader numbers are not physical phone results.
const refs=process.argv.slice(2);assert.ok(refs.length,'Pass one or two absolute dist directories');
const repeat=Number(process.env.PERF_REPEAT??2),desktop=process.env.PERF_DESKTOP==='1';
const sites=[['playground',[35.4,-208.8,3.01,.30]],['coast',[158,-62,1.75,.22]],['harbour',[-218,-176.8,-1.675,.30]]];
const dims=desktop?{width:920,height:600}:{width:390,height:740};
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const mode=desktop?'keyboard-steer':'touch-look';
const servers=[];
try{
 const urls=[];
 for(const [i,dir] of refs.entries()){
  const port=4211+i,url=`http://127.0.0.1:${port}`;
  servers.push(spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dir],{stdio:'ignore'}));
  for(let j=0;j<50;j++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,80));}
  urls.push(url);
 }
 const quant=(values,q)=>{const a=values.slice().sort((a,b)=>a-b);return a[Math.min(a.length-1,Math.ceil(a.length*q)-1)];};
 for(let pass=0;pass<repeat;pass++)for(const index of (pass%2?[...urls.keys()].reverse():[...urls.keys()])){
  const context=await browser.newContext({viewport:dims,deviceScaleFactor:1,isMobile:!desktop,hasTouch:!desktop});
  const p=await context.newPage(),cdp=await context.newCDPSession(p);
  await p.goto(`${urls[index]}/?test&software`);await p.waitForFunction(()=>window.__walk?.draws>0);
  if(desktop){await p.keyboard.press('k');await p.waitForFunction(()=>window.__walk.keyboardSteering);}
  for(const [name,fixture] of sites){
   await p.evaluate(f=>window.__setWalkFixture(...f),fixture);
   await p.waitForFunction(t=>window.__walk.frames>t+7,await p.evaluate(()=>window.__walk.frames));
   const box=desktop?null:await p.locator('#viewPad').boundingBox();
   const press=desktop?()=>p.keyboard.down('ArrowRight'):()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.82,y:box.y+box.height*.50,id:1}]});
   const release=desktop?()=>p.keyboard.up('ArrowRight'):()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   const collected=p.evaluate(baseYaw=>new Promise((resolve,reject)=>{
    const start=performance.now(),items=[];let last=-1;
    function get(){
     const s=window.__walk,angle=s.yaw-baseYaw;
     if(s.frames!==last&&angle>.08){last=s.frames;items.push([s.frameMs,s.triangles,s.draws,s.cameraX,s.cameraY,s.cameraZ,s.displayYaw,s.renderCpuMs??null]);}
     if(angle>=6.28)return resolve(items);
     if(performance.now()-start>26000)return reject(new Error('Steering did not complete the test sweep'));
     requestAnimationFrame(get);
    }
    requestAnimationFrame(get);
   }),fixture[2]);
   await press();const items=await collected;await release();assert.ok(items.length>=16,name+': sample count');
   const cameraSteps=items.slice(1).map(([, , ,x,,z,yaw],i)=>{
    const [,,,a,,c,old]=items[i];return Math.abs(Math.hypot(x-fixture[0],z-fixture[1])-Math.hypot(a-fixture[0],c-fixture[1]))/Math.max(.01,Math.abs(yaw-old));
   });
   const round=n=>Math.round(n*10)/10;
   const row={build:index,pass:pass+1,mode,site:name,n:items.length,medianMs:round(quant(items.map(i=>i[0]),.5)),p95Ms:round(quant(items.map(i=>i[0]),.95)),triangles:quant(items.map(i=>i[1]),.5),draws:quant(items.map(i=>i[2]),.5),cameraRadialP95:round(quant(cameraSteps,.95))};
   if(items[0][7]!==null)row.renderCpuP95=round(quant(items.map(i=>i[7]),.95));
   console.log(JSON.stringify(row));
  }
  await context.close();
 }
}finally{await browser.close();for(const server of servers)server.kill('SIGTERM');}
