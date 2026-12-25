// Built game + Playwright + FFmpeg. See CINEMATIC.md.
import {chromium} from 'playwright';
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const [address,script,out,width='1280',height='720']=process.argv.slice(2);
if(!address||!script||!out||!/^[1-9]\d*$/.test(width)||!/^[1-9]\d*$/.test(height))throw new Error('Usage: node render-cinematic.mjs URL SHOT.json FRAME_DIR [WIDTH HEIGHT]');
const shot=JSON.parse(await readFile(script,'utf8'));
const args=['--disable-dev-shm-usage'];
if(process.env.RED_SOFTWARE==='1')args.push('--enable-unsafe-swiftshader','--use-angle=swiftshader');
const b=await chromium.launch({args,executablePath:process.env.CHROME_PATH||undefined});
try{
 const url=new URL(address);url.searchParams.set('cinematic','');
 if(process.env.RED_SOFTWARE==='1'){url.searchParams.set('test','');url.searchParams.set('software','');}
 await mkdir(out,{recursive:true});const page=await b.newPage({viewport:{width:Number(width),height:Number(height)},deviceScaleFactor:1});
 page.on('pageerror',err=>console.error(err));
 await page.goto(url.href);await page.waitForFunction(()=>!!window.redCinematic,{},{timeout:60000});
 const info=await page.evaluate(s=>window.redCinematic.load(s),shot);console.log(info);
 for(let i=0;i<info.frames;i++){
  const frame=await page.evaluate(index=>window.redCinematic.frame(index),i);
  await writeFile(resolve(out,`frame-${String(i).padStart(6,'0')}.png`),Buffer.from(frame.image.split(',')[1],'base64'));
  if(i===0||i===info.frames-1)console.log({i,pixels:[frame.width,frame.height],camera:frame.camera,actor:frame.position,model:frame.model});
 }
 if(process.env.RED_MP4==='1'){
  const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-n','-framerate',String(info.fps),'-i',resolve(out,'frame-%06d.png'),'-frames:v',String(info.frames),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',resolve(out,'shot.mp4')],{stdio:'inherit'});
  if(result.status!==0)throw result.error??new Error('FFmpeg could not encode the frames');
 }
}finally{await b.close();}
