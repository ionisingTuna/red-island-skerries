import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { manowarOffset as at } from './manowar-layout.js';
const port=4267,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR,root=process.env.MANOWAR_DIST??'dist';
if(shots) await mkdir(shots,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',root],{stdio:'ignore'});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
async function open(viewport,mobile=false){
 const p=await b.newPage({viewport,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(base+'/?test&software&start=manowar&scene=noon');
 await p.waitForFunction(()=>window.__walk?.draws>0);
 return p;
}
try{
 const desk=await open({width:1000,height:650});
 await desk.evaluate(([x,z])=>window.__setWalkFixture(x-2.9,z-100.5,1.55,.10),[at.x,at.z]);
 await desk.waitForTimeout(420);
 if(shots) await desk.screenshot({path:`${shots}/courtlough-house-desktop.png`});
 const probe=await desk.evaluate(([x,z])=>[[17,-101],[-2.9,-100.5],[4,-101]].map(([a,b])=>window.__sceneProbe(x+a,z+b)),[at.x,at.z]);
 assert.deepEqual(probe.map(a=>a.blocked),[true,false,false]);
 await desk.close();
 const phone=await open({width:390,height:740},true);
 await phone.evaluate(([x,z])=>window.__setWalkFixture(x-16,z-92,1.28,.10),[at.x,at.z]);
 await phone.waitForTimeout(420);
 if(shots) await phone.screenshot({path:`${shots}/courtlough-house-phone.png`});
 await phone.close();
 assert.deepEqual(errors,[]);
 console.log('PASS Courtlough House desktop and phone roadside views, footprint and approach unchanged');
}finally{await b.close();server.kill();}
