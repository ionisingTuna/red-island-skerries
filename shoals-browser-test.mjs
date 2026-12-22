import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const dir=resolve(process.argv[2]||'dist'),url='http://127.0.0.1:4282',shots=process.env.SHOT_DIR;
const s=spawn('python',['-m','http.server','4282','--bind','127.0.0.1','--directory',dir],{stdio:'ignore'});
let b;
try{
 if(shots)await mkdir(shots,{recursive:true});
 for(let k=0;k<35;k++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,75));}
 b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 for(const [phone,light] of [[true,'noon'],[true,'night'],[false,'noon'],[false,'golden'],[false,'rain'],[false,'night']]){
  const label=(phone?'phone-':'desktop-')+light,c=await b.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},isMobile:phone,hasTouch:phone,deviceScaleFactor:1}),p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text());});
  await p.goto(url+`/?test&software&graphics=auto&scene=${light}`);await p.waitForFunction(()=>window.__walk?.draws>0);
  const look=async(yaw,alt=8)=>{
   const n=await p.evaluate(([angle,height])=>{const n=window.__walk.frames;window.__setFlyFixture(-239,-152,angle,.65,height);return n;},[yaw,alt]);
   await p.waitForFunction(n=>window.__walk?.frames>=n+2,n);
   return p.evaluate(()=>{const {fishCount,draws,triangles,textureCount,geometryCount}=window.__walk;return {fishCount,draws,triangles,textureCount,geometryCount};});
  };
  const near=await look(0);assert.ok(near.fishCount>0,`${label}: visible school`);
  if(shots)await p.screenshot({path:`${shots}/${label}.png`});
  const away=await look(Math.PI);assert.equal(away.fishCount,0,`${label}: school is behind the camera`);
  if(shots&&phone&&light==='noon')await p.screenshot({path:`${shots}/${label}-away.png`});
  const back=await look(0);assert.ok(back.fishCount>0,`${label}: visible immediately after turning back`);
  const above=await look(0,35);assert.equal(above.fishCount,0,`${label}: altitude budget`);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({label,near,away,back,above}));await c.close();
 }
}finally{await b?.close();s.kill('SIGTERM');}
