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
async function visibleFps(p){
 const meter=p.locator('#fps');await p.waitForFunction(()=>/^\d+ FPS$/.test(document.querySelector('#fps')?.textContent));
 assert.ok(await meter.isVisible());const b=await meter.boundingBox(),v=p.viewportSize();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=v.width&&b.y+b.height<=v.height);
}
const take=async(p,name)=>{if(shotDir)await p.screenshot({path:`${shotDir}/red-island-${name}.png`,timeout:55000});};
 const scenery=p=>p.evaluate(()=>window.__grassState());
 function matchTufts(a,b){const ids=new Map(a.sample.map(t=>[t.slice(0,3).join(','),t]));const same=b.sample.filter(t=>ids.has(t.slice(0,3).join(',')));assert.ok(same.length>6,'retained nearby grass samples');for(const t of same)assert.deepEqual(t,ids.get(t.slice(0,3).join(',')));assert.ok(a.fadeEnd<a.tile*(a.fadeEnd>15?3:2),'grass is invisible before a tile can disappear');}
 const grassFixture=async p=>{await p.evaluate(()=>{const candidates=[[72,-131,Math.PI/2],[97,-128,Math.PI/2],[101,-144,Math.PI/2],[97,-103,Math.PI/2]];for(const f of candidates)try{window.__setWalkFixture(...f);return;}catch{}throw new Error('No scenery fixture is on playable ground');});await frame(p);};
