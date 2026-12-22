import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const dirs=process.argv.slice(2),shots=process.env.SHOT_DIR;
assert.ok(dirs.length,'Use one or two absolute Vite dist paths');
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const fixtures={harbour:[-220,-230,2.26,.17,13],aerial:[-178,-209,2.27,.46,24],street:[-184,-198,1.89,.018,7.7]};
const servers=[];
try{
 if(shots)await mkdir(shots,{recursive:true});
 for(let k=0;k<dirs.length;k++){
  const port=4275+k,url=`http://127.0.0.1:${port}`;
  servers.push(spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dirs[k]],{stdio:'ignore'}));
  for(let n=0;n<45;n++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,80));}
  for(const [phone,scenes] of [[false,['noon','golden','rain','night']],[true,['noon','night']]]){
   const c=await b.newContext({viewport:phone?{width:390,height:740}:{width:920,height:620},hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text());});
   const wait=async()=>{const seen=await p.evaluate(()=>window.__walk.frames);await p.waitForFunction(n=>window.__walk.frames>=n+2,seen);};
   for(const scene of scenes){
    await p.goto(url+`/?test&software&graphics=fast&scene=${scene}&start=harbour`);await p.waitForFunction(()=>window.__walk?.draws>0);
    for(const [view,f] of Object.entries(fixtures)){
     if(view!=='harbour'&&(scene!=='noon'||phone))continue;
     await p.evaluate(cam=>window.__setFlyFixture(...cam),f);await wait();
     const state=await p.evaluate(()=>window.__walk);assert.equal(state.scene,scene);assert.ok(state.flying);
     console.log(JSON.stringify({build:k,mode:phone?'phone':'desktop',scene,view,draws:state.draws,triangles:state.triangles,geometry:state.geometryCount,textures:state.textureCount}));
     if(shots)await p.screenshot({path:`${shots}/${k}-${phone?'phone':'desktop'}-${scene}-${view}.png`});
    }
   }
   assert.deepEqual(errors,[]);await c.close();
  }
 }
}finally{await b.close();for(const p of servers)p.kill();}
