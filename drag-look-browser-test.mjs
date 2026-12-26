import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const outDir=process.argv[2]??'dist',shots=process.env.SHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}});
const url=`http://127.0.0.1:${server.httpServer.address().port}/?test&software&start=manowar`;
const errors=[];const state=p=>p.evaluate(()=>window.__walk);
let browser;
async function open(viewport,touch=false){
 const p=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
 p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.__walk?.draws>0);return p;
}
const near=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<.015,`${message}: got ${actual}, expected ${expected}`);
const waitFrame=async p=>p.waitForFunction(n=>window.__walk.frames>n,(await state(p)).frames);
const shot=(p,label)=>shots?p.screenshot({path:`${shots}/${label}.png`}):Promise.resolve();
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const p=await open({width:960,height:640});
 const types=[];await p.exposeFunction('recordPointer',s=>types.push(s));
 await p.locator('#world canvas').evaluate(el=>el.addEventListener('pointerdown',e=>window.recordPointer([e.pointerType,e.isTrusted])));
 const canvas=p.locator('#world canvas'),cursorHidden=()=>canvas.evaluate(el=>getComputedStyle(el).cursor==='none');
 const drag=async(dx,dy,button='left')=>{
  await p.mouse.move(460,350);await p.mouse.down({button});assert.equal(await cursorHidden(),button==='left'&&!(await state(p)).keyboardSteering);await p.mouse.move(460+dx,350+dy,{steps:6});await p.mouse.up({button});assert.equal(await cursorHidden(),false);await waitFrame(p);return state(p);
 };
 const start=await state(p);assert.equal(await cursorHidden(),false);await shot(p,'start');
 const right=await drag(134,0);near(right.yaw-start.yaw,.5762,'right drag turns camera right');near(right.pitch,start.pitch,'horizontal drag keeps pitch');
 await p.waitForFunction(()=>Math.abs(window.__walk.yaw-window.__walk.displayYaw)<.04);await shot(p,'drag-right');
 const left=await drag(-134,0);near(left.yaw,start.yaw,'left drag restores heading');
 const down=await drag(0,65);near(down.pitch-start.pitch,.2236,'vertical look keeps its previous down direction');near(down.yaw,start.yaw,'vertical drag keeps heading');
 const up=await drag(0,-65);near(up.pitch,start.pitch,'dragging up restores pitch');
 const ignored=await drag(85,0,'right');near(ignored.yaw,start.yaw,'secondary drag is ignored');
 for(const release of ['map','blur','cancel','capture']){
  await p.mouse.move(460,350);await p.mouse.down();assert.equal(await cursorHidden(),true);
  if(release==='map'){await p.keyboard.press('m');await p.locator('#mapDialog').waitFor({state:'visible'});assert.notEqual(await p.locator('#closeMap').evaluate(el=>getComputedStyle(el).cursor),'none');}
  if(release==='blur')await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  if(release==='cancel')await canvas.evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,pointerType:'mouse'})));
  if(release==='capture')await canvas.evaluate(el=>el.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1,pointerType:'mouse'})));
  assert.equal(await cursorHidden(),false,release+' restores cursor');await p.mouse.up();
  if(release==='map')await p.locator('#closeMap').click();
 }
 await p.mouse.wheel(0,-130);await p.waitForFunction(zoom=>window.__walk.zoom<zoom,start.zoom);
 await p.keyboard.press('k');await p.waitForFunction(()=>window.__walk.keyboardSteering);const keyboard=await state(p);
 near((await drag(90,0)).yaw,keyboard.yaw,'keyboard steering still suppresses pointer look');
 assert.ok(types.length>=5&&types.every(([type,trust])=>type==='mouse'&&trust));await p.close();
 const m=await open({width:390,height:740},true),cdp=await m.context().newCDPSession(m),touchStart=await state(m);
 const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y}]});
 await send('touchStart',156,308);assert.notEqual(await m.locator('#world canvas').evaluate(el=>el.style.cursor),'none');await send('touchMove',224,348);await send('touchEnd');await waitFrame(m);
 const touchEnd=await state(m);
 near(touchEnd.yaw-touchStart.yaw,.3808,'phone canvas swipe keeps its previous horizontal response');
 near(touchEnd.pitch-touchStart.pitch,.1792,'phone canvas swipe keeps its previous vertical response');
 const holdSticks=async()=>{
  const [move,look]=await Promise.all(['#movePad','#viewPad'].map(id=>m.locator(id).boundingBox()));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
   {id:1,x:move.x+move.width*.5,y:move.y+move.height*.14},
   {id:2,x:look.x+look.width*.86,y:look.y+look.height*.5},
  ]});
  await m.waitForFunction(()=>window.__walk.joysticks.every(Boolean));
 };
 const checkResize=async(width,height,held)=>{
  const frames=(await state(m)).frames;
  await m.setViewportSize({width,height});
  await m.waitForFunction(n=>window.__walk.frames>n+4,frames);
  assert.deepEqual((await state(m)).joysticks,[held,held],`${width}×${height} held sticks`);
 };
 await holdSticks();await checkResize(390,700,true);
 await checkResize(740,390,false);await send('touchEnd');
 await holdSticks();await checkResize(390,740,false);await send('touchEnd');
 await shot(m,'portrait-controls');
 await checkResize(568,320,false);
 const gap=async(a,b)=>{
  const [x,y]=await Promise.all([a,b].map(sel=>m.locator(sel).boundingBox()));
  return x.x+x.width<=y.x||y.x+y.width<=x.x||x.y+x.height<=y.y||y.y+y.height<=x.y;
 };
 assert.ok(await gap('#compass','#mapButton'),'Map and compass do not overlap in narrow landscape');
 assert.ok(await gap('#jumpButton','#resetButton'),'Jump and Spawn again do not overlap in short landscape');
 await shot(m,'landscape-controls');
 await m.close();assert.deepEqual(errors,[]);
 console.log('PASS mouse-look cursor hide/restore, map and interruption cleanup, desktop look, wheel zoom, keyboard steering, phone touch and rotation');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
