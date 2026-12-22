import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

// Script real inputs on three known playable paths and report time-weighted FPS.
// The three independently started legs are not a continuous cross-island walk.
const refs=process.argv.slice(2);assert.ok(refs.length,'Pass one or two absolute dist paths');
const desktop=process.env.ROUTE_DESKTOP==='1',skate=process.env.ROUTE_SKATE==='1',oneThumb=process.env.ROUTE_ONE_THUMB==='1',repeat=Number(process.env.ROUTE_REPEAT??2);
const graphics=(process.env.ROUTE_GRAPHICS??'').split(','),scene=process.env.ROUTE_SCENE||'noon';
const dims=desktop?{width:920,height:600}:{width:390,height:740};
const sites=[['playground',[32.5,-219.7,-3.01,.21]],['coast',[45,-125,-1.96,.23]],['harbour',[-200,-180.41,-1.835,.30]]];
const flags=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:flags});
const servers=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const round=n=>Math.round(n*10)/10;
const pct=(values,f)=>{values.sort((a,b)=>a-b);return values[Math.max(0,Math.ceil(f*values.length)-1)];};
try{
 const urls=[];
 for(const [i,dir] of refs.entries()){
  const port=4221+i,url=`http://127.0.0.1:${port}`;urls.push(url);
  servers.push(spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dir],{stdio:'ignore'}));
  for(let j=0;j<50;j++){try{if((await fetch(url)).ok)break;}catch{}await delay(80);}
 }
 for(let pass=0;pass<repeat;pass++)for(const build of (pass%2?[...urls.keys()].reverse():[...urls.keys()])){
  const c=await browser.newContext({viewport:dims,deviceScaleFactor:1,isMobile:!desktop,hasTouch:!desktop});
  const p=await c.newPage(),cdp=await c.newCDPSession(p);
  await p.goto(`${urls[build]}/?test&software&graphics=${encodeURIComponent(graphics[build]||'auto')}&scene=${encodeURIComponent(scene)}`);await p.waitForFunction(()=>window.__walk?.draws>0);
  if(oneThumb){assert.ok(!desktop,'one-thumb is a touch mode');await p.locator('#helpButton').tap();await p.locator('#oneThumb').tap();await p.locator('#closeHelp').tap();await p.waitForFunction(()=>window.__walk.oneThumb);}
  const old=await p.evaluate(()=>window.__walk.frames);await p.waitForFunction(n=>window.__walk.frames>=n+14,old);
  const rows=[];
  for(const [site,fixture] of sites){
   await p.evaluate(f=>window.__setWalkFixture(...f),fixture);
   if(skate){if(desktop)await p.keyboard.press('b');else await p.locator('#skateButton').tap();await p.waitForFunction(()=>window.__walk.skating);}
   const n=await p.evaluate(()=>window.__walk.frames);await p.waitForFunction(v=>window.__walk.frames>=v+5,n);
   const left=desktop?null:await p.locator('#movePad').boundingBox(),right=desktop||oneThumb?null:await p.locator('#viewPad').boundingBox();
   const move=desktop?null:{x:left.x+left.width*.5,y:left.y+left.height*.16,id:1};
   const tilt=desktop||oneThumb?null:{x:right.x+right.width*.5,y:right.y+right.height*.65,id:2};
   if(desktop)await p.keyboard.down('w');else await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});
   const start=await p.evaluate(()=>{
    window.__routeSamples=[];let last=-1;
    const sample=()=>{const samples=window.__routeSamples;if(!samples)return;const w=window.__walk;
     if(w.frames!==last){last=w.frames;samples.push([w.frameMs,w.draws,w.triangles]);}requestAnimationFrame(sample);};requestAnimationFrame(sample);
    return {at:performance.now(),frames:window.__walk.frames,x:window.__walk.x,z:window.__walk.z};
   });
   if(desktop){await p.mouse.move(440,310);await p.mouse.down();await p.mouse.move(440,342,{steps:4});await p.mouse.up();}
   else if(oneThumb){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...move,x:move.x+left.width*.075}]});}
   else{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move,tilt]});await delay(320);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[move,{...tilt,y:right.y+right.height*.5}]});}
   await p.waitForFunction(at=>performance.now()-at>=4000,start.at,{timeout:20000});
   const end=await p.evaluate(()=>{const w=window.__walk,samples=window.__routeSamples.slice(1);window.__routeSamples=null;return {at:performance.now(),frames:w.frames,x:w.x,z:w.z,samples};});
   if(desktop)await p.keyboard.up('w');else await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   const ms=end.at-start.at,frames=end.frames-start.frames,metres=Math.hypot(end.x-start.x,end.z-start.z);
   assert.ok(frames>=8&&metres>1.5,`${site}: ${frames} rendered frames and ${metres} m of movement`);
   rows.push({site,ms,frames,fps:round(frames*1000/ms),metres:round(metres),frameP95:round(pct(end.samples.map(s=>s[0]),.95)),medDraws:pct(end.samples.map(s=>s[1]),.5),medTriangles:pct(end.samples.map(s=>s[2]),.5)});
  }
  const ms=rows.reduce((sum,r)=>sum+r.ms,0),frames=rows.reduce((sum,r)=>sum+r.frames,0);
  console.log(JSON.stringify({build,pass:pass+1,mode:desktop?'desktop mouse/keyboard':oneThumb?'emulated one-thumb touch':'emulated phone touch',viewport:dims,activity:skate?'skating':'walking',renderer:'Chromium SwiftShader',scene,graphics:graphics[build]||'auto',pixelRatio:await p.evaluate(()=>window.__walk.ratio),ms:round(ms),frames,avgFps:round(frames*1000/ms),sites:rows}));await c.close();
 }
}finally{await browser.close();for(const s of servers)s.kill('SIGTERM');}
