import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const addr='http://127.0.0.1:4189', soft=process.env.SOFT_GL==='1', size=soft?{width:920,height:600}:{width:1280,height:800};
const daemon=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4189','--strictPort'],{stdio:'inherit'});
let browser;
const errors=[];
const shotDir=process.env.SHOT_DIR;
const label=(text)=>console.log(`PASS ${text}`);
const query=`?test=${soft?'&software':''}`;
const state=p=>p.evaluate(()=>window.__walk);
async function frame(p,steps=2){const a=await state(p);await p.waitForFunction(n=>window.__walk?.frames>=n,a.frames+steps,{timeout:45000});return await state(p);}
const settle=p=>p.waitForFunction(()=>window.__walk?.draws>0,undefined,{timeout:45000});
const open=async(p,url)=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await p.goto(url+query);await settle(p);};
const take=async(p,name)=>{if(shotDir)await p.screenshot({path:`${shotDir}/red-island-${name}.png`,timeout:55000});};
try{
 for(let i=0;i<44;i++){try{if((await fetch(addr)).ok)break;}catch{}await new Promise(r=>setTimeout(r,140));}
 if(shotDir)await mkdir(shotDir,{recursive:true});
 const exe=process.env.CHROME_PATH;
 browser=await chromium.launch({...(exe?{executablePath:exe}:{}),headless:true,args:soft?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]});
 const p=await browser.newPage({viewport:size,deviceScaleFactor:1});await open(p,addr);
 assert.equal((await state(p)).x,45);await take(p,'tower');label('desktop production build and character spawn');
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.x<43.75&&window.__walk.speed>2.8,undefined,{timeout:43000});await p.keyboard.up('w');const moved=await frame(p);assert.ok(moved.z>-125);label('real W key walks the 3D character');
 await p.keyboard.down('Shift');await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.speed>5.1,undefined,{timeout:43000});await p.keyboard.up('w');await p.keyboard.up('Shift');label('Shift increases walk speed');
 const before=await state(p);await p.mouse.move(420,310);await p.mouse.down();await p.mouse.move(260,345);await p.mouse.up();const turned=await frame(p);
 assert.ok(Math.abs(turned.yaw-before.yaw)>.35&&turned.pitch>before.pitch+.04);await p.mouse.wheel(0,-124);await frame(p);assert.ok((await state(p)).zoom<before.zoom);label('mouse drag changes yaw and pitch, wheel changes distance');
 await p.keyboard.press('m');assert.ok(await p.getByRole('dialog',{name:'Find your bearings'}).isVisible());await frame(p,1);await take(p,'map');
 await p.getByRole('button',{name:'The Springboards',exact:true}).click();assert.ok(await p.locator('#target').isVisible());assert.match(await p.locator('#targetDistance').innerText(),/\d+ m/);label('field map, landmark waypoint and distance');
 await p.keyboard.press('r');await frame(p);assert.equal((await state(p)).x,45);assert.equal((await state(p)).z,-125);label('reset restores the starting position');
 await p.evaluate(()=>window.__setWalkFixture(203,-123,Math.PI/2,.26));await frame(p);await p.keyboard.down('Shift');await p.keyboard.down('w');
 await p.waitForFunction(()=>window.__walk.shore<3.5,undefined,{timeout:43000});await frame(p,4);const coast=await state(p);await p.keyboard.up('w');await p.keyboard.up('Shift');
 assert.ok(coast.shore>.8&&coast.y>coast.water+.12);label('shore boundary prevents entering the Irish Sea');
 await p.evaluate(()=>window.__setWalkFixture(158,-62,1.75,.22));await frame(p,3);await take(p,'coast');
 await p.getByRole('button',{name:'Fly',exact:true}).click();await p.waitForFunction(()=>window.__walk.flying&&window.__walk.cameraY>39);const foot=await state(p);
 await p.keyboard.down('w');await p.waitForFunction(a=>Math.hypot(window.__walk.flyX-a.flyX,window.__walk.flyZ-a.flyZ)>15,foot);await p.keyboard.up('w');await take(p,'fly');
 await p.getByRole('button',{name:'Land at walking position'}).click();const landed=await frame(p);assert.ok(!landed.flying&&landed.x===foot.x&&landed.z===foot.z);label('Fly crosses the coast quickly; Land restores the saved walking spot');
 await p.close();
 const m=await browser.newPage({viewport:{width:390,height:740},deviceScaleFactor:1,hasTouch:true,isMobile:true});await open(m,addr);
 const cdp=await m.context().newCDPSession(m);
 async function twoSticks(horizontal,vertical,moving=true){
  const l=await m.locator('#movePad').boundingBox(),r=await m.locator('#viewPad').boundingBox();
  const ps=[];if(moving)ps.push({x:l.x+l.width*.50,y:l.y+l.height*.17,id:1});
  if(horizontal||vertical)ps.push({x:r.x+r.width*(.5+horizontal*.31),y:r.y+r.height*(.5+vertical*.31),id:2});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:ps});
 }
 const from=await state(m);
 await twoSticks(1,0);await m.waitForFunction(a=>window.__walk.yaw>a.yaw+.17&&Math.hypot(window.__walk.x-a.x,window.__walk.z-a.z)>.20,from);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const hold=await state(m);await twoSticks(-1,0,false);await m.waitForFunction(a=>window.__walk.yaw<a-.15,hold.yaw);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const lookFrom=await state(m);await twoSticks(0,-1,false);await m.waitForFunction(a=>window.__walk.pitch<a-.12,lookFrom.pitch);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 label('portrait multitouch turns right while walking; left and up look as expected');
 await m.getByRole('button',{name:'Enable audio'}).tap();await m.waitForFunction(()=>window.__walk.audio.enabled&&window.__walk.audio.status==='running');
 await m.getByRole('button',{name:'Sprint',exact:true}).tap();await twoSticks(0,0);await m.waitForFunction(()=>window.__walk.speed>5.3&&window.__walk.audio.steps>0);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const stopped=await frame(m,3),again=await frame(m,3);assert.ok(Math.hypot(again.x-stopped.x,again.z-stopped.z)<.02);label('touch Sprint increases pace and enabled audio emits footstep events; release stops');
 await m.getByRole('button',{name:'Mute audio'}).tap();assert.equal(await m.getByRole('button',{name:'Enable audio'}).getAttribute('aria-pressed'),'false');
 const d=await state(m);await m.getByRole('button',{name:'Zoom in'}).tap();await m.waitForFunction(zoom=>window.__walk.zoom<zoom,d.zoom);await take(m,'phone');
 await m.setViewportSize({width:740,height:390});await frame(m,3);await take(m,'landscape');
 const boxes=await m.evaluate(()=>Object.fromEntries(['mapButton','flyButton','movePad','viewPad','runButton'].map(id=>{const b=document.getElementById(id).getBoundingClientRect();return [id,[b.x,b.y,b.right,b.bottom,innerWidth,innerHeight]];})));for(const entry of Object.values(boxes))assert.ok(entry[0]>=0&&entry[1]>=0&&entry[2]<=entry[4]&&entry[3]<=entry[5]);label('phone portrait and landscape keep touch controls in bounds');await m.close();
 if(process.env.OFFLINE_HTML){
  const c=await browser.newContext({offline:true,viewport:{width:700,height:460},deviceScaleFactor:1});const f=await c.newPage();const remote=[];f.on('request',r=>{if(/^https?:/i.test(r.url()))remote.push(r.url());});
  await open(f,pathToFileURL(process.env.OFFLINE_HTML).href);await f.keyboard.down('w');await f.waitForFunction(()=>window.__walk.x<44.5,undefined,{timeout:43000});await f.keyboard.up('w');assert.deepEqual(remote,[]);await c.close();label('standalone HTML runs from disk offline, with keyboard play and zero HTTP requests');
 }
 assert.deepEqual(errors,[]); label('no runtime or WebGL console errors');
}finally{await browser?.close();daemon.kill('SIGTERM');}
