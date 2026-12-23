import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4398,base=`http://127.0.0.1:${port}`,shots=process.env.SHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',process.env.HARBOUR_DIST??'dist'],{stdio:'ignore'});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
async function open(viewport,mobile=false){
 const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(base+'/?test&software&start=harbour&scene=noon');
 await page.waitForFunction(()=>window.__walk?.draws>0&&window.__walk.harbourProps?.placed===8);
 return page;
}
try{
 const desktop=await open({width:1000,height:650});
 const counts=await desktop.evaluate(()=>window.__walk.harbourProps);
 assert.deepEqual(counts,{sourceModels:3,instances:8,triangles:2759,modelBytes:141908,placed:8});
 await desktop.evaluate(()=>window.__setWalkFixture(-224,-174.6,-1.72,.3));
 await desktop.waitForTimeout(900);
 if(shots)await desktop.screenshot({path:`${shots}/harbour-props-desktop-noon.png`});
 const state=await desktop.evaluate(()=>window.__walk);
 console.log(JSON.stringify({mode:'desktop',draws:state.draws,triangles:state.triangles,harbourProps:counts}));
 await desktop.close();
 const phone=await open({width:390,height:740},true);
 await phone.evaluate(()=>window.__setWalkFixture(-224,-174.6,-1.72,.3));
 await phone.waitForTimeout(900);
 if(shots)await phone.screenshot({path:`${shots}/harbour-props-phone-noon.png`});
 const phoneState=await phone.evaluate(()=>window.__walk);
 console.log(JSON.stringify({mode:'phone',draws:phoneState.draws,triangles:phoneState.triangles,harbourProps:phoneState.harbourProps}));
 await phone.close();
 assert.deepEqual(errors,[]);
 console.log('PASS harbour props desktop and phone noon');
}finally{await browser.close();server.kill();}