const harbourOnly=process.env.TEST_GROUP==='harbour',focusOnly=process.env.TEST_GROUP==='focus',skateOnly=process.env.TEST_GROUP==='skate',touchOptionsOnly=process.env.TEST_GROUP==='touch-options',landscapeHUDOnly=process.env.TEST_GROUP==='landscape-hud';
async function verifyLandscapeHud(p){
 for(const [width,height] of [[740,390],[568,320],[667,375],[932,430]]){
  await p.setViewportSize({width,height});await frame(p,2);
  for(const large of [false,true]){
   await p.evaluate(v=>document.body.classList.toggle('large-labels',v),large);
   const {covered,overlap,challengeOverlap}=await p.evaluate(()=>{
    const compass=document.querySelector('#compass'),fps=document.querySelector('#fps').getBoundingClientRect();
    const box=compass.getBoundingClientRect();
    const overlap=[...document.querySelectorAll('#location,.tools button,#movementActions button:not([hidden])')].filter(el=>{
     if(!el.checkVisibility())return false;
     const b=el.getBoundingClientRect();return b.left<box.right&&b.right>box.left&&b.top<box.bottom&&b.bottom>box.top;
    }).map(el=>el.id);
    const covered=[fps.left+2,fps.right-2].some(x=>document.elementFromPoint(x,(fps.top+fps.bottom)/2)?.closest('button')!==compass);
    const challengeOverlap=['trialHud','parkourHud'].filter(id=>{
     const hud=document.getElementById(id),before=hud.hidden;hud.hidden=false;
     const r=hud.getBoundingClientRect();hud.hidden=before;
     return r.left<box.right&&r.right>box.left&&r.top<box.bottom&&r.bottom>box.top;
    });
    return {covered,overlap,challengeOverlap};
   });
   assert.ok(!covered&&!overlap.length&&!challengeOverlap.length,`compass obscured at ${width} × ${height} (large labels ${large}): ${[...overlap,...challengeOverlap]}`);
  }
  await p.evaluate(()=>document.body.classList.remove('large-labels'));
  await p.locator('#compass').tap();
  await take(p,`landscape-hud-${width}`);
 }
 await p.setViewportSize({width:390,height:740});await frame(p,2);
 await visibleFps(p);label('phone landscape compass and FPS remain visible and tappable across four widths, including with large labels');
}
async function verifyFocusAndGait(p){
 const press=key=>p.keyboard.press(key),sound=p.locator('#soundButton'),steer=p.locator('#steerButton');
 const active=()=>p.evaluate(()=>document.activeElement?.tagName+':'+document.activeElement?.id);
 const wall=await p.evaluate(()=>window.__findVaultFixture());assert.ok(wall);
 await p.evaluate(f=>window.__setWalkFixture(...f),wall);await frame(p);
 await sound.click();assert.equal(await active(),'CANVAS:');const muted=await sound.getAttribute('aria-pressed');
 await press('Space');await frame(p,3);assert.equal((await state(p)).lastVault,'jump');assert.equal(await sound.getAttribute('aria-pressed'),muted);await p.waitForFunction(()=>!window.__walk.parkour);
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.parkour);await p.keyboard.up('w');
 await p.waitForFunction(()=>!window.__walk.parkour);label('mouse click returns focus to game; walking input auto-vaults without retoggling audio');
 await steer.click();assert.equal(await active(),'CANVAS:');assert.equal(await steer.getAttribute('aria-pressed'),'true');
 await press('Space');assert.equal(await steer.getAttribute('aria-pressed'),'true');await p.waitForFunction(()=>!window.__walk.parkour);
 await steer.focus();await press('Space');assert.equal(await steer.getAttribute('aria-pressed'),'false');assert.equal(await active(),'BUTTON:steerButton');
 await press('Enter');assert.equal(await steer.getAttribute('aria-pressed'),'true');assert.equal(await active(),'BUTTON:steerButton');
 label('mouse steering toggle releases focus; keyboard Space and Enter still activate it and keep focus');
 for(const [id,state] of [['#flyButton','flying'],['#skateButton','skating']]){
  const b=p.locator(id);await b.click();assert.equal(await active(),'CANVAS:');await p.waitForFunction(s=>window.__walk[s],state);
  await press('Space');assert.equal(await b.getAttribute('aria-pressed'),'true');await b.click();
 }
 await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));const start=await frame(p);
 await p.keyboard.down('w');await p.waitForFunction(x=>window.__walk.x<x-.9,start.x);const moving=await state(p);
 await p.keyboard.up('w');await p.waitForFunction(()=>window.__walk.speed<.03);const idle=await frame(p);
 assert.notEqual(start.gait,moving.gait);const settled=await frame(p,6);assert.equal(idle.gait,settled.gait);
 await p.keyboard.down('s');await p.waitForFunction(x=>window.__walk.x>x+.45,idle.x);const back=await state(p);await p.keyboard.up('s');
 assert.ok((idle.gait-back.gait+1)%1>.1&&(idle.gait-back.gait+1)%1<.4,'turntable reverse gait while backpedalling');
 label('real forward and backward movement drives the visual cycle; phase stops at rest');await take(p,'focus-and-gait');
}
async function verifySkateSurfaces(p){
 const grounds=[['concrete',[-203.5,-179.30,-1.835,.28]],['gravel',[32.4,-218.5,-3.01,.32]],['grass',[65,-140,0,.30]]],speeds=[];
 for(const [name,f] of grounds){
  await p.evaluate(v=>window.__setWalkFixture(...v),f);await p.keyboard.press('b');
  await p.waitForFunction(n=>window.__walk.skating&&window.__walk.boardGround===n,name);
  const start=(await state(p)).simulationSeconds;
  await p.keyboard.down('w');await p.waitForFunction(t=>window.__walk.simulationSeconds-t>.66&&window.__walk.boardPush>.4,start);
  const moved=await state(p);assert.equal(moved.boardGround,name);speeds.push(moved.boardSpeed);
  if(name==='concrete'){assert.ok(await p.locator('#skateHint').isVisible()&&!await p.locator('#regularHint').isVisible());if(shotDir)await p.waitForFunction(()=>Math.sin(window.__walk.boardPhase)>.82);await take(p,'board-push');}
  await p.keyboard.up('w');
  if(name==='concrete'){
   await p.waitForFunction(()=>window.__walk.boardPush<.14&&window.__walk.boardSpeed>1);
   await take(p,'board-coast');await p.keyboard.down('s');await p.waitForFunction(()=>window.__walk.boardBrake>.55);
   await take(p,'board-brake');await p.waitForFunction(()=>window.__walk.boardSpeed===0);await p.keyboard.up('s');
  }
 }
 assert.ok(speeds[0]>speeds[1]+.3&&speeds[1]>speeds[2]+.25,`progressively slower board pickup: ${speeds.join(', ')}`);
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.boardSpeed>1.85);
 await p.keyboard.down('d');await p.waitForFunction(()=>window.__walk.boardLean<-.33);
 await take(p,'board-turn');await p.keyboard.up('d');await p.keyboard.up('w');
 await p.waitForFunction(()=>Math.abs(window.__walk.boardLean)<.12&&window.__walk.boardPush<.12);
 label('board rolls fastest on paved pier, then gravel and grass; push, coast, lean and brake react to real inputs');
}
async function crossPier(p,{move,stop},{suffix,edge=false}={}){
 await p.evaluate(()=>window.__setWalkFixture(-200.0,-180.41,-1.835,.30));await frame(p,2);
 if(suffix)await take(p,'harbour-approach-'+suffix);
 const samples=async(x)=>p.waitForFunction(x=>window.__walk.x<x,x,{timeout:45000});
 await move();await samples(-208.5);await stop();
 // A normal turn at the bend, without relocating the walker.
 await p.evaluate(()=>window.__turnWalkFixture(-1.675));await frame(p,2);
 await move();await samples(-218);if(suffix)await take(p,'harbour-join-'+suffix);
 await samples(-227);await stop();const onDeck=await frame(p,3);if(suffix)await take(p,'harbour-deck-'+suffix);
 assert.ok(onDeck.y>1.2&&onDeck.y<1.5);assert.ok(onDeck.cameraY>onDeck.y+1);
 if(edge){await p.evaluate(()=>window.__turnWalkFixture(Math.PI));await move();await p.waitForFunction(()=>window.__walk.z>-172.9);const rim=await frame(p,7);await stop();assert.ok(rim.z<-171.5&&rim.y>1.15,'pier edge does not permit entering water');}
}
try{
 for(let i=0;i<44;i++){try{if((await fetch(addr)).ok)break;}catch{}await new Promise(r=>setTimeout(r,140));}
 if(shotDir)await mkdir(shotDir,{recursive:true});
 const exe=process.env.CHROME_PATH;
 browser=await chromium.launch({...(exe?{executablePath:exe}:{}),headless:true,args:soft?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]});
 if(process.env.TEST_GROUP!=='mobile'&&!touchOptionsOnly&&!landscapeHUDOnly){
 const p=await browser.newPage({viewport:size,deviceScaleFactor:1});await open(p,addr);await visibleFps(p);
 if(skateOnly){await verifySkateSurfaces(p);}
 else if(focusOnly){await verifyFocusAndGait(p);}
 else if(harbourOnly){await crossPier(p,{move:()=>p.keyboard.down('w'),stop:()=>p.keyboard.up('w')},{suffix:"desktop",edge:true});label('desktop keyboard walks from Harbour Road onto the pier and cannot walk into the sea');}
 else {
 assert.equal((await state(p)).x,45);assert.equal((await state(p)).model,'rigged');assert.ok((await state(p)).routes>=3);await take(p,'tower');label('desktop production build and character spawn');
 assert.equal((await state(p)).audio.enabled,false);
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.audio.enabled&&window.__walk.audio.status==='running');
 await p.waitForFunction(()=>window.__walk.x<43.75&&window.__walk.speed>2.8,undefined,{timeout:43000});await p.keyboard.up('w');const moved=await frame(p);assert.ok(moved.z>-125);label('real W key walks the 3D character');
 await p.keyboard.down('Shift');await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.speed>7.75,undefined,{timeout:43000});await p.keyboard.up('w');await p.keyboard.up('Shift');label('Shift increases walk speed');
 const before=await state(p);await p.mouse.move(420,310);await p.mouse.down();await p.mouse.move(260,345);await p.mouse.up();const turned=await frame(p);
 assert.ok(turned.yaw<before.yaw-.35&&turned.pitch>before.pitch+.04);await p.mouse.wheel(0,-124);await frame(p);assert.ok((await state(p)).zoom<before.zoom);label('mouse drag changes yaw and pitch, wheel changes distance');
 await p.keyboard.press('m');assert.ok(await p.getByRole('dialog',{name:'Find your bearings'}).isVisible());await frame(p,1);await take(p,'map');
 await p.getByRole('button',{name:'The Springboards',exact:true}).click();assert.ok(await p.locator('#target').isVisible());assert.match(await p.locator('#targetDistance').innerText(),/\d+ m/);const targetBox=await p.locator('#target').boundingBox(),steerBox=await p.locator('#steerButton').boundingBox();assert.ok(targetBox.y>=steerBox.y+steerBox.height,'waypoint label does not cover keyboard toggle');label('field map, landmark waypoint and distance');
 const prior=await state(p);await p.keyboard.press('r');const next=await frame(p);assert.ok(Math.hypot(next.x-prior.x,next.z-prior.z)>22&&next.shore>3.5);assert.ok(next.npc.some((val,i)=>Math.hypot(val.x-prior.npc[i].x,val.z-prior.npc[i].z)>.02));label('random spawn changes to another mapped path; route visitors move');
 await p.evaluate(()=>window.__setWalkFixture(203,-123,Math.PI/2,.26));await frame(p);await p.keyboard.down('Shift');await p.keyboard.down('w');
 await p.waitForFunction(()=>window.__walk.shore<3.5,undefined,{timeout:43000});await frame(p,4);const coast=await state(p);await p.keyboard.up('w');await p.keyboard.up('Shift');
 assert.ok(coast.shore>.8&&coast.y>coast.water+.12);label('shore boundary prevents entering the Irish Sea');
 await p.evaluate(()=>window.__setWalkFixture(158,-62,1.75,.22));await frame(p,3);await take(p,'coast');
 await p.getByRole('button',{name:'Fly',exact:true}).click();await p.waitForFunction(()=>window.__walk.flying&&window.__walk.cameraY>39);const foot=await state(p);
 await p.keyboard.down('w');await p.waitForFunction(a=>Math.hypot(window.__walk.flyX-a.flyX,window.__walk.flyZ-a.flyZ)>15,foot);await p.keyboard.up('w');await take(p,'fly');
 await p.getByRole('button',{name:'Land at walking position'}).click();const landed=await frame(p);assert.ok(!landed.flying&&landed.x===foot.x&&landed.z===foot.z);label('Fly crosses the coast quickly; Land restores the saved walking spot');
 await p.evaluate(()=>window.__setWalkFixture(-254,-174,Math.PI,.45));await frame(p,3);await take(p,'harbour');assert.ok((await state(p)).y>1);
 await p.evaluate(()=>window.__setWalkFixture(212,-211,1.28,.52));await frame(p,3);assert.ok((await state(p)).fishCount>0);await take(p,'fish');label('mapped harbour deck supports walking and near-shore fish render');
 await grassFixture(p);const g0=await scenery(p),gStart=await state(p);
 await p.keyboard.down('Shift');await p.keyboard.down('w');await p.waitForFunction(x=>Math.floor(window.__walk.x/7)!==x,Math.floor(gStart.x/7),{timeout:35000});await p.keyboard.up('w');await p.keyboard.up('Shift');await frame(p,1);
 const g1=await scenery(p);matchTufts(g0,g1);await take(p,'grass-desktop');label('desktop sprint crosses a grass tile seam without changing retained tuft transforms or their colours');
 const f=await p.evaluate(()=>[window.__sceneProbe(36.76,-179.54),window.__sceneProbe(32.10,-216.90),window.__sceneProbe(48.07,-203.91)]);
 assert.ok(f[0].blocked&&f[0].vaultable===0&&!f[1].blocked&&!f[2].blocked);
 await p.evaluate(()=>window.__setWalkFixture(32.5,-219.7,-3.01,.21));await frame(p,3);await take(p,'fence-entrance');
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__walk.z>-215);await p.keyboard.up('w');
 await p.evaluate(()=>window.__setWalkFixture(35.4,-208.8,3.01,.30));await frame(p,3);await take(p,'playground');
 await p.evaluate(()=>window.__setWalkFixture(44.8,-125,-1.96,.43));await frame(p,3);await take(p,'grounded-shadow');
 label('playground fence joints block movement; mapped path connections remain open; playground and contact shadow captured');
 const keySession=await p.context().newCDPSession(p);
 const key=(type,code,key)=>keySession.send('Input.dispatchKeyEvent',{type,code,key});
 await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));await frame(p);
 await key('keyDown','KeyW',',');await p.waitForFunction(()=>window.__walk.x<44&&window.__walk.speed>2.9);await key('keyUp','KeyW',',');
 await p.waitForFunction(()=>!window.__walk.pressed.includes('w')&&window.__walk.speed<.1);
 const dv=await state(p);await key('keyDown','KeyE','.');await p.waitForFunction(v=>window.__walk.yaw>v+.17,dv.yaw);await key('keyUp','KeyE','.');
 await key('keyDown','KeyF','u');await key('keyUp','KeyF','u');await p.waitForFunction(()=>window.__walk.flying);await key('keyDown','KeyF','u');await key('keyUp','KeyF','u');await p.waitForFunction(()=>!window.__walk.flying);
 await key('keyDown','KeyB','x');await key('keyUp','KeyB','x');await p.waitForFunction(()=>window.__walk.skating);await key('keyDown','KeyB','x');await key('keyUp','KeyB','x');
 const dvSpawn=await state(p);await key('keyDown','KeyR','p');await key('keyUp','KeyR','p');await p.waitForFunction(v=>Math.hypot(window.__walk.x-v.x,window.__walk.z-v.z)>22,dvSpawn);
 label('Dvorak events with physical W/E/F/B/R codes move, look, fly, skate and respawn without setup; QWERTY is tested above');
 // Run the same mouse-free sequence with layouts that resolve to different glyphs.
 const steering=p.locator('#steerButton');assert.equal(await steering.getAttribute('aria-pressed'),'false');
 await steering.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>window.__walk.keyboardSteering);
 assert.equal(await steering.getAttribute('aria-pressed'),'true');await p.keyboard.press('k');await p.waitForFunction(()=>!window.__walk.keyboardSteering);
 const sequence=async (down,up,press,layout)=>{
  const read=()=>state(p);const wait=(fn,value)=>p.waitForFunction(fn,value,{timeout:43000});
  await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));await frame(p);
  await press('k');await wait(()=>window.__walk.keyboardSteering);const before=await read();
  await down('a');await wait(y=>window.__walk.yaw<y-.23,before.yaw);await up('a');const left=await frame(p,4);
  assert.ok(Math.hypot(left.x-before.x,left.z-before.z)<.025,layout+' steering does not strafe');
  const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  assert.ok(angle(left.face,Math.PI-left.yaw)<.02,layout+' rider faces steering direction');
  assert.ok(angle(Math.atan2(left.x-left.cameraX,left.cameraZ-left.z),left.displayYaw)<.02,layout+' camera sits behind rider');
  await down('d');await wait(v=>window.__walk.yaw>v+.10,left.yaw);await up('d');
  await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));await frame(p);
  await down('w');await wait(()=>window.__walk.x<43.7&&window.__walk.speed>2.75);await up('w');await wait(()=>window.__walk.speed<.10);
  const walked=await read();await down('s');await wait(x=>window.__walk.x>x+.62,walked.x);await up('s');await wait(()=>window.__walk.speed<.10);
  await down('Shift');await down('w');await wait(()=>window.__walk.speed>7.5);await up('w');await up('Shift');await wait(()=>window.__walk.speed<.10);
  await p.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));await frame(p);
  await press('b');await wait(()=>window.__walk.skating);await down('w');await wait(()=>window.__walk.boardSpeed>2.2);
  const board=await read();await down('d');await wait(y=>window.__walk.yaw>y+.13,board.yaw);await up('d');await up('w');
  const coast=await read();assert.ok(coast.boardSpeed>1.5);await down('s');await wait(()=>window.__walk.boardSpeed<.1);await up('s');
  await press('b');await wait(()=>!window.__walk.skating);const ground=await read();
  await press('f');await wait(()=>window.__walk.flying);const air=await read();
  await down('ArrowLeft');await wait(y=>window.__walk.yaw<y-.25,air.yaw);await up('ArrowLeft');
  await down('ArrowUp');await wait(v=>Math.hypot(window.__walk.flyX-v.flyX,window.__walk.flyZ-v.flyZ)>10,air);await up('ArrowUp');
  await press('f');await wait(()=>!window.__walk.flying);const landed=await read();assert.equal(landed.x,ground.x);assert.equal(landed.z,ground.z);
  if(layout==='QWERTY')await take(p,'keyboard');
  await press('k');await wait(()=>!window.__walk.keyboardSteering);
  label(layout+' keyboard-only toggle, left/right steering and grounded follow camera, forward/reverse, Shift sprint, skate acceleration/steering/brake, and arrow-key fly/land');
 };
 await sequence(s=>p.keyboard.down(s),s=>p.keyboard.up(s),s=>p.keyboard.press(s),'QWERTY');
 const dvKeys={k:['KeyK','t'],a:['KeyA','a'],d:['KeyD','e'],w:['KeyW',','],s:['KeyS','o'],b:['KeyB','x'],f:['KeyF','u'],Shift:['ShiftLeft','Shift'],ArrowLeft:['ArrowLeft','ArrowLeft'],ArrowUp:['ArrowUp','ArrowUp']};
 const dvDown=async s=>keySession.send('Input.dispatchKeyEvent',{type:'keyDown',code:dvKeys[s][0],key:dvKeys[s][1],modifiers:s==='Shift'?8:0});
 const dvUp=s=>keySession.send('Input.dispatchKeyEvent',{type:'keyUp',code:dvKeys[s][0],key:dvKeys[s][1]});
 await sequence(dvDown,dvUp,async s=>{await dvDown(s);await dvUp(s);},'Dvorak');
 }await p.close();}
 if(process.env.TEST_GROUP!=='desktop'&&!focusOnly&&!skateOnly){
 const m=await browser.newPage({viewport:{width:390,height:740},deviceScaleFactor:1,hasTouch:true,isMobile:true});await open(m,addr);await visibleFps(m);
 assert.ok(!await m.locator('#steerButton').isVisible());
 const cdp=await m.context().newCDPSession(m);
 async function twoSticks(horizontal,vertical,moving=true){
  const l=await m.locator('#movePad').boundingBox(),r=await m.locator('#viewPad').boundingBox();
  const ps=[];if(moving)ps.push({x:l.x+l.width*.50,y:l.y+l.height*.17,id:1});
  if(horizontal||vertical)ps.push({x:r.x+r.width*(.5+horizontal*.31),y:r.y+r.height*(.5+vertical*.31),id:2});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:ps});
 }
 const end=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const live=()=>m.waitForFunction(()=>window.__walk.joysticks[0]&&window.__walk.joysticks[1]);
 const point=async (id,fx=.5,fy=.5)=>{const b=await m.locator('#'+id).boundingBox();assert.ok(b,id);return{x:b.x+b.width*fx,y:b.y+b.height*fy};};
 async function add(id,options={}){
  const {move=true,look=true,dir=0}=options,ps=[];
  if(move)ps.push({...await point('movePad',.5,dir===-1?.83:.17),id:1});
  if(look)ps.push({...await point('viewPad',.5,.5),id:2});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:ps});
  await m.waitForFunction(a=>window.__walk.joysticks[0]===a[0]&&window.__walk.joysticks[1]===a[1],[move,look]);
  const center=await point(id);const hit=await m.evaluate(p=>document.elementFromPoint(p.x,p.y)?.closest('button')?.id,center);assert.equal(hit,id,'button is not covered: '+id);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[...ps,{...center,id:3}]});
 }
 if(landscapeHUDOnly){await verifyLandscapeHud(m);}
 else if(touchOptionsOnly){
  const settings=async()=>{await m.locator('#helpButton').tap();await m.waitForFunction(()=>document.getElementById('helpDialog').open);};
  const done=async()=>{await m.locator('#closeHelp').tap();await m.waitForFunction(()=>!document.getElementById('helpDialog').open);};
  const touch=(id,x,y,type='touchStart')=>point(id,x,y).then(p=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{...p,id:1}]}));
  await m.evaluate(()=>window.__setWalkFixture(65,-140,0,.28));await frame(m);
  await touch('movePad',.70,.5);const normal=await frame(m,3);assert.ok(normal.stickMove[0]>.45&&normal.stickMove[0]<.65);await end();
  await settings();assert.ok(await m.locator('#touchOptions').isVisible());await take(m,'phone-controls');
  await m.locator('#touchMove').press('Home');await m.locator('#touchLook').press('End');await m.locator('#touchDead').press('End');assert.equal(await m.locator('#touchMoveValue').textContent(),'50%');await done();
  await touch('movePad',.58,.5);const dead=await frame(m,3);assert.deepEqual(dead.stickMove,[0,0]);await end();
  await touch('movePad',.70,.5);const quiet=await frame(m,3);assert.ok(quiet.stickMove[0]<normal.stickMove[0]*.50&&quiet.stickMove[0]>.12);await end();
  await touch('viewPad',.70,.5);const responsive=await frame(m,3);assert.ok(responsive.stickLook[0]>.55);await end();
  await m.reload();await settle(m);await frame(m);assert.deepEqual((await state(m)).touchOptions,{move:50,look:150,dead:35,oneThumb:false});
  label('move and look sensitivity and dead zone apply to real sticks and survive reload');
  await settings();await m.locator('#resetTouch').tap();assert.equal(await m.locator('#touchMoveValue').textContent(),'100%');
  await m.locator('#oneThumb').tap();assert.equal(await m.locator('#oneThumb').isChecked(),true);await done();
  await m.evaluate(()=>window.__setWalkFixture(65,-140,0,.28));const begin=await frame(m);
  assert.ok(begin.oneThumb&&!await m.locator('#viewPad').isVisible());
  await touch('movePad',.8,.30);await m.waitForFunction(a=>window.__walk.yaw>a.yaw+.45&&window.__walk.displayYaw>a.yaw+.34&&Math.hypot(window.__walk.x-a.x,window.__walk.z-a.z)>.8,begin);
  await take(m,'one-thumb-ground');await end();await m.waitForFunction(()=>window.__walk.speed<.14);
  const beforeFly=await state(m);await m.locator('#flyButton').tap();await m.waitForFunction(()=>window.__walk.flying&&!window.__walk.oneThumb);assert.ok(await m.locator('#viewPad').isVisible());
  await m.locator('#flyButton').tap();await m.waitForFunction(()=>!window.__walk.flying&&window.__walk.oneThumb);assert.ok(!await m.locator('#viewPad').isVisible());assert.ok(Math.abs((await state(m)).x-beforeFly.x)<.04);
  await m.evaluate(()=>window.__setWalkFixture(65,-140,0,.28));await m.locator('#skateButton').tap();
  await touch('movePad',.5,.17);await m.waitForFunction(()=>window.__walk.skating&&window.__walk.boardSpeed>1.6);
  await touch('movePad',.5,.83,'touchMove');await m.waitForFunction(()=>window.__walk.boardBrake>.34);await m.waitForFunction(()=>window.__walk.boardSpeed<.07);await end();
  await m.setViewportSize({width:760,height:390});await frame(m,2);await take(m,'one-thumb-landscape');assert.ok(await m.locator('#movePad').isVisible()&&!await m.locator('#viewPad').isVisible());
  await settings();await m.locator('#resetTouch').tap();await done();assert.ok(await m.locator('#viewPad').isVisible());assert.equal((await state(m)).oneThumb,false);
  label('one-thumb guides camera while walking, brakes a skateboard, keeps two flight sticks and resets in landscape');
 }else if(harbourOnly){await crossPier(m,{move:()=>twoSticks(0,0),stop:end},{suffix:"phone"});label('simulated phone joystick walks the Harbour Road approach and onto the pier');}
 else {
 const from=await state(m);assert.equal(from.audio.enabled,false);
 await twoSticks(1,0);await m.waitForFunction(a=>window.__walk.yaw>a.yaw+.17&&Math.hypot(window.__walk.x-a.x,window.__walk.z-a.z)>.20,from);await end();
 const hold=await state(m);await twoSticks(-1,0,false);await m.waitForFunction(a=>window.__walk.yaw<a-.15,hold.yaw);await end();
 const lookFrom=await state(m);await twoSticks(0,-1,false);await m.waitForFunction(a=>window.__walk.pitch<a-.12,lookFrom.pitch);await end();
 label('portrait multitouch turns right while walking; left and up look as expected');
 await m.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.23));
 await m.waitForFunction(()=>window.__walk.audio.enabled&&window.__walk.audio.status==='running');
 await add('soundButton');await live();await end();await m.waitForFunction(()=>!window.__walk.audio.enabled);
 await add('soundButton');await live();await end();await m.waitForFunction(()=>window.__walk.audio.enabled&&window.__walk.audio.status==='running');
 await add('runButton');await m.waitForFunction(()=>window.__walk.speed>7.55&&window.__walk.audio.steps>0);await live();await end();
 await m.waitForFunction(()=>window.__walk.speed<.04);const stopped=await state(m),again=await frame(m,3);assert.ok(Math.hypot(again.x-stopped.x,again.z-stopped.z)<.025);label('concurrent touch Audio and Sprint work; faster sprint emits steps and releasing stops');
 await add('soundButton',{move:false});await m.waitForFunction(()=>window.__walk.joysticks[1]);await end();await m.waitForFunction(()=>!window.__walk.audio.enabled);
 await add('runButton',{move:false});await m.waitForFunction(()=>document.getElementById('runButton').ariaPressed==='false');await end();
 const d=await state(m);await add('zoomIn');await live();await m.waitForFunction(zoom=>window.__walk.zoom<zoom,d.zoom);await end();
 const closer=await state(m);await add('zoomOut',{look:false});await m.waitForFunction(zoom=>window.__walk.zoom>zoom&&window.__walk.joysticks[0],closer.zoom);await end();label('both zoom buttons work while a stick is held');
 await m.evaluate(()=>window.__setWalkFixture(45,-125,-1.96,.28));
 await add('skateButton');await m.waitForFunction(()=>window.__walk.skating&&window.__walk.boardSpeed>1.5);await live();await take(m,'skate');await end();
 const roll=await state(m);await frame(m,3);assert.ok((await state(m)).boardSpeed>0&&Math.hypot((await state(m)).x-roll.x,(await state(m)).z-roll.z)>.025);
 const brake=await point('movePad',.5,.83);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...brake,id:1}]});await m.waitForFunction(()=>window.__walk.boardSpeed<.1);await end();
 await add('skateButton',{move:false});await m.waitForFunction(()=>!window.__walk.skating&&window.__walk.joysticks[1]);await end();label('Skate and Walk work alongside joysticks; board pushes, coasts and brakes');
 assert.equal(await m.locator('#vaultButton').count(),0);
 const wall=await m.evaluate(()=>window.__findVaultFixture());assert.ok(wall,'known low wall');await m.evaluate(f=>window.__setWalkFixture(...f),wall);await frame(m);
 const points=[{...await point('movePad',.5,.16),id:1},{...await point('viewPad',.5,.5),id:2}];
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
 await m.waitForFunction(()=>window.__walk.parkour&&window.__walk.joysticks.every(Boolean));
 await end();await m.waitForFunction(()=>window.__walk.parkour&&window.__walk.vaultProgress>=.30);await take(m,'auto-vault-phone');
 await m.waitForFunction(()=>!window.__walk.parkour&&window.__walk.lastVault==='vault');
 const cleared=await state(m);assert.ok(Math.hypot(cleared.x-wall[0],cleared.z-wall[1])>1.8);
 label('holding real walking and look touches triggers a single vault with a safe landing');
 // Recreate the screenshot at the mapped Harbour footway, then walk through the fence gap.
 await m.evaluate(()=>window.__setWalkFixture(-180,-201,159*Math.PI/180,.14));await frame(m,4);await take(m,'road-fences-phone');
 const passage=await m.evaluate(()=>[window.__sceneProbe(-179.77,-194.65),window.__sceneProbe(-181.24,-194.82),window.__sceneProbe(-178.28,-194.63)]);
 assert.equal(passage[0].blocked,false);for(const side of passage.slice(1)){assert.equal(side.blocked,true);assert.equal(side.vaultable,0);}
 const cross=async(dir)=>{
  const yaw=Math.atan2(-.130378,-.991465)+(dir<0?Math.PI:0);
  await m.evaluate(([dir,yaw])=>window.__setWalkFixture(-179.77+.130378*4*dir,-194.65-.991465*4*dir,yaw,.14),[dir,yaw]);
  await twoSticks(0,0);await m.waitForFunction(dir=>(window.__walk.z+194.65)*dir>1.65,dir);await end();
  assert.equal((await state(m)).lastVault,null,'walk through the gap without vaulting');
 };
 await cross(1);await cross(-1);
 await m.evaluate(()=>window.__setWalkFixture(-181.15,-198,Math.PI,.14));await frame(m);
 await twoSticks(0,0);const byRail=await frame(m,17);assert.ok(byRail.z< -195.1&&byRail.lastVault===null&&!byRail.parkour);await end();
 label('phone walks both ways through the mapped Harbour path and cannot auto-vault a guardrail');
 const spawn=await state(m);await add('resetButton');await m.waitForFunction(a=>Math.hypot(window.__walk.x-a.x,window.__walk.z-a.z)>21,spawn);await live();await end();label('Spawn again relocates to walkable land without dropping the sticks');
 await add('flyButton');await m.waitForFunction(()=>window.__walk.flying&&window.__walk.joysticks.every(Boolean));await end();
 const flyHeight=(await state(m)).cameraY;await add('zoomOut',{move:false});await m.waitForFunction(h=>window.__walk.cameraY>h+1.2&&window.__walk.joysticks[1],flyHeight);await end();
 await add('flyButton',{move:false});await m.waitForFunction(()=>!window.__walk.flying&&window.__walk.joysticks[1]);await end();label('Fly, altitude and Land respond while the designated joystick stays captured');
 for(const [id,close] of [['mapButton','closeMap'],['helpButton','closeHelp'],['creditsButton','closeHelp']]){
  await add(id);await m.waitForFunction(()=>window.__walk.modal&&window.__walk.joysticks.every(v=>!v));const paused=await state(m);const later=await frame(m,3);assert.equal(later.x,paused.x);assert.equal(later.z,paused.z);await end();await m.locator('#'+close).tap();await m.waitForFunction(()=>!window.__walk.modal);await twoSticks(0,0);await m.waitForFunction(()=>window.__walk.joysticks[0]);await end();
 }
 label('Map, Controls and Terrain & credits intentionally pause both sticks, close, and accept a new stick touch');
 await grassFixture(m);const mobileGrass=await scenery(m),mobileStart=await state(m);await add('runButton',{look:false});
 await m.waitForFunction(x=>Math.floor(window.__walk.x/7)!==x,Math.floor(mobileStart.x/7),{timeout:35000});await end();matchTufts(mobileGrass,await scenery(m));await take(m,'grass-phone');
 await m.evaluate(()=>window.__setWalkFixture(35.4,-208.8,3.01,.30));await frame(m,3);await take(m,'playground-phone');
 await take(m,'phone');await m.setViewportSize({width:740,height:390});await frame(m,3);await take(m,'landscape');
 await visibleFps(m);const boxes=await m.evaluate(()=>Object.fromEntries(['fps','mapButton','flyButton','movePad','viewPad','runButton','skateButton','resetButton'].map(id=>{const b=document.getElementById(id).getBoundingClientRect();return [id,[b.x,b.y,b.right,b.bottom,innerWidth,innerHeight]];})));for(const entry of Object.values(boxes))assert.ok(entry[0]>=0&&entry[1]>=0&&entry[2]<=entry[4]&&entry[3]<=entry[5]);label('phone portrait and landscape keep touch controls in bounds');
 await verifyLandscapeHud(m);
 }await m.close();}
 if(process.env.OFFLINE_HTML){
  const c=await browser.newContext({offline:true,viewport:{width:700,height:460},deviceScaleFactor:1});const f=await c.newPage();const remote=[];f.on('request',r=>{if(/^https?:/i.test(r.url()))remote.push(r.url());});
  await open(f,pathToFileURL(process.env.OFFLINE_HTML).href);await f.keyboard.down('w');await f.waitForFunction(()=>window.__walk.x<44.5,undefined,{timeout:43000});await f.keyboard.up('w');assert.deepEqual(remote,[]);await c.close();label('standalone HTML runs from disk offline, with keyboard play and zero HTTP requests');
 }
 assert.deepEqual(errors,[]); label('no runtime or WebGL console errors');
}finally{await browser?.close();daemon.kill('SIGTERM');}
