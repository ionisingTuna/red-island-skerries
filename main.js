import {strandLane,strandMapBounds,strandLaneWay,southStrandWay} from './strand-lane.js';
import {prepareShot,sampleShot} from './cinematic-shot.js';
import {wardrobeSettings} from './hiker-wardrobe.js';
import {cloudMode,cloudStrength} from './visual-weather.js';
import {beginKickflip,planSkateTrick,skateTrickPose} from './skate-tricks.js';
import * as T from 'three';
import { BOUNDS, WATER, places, angleDifference, clamp, gamePassable, inBounds } from './geography.js';
import { makeGrid, renderedGround, playgroundEdges, cameraClearance } from './geography.js';
import { benchHeading, lighting, surfaces, makeWorld } from './world.js';
import {roadJunctions} from './road-junctions.js';
import { sky, sea, environmentUniforms, horizonColour } from './atmosphere.js';
import { DEFAULT_SCENE, lightPresets, lightPreset, solarDirection } from './light-cycle.js';
import { makeNightFeatures } from './night-features.js';
import { drizzle } from './drizzle.js';
import { manowarAir, inlandRidge } from './manowar-look.js';
import { addManowarRange } from './manowar-range.js';
import { addManowarLightShafts } from './manowar-light.js';
import {qualityChoices,qualityId,QUALITY_STORAGE_KEY,baseRatio,adaptiveResolution} from './graphics.js';
import {scanSurfaces} from './surface-scan.js';
import {mergeStaticGroup} from './merge-static.js';
import { preloadTrailCharacter, trailCharacter, skateDeck, boardCarryStraps, dustShadow } from './trail-character.js';
import {closeToRoofEdge,pickRoofDeparture,pickRoofLeap,pickRoofLedge,pickWallRun,roofClimbPose,roofDropPose,roofWalkable} from './roof-parkour.js';
import { WALK_PACE, SPRINT_PACE, BOARD_TOP, walkRoutes, rideStep, pickVault, autoVaultPlan, pickMantle, pickObstacleJump, mantlePose, pickHop, makeSkateSurface, boardSurfaces } from './mobility.js';
import { makeTopProbe, planProbeClimb } from './parkour-probe.js';
import { walkers } from './visitors.js';
import { pierSurface, pierApproach, harbour, shoals } from './harbour.js';
import data from './osm-red-island.json';
import cover from './red-island-cover.json';
import { shoreSites } from './coast-sites.js';
import { coastAudio } from './audio.js';
import terrainAsset from './red-island-height.bin?url';
import {spawnChoices,startingSpot} from './spawn-places.js';
import {dublinStart,dublinBounds,dublinMap,dublinData,dublinOffset,dublinRiver,riverLevel,inDublin,toDublin,dublinHeight,dublinBlocked,dublinSurface} from './dublin-layout.js';
// Inland Man O'War / Courtlough scene modules are lazy-loaded in switchArea() (#10).
import {manowarRange,manowarBounds,manowarMap,manowarMarker,manowarGarden,manowarJunction,manowarNorthHouse,northHouseId,manowarOffset,manowarData,inManowar,toManowar,manowarHeight,courtloughLinkHeight,manowarBlocked,manowarSurface,inlandRandom} from './manowar-layout.js';
import {inLink,linkHeight,linkBlocked,linkSurface,linkRoute,linkLandmarks,linkLength,linkDepartureHeight} from './link-layout.js';
import {areaVisibility} from './seamless-layout.js';
// Link road scene module is lazy-loaded in switchArea() (#10).
import {makeGroundDetail} from './ground-detail.js';
import {mountGuide} from './field-guide.js';
import {idleAxes} from './input-bindings.js';
import {setupInput} from './input-panel.js';
import {setupInterface} from './interface-options.js';
import {TOUCH_STORAGE_KEY,touchOptions,stickAxes,thumbIntent,followHeading} from './touch-controls.js';
import {waypointBearing,nextWaypointTarget,waypointDirectionText} from './waypoint-hud.js';
import {attachMotionEffects} from './motion-effects.js';
import {evaluateSkateCue,createSkateCueStabilizer} from './skate-cues.js';
import {harbourGlowFactor} from './moon-harbour.js';
import {encodeSpotLink,decodeSpotLink} from './spot-link.js';
import {nextMoodPreset} from './mood-cycle.js';
import {createLookoutZoomState} from './lookout-zoom.js';
import {createSkateChainTracker} from './skate-chain.js';
import {createCameraFramingState} from './camera-framing.js';
import {createLandmarkBannerTracker} from './landmark-banner.js';
import {BENCH_SPOTS,findNearestBench,createBenchRestState} from './coast-life.js';
import {FAVOURITE_STORAGE_KEY,addFavouriteSpot,removeFavouriteSpot,parseFavourites,serializeFavourites} from './favourite-spots.js';
import {createLivingWorld} from './living-world.js';
import {createZombies} from './zombies.js';
import {createWeapons} from './weapons.js';
import {LIVING_STORAGE_KEY,MINI_GAMES,POSTCARDS,SEASONS,WEATHERS,bailResult,bikePace,comboScore,livingState,mergeLivingState} from './living-world-state.js';
import {createSkateTrial,trialGates,trialStart,trialGateRadius,TRIAL_BEST_KEY,trialBest,trialTime} from './skate-trial.js';
import {createParkourChallenge,PARKOUR_BEST_KEY,parkourCourses,planParkourCourse} from './parkour-challenges.js';

export function mountWalk(root, {isActive=()=>true,audio:externalAudio,spawn:initialSpawn,quality:initialGraphics,onQualityChange=()=>{}}={}) {
const $=(id)=>root.querySelector('#'+id);
// Rewriting the same text recreates text nodes, including in polite live regions.
const setHudText=(el,text,showing=false)=>{if(showing||el.textContent!==text)el.textContent=text;};
function showHud(el,visible){
 const changed=el.hidden===visible;
 if(changed)el.hidden=!visible;
 return changed&&visible;
}
const host=$('world');
const mapDialog=$('mapDialog'),help=$('helpDialog'),livingDialog=$('livingDialog'),guideDialog=$('guideDialog'),loading=$('loading'),status=$('loadingStatus');
let livingRaw={};try{livingRaw=JSON.parse(localStorage.getItem(LIVING_STORAGE_KEY)||'{}');}catch{}
let living=livingState(livingRaw),bikeRiding=false,skateCombo={combo:0,score:0,best:living.comboBest};
const saveLiving=()=>{try{localStorage.setItem(LIVING_STORAGE_KEY,JSON.stringify(living));}catch{}};
const subtitle=text=>{const el=$('subtitleBar');el.textContent=text;el.hidden=!living.subtitles;clearTimeout(el._timer);el._timer=setTimeout(()=>el.hidden=true,4200);};
const mapCanvas=$('mapCanvas'),ctx=mapCanvas.getContext('2d');
let target=null, toastTimer=0, livingWorldRef=null;
mountGuide($);const ui=setupInterface(root,$,()=>living.reducedMotion);const t=ui.text;
function toast(message){$('notice').textContent=t(message);$('notice').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').classList.remove('show'),1750);}
const audio=externalAudio??coastAudio($('soundButton'),toast,isActive);
if(!externalAudio){
 const firstGesture=e=>{if(e.isTrusted&&isActive()&&!e.target.closest?.('#soundButton'))audio.firstGesture();};
 addEventListener('pointerdown',firstGesture,true);addEventListener('keydown',firstGesture,true);
}

function tap(id,fn,phase='pointerdown'){
 const el=$(id),returnToGame=el.hasAttribute('aria-pressed')||['resetButton','zoomIn','zoomOut','jumpButton','compass'].includes(id);let lastTouch=-Infinity;
 el.addEventListener(phase,e=>{if(e.pointerType!=='touch'||el.disabled)return;lastTouch=performance.now();e.preventDefault();fn(e);});
 el.addEventListener('click',e=>{
  if(e.pointerType==='touch'||e.detail>0&&performance.now()-lastTouch<560)return;
  // Pointer actions hand keys back to the game; Tab/Space/Enter and AT clicks keep native focus.
  if(returnToGame&&e.detail>0)host.querySelector('canvas')?.focus({preventScroll:true});
  fn(e);
 });
}
function compass(yaw){
 const deg=((Math.round(yaw*180/Math.PI)%360)+360)%360;
 setHudText($('rose'),['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]);setHudText($('heading'),String(deg).padStart(3,'0')+'°');
}
const width=640,mapAreas={headland:{x0:-339,x1:241,z0:-288,z1:-12},strand:strandMapBounds,link:{x0:-560,x1:-190,z0:320,z1:830},manowar:manowarMap,dublin:{x0:dublinBounds.x0,x1:dublinBounds.x1,z0:dublinBounds.z0,z1:dublinBounds.z1}};
const mappedStrandLane=strandLane(data);
const dublinLandmarks=[
 {id:'oconnell-bridge',name:'O\'Connell Bridge',note:'Over the Liffey',x:dublinOffset.x+3,z:dublinOffset.z+3,region:'dublin'},
 {id:'oconnell-monument',name:'O\'Connell Monument',note:'South end of O\'Connell Street',x:dublinOffset.x-43,z:dublinOffset.z-182,region:'dublin'},
 {id:'the-spire',name:'The Spire',note:'O\'Connell Street',x:dublinOffset.x-46,z:dublinOffset.z-226,region:'dublin'},
 {id:'trinity',name:'Trinity College',note:'West front on College Green',x:dublinOffset.x+350,z:dublinOffset.z+426,region:'dublin'}
];
const landmarks=[...places.slice(1),...(mappedStrandLane?[mappedStrandLane.target]:[]),...linkLandmarks,manowarMarker,manowarGarden,manowarJunction,manowarNorthHouse,manowarRange,...dublinLandmarks],isRuralMap=()=>mapMode==='manowar';
let mapMode='headland',mapArea=mapAreas.headland,height=0,mapZoom=1,mapPanX=0,mapPanY=0,lastMapFrame=null;
const clampMapPan=()=>{const maxX=Math.max(0,(width*mapZoom-width)/2),maxY=Math.max(0,(height*mapZoom-height)/2);mapPanX=clamp(mapPanX,-maxX,maxX);mapPanY=clamp(mapPanY,-maxY,maxY);};
const resetMapView=()=>{mapZoom=1;mapPanX=0;mapPanY=0;};
const zoomMap=(factor)=>{mapZoom=clamp(mapZoom*factor,1,4);clampMapPan();};
function setMapMode(mode,resetView=true){
 mapMode=mode;mapArea=mapAreas[mode];height=Math.round(width*(mapArea.z1-mapArea.z0)/(mapArea.x1-mapArea.x0));
 if(mapCanvas.height!==height){mapCanvas.width=width;mapCanvas.height=height;lastMapFrame=null;}
 if(resetView)resetMapView();
 mapDialog.dataset.mapMode=mode;const inland=mode==='manowar',city=mode==='dublin';$('mapTitle').textContent=inland?'Courtlough':city?'Dublin city centre':t(mode==='link'?'Skerries to Courtlough':'Find your bearings');$('mapEyebrow').textContent=city?'DUBLIN FIELD MAP':'SKERRIES FIELD MAP';$('ruralLegend').hidden=!inland;$('coastLegend').hidden=inland||city;
 for(const key of Object.keys(mapAreas)){const b=$('mapMode-'+key);b.setAttribute('aria-pressed',String(key===mode));}
}
const toMap=(x,z)=>[(x-mapArea.x0)/(mapArea.x1-mapArea.x0)*width,(z-mapArea.z0)/(mapArea.z1-mapArea.z0)*height];
const canvasToWorld=(cx,cy)=>{const mx=(cx-width/2-mapPanX)/mapZoom+width/2,my=(cy-height/2-mapPanY)/mapZoom+height/2;return [mapArea.x0+(mx/width)*(mapArea.x1-mapArea.x0),mapArea.z0+(my/height)*(mapArea.z1-mapArea.z0)];};
function makeFieldMap(grid){
 const bg=document.createElement('canvas');bg.width=width;bg.height=height;const bc=bg.getContext('2d');
 const pixels=bc.createImageData(width,height),depth=new Float32Array(width*height),land=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=mapArea.x0+(mapArea.x1-mapArea.x0)*i/width,z=mapArea.z0+(mapArea.z1-mapArea.z0)*j/height,d=grid.sample(x,z,1),h=grid.sample(x,z),k=j*width+i,o=4*k;
  const shade=clamp((h-grid.sample(x-3,z-3))*.34,-.2,.2), bank=clamp(-d/34,0,1),tone=isRuralMap()?Math.min(h,24):h;
  // The city map is paving between the blocks, not grassland.
  const c=mapMode==='dublin'?(h<=riverLevel+.2?[61,92,99]:[143+shade*90,139+shade*90,129+shade*90]):d<0?[56-24*bank,109-39*bank,113-30*bank]:[101+tone*.97,128+tone*.74,103+tone*.63].map(v=>v*(1+shade));
  pixels.data.set([...c,255],o);depth[k]=h;land[k]=+(d>5);
 }
 for(let j=1;j<height;j++)for(let i=1;i<width;i++){
  const k=j*width+i, h=depth[k];if(mapMode==='dublin')continue;if(!land[k]||h<2||!isRuralMap()&&h>22)continue;
  const n=Math.floor(h/2);if(n!==Math.floor(depth[k-1]/2)||n!==Math.floor(depth[k-width]/2))for(let c=0;c<3;c++)pixels.data[4*k+c]*=n%5===0?.60:.76;
 }
 bc.putImageData(pixels,0,0);bc.lineJoin='round';bc.lineCap='round';
 function trace(points){for(let i=0;i<points.length;i++){const [a,b]=toMap(...points[i]);if(!i)bc.moveTo(a,b);else bc.lineTo(a,b);}}
 function line(points){bc.beginPath();trace(points);}
 if(mapMode==='link'){
  for(const [,ps,kind] of data.paths){line(ps);const walk=['footway','path','steps','pedestrian'].includes(kind);bc.strokeStyle='#524e3dbe';bc.lineWidth=walk?2.4:4.4;bc.stroke();bc.strokeStyle=walk?'#f2dfae':'#c8b897';bc.lineWidth=walk?1.1:2.4;bc.stroke();}
  for(const [,ps] of data.buildings){line(ps);bc.closePath();bc.fillStyle='#3e5250';bc.fill();}
  const local=ps=>ps.map(([x,z])=>[x+manowarOffset.x,z+manowarOffset.z]);
  for(const [id,ps,kind] of manowarData.areas){line(local(ps));bc.closePath();bc.fillStyle=kind==='farmland'?['#697e5989','#7d8e6389','#68886689'][id%3]:'#8a8670a0';bc.fill();}
  for(const [,ps,kind] of manowarData.paths){line(local(ps));bc.lineWidth=kind==='unclassified'?6:3.6;bc.strokeStyle='#574b3e';bc.stroke();bc.lineWidth=kind==='unclassified'?3.6:1.8;bc.strokeStyle='#e1cda0';bc.stroke();}
  for(const [id,ps] of manowarData.buildings){line(local(ps));bc.closePath();bc.fillStyle=id===65473843||id===northHouseId?'#bc825a':'#414f42';bc.fill();}
  line(linkRoute);bc.lineWidth=7;bc.strokeStyle='#574b3e';bc.stroke();bc.lineWidth=4;bc.strokeStyle='#e8d9ae';bc.stroke();
 }else if(mapMode==='dublin'){
  const local=ps=>ps.map(([x,z])=>[x+dublinOffset.x,z+dublinOffset.z]);
  // The Liffey, then the streets, then the blocks between them.
  line(local([[mapArea.x0-dublinOffset.x,dublinRiver.z-11],[mapArea.x1-dublinOffset.x,dublinRiver.z-11],[mapArea.x1-dublinOffset.x,dublinRiver.z+11],[mapArea.x0-dublinOffset.x,dublinRiver.z+11]]));
  bc.closePath();bc.fillStyle='#3d5c63';bc.fill();
  for(const [,ps,kind] of dublinData.paths){line(local(ps));const walk=kind==='footway';bc.strokeStyle='#524e3dbe';bc.lineWidth=walk?2.2:4.6;bc.stroke();bc.strokeStyle=walk?'#f2dfae':'#c8b897';bc.lineWidth=walk?1:2.4;bc.stroke();}
  for(const [,ps] of dublinData.buildings){line(local(ps));bc.closePath();bc.fillStyle='#3e5250';bc.fill();}
 }else if(isRuralMap()){
  const local=ps=>ps.map(([x,z])=>[x+manowarOffset.x,z+manowarOffset.z]);
  for(const [id,ps,kind] of manowarData.areas){line(local(ps));bc.closePath();bc.fillStyle=kind==='farmland'?['#697e5989','#7d8e6389','#68886689'][id%3]:'#8a8670a0';bc.fill();bc.lineWidth=1.3;bc.strokeStyle='#3b594cab';bc.stroke();}
  for(const [,ps,kind] of manowarData.paths){line(local(ps));bc.lineWidth=kind==='unclassified'?10:6;bc.strokeStyle='#574b3e';bc.stroke();bc.lineWidth=kind==='unclassified'?6:3;bc.strokeStyle=kind==='track'?'#c8b488':'#e1cda0';bc.stroke();}
  for(const [id,ps] of manowarData.buildings){line(local(ps));bc.closePath();bc.fillStyle=id===65473843||id===northHouseId?'#bc825a':'#414f42';bc.fill();}
 }else{
 const coverColours={rock:'#c7baa1cf',sand:'#e1c59ad7',hard:'#968f76b5',grass:'#7ebf7140',wetGrass:'#437c7080'};
 for(const [,kind,rings] of cover){bc.beginPath();for(const ring of rings){trace(ring);bc.closePath();}bc.fillStyle=coverColours[kind];bc.fill('evenodd');}
 for(const [,ps,kind] of data.areas){if(!['pedestrian','breakwater'].includes(kind))continue;line(ps);bc.closePath();bc.fillStyle='#d6c5a7';bc.fill();}
 for(const [,ps] of data.coast){line(ps);bc.strokeStyle='#e6d4a685';bc.lineWidth=1.25;bc.stroke();}
 for(const [id,ps,type] of data.paths){line(ps);const walk=['footway','path','steps','pedestrian'].includes(type);
  const marked=mapMode==='strand'&&mappedStrandLane&&(id===strandLaneWay||id===southStrandWay);
  bc.strokeStyle=walk?'#283c36a5':'#524e3dbe';bc.lineWidth=marked?7:walk?3.9:6;bc.stroke();
  bc.strokeStyle=marked?id===strandLaneWay?'#ffe5a1':'#e3d2ac':walk?'#f2dfae':'#c8b897';bc.lineWidth=marked?3.7:walk?1.65:3.35;bc.stroke();}
 for(const [,ps,type] of data.buildings){line(ps);bc.closePath();bc.fillStyle=type==='tower'?'#f4dfad':'#3e5250';bc.fill();}
 }
 if(mapMode==='strand'&&mappedStrandLane){
  const [tx,tz]=toMap(...mappedStrandLane.east);
  bc.save();bc.font='bold 19px system-ui';bc.fillStyle='#fef3d5';bc.strokeStyle='#283c36';bc.lineWidth=3;
  bc.strokeText('South Strand',tx-45,tz-12);bc.fillText('South Strand',tx-45,tz-12);bc.restore();
 }
 bc.font='italic 18px Georgia';bc.fillStyle='#d1eeee';if(mapMode==='headland'){bc.fillText('Skerries Harbour',22,63);bc.fillText('Irish Sea',521,216);}else{bc.fillStyle='#e8ddc1';bc.fillText(isRuralMap()?'Courtlough · Old Coach Road':mapMode==='dublin'?'Dublin city centre · O\'Connell Bridge':mapMode==='link'?'Road to Courtlough':'Strand Street',23,36);}bc.font='bold 16px system-ui';bc.fillStyle='#f2e3bd';bc.fillText('N',608,26);bc.beginPath();bc.moveTo(614,34);bc.lineTo(614,58);bc.strokeStyle='#f2e3bd';bc.lineWidth=1.7;bc.stroke();bc.beginPath();bc.moveTo(608,40);bc.lineTo(614,33);bc.lineTo(620,40);bc.stroke();
 bc.beginPath();bc.moveTo(20,height-29);bc.lineTo(20+50*width/(mapArea.x1-mapArea.x0),height-29);bc.stroke();bc.font='13px system-ui';bc.fillText('50 m',20,height-11);
 return bg;
}
function mapOverlay(bg,x,z,yaw){
 clampMapPan();
 // The modal holds the player still; leave the canvas alone until something visible changes.
 const last=lastMapFrame;
 if(last&&last.bg===bg&&last.mode===mapMode&&last.x===x&&last.z===z&&last.yaw===yaw&&last.zoom===mapZoom&&last.panX===mapPanX&&last.panY===mapPanY&&last.target===target&&last.living===living&&last.world===livingWorldRef)return;
 lastMapFrame={bg,mode:mapMode,x,z,yaw,zoom:mapZoom,panX:mapPanX,panY:mapPanY,target,living,world:livingWorldRef};
 ctx.clearRect(0,0,width,height);ctx.save();ctx.translate(width/2+mapPanX,height/2+mapPanY);ctx.scale(mapZoom,mapZoom);ctx.translate(-width/2,-height/2);ctx.drawImage(bg,0,0);
 for(const p of landmarks){
  const [xx,zz]=toMap(p.x,p.z),chosen=target?.id===p.id;if(xx<8||xx>width-8||zz<8||zz>height-8)continue;ctx.save();ctx.translate(xx,zz);ctx.rotate(Math.PI/4);
  ctx.fillStyle=chosen?'#f8d394':'#192b29';ctx.strokeStyle='#f8d394';ctx.lineWidth=1.8;ctx.fillRect(-5,-5,10,10);ctx.strokeRect(-5,-5,10,10);ctx.restore();
  ctx.fillStyle='#fef3d5';ctx.font=p.id==='mcloughlins-lane'?'bold 19px system-ui':'bold 14px system-ui';ctx.strokeStyle='#182c29';ctx.lineWidth=3;let isRight=['captains','springers','manowar'].includes(p.id);const label=p.id==='harbour'?'The Quay':p.name;const labelDy=p.id==='green'||p.id==='coach-junction'?19:-10;const labelW=ctx.measureText(label).width;let labelX=isRight?xx-10-labelW:xx+10;labelX=clamp(labelX,4,Math.max(4,width-4-labelW));ctx.textAlign='left';ctx.strokeText(label,labelX,zz+labelDy);ctx.fillText(label,labelX,zz+labelDy);if(location.search.includes('test'))window.__mapLabels=[...(window.__mapLabels||[]).filter(l=>l.label!==label),{label,x:labelX,width:labelW,right:labelX+labelW}];
 }
 const [xx,zz]=toMap(x,z),mx=clamp(xx,13,width-13),mz=clamp(zz,13,height-13);
 livingWorldRef?.drawMap(ctx,toMap,landmarks,living.visited,living.pin,{x,z});ctx.save();ctx.translate(mx,mz);ctx.rotate(yaw);ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath();ctx.fillStyle='#f4ae71';ctx.strokeStyle='#172b2a';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();
 if(target?.id==='custom-map'){const [tx,tz]=toMap(target.x,target.z);ctx.save();ctx.beginPath();ctx.arc(tx,tz,7/mapZoom,0,Math.PI*2);ctx.fillStyle='#f8d394';ctx.strokeStyle='#172b2a';ctx.lineWidth=2/mapZoom;ctx.fill();ctx.stroke();ctx.restore();}
 ctx.restore();
}
function wireTargets(view){
 const buttons=$('mapActions');for(const p of landmarks){
  const b=document.createElement('button');b.type='button';b.dataset.region=p.region??(inManowar(p.x,p.z)?'manowar':p.id.startsWith('link-')?'link':p.z>300?'strand':'headland');b.textContent=p.name;b.title=p.note;b.setAttribute('aria-pressed','false');buttons.append(b);
  b.addEventListener('click',()=>{target=nextWaypointTarget(target,p);const set=Boolean(target);for(const el of buttons.children)el.setAttribute('aria-pressed',String(set&&el===b));$('target').hidden=!target;if(set){$('targetName').textContent=p.name;setWaypointDistance(...view());mapDialog.close();toast('Waypoint set');}});
 }
 $('clearTarget')?.addEventListener('click',()=>{target=null;for(const el of buttons.children)el.setAttribute('aria-pressed','false');$('target').hidden=true;toast('Waypoint cleared');});
 let mapDrag=null;
 mapCanvas.style.cursor='crosshair';
 function mapPoint(e){
  const rect=mapCanvas.getBoundingClientRect(),style=getComputedStyle(mapCanvas);
  const left=rect.left+parseFloat(style.borderLeftWidth),top=rect.top+parseFloat(style.borderTopWidth);
  const w=rect.width-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth),h=rect.height-parseFloat(style.borderTopWidth)-parseFloat(style.borderBottomWidth);
  if(w<=0||h<=0)return null;
  // A short viewport may show the proportional map with unused space on either side.
  const sx=style.objectFit==='contain'?Math.min(w/width,h/height):w/width,sy=style.objectFit==='contain'?sx:h/height;
  return {x:(e.clientX-left-(w-width*sx)/2)/sx,y:(e.clientY-top-(h-height*sy)/2)/sy};
 }
 const mapContains=p=>p&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height;
 mapCanvas.addEventListener('pointerdown',e=>{
  if(mapDrag||e.button!==0)return;
  const point=mapPoint(e);if(!mapContains(point))return;
  mapDrag={id:e.pointerId,point,clientX:e.clientX,clientY:e.clientY,panX:mapPanX,panY:mapPanY,moved:false};
  mapCanvas.setPointerCapture?.(e.pointerId);
 });
 mapCanvas.addEventListener('pointermove',e=>{
  if(mapDrag?.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-mapDrag.clientX,e.clientY-mapDrag.clientY)>5)mapDrag.moved=true;
  const point=mapPoint(e);if(mapDrag.moved&&point){mapPanX=mapDrag.panX+point.x-mapDrag.point.x;mapPanY=mapDrag.panY+point.y-mapDrag.point.y;clampMapPan();}
 });
 mapCanvas.addEventListener('pointerup',e=>{
  if(mapDrag?.id!==e.pointerId)return;
  const wasDrag=mapDrag.moved;mapDrag=null;
  const point=mapPoint(e);if(wasDrag||!mapContains(point))return;
  const [wx,wz]=canvasToWorld(point.x,point.y);target={id:'custom-map',name:'Map waypoint',x:wx,z:wz};for(const el of buttons.children)el.setAttribute('aria-pressed','false');$('target').hidden=false;$('targetName').textContent=target.name;setWaypointDistance(...view());toast('Map waypoint set');
 });
 for(const event of ['pointercancel','lostpointercapture'])mapCanvas.addEventListener(event,e=>{if(mapDrag?.id===e.pointerId)mapDrag=null;});
 mapDialog.addEventListener('close',()=>{mapDrag=null;});
 mapCanvas.addEventListener('wheel',e=>{e.preventDefault();zoomMap(e.deltaY<0?1.25:0.8);},{passive:false});
 $('mapZoomIn')?.addEventListener('click',()=>zoomMap(1.3));
 $('mapZoomOut')?.addEventListener('click',()=>zoomMap(1/1.3));
 $('mapZoomReset')?.addEventListener('click',resetMapView);
}
function setWaypointDistance(pos,viewYaw=0){
 if(!target)return;
 const info=waypointBearing(pos,target,viewYaw),distance=$('targetDistance'),description=$('targetDirection');
 const label=t(info.label),direction=waypointDirectionText(info,t);
 if(distance.textContent!==label)distance.textContent=label;
 if(description.textContent!==direction)description.textContent=direction;
 const arrow=$('targetArrow');if(arrow){arrow.style.transform=`rotate(${info.arrowDeg.toFixed(1)}deg)`;const title=`${info.cardinal} (${Math.round(info.worldBearingDeg)}°)`;if(arrow.title!==title)arrow.title=title;}
}
let pause=()=>{},restart=()=>false,changeGraphics=()=>false;
async function loadTerrain(){
 const src=terrainAsset;
 if(src.startsWith('data:')){const raw=atob(src.slice(src.indexOf(',')+1));return Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;}
 const reply=await fetch(src);if(!reply.ok)throw new Error('Terrain data could not be loaded.');return reply.arrayBuffer();
}
async function start(){
 const query=new URLSearchParams(location.search);const debug=query.has('test'),capture=query.has('cinematic');
 let shot=null,shotFrame=-1,shotOrigin=0,shotAreas=null;
 if(capture)root.classList.add('cinematic-capture');
 const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&matchMedia('(hover:none)').matches;
 const compact=touch||host.clientWidth<750;
 root.classList.toggle('using-touch',touch);
 const low=debug&&query.has('software');
 let rememberedQuality='auto';try{if(!debug)rememberedQuality=localStorage.getItem(QUALITY_STORAGE_KEY)??'auto';}catch{}
 const startQuality=qualityId(initialGraphics??query.get('graphics')??(capture?'high':rememberedQuality));
 // Slow wave, foam and ripple motion without affecting the waterline or other clocks.
 const seaMotionRate=.125;
 let reduced=ui.reduced(),motionClock=0;
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:!compact&&!low,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:capture});}
 catch{throw new Error('WebGL 2 is required. Try a current browser with hardware acceleration enabled.');}
 renderer.setClearColor(0x9caeac);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.shadowMap.enabled=!compact&&!low;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','Drag to look around the 3D scene');canvas.tabIndex=0;$('world').append(canvas);
 const scene=new T.Scene(),shotFill=capture?new T.PointLight(0xffffff,0):null;if(shotFill)scene.add(shotFill);scene.fog=new T.FogExp2(0xbcc7c5,.00074);
 const loadingCharacter=preloadTrailCharacter();
 const [raw,maps]=await Promise.all([loadTerrain(),surfaces(!compact&&!low)]);
 const ground=makeGrid(raw),inlandTerrain=(x,z)=>manowarHeight(...toManowar(x,z)),quality=!compact&&!low,sites=shoreSites(data,ground.terrain),pier=pierSurface(data);
 const landView=(x,z)=>renderedGround(ground.terrain,x,z,quality),approach=pierApproach(data,pier,landView);
 const newSurface=(x,z)=>{
  const ramp=approach.height(x,z);
  return sites.surfaces(x,z)??(ramp===null?pier.height(x,z):Math.max(ramp,landView(x,z)));
 };
 const coastTerrain=(x,z)=>newSurface(x,z)??(approach.nearStart?.(x,z)?landView(x,z):ground.terrain(x,z));
 const inlandHeight=(x,z)=>{
  const height=courtloughLinkHeight(x,z);
  return inManowar(x,z)?height:linkDepartureHeight(x,z,coastTerrain,height);
 };
 const dublinGround=(x,z)=>{const [dx,dz]=toDublin(x,z);return dublinHeight(dx,dz);};
 const grid={...ground,inBounds:(x,z,p)=>inBounds(x,z,p)||inManowar(x,z,p)||inLink(x,z,p)||inDublin(x,z,p),sample:(x,z,c=0)=>inDublin(x,z)?c===1?80:dublinGround(x,z):inManowar(x,z)||inLink(x,z)?c===1?80:inlandHeight(x,z):ground.sample(x,z,c),terrain:(x,z)=>inDublin(x,z)?dublinGround(x,z):inManowar(x,z)||inLink(x,z)?inlandHeight(x,z):coastTerrain(x,z),accessible:(x,z)=>inDublin(x,z)?dublinSurface(...toDublin(x,z))!=='water':inLink(x,z)?linkSurface(x,z)==='asphalt':!inManowar(x,z)&&newSurface(x,z)!==null};
 const shadowSurface=(x,z)=>inDublin(x,z)?dublinGround(x,z):inManowar(x,z)||inLink(x,z)?inlandHeight(x,z):newSurface(x,z)??landView(x,z);
 const camera=new T.PerspectiveCamera(compact?63:57,1,.13,2700);
 const cloud={shade:{value:0},full:{value:0},time:{value:0}};let cloudSetting=cloudMode(null,compact);
 try{cloudSetting=cloudMode(localStorage.getItem('red-island-cloud-v1'),compact);}catch{}
 const sunDir=new T.Vector3(),airState=environmentUniforms(sunDir),wetness={value:0},windowGain={value:0},localLightGain={value:0};
 const atmosphere=sky(scene,airState,quality),water=sea(scene,grid,BOUNDS,airState,quality),{sun,fill}=lighting(scene,quality);
 const nightFeatures=makeNightFeatures(data,{...ground,terrain:shadowSurface},pier.height,localLightGain);
 const coast=makeWorld(scene,ground,data,maps,quality,sites,wetness,windowGain,nightFeatures,cloud);
 let harbourProps=null;const harbourPropsPromise=import('./harbour-props.js').then(m=>m.makeHarbourProps(coast.root,pier.height)).then(p=>{harbourProps=p;mergeScenery(coast.root,'coast');return p;}).catch(()=>null);
 const character=await trailCharacter(scene,nightFeatures,wetness,loadingCharacter);
 const wardrobe=wardrobeSettings($,choices=>character.setWardrobe?.(choices));
 const groundDetail=makeGroundDetail(scene,{quality,wetness,terrain:(x,z)=>landView(x,z),shore:(x,z)=>ground.sample(x,z,1),hardSurface:coast.hardSurface});
 const world={...coast,blocks:(x,z)=>inDublin(x,z)?dublinBlocked(...toDublin(x,z)):inManowar(x,z)?manowarBlocked(...toManowar(x,z)):inLink(x,z)?linkBlocked(x,z)||(inBounds(x,z)&&coast.blocks(x,z)):coast.blocks(x,z),skateBlocked:(x,z,owner)=>inDublin(x,z)?dublinBlocked(...toDublin(x,z)):inManowar(x,z)?manowarBlocked(...toManowar(x,z)):inLink(x,z)?linkBlocked(x,z):coast.skateBlocked(x,z,owner)};
 let scanReport=null,rural=false,dublinWorld=null,dublinPromise=null,pubWorld=null,pubPhoto=null,pubLight=null,pubSurroundings=null,pubRange=null,pubPromise=null,linkWorld=null,linkPromise=null,linkNearPub=false;
 function loadDublinArea(){
  if(dublinPromise)return dublinPromise;
  dublinPromise=import('./dublin-scene.js').then(m=>{
   dublinWorld=m.makeDublin(scene,quality,localLightGain,wetness);
   switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);
   return dublinWorld;
  }).catch(e=>{console.error('dublin build failed',e);dublinPromise=null;return null;});
  return dublinPromise;
 }

 // Parkour onto the pub: the map data has no roof there, so the scene's own
 // geometry is scanned for walkable tops and registered as roof surfaces. This
 // is the same shape a mapped roof has, so climbing and leaping work unchanged.

 // One draw call per material instead of one per prop. Scenery in these groups is
 // static, so baking it together costs nothing visually and cuts the per frame
 // call count, which is the part of the frame budget resolution cannot fix.
 function mergeScenery(root,label){
  if(!root||/nomerge/.test(location.search))return null;
  try{
   const out=mergeStaticGroup(root);
   if(debug)console.info(`merged ${label}: ${out.before} to ${out.after} meshes, ${out.merged} baked, ${out.skipped} skipped`);
   return out;
  }catch(e){console.warn('merge skipped for '+label,e);return null;}
 }
 function registerScannedRoofs(root){
  if(!root||!world?.addRoofSurface)return 0;
  // Scan the pub building itself. Anchoring on the cluster of roof-height
  // geometry drifted between loads, so the named building is the target.
  const report={candidates:0,surfaces:0,added:0,samples:0,found:false};scanReport=report;
  const building=root.getObjectByName("Man O'War pub")??root;
  report.found=!!root.getObjectByName("Man O'War pub");
  root.updateMatrixWorld(true);
  const whole=new T.Box3().setFromObject(building),minY=whole.min.y+1.2;
  const candidates=[],scan=new T.Box3();
  scan.copy(whole);
  building.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   const b=new T.Box3().setFromObject(o);
   if(b.max.y<minY)return;
   candidates.push(o);
  });
  report.candidates=candidates.length;report.minY=+minY.toFixed(2);report.playerY=+pos.y.toFixed(2);
  if(!candidates.length)return 0;
  const started=performance.now();
  const ray=new T.Raycaster(),dir=new T.Vector3(0,-1,0),origin=new T.Vector3();
  ray.far=80;
  const probe=(x,z)=>{
   origin.set(x,scan.max.y+12,z);ray.set(origin,dir);
   // A roof has to stand clear of the ground under it, or the hillside itself
   // would register as one enormous walkable top.
   const clear=grid.terrain(x,z)+1.2;
   for(const hit of ray.intersectObjects(candidates,false))if(hit.point.y>=minY&&hit.point.y>=clear)return hit.point.y;
   return null;
  };
  const area={minX:scan.min.x,maxX:scan.max.x,minZ:scan.min.z,maxZ:scan.max.z};
  let added=0,probes=0,hits=0,firstHit=null;
  const probeRaw=probe;
  const counted=(x,z)=>{probes++;const y=probeRaw(x,z);if(Number.isFinite(y)){hits++;if(!firstHit)firstHit=[+x.toFixed(1),+z.toFixed(1),+y.toFixed(2)];}return y;};
  for(const surface of scanSurfaces('pub',{...area,step:.8,probe:counted,minY,maxRise:1.7,minCells:3})){
   if(world.addRoofSurface(surface,area)){added++;report.list=(report.list||[]).concat([{id:surface.id,low:+surface.low.toFixed(1),high:+surface.high.toFixed(1),cells:surface.cells,edges:surface.edges.length}]);}
  }
  report.ms=Math.round(performance.now()-started);
  report.surfaces=added;report.samples=probes;report.hits=hits;report.hitSample=firstHit;
  return added;
 }
 function loadPubArea(){
  if(pubPromise)return pubPromise;
  pubPromise=Promise.all([import('./manowar-scene.js'),import('./manowar-approach.js'),import('./manowar-photorealism.js'),import('./manowar-surroundings.js')]).then(([ms,ma,mp,su])=>{
   pubWorld=ms.makeManowar(scene,quality,localLightGain,wetness);
   ma.makeManowarApproach(pubWorld.root,localLightGain);
   pubPhoto=mp.addManowarPhotorealism(pubWorld.root,quality,localLightGain,wetness);
   pubSurroundings=su.addManowarSurroundings(pubWorld.root,quality,localLightGain,wetness);
   pubRange=addManowarRange(pubWorld.root,quality,localLightGain);
   pubLight=addManowarLightShafts(pubWorld.root,quality,airState.uLowSun);
   inlandRidge(pubWorld.root);
   registerScannedRoofs(pubWorld.root);
   mergeScenery(pubWorld.root,'pub');
   switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);
   return pubWorld;
  }).catch(()=>{pubPromise=null;return null;});
  return pubPromise;
 }
 function loadLinkArea(){
  if(linkPromise)return linkPromise;
  linkPromise=import('./link-scene.js').then(m=>{
   linkWorld=m.makeLinkRoad(scene,quality,localLightGain,(a,b)=>grid.terrain(a,b));
   mergeScenery(linkWorld.root,'link');
   switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);
   return linkWorld;
  }).catch(()=>{linkPromise=null;return null;});
  return linkPromise;
 }
 const ensureLink=loadLinkArea,ensurePub=loadPubArea;
 function switchArea(x,z){
  rural=inManowar(x,z);
  const view=shotAreas??areaVisibility(x,z);
  // Lazy-load neighbouring area chunks before they become landmarks, then keep
  // broad visibility overlap. Crossing Strand, link and Courtlough is
  // ordinary walking, with no reload, fade or root pop at a seam.
  if(view.buildDublin&&!dublinWorld)void loadDublinArea();
  if(dublinWorld)dublinWorld.root.visible=!!view.dublin;
  if(view.buildLink&&!linkWorld)void ensureLink();
  if(view.buildPub&&!pubWorld)void ensurePub();
  coast.root.visible=view.coast;
  if(pubWorld)pubWorld.root.visible=view.pub;
  if(linkWorld){linkWorld.root.visible=view.link;linkNearPub=linkNearPub?view.linkAlong>linkLength-45:view.linkAlong>linkLength-29;linkWorld.setNearPub(linkNearPub);}
  // Areas are one continuous map now, so a waypoint survives crossing.
 }
 function prebuildNeighbourAreas(){
  const idle=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:8000}):setTimeout(fn,900);
  // Let the starting area settle first, then build neighbours in idle
  // gaps. Thresholds in switchArea still build sooner if the walker
  // heads straight for a seam.
  setTimeout(()=>idle(()=>{ensureLink();switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);
   setTimeout(()=>idle(()=>{ensurePub();switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);}),4000);
  }),4000);
 }
 const rain=drizzle(scene,true),air=manowarAir(scene);
 const motionEffects=attachMotionEffects(T,scene);
 const coastalExtrasNoop={group:null,update(){},clear(){},inspect:()=>({loaded:false,beaconVisible:false,beaconIntensity:0,mistVisible:false,mistOpacity:0,activeTracks:0,pierClusters:0})};
 let coastalExtras=coastalExtrasNoop;let coastalExtrasLoaded=false;
 const coastalExtrasPromise=import('./coastal-scene-extras.js').then(m=>{coastalExtras=m.attachCoastalExtras(T,scene,{pierHeight:pier.height});coastalExtrasLoaded=true;return coastalExtras;}).catch(()=>coastalExtrasNoop);
 const skateChain=createSkateChainTracker();
 const cameraFraming=createCameraFramingState({initialSide:1,shoulderOffset:1});
 const benchRest=createBenchRestState();
 const landmarkBanner=createLandmarkBannerTracker({zones:[...places.map(p=>({id:p.id,title:p.name,subtitle:p.note,x:p.x,z:p.z,radius:p.id==='approach'?26:20})),{id:'dublin-centre',title:'Dublin city centre',subtitle:'Baile Átha Cliath',x:dublinStart.x,z:dublinStart.z,radius:70}]});
 const skateCueStabilizer=createSkateCueStabilizer();
 const fishing=shoals(scene,ground,compact),quay=harbour(scene,pier,maps,ground,approach,nightFeatures);
 const afloat=(x,z)=>quay.hazards.some(h=>(x-h.x)**2+(z-h.z)**2<h.r*h.r),parkourWorld={...world,unsafe:afloat};
 // A building occupies its whole column, so the camera is not allowed inside it at any height.
 // The jump planner can measure a wall from the geometry, so walls that never
 // carried a vault or mantle flag are climbable too.
 const topProbe=makeTopProbe(scene,9,camera);
 const probeClimb=(x,z,yaw)=>{
  const plan=planProbeClimb(x,z,yaw,grid.terrain(x,z),{top:topProbe,blocks:(a,b)=>world.blocks(a,b)||afloat(a,b),passable:(a,b)=>!afloat(a,b)&&gamePassable(grid,a,b,world.blocks)});
  return plan&&!plan.ledge?plan:null;
 };
 const solidAbove=(x,z)=>inDublin(x,z)?dublinBlocked(...toDublin(x,z)):inManowar(x,z)?manowarBlocked(...toManowar(x,z)):inLink(x,z)?linkBlocked(x,z):coast.solidColumn?.(x,z)??false;
 const routes=walkRoutes(data,grid,world.blocks),visitors=walkers(scene,routes,grid,compact),deck=skateDeck(scene),straps=boardCarryStraps(character.packSocket),contactShadow=dustShadow(scene,sunDir);
const zombies=createZombies(scene,{grid,world,toast});
const weapons=createWeapons(scene,{character,zombies,toast});
const livingWorld=livingWorldRef=createLivingWorld(scene,{grid,toast,subtitle,capture,setLight:(id)=>setLight(id),quality:()=>graphicsMode,applyOneHand:on=>{if(settings.oneThumb!==on){settings=touchOptions({...settings,oneThumb:on});syncOptions();saveOptions();}}});
 for(const item of [character.root,deck])item.traverse(o=>{if(o.isMesh)o.castShadow=false;});
 const deckGround=new T.Vector3(),deckPacked=new T.Vector3(),packQ=new T.Quaternion(),groundQ=new T.Quaternion(),deckAngles=new T.Euler(0,0,0,'YXZ');
 let boardOut=0,pendingDisembark=false;
 const classifyBoardGround=makeSkateSurface(data,cover);
 const boardGroundAt=(x,z)=>inManowar(x,z)?manowarSurface(...toManowar(x,z)):inLink(x,z)?linkSurface(x,z):grid.accessible(x,z)?'concrete':classifyBoardGround(x,z);
 const mapCache={};
 const requested=initialSpawn??query.get('start');
 const askedStart=requested===null?null:spawnChoices.some(choice=>choice.value===requested)?requested:'random';
 const sharedSpot=decodeSpotLink(location.search);
 let startPoint=debug&&askedStart===null?{...places[0],id:'fixture'}:startingSpot(askedStart,routes,grid,world.blocks);
 if(sharedSpot&&sharedSpot.x!==null&&sharedSpot.z!==null&&gamePassable(grid,sharedSpot.x,sharedSpot.z,world.blocks)){startPoint={id:'shared',name:'Shared spot',x:sharedSpot.x,z:sharedSpot.z,yaw:sharedSpot.yaw,pitch:sharedSpot.pitch};}
 const pos=new T.Vector3(startPoint.x,grid.terrain(startPoint.x,startPoint.z),startPoint.z);switchArea(pos.x,pos.z);
 let yaw=startPoint.yaw,pitch=Number.isFinite(startPoint.pitch)?startPoint.pitch:.20,zoom=5.25,displayYaw=yaw,displayPitch=pitch,face=Math.PI-yaw,movement=0,clock=0,cameraDistance=5.25,shoulderOffset=compact?.42:.80;
 let keyboardSteering=false,steerEase=0,keyFace=0,swimming=false,swimBlend=0,swimPhase=0,skating=false,boardSpeed=0,boardYaw=yaw,boardPhase=0,boardLean=0,boardSteer=0,boardPush=0,boardBrake=0,boardGround='grass',trick=null,trickAfter=0,lastTrick=null,vx=0,vz=0,parkour=null,lastVault=null,vaultAfter=0,nextVaultProbe=0,jumpQueued=false;
 let roofFeet=null,roofGrip=null;
 const footLevel=(x,z)=>roofFeet?roofFeet.heightAt(x,z):grid.terrain(x,z);
 const roofShadowSurface=(x,z)=>roofFeet.heightAt(x,z);
 wireTargets(()=>[flying?flyer:pos,displayYaw]);if(!capture)prebuildNeighbourAreas();
 const keys=new Set(),pointer={id:null,x:0,y:0},move={id:null,x:0,y:0},look={id:null,x:0,y:0};let running=false,flying=false,flyHeight=30,walkYaw=0,walkPitch=.20,flyBank=0,lastFlyYaw=0;
 let phoneInput=touch,followAim=null,recenterInputYaw=null,settings=touchOptions(),inspectionAltitude=null;
 try{settings=touchOptions(JSON.parse(localStorage.getItem(TOUCH_STORAGE_KEY)||'null'));}catch{/* Controls still work when storage is unavailable. */}
 const flyer=new T.Vector3(),releases=[[canvas,pointer],[$('movePad'),move],[$('viewPad'),look]];
 let input=null,padPrompts=false;
 const clearMouseLookCursor=()=>canvas.style.removeProperty('cursor');
 const releasePointerInputs=()=>{clearMouseLookCursor();for(const [el,p] of releases){const id=p.id;p.id=null;if(id!==null&&el.hasPointerCapture(id))el.releasePointerCapture(id);}move.x=move.y=look.x=look.y=0;followAim=recenterInputYaw=null;$('stick').style.transform='';$('viewStick').style.transform='';};
 const halt=()=>{jumpQueued=false;keys.clear();heldPadAxes=0;input?.clear();releasePointerInputs();};
 pause=()=>{halt();running=false;$('runButton').setAttribute('aria-pressed','false');audio.stop();for(const d of [mapDialog,help,livingDialog,guideDialog])if(d.open)d.close();vx=vz=boardSpeed=0;};
 const blocked=()=>capture||!isActive()||mapDialog.open||help.open||livingDialog.open||guideDialog.open;
 const challenge=createParkourChallenge(),challengeHud=$('parkourHud'),challengeTimer=$('parkourTimer');
 const challengeBest=Object.create(null),challengeRows=new Map();
 try{const saved=JSON.parse(localStorage.getItem(PARKOUR_BEST_KEY)||'{}');for(const {id} of parkourCourses)challengeBest[id]=trialBest(saved?.[id]);}catch{}
 const goalGeometry=new T.RingGeometry(.69,.86,28);goalGeometry.rotateX(-Math.PI/2);
 const goalRing=new T.Mesh(goalGeometry,new T.MeshBasicMaterial({color:0xf8c664,side:T.DoubleSide,transparent:true,opacity:.93,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
 goalRing.visible=false;scene.add(goalRing);
 function renderChallenge(){
  const c=challenge.course,s=challenge.current;
  challengeHud.hidden=!c;goalRing.visible=Boolean(s);
  if(c){
   $('parkourTitle').textContent=t(c.title);
   $('parkourTask').textContent=s?`${challenge.index+1}/${c.steps.length} · ${t(s.text)}`:`${t('Course complete')} · ${trialTime(challenge.ms)}`;
   challengeTimer.textContent=s?trialTime(challenge.ms):'';
   if(s){goalRing.position.set(s.x,s.y+.058,s.z);goalRing.scale.setScalar(s.move==='roof-drop'?1.22:s.move==='roof-grab'?.79:1);}
  }
  for(const [id,{best,button,name,detail,course}] of challengeRows){name.textContent=t(course.title);detail.textContent=t(course.description);button.textContent=t('Start');button.setAttribute('aria-label',`${t('Start')}: ${t(course.title)}`);best.textContent=challengeBest[id]?`${t('Best')}: ${trialTime(challengeBest[id])}`:t('No best time yet');}
 }
 function endChallenge(){if(!challenge.course)return;challenge.stop();renderChallenge();}
 $('endParkour').addEventListener('click',()=>{endChallenge();canvas.focus({preventScroll:true});});
 function startChallenge(id){
  if(!isActive())return;
  const c=planParkourCourse(id,{dry:(x,z)=>!afloat(x,z)&&gamePassable(grid,x,z,world.blocks),rail:(x,z,h)=>pickObstacleJump(x,z,h,grid,parkourWorld),roof:(x,z,h)=>pickRoofLedge(x,z,h,grid,parkourWorld),depart:(r,x,z,h)=>pickRoofDeparture(r,x,z,h,WALK_PACE,grid,parkourWorld,false)});
  if(!c){toast(t('This course has no clear landing'));return;}
  livingDialog.close();halt();
  if(running){running=false;$('runButton').setAttribute('aria-pressed','false');}
  if(bikeRiding){bikeRiding=false;syncLiving();}swimming=false;
  reset(c.start.id,false,c.start);challenge.start(c);renderChallenge();canvas.focus({preventScroll:true});
 }
 for(const course of parkourCourses){
  const row=document.createElement('div'),info=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('span'),best=document.createElement('small'),button=document.createElement('button');
  name.textContent=course.title;detail.textContent=course.description;info.append(name,detail,best);
  button.type='button';button.dataset.parkour=course.id;button.addEventListener('click',()=>startChallenge(course.id));
  row.append(info,button);$('parkourCourses').append(row);challengeRows.set(course.id,{best,button,name,detail,course});
 }
 function recordChallengeLanding(mode){
  if(!challenge.land({move:mode,x:pos.x,y:pos.y,z:pos.z,roof:roofFeet?.id??null}))return;
  if(challenge.done){
   const id=challenge.course.id,ms=trialBest(Math.round(challenge.ms));
   if(ms&&(!challengeBest[id]||ms<challengeBest[id])){challengeBest[id]=ms;try{localStorage.setItem(PARKOUR_BEST_KEY,JSON.stringify(challengeBest));}catch{}}
  }
  renderChallenge();
 }
 renderChallenge();
 const trial=createSkateTrial(),courseButton=$('startTrial'),courseBest=$('trialBest'),courseHud=$('trialHud'),courseProgress=$('trialProgress'),courseTime=$('trialTimer'),courseDirection=$('trialDirection');
 let personalBest=0,savedBest=false,trialRecord=false;
 try{personalBest=trialBest(localStorage.getItem(TRIAL_BEST_KEY));savedBest=personalBest>0;}catch{}
 const marker=new T.Mesh(new T.RingGeometry(trialGateRadius-.14,trialGateRadius,32),new T.MeshBasicMaterial({color:0xffce74,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
 // Fit a single marker to the current gate; no obstacles or route geometry added.
 marker.visible=false;scene.add(marker);
 const trialPos=marker.geometry.attributes.position;
 const sourceRing=trialPos.array.slice();
 const trialActive=()=>trial.mode==='ready'||trial.mode==='running';
 function updateTrialBest(){courseBest.textContent=personalBest?`${t(savedBest?'Best':'Session best')}: ${trialTime(personalBest)}`:t('No best time yet');}
 function trialMarker(){
  marker.visible=trialActive();courseHud.hidden=trial.mode==='idle';
  syncTrialText();
  courseDirection.hidden=!trialActive();
  if(!trialActive())return;
  const [x,z]=trialGates[trial.index];
  for(let i=0;i<trialPos.count;i++){
   const xx=x+sourceRing[i*3],zz=z+sourceRing[i*3+1];trialPos.setXYZ(i,xx,shadowSurface(xx,zz)+.045,zz);
  }
  trialPos.needsUpdate=true;marker.geometry.computeBoundingSphere();
 }
 function syncTrialText(){
  courseButton.textContent=t(trialActive()?'End time trial':'Start at Red Island Green');
  if(trial.mode==='done')courseProgress.textContent=t(trialRecord?'New best':'Finish');
  else if(trialActive())courseProgress.textContent=trial.mode==='ready'?t('Cross start gate'):`${t('Gate')} ${trial.index}/${trialGates.length-1}`;
 }
 function cancelTrial(){if(trial.mode==='idle')return;trial.stop();trialMarker();}
 function startTrial(){
  if(trialActive()){cancelTrial();help.close();canvas.focus({preventScroll:true});toast('Time trial ended');return;}
  if(!isActive()||!gamePassable(grid,trialStart.x,trialStart.z,world.blocks))return;
  help.close();halt();
  const [gx,gz]=trialGates[0],aim=Math.atan2(gx-trialStart.x,trialStart.z-gz);
  reset('green',false,{...trialStart,yaw:aim,id:'green'});skateMode(true);
  if(!skating){toast('Move onto the path and try again');return;}
  trial.arm(pos.x,pos.z);trialMarker();courseTime.textContent=trialTime(0);canvas.focus({preventScroll:true});toast('Roll through the gold start gate');
 }
 courseButton.addEventListener('click',startTrial);updateTrialBest();
 function updateTrial(elapsedMs){
  if(!trialActive()||!trial.update(pos.x,pos.z,elapsedMs))return;
  trialMarker();
  if(trial.mode!=='done')return;
  const ms=Math.round(trial.ms),record=trialBest(ms)>0&&(!personalBest||ms<personalBest);
  if(record){
   personalBest=ms;savedBest=false;
   try{localStorage.setItem(TRIAL_BEST_KEY,String(ms));savedBest=localStorage.getItem(TRIAL_BEST_KEY)===String(ms);}catch{}
   updateTrialBest();
  }
  trialRecord=record;syncTrialText();courseTime.textContent=trialTime(ms);toast(record?'New best at the Green':'Green skate run complete');
 }
 function refreshTrialHud(){
  if(!trialActive())return;
  const [x,z]=trialGates[trial.index],heading=Math.atan2(x-pos.x,pos.z-z);
  courseDirection.style.transform=`rotate(${angleDifference(displayYaw,heading)}rad)`;
  const time=trialTime(trial.ms);if(courseTime.textContent!==time)courseTime.textContent=time;
 }

 const oneThumb=()=>phoneInput&&settings.oneThumb&&!flying&&!keyboardSteering;
 function refreshTouchMode(){
  const single=oneThumb();root.classList.toggle('one-thumb',single);$('movePadLabel').textContent=t(single?'MOVE & TURN':'MOVE');
  if(single&&look.id!==null){const id=look.id,pad=$('viewPad');look.id=null;look.x=look.y=0;if(pad.hasPointerCapture(id))pad.releasePointerCapture(id);$('viewStick').style.transform='';}
 }
 function enterTouch(){input?.useKeyboard();if(!phoneInput){phoneInput=true;root.classList.add('using-touch');refreshTouchMode();}}
 const fields=[['move','touchMove'],['look','touchLook'],['dead','touchDead']];
 const syncOptions=()=>{
  for(const [key,id] of fields){$(id).value=String(settings[key]);$(id+'Value').value=settings[key]+'%';}
  $('oneThumb').checked=settings.oneThumb;refreshTouchMode();
 };
 const saveOptions=()=>{try{localStorage.setItem(TOUCH_STORAGE_KEY,JSON.stringify(settings));}catch{/* Keep the current session's settings. */}};
 for(const [key,id] of fields){
  $(id).addEventListener('input',()=>{settings=touchOptions({...settings,[key]:$(id).valueAsNumber});syncOptions();});
  $(id).addEventListener('change',saveOptions);
 }
 $('oneThumb').addEventListener('change',()=>{settings=touchOptions({...settings,oneThumb:$('oneThumb').checked});halt();syncOptions();saveOptions();});
 tap('resetTouch',()=>{settings=touchOptions();halt();syncOptions();saveOptions();});syncOptions();
 function reset(preset='random',stayLocal=false,exactSpot=null){
  endChallenge();cancelTrial();benchRest.stand();if(flying)flyMode(false);trick=null;trickAfter=0;lastTrick=null;if(skating)skateMode(false,true);boardOut=0;pendingDisembark=false;parkour=null;roofFeet=roofGrip=null;vaultAfter=nextVaultProbe=0;lastVault=null;vx=vz=boardSpeed=0;followAim=recenterInputYaw=null;
  if(move.id!==null)move.anchor=null;
  startPoint=exactSpot??(stayLocal&&rural?{...inlandRandom(pos.x,pos.z),id:'manowar'}:startingSpot(preset,routes,grid,world.blocks,{x:pos.x,z:pos.z}));pos.set(startPoint.x,grid.terrain(startPoint.x,startPoint.z),startPoint.z);switchArea(pos.x,pos.z);
  motionEffects.clear();coastalExtras.clear();skateChain.bail();skateCueStabilizer.reset();
  const sc=$('skateCue');if(sc)sc.hidden=true;const ch=$('skateChain');if(ch)ch.hidden=true;
  setWaypointDistance(pos,startPoint.yaw);yaw=displayYaw=startPoint.yaw;pitch=displayPitch=.20;face=Math.PI-yaw;character.root.rotation.y=face;character.resetMotion?.();zoom=cameraDistance=5.25;movement=0;forceShadow=true;
  toast(startPoint.id==='random'?(preset==='random'?'New starting spot':'That spot is blocked. Started somewhere else.'):('Start: '+spawnChoices.find(o=>o.value===startPoint.id).label));
  return startPoint.id===preset;
 }
 restart=reset;
 for(const choice of spawnChoices){
  const button=document.createElement('button');button.type='button';button.textContent=choice.label;button.dataset.spawn=choice.value;
  button.addEventListener('click',()=>{mapDialog.close();halt();reset(choice.value);canvas.focus({preventScroll:true});});$('spawnActions').append(button);
 }
 if(askedStart&&askedStart!=='random'&&startPoint.id!==askedStart)toast('That spot is blocked. Started somewhere else.');
 function drawMap(mode){setMapMode(mode);mapCache[mode]??=makeFieldMap(grid);mapOverlay(mapCache[mode],flying?flyer.x:pos.x,flying?flyer.z:pos.z,yaw);}
 for(const mode of Object.keys(mapAreas))tap('mapMode-'+mode,()=>drawMap(mode));
 function open(dialog){if(!dialog.open&&isActive()){halt();if(dialog===mapDialog){const ax=flying?flyer.x:pos.x,az=flying?flyer.z:pos.z;drawMap(inDublin(ax,az)?'dublin':inManowar(ax,az)||az>640&&ax<-380?'manowar':az>505?'link':az>289?'strand':'headland');}dialog.showModal();}}
 tap('closeMap',()=>mapDialog.close());tap('closeHelp',()=>help.close());
 tap('guideButton',()=>open(guideDialog));tap('closeGuide',()=>guideDialog.close());
 tap('openMotionComfort',()=>{help.close();open(livingDialog);$('reducedMotion').focus();});
 tap('runButton',()=>{running=!running;$('runButton').setAttribute('aria-pressed',String(running));});
 tap('soundButton',()=>audio.toggle(),'pointerup');
 const zoomBy=delta=>{if(flying){flyHeight=clamp(flyHeight+delta*9,7,150);return;}zoom=clamp(zoom+delta,2.65,10.5);};
 function flyMode(state){
  if(state===flying||state&&(parkour||trick))return;if(state)endChallenge();if(state&&skating)skateMode(false,true);if(state){boardOut=0;pendingDisembark=false;}flying=state;deck.visible=!state;$('compass').disabled=state;followAim=recenterInputYaw=null;inspectionAltitude=null;if(move.id!==null)move.anchor=null;refreshTouchMode();parkour=null;vx=vz=0;
  if(state){walkYaw=yaw;walkPitch=pitch;flyHeight=30;flyer.set(pos.x,pos.y+flyHeight,pos.z);pitch=.30;displayPitch=pitch;flyBank=0;lastFlyYaw=yaw;toast('Fly mode. Sprint to climb speed, scroll to change height.');}
  else{yaw=displayYaw=walkYaw;pitch=displayPitch=walkPitch;movement=0;toast('Returned to your walking spot');}
  $('flyButton').textContent=t(state?'Land':'Fly');$('flyButton').setAttribute('aria-label',t(state?'Land at walking position':'Fly'));$('flyButton').setAttribute('aria-pressed',String(state));
  $('runButton').disabled=state;$('jumpButton').disabled=state;character.root.visible=!state;
 }
 tap('flyButton',()=>flyMode(!flying));
 let heldPadAxes=0;
 const moveHeld=()=>heldPadAxes>.01||Math.abs(move.x)+Math.abs(move.y)>.01||keys.has('w')||keys.has('s')||keys.has('a')||keys.has('d')||keys.has('arrowup')||keys.has('arrowdown')||keys.has('arrowleft')||keys.has('arrowright');
 tap('compass',()=>{
  if(blocked()||flying)return;
  if(!skating&&!keyboardSteering&&(!oneThumb()||padPrompts)&&moveHeld())recenterInputYaw??=yaw;
  followAim=null;
  const heading=skating?boardYaw:keyboardSteering?yaw:Math.PI-face;
  yaw=displayYaw+angleDifference(displayYaw,heading);pitch=.20;
 });
 function showHints(){
  $('padHint').hidden=!padPrompts;$('skateHint').hidden=padPrompts||!skating;$('regularHint').hidden=padPrompts||skating||keyboardSteering;$('steeringHint').hidden=padPrompts||skating||!keyboardSteering;root.classList.toggle('using-gamepad',padPrompts);
 }
 function skateMode(state,force=false){
  if(state&&roofFeet){toast('Jump down to skate');return;}
  if(flying&&state)flyMode(false);if(state===skating||parkour&&!force||swimming&&state)return;
  if(trick&&!force){if(!state){pendingDisembark=!pendingDisembark;if(pendingDisembark)toast('Stepping off after landing.');}return;}
  if(state&&bikeRiding){bikeRiding=false;syncLiving();}
  pendingDisembark=false;followAim=recenterInputYaw=null;
  if(state){endChallenge();const carried=Math.hypot(vx,vz);boardYaw=carried>.38?Math.atan2(vx,-vz):yaw;boardGround=boardGroundAt(pos.x,pos.z);boardSpeed=Math.min(carried,boardSurfaces[boardGround].top);vx=vz=0;}
  else{jumpQueued=false;const carry=force?0:Math.min(boardSpeed,keys.has('shift')||running?SPRINT_PACE:WALK_PACE);vx=Math.sin(boardYaw)*carry;vz=-Math.cos(boardYaw)*carry;boardSpeed=0;}
  skating=state;if(!state)cancelTrial();if(reduced||force)boardOut=Number(state);boardSteer=boardLean=boardPush=boardBrake=0;boardPhase=0;
  $('skateButton').setAttribute('aria-pressed',String(state));$('skateButton').textContent=t(state?'Walk':'Skate');$('skateButton').setAttribute('aria-label',t(state?'Get off skateboard':'Skate'));
  $('runButton').disabled=state||flying;$('jumpButton').disabled=flying;$('jumpButton').textContent=t(state?'Ollie':'Jump');showHints();
 }
 function showDeck(boardPose){
  if(flying)return;
  straps.visible=character.root.visible&&boardOut<.12;
  if(boardOut<1){character.packSocket.getWorldPosition(deckPacked);character.packSocket.getWorldQuaternion(packQ);}
  if(boardOut===0){deck.position.copy(deckPacked);deck.quaternion.copy(packQ);return;}
  deckGround.copy(pos);deckGround.y=boardPose?.y??grid.terrain(pos.x,pos.z);
  deckAngles.set(boardPose?.pitch||0,Math.PI-boardYaw+(boardPose?.deckTurn||0),boardPose?(reduced?0:boardPose.roll||0):boardLean*.12,'YXZ');groundQ.setFromEuler(deckAngles);
  if(boardOut===1){deck.position.copy(deckGround);deck.quaternion.copy(groundQ);return;}
  const put=boardOut*boardOut*(3-2*boardOut),side=Math.sin(Math.PI*put),f=character.root.rotation.y;
  deck.position.copy(deckPacked).lerp(deckGround,put);deck.position.x+=Math.cos(f)*side*.36;deck.position.z-=Math.sin(f)*side*.36;deck.position.y+=side*.08;
  deck.quaternion.copy(packQ).slerp(groundQ,put);
 }

 function beginVault(exit){
  parkour={...exit,fromX:pos.x,fromY:pos.y,fromZ:pos.z,t:0};lastVault=exit.kind||(exit.climb?'climb':'vault');vx=vz=0;movement=0;
 }

 function queueJump(){
  if(blocked()||flying||parkour||swimming)return;
  if(trick){if(!pendingDisembark&&beginKickflip(trick,trick.t)){lastTrick=trick.kind;skateCombo=comboScore(skateCombo,'kickflip',boardSpeed);toast(`Kickflip · combo x${skateCombo.combo}`);syncLiving();}return;}
  if(clock>=(skating?trickAfter:vaultAfter))jumpQueued=true;
 }
 tap('jumpButton',queueJump);tap('shootButton',fire);tap('weaponButton',()=>weapons.cycle());

 function setKeyboardSteering(state){
  if(state===keyboardSteering)return;
  halt();vx=vz=0;keyboardSteering=state;refreshTouchMode();
  if(state){if(skating)yaw=boardYaw;else if(!flying&&!parkour)yaw=Math.PI-face;keyFace=face;}
  $('steerButton').setAttribute('aria-pressed',String(state));
  showHints();
  canvas.setAttribute('aria-label',state?'3D scene. Use the arrow keys to move and steer.':'Drag to look around the 3D scene');
  toast(state?'Keyboard steering on':'Keyboard steering off');
 }
 tap('steerButton',()=>setKeyboardSteering(!keyboardSteering));
 tap('skateButton',()=>skateMode(!skating));
 tap('zoomIn',()=>zoomBy(-1.2));tap('zoomOut',()=>zoomBy(1.2));
 tap('mapButton',()=>open(mapDialog));tap('helpButton',()=>open(help));tap('creditsButton',()=>{open(help);$('sources').open=true;$('sources').scrollIntoView({block:'nearest'});});
 tap('resetButton',()=>{if(help.open)help.close();reset('random',true);});
 function syncLiving(){
  document.body.classList.toggle('large-labels',living.largeLabels);
  document.body.classList.toggle('colourblind-markers',living.colourblind);
  for(const [id,key] of [['dayCycle','dayCycle'],['soundWalk','soundWalk'],['largeLabels','largeLabels'],['colourblind','colourblind'],['reducedMotion','reducedMotion'],['oneHand','oneHand'],['subtitles','subtitles']])$(id).checked=living[key];
  for(const b of $('weatherChoices').children)b.setAttribute('aria-pressed',String(b.dataset.weather===living.weather));
  for(const b of $('seasonChoices').children)b.setAttribute('aria-pressed',String(b.dataset.season===living.season));
  $('bikeButton').textContent=bikeRiding?'Leave bike':living.bikeUnlocked?'Ride bike':'Unlock bike at Strand Street rack';
  $('postcardSummary').textContent=`${living.postcards.length} of ${POSTCARDS.length} postcards collected. Stand at a gold ring viewpoint to collect its stamp.`;
  $('postcardList').replaceChildren(...POSTCARDS.map(p=>{const b=document.createElement('button');b.type='button';b.textContent=(living.postcards.includes(p.id)?'Stamped: ':'Find: ')+p.name;b.title=p.note;b.addEventListener('click',()=>toast(p.note));return b;}));
  $('miniScores').textContent=Object.entries(MINI_GAMES).map(([id,g])=>`${g.name}: ${living.scores[id]}`).join(' · ');
  const chip=$('comboChip');chip.hidden=skateCombo.combo<1;chip.textContent=skateCombo.combo?`Skate combo x${skateCombo.combo} · ${skateCombo.score}`:'';
  const changedMotion=reduced!==ui.reduced();reduced=ui.reduced();ui.showMotion();livingWorld.apply({...living,reducedMotion:reduced});if(changedMotion)syncCloud();saveLiving();
 }
 function setLiving(patch){living=mergeLivingState(living,patch);syncLiving();}
 for(const weather of WEATHERS){const b=document.createElement('button');b.type='button';b.textContent=weather[0].toUpperCase()+weather.slice(1);b.dataset.weather=weather;b.addEventListener('click',()=>setLiving({weather}));$('weatherChoices').append(b);}
 for(const season of SEASONS){const b=document.createElement('button');b.type='button';b.textContent=season[0].toUpperCase()+season.slice(1);b.dataset.season=season;b.addEventListener('click',()=>setLiving({season}));$('seasonChoices').append(b);}
 for(const [id,key] of [['dayCycle','dayCycle'],['soundWalk','soundWalk'],['largeLabels','largeLabels'],['colourblind','colourblind'],['reducedMotion','reducedMotion'],['oneHand','oneHand'],['subtitles','subtitles']])$(id).addEventListener('change',()=>setLiving({[key]:$(id).checked}));
 function toggleBike(){
  if(roofFeet||parkour?.kind==='roof-grab'){toast('Jump down to use the bike');return;}
  if(bikeRiding){bikeRiding=false;toast('Bike parked');syncLiving();return;}
  const nearRack=Math.hypot(pos.x+262,pos.z-398)<28||Math.hypot(pos.x+240,pos.z-468)<28;
  if(!living.bikeUnlocked&&!nearRack){toast('Find a bike rack on Strand Street to unlock the bike');return;}
  if(skating)skateMode(false,true);if(flying)flyMode(false);
  endChallenge();bikeRiding=true;setLiving({bikeUnlocked:true});toast(t('Bike ready. Bell key:')+' '+(input?.label('g')??'G'));
 }
 function feedGull(){
  if(Math.hypot(pos.x+105,pos.z+195)>85){toast('Gulls gather by the harbour');return;}
  setLiving({gullFed:true});toast('One gull will follow you now');subtitle('[A hopeful gull follows]');
 }
 let armedOnce=false;
 function armHint(){
  if(armedOnce)return;armedOnce=true;
  toast('Zombie round on. 0 puts it all away.');
 }
 function fire(){
  if(flying||blocked())return;
  const shot=weapons.fire(clock,pos,yaw);
  if(!shot.fired&&shot.reason&&shot.reason!=='Wait')toast(shot.reason);
  if(shot.fired&&!shot.hit&&weapons.held==='pistol')toast('Missed');
 }
 function interactLiving(){
  const mini=Object.entries(MINI_GAMES).find(([,g])=>Math.hypot(pos.x-g.x,pos.z-g.z)<24);
  if(mini){playMini(mini[0]);return;}
  feedGull();
 }
 function playMini(game){
  const result=livingWorld.playMini(game,clock);
  setLiving({scores:{...living.scores,[game]:living.scores[game]+result.points}});
 }
 tap('livingButton',()=>open(livingDialog));tap('closeLiving',()=>livingDialog.close());
 tap('bikeButton',toggleBike);tap('feedGull',feedGull);
 for(const b of document.querySelectorAll('[data-mini]'))b.addEventListener('click',()=>playMini(b.dataset.mini));
 tap('pinHere',()=>{setLiving({pin:{x:pos.x,z:pos.z}});$('pinNote').textContent='Custom pin set here. Distance and walking time show on the map.';drawMap(mapMode);});
 tap('clearPin',()=>{setLiving({pin:null});$('pinNote').textContent='Visited places turn green. North is up.';drawMap(mapMode);});
 syncLiving();

 const keyAction=(action,repeat)=>{
  if(action==='m'){if(!repeat&&!help.open&&!guideDialog.open&&!livingDialog.open){mapDialog.open?mapDialog.close():open(mapDialog);}return true;}
  if(blocked())return false;
  if(action==='k'){if(!repeat&&!touch)setKeyboardSteering(!keyboardSteering);return true;}
  if(action==='+'||action==='-'){zoomBy(action==='+'?-1.2:1.2);return true;}
  if(action==='lookout'){if(!repeat)toggleLookoutZoom();return true;}
  if(action==='mood'){if(!repeat)cycleMood();return true;}
  if(action==='share'){if(!repeat)void copySpotLink();return true;}
  if(action==='shoulder'){if(!repeat)swapCameraShoulder();return true;}
  if(action==='rest'){if(!repeat)toggleBenchRest();return true;}
  if(action==='manual'){if(!repeat&&skating){const cur=skateChain.snapshot().manualActive;const next=skateChain.setManual(!cur,clock);toast(next.manualActive?'Manual balance!':'Manual landed');}return true;}
  if(repeat&&['v','t','g'].includes(action))return true;
  if(action==='v'&&!repeat){toggleBike();return true;}if(action==='t'&&!repeat){interactLiving();return true;}if(action==='g'&&!repeat){if(bikeRiding)livingWorld.bell();else if(skating){if(skateCombo.combo>=3&&boardSpeed<2.1){skateCombo=bailResult(skateCombo);boardSpeed*=.25;toast('Bail. Combo lost.');}else{skateCombo=comboScore(skateCombo,'kickflip',boardSpeed);skateChain.recordTrick('kickflip',clock);toast('Risky trick landed');}setLiving({comboBest:skateCombo.best});}return true;}
  if(action==='shoot'){if(!repeat)fire();return true;}
  if(action==='pistol'){if(!repeat){weapons.select('pistol');armHint();}return true;}
  if(action==='axe'){if(!repeat){weapons.select('axe');armHint();}return true;}
  if(action==='reload'){if(!repeat)toast(weapons.reload(clock));return true;}
  if(action==='holster'){if(!repeat){weapons.select(null);zombies.clear();toast('Weapons away');}return true;}
  if(action==='f'){if(!repeat)flyMode(!flying);return true;}
  if(action==='b'){if(!repeat)skateMode(!skating);return true;}
  if(action===' '){if(!repeat)queueJump();return true;}
  if(action==='r'){if(!repeat)reset();return true;}
  return false;
 };
 input=setupInput({el:$,keys,onAction:keyAction,active:isActive,blocked,halt,t,onPrompts:state=>{padPrompts=state;showHints();}});
 ui.onChange(()=>{reduced=ui.reduced();livingWorld.apply({...living,reducedMotion:reduced});input.translate();refreshTouchMode();updateTrialBest();syncTrialText();renderChallenge();
  $('flyButton').textContent=t(flying?'Land':'Fly');$('flyButton').setAttribute('aria-label',t(flying?'Land at walking position':'Fly'));
  $('skateButton').textContent=t(skating?'Walk':'Skate');$('skateButton').setAttribute('aria-label',t(skating?'Get off skateboard':'Skate'));$('jumpButton').textContent=t(skating?'Ollie':'Jump');
  for(const b of $('graphicsChoices').children)b.textContent=t(qualityChoices.find(q=>q.value===b.dataset.graphics).label);
  for(const b of $('scenePresets').children)b.textContent=t(lightPresets[b.dataset.scene].name);
  setMapMode(mapMode,false);syncGraphics();syncCloud();
 });
 addEventListener('blur',halt);document.addEventListener('visibilitychange',()=>{halt();if(document.hidden)audio.stop();else if(isActive())void audio.start();});
 const invalidate=(e)=>{if(e.pointerId===pointer.id){pointer.id=null;clearMouseLookCursor();}};
 canvas.addEventListener('pointerdown',e=>{
  if(blocked()||keyboardSteering||pointer.id!==null||e.pointerType==='mouse'&&e.button!==0)return;
  if(e.pointerType==='touch'){enterTouch();e.preventDefault();if(oneThumb())return;}canvas.setPointerCapture(e.pointerId);pointer.id=e.pointerId;pointer.x=e.clientX;pointer.y=e.clientY;if(e.pointerType==='mouse')canvas.style.cursor='none';
 });
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer.id)return;const factor=e.pointerType==='touch'?.0056:.0043;
  // Desktop trackpads expose the same mouse pointer events as mice. Match their drag to right/left look.
  yaw+=(e.pointerType==='pen'?-1:1)*factor*(e.clientX-pointer.x);pitch=clamp(pitch+(e.clientY-pointer.y)*factor*.80,-.48,1.18);pointer.x=e.clientX;pointer.y=e.clientY;
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,invalidate);
 canvas.addEventListener('wheel',e=>{if(!isActive())return;e.preventDefault();zoomBy(clamp(e.deltaY*.008,-1,1));},{passive:false});
 function stick(pad,thumb,state,key){
  function change(e){
   const r=pad.getBoundingClientRect(),lim=r.width*.33,x=(e.clientX-r.left-r.width*.5)/lim,y=(e.clientY-r.top-r.height*.5)/lim;
   [state.x,state.y]=stickAxes(x,y,settings.dead/100,settings[key]/100);thumb.style.transform=`translate(${state.x*lim*.86}px,${state.y*lim*.86}px)`;
  }
  pad.addEventListener('pointerdown',e=>{if(blocked()||state.id!==null||key==='look'&&oneThumb())return;if(e.pointerType==='touch')enterTouch();e.preventDefault();pad.setPointerCapture(e.pointerId);state.id=e.pointerId;if(key==='move'){state.anchor=displayYaw;followAim=null;}change(e);});
  pad.addEventListener('pointermove',e=>{if(state.id===e.pointerId)change(e);});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(state.id===e.pointerId){state.id=null;state.x=state.y=0;thumb.style.transform='';}});
 }
 stick($('movePad'),$('stick'),move,'move');stick($('viewPad'),$('viewStick'),look,'look');
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();halt();loading.hidden=false;status.textContent='The 3D graphics context was lost. Reload this page to restart.';renderer.setAnimationLoop(null);});
 let graphicsMode=startQuality,ratio=baseRatio(graphicsMode,compact,devicePixelRatio,low),adapt=adaptiveResolution(),adaptiveStep=0,frameInactive=true;
 const lookoutZoom=createLookoutZoomState({baseFov:compact&&host.clientWidth<host.clientHeight?65:56});
 function syncLookoutBtn(){const lb=$('lookoutButton');if(lb)lb.setAttribute('aria-pressed',String(lookoutZoom.active));}
 function toggleLookoutZoom(){const on=lookoutZoom.toggle();syncLookoutBtn();toast(on?'Lookout zoom on':'Lookout zoom off');}
 function swapCameraShoulder(){const s=cameraFraming.swapShoulder();toast(s<0?'Camera: left shoulder':'Camera: right shoulder');}
 function toggleBenchRest(forceBench){if(roofFeet||parkour?.kind==='roof-grab'){toast('Jump down before resting');return false;}const b=forceBench||findNearestBench(pos.x,pos.z,{maxDist:6.5});if(benchRest.active){benchRest.stand();toast('Stood up');return false;}if(!b){toast('Move closer to a bench to rest');return false;}halt();if(flying)flyMode(false);if(skating)skateMode(false,true);pos.set(b.x,grid.terrain(b.x,b.z),b.z);yaw=displayYaw=b.viewYaw;pitch=displayPitch=0.12;benchRest.sit(b);toast(`Resting at ${b.name}`);return true;}
 let portrait=null;
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  const nextPortrait=w<h;
  // Rotation moves both pads. An ordinary resize should keep held input.
  if(phoneInput&&portrait!==null&&portrait!==nextPortrait)releasePointerInputs();
  portrait=nextPortrait;lookoutZoom.setBaseFov(compact&&nextPortrait?65:56);
  renderer.setPixelRatio(capture?1:ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=lookoutZoom.fov;camera.updateProjectionMatrix();}
 resize();new ResizeObserver(resize).observe(host);
 const inFlightGrid=(x,z)=>inManowar(x,z)||inLink(x,z)||(x>=BOUNDS.x0&&x<=BOUNDS.x1&&z>=BOUNDS.z0&&z<=BOUNDS.z1);
 const aim=new T.Vector3(),ideal=new T.Vector3(),prev=new T.Vector3();let old=performance.now(),uiAt=0,headerInCity=null,frames=0,forceShadow=true,fpsStart=0,fpsFrames=0;
 let sceneKind=DEFAULT_SCENE,lit=lightPresets[DEFAULT_SCENE];
 const up=new T.Vector3(0,1,0),lightRight=new T.Vector3(),lightUp=new T.Vector3(),shadowDue=new T.Vector3();
 const shadowToggle=$('sceneShadows'),rainToggle=$('sceneRain'),graphicsStatus=$('graphicsStatus');shadowToggle.checked=quality;
 const shadowAvailable=()=>quality&&graphicsMode!=='fast'&&adaptiveStep===0;
 function syncGraphics(){
  const lighter=graphicsMode==='fast'||adaptiveStep>1;
  shadowToggle.disabled=!shadowAvailable();renderer.shadowMap.enabled=shadowAvailable()&&shadowToggle.checked&&lit.direct>.4;
  forceShadow=true;world.plants.setLite(lighter);water.uniforms.uLite.value=lighter?1:0;
  graphicsStatus.textContent=root.lang==='ga'?`Scála rindreála: ${Math.round(ratio*100)}%. Ní athraíonn socruithe an tsolais ná na haimsire.`:`${Math.round(ratio*100)}% render scale${adaptiveStep?' (reduced to hold frame rate)':''}. Light and weather settings stay the same.`;
  for(const b of $('graphicsChoices').children)b.setAttribute('aria-pressed',String(b.dataset.graphics===graphicsMode));
 }
 function setGraphics(id){
  graphicsMode=qualityId(id);adaptiveStep=0;ratio=baseRatio(graphicsMode,compact,devicePixelRatio,low);adapt.reset();syncGraphics();syncCloud();resize();
  try{if(!debug)localStorage.setItem(QUALITY_STORAGE_KEY,graphicsMode);}catch{}
  onQualityChange(graphicsMode);
  return true;
 }
 changeGraphics=setGraphics;
 for(const {value,label} of qualityChoices){
  const b=document.createElement('button');b.type='button';b.textContent=t(label);b.dataset.graphics=value;
  b.addEventListener('click',()=>{setGraphics(value);help.close();canvas.focus({preventScroll:true});toast('Graphics: '+label);});$('graphicsChoices').append(b);
 }
 syncGraphics();onQualityChange(graphicsMode);
 function shiftShadow(){
  const pixel=2*sun.shadow.camera.right/sun.shadow.mapSize.x;
  shadowDue.copy(pos);
  const ax=shadowDue.dot(lightRight),ay=shadowDue.dot(lightUp);
  shadowDue.addScaledVector(lightRight,Math.round(ax/pixel)*pixel-ax).addScaledVector(lightUp,Math.round(ay/pixel)*pixel-ay);
  sun.target.position.copy(shadowDue);sun.position.copy(shadowDue).addScaledVector(sunDir,175);renderer.shadowMap.needsUpdate=true;
 }
 function syncCloud(){
  const mode=graphicsMode==='fast'||adaptiveStep>1?(cloudSetting==='off'?'off':'light'):cloudSetting;
  cloud.shade.value=cloudStrength(lit,mode,reduced);cloud.full.value=Number(mode==='full');
 }
 $('cloudShadows').value=cloudSetting;
 $('cloudShadows').addEventListener('change',()=>{cloudSetting=cloudMode($('cloudShadows').value,compact);try{localStorage.setItem('red-island-cloud-v1',cloudSetting);}catch{}syncCloud();});
 function setLight(id){
  sceneKind=Object.hasOwn(lightPresets,id)?id:DEFAULT_SCENE;lit=lightPreset(sceneKind);
  sunDir.fromArray(solarDirection(lit.hour));lightRight.crossVectors(up,sunDir).normalize();lightUp.crossVectors(sunDir,lightRight).normalize();
  sun.intensity=lit.direct;sun.color.setHex(lit.colour);fill.intensity=lit.fill;
  fill.color.setHex(lit.night?0xa4b9df:lit.overcast>.7?0xcfdce6:0xdde5ee);
  fill.groundColor.setHex(lit.night?0x64685e:0xa59d8d);
  renderer.toneMappingExposure=lit.exposure;renderer.shadowMap.enabled=shadowAvailable()&&shadowToggle.checked&&lit.direct>.4;
  airState.uOvercast.value=lit.overcast;airState.uNight.value=lit.night;airState.uLowSun.value=1-T.MathUtils.smoothstep(sunDir.y,.08,.44);airState.uFog.value=lit.fog;
  wetness.value=lit.wetness;syncCloud();windowGain.value=lit.windows;localLightGain.value=lit.features;horizonColour(scene.fog.color,lit.overcast,lit.night);scene.fog.density=lit.fog;
  contactShadow.setLight(sunDir,lit.direct,lit.night);shiftShadow();forceShadow=true;
  for(const b of $('scenePresets').children)b.setAttribute('aria-pressed',String(b.dataset.scene===sceneKind));
 }
 for(const [id,preset] of Object.entries(lightPresets)){
  const b=document.createElement('button');b.type='button';b.textContent=t(preset.name);b.dataset.scene=id;
  b.addEventListener('click',()=>{setLight(id);help.close();canvas.focus({preventScroll:true});toast(preset.name);});$('scenePresets').append(b);
 }
 shadowToggle.addEventListener('change',()=>setLight(sceneKind));
 const initialLight=sharedSpot?.light&&Object.hasOwn(lightPresets,sharedSpot.light)?sharedSpot.light:query.get('scene');
 setLight(initialLight);
 function currentSpotData(label='Saved spot'){
  const mode=flying?'fly':skating?'skate':swimming?'swim':'walk';
  return {label,x:pos.x,z:pos.z,yaw,pitch,scene:'red-island',mode,light:sceneKind};
 }
 function buildSpotUrl(){
  const qs=encodeSpotLink(currentSpotData());
  return `${location.origin}${location.pathname}${qs}`;
 }
 async function copySpotLink(){
  const url=buildSpotUrl();
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('Spot link copied');return url;}}catch{}
  try{window.prompt('Copy spot link:',url);toast('Spot link ready');}catch{toast('Spot link ready');}
  return url;
 }
 function cycleMood(){
  const next=nextMoodPreset(sceneKind);
  setLight(next.id);
  toast('Mood: '+next.label);
 }
 let favourites=[];
 try{favourites=parseFavourites(localStorage.getItem(FAVOURITE_STORAGE_KEY));}catch{}
 function saveFavourites(){try{localStorage.setItem(FAVOURITE_STORAGE_KEY,serializeFavourites(favourites));}catch{}}
 function warpToSpot(spot){
  if(!spot||spot.x===null||spot.z===null)return;
  if(!gamePassable(grid,spot.x,spot.z,world.blocks)){toast('That spot is blocked');return;}
  halt();vx=vz=boardSpeed=0;if(flying)flyMode(false);if(skating)skateMode(false,true);
  pos.set(spot.x,grid.terrain(spot.x,spot.z),spot.z);switchArea(spot.x,spot.z);
  yaw=displayYaw=spot.yaw||0;pitch=displayPitch=clamp(spot.pitch??.2,-.48,1.18);face=Math.PI-yaw;
  character.root.rotation.y=face;movement=0;forceShadow=true;motionEffects.clear();
  if(spot.light&&Object.hasOwn(lightPresets,spot.light))setLight(spot.light);
  mapDialog.close();canvas.focus({preventScroll:true});toast('Moved to '+spot.label);
 }
 function renderFavourites(){
  const list=$('favouriteList');if(!list)return;
  list.replaceChildren();
  if(!favourites.length){const hint=document.createElement('span');hint.className='map-note';hint.textContent='No saved spots yet.';list.append(hint);return;}
  for(const spot of favourites){
   const item=document.createElement('div');item.className='favourite-item';
   const go=document.createElement('button');go.type='button';go.textContent=spot.label;go.addEventListener('click',()=>warpToSpot(spot));
   const del=document.createElement('button');del.type='button';del.className='fav-del';del.setAttribute('aria-label','Remove '+spot.label);del.textContent='×';
   del.addEventListener('click',()=>{favourites=removeFavouriteSpot(favourites,spot.id);saveFavourites();renderFavourites();toast('Removed spot');});
   item.append(go,del);list.append(item);
  }
 }
 renderFavourites();
 $('lookoutButton')?.addEventListener('click',()=>toggleLookoutZoom());
 $('shoulderButton')?.addEventListener('click',()=>swapCameraShoulder());
 $('restButton')?.addEventListener('click',()=>toggleBenchRest());
 $('benchButton')?.addEventListener('click',()=>{mapDialog.close();const near=findNearestBench(pos.x,pos.z,{maxDist:9999});if(near)toggleBenchRest(near);});
 $('shareSpotButton')?.addEventListener('click',()=>{void copySpotLink();});
 $('moodButton')?.addEventListener('click',()=>cycleMood());
 $('saveSpotButton')?.addEventListener('click',()=>{
  const spotLabel=lightPresets[sceneKind]?`${Math.round(pos.x)}, ${Math.round(pos.z)} (${lightPresets[sceneKind].name})`:`${Math.round(pos.x)}, ${Math.round(pos.z)}`;
  favourites=addFavouriteSpot(favourites,currentSpotData(spotLabel));saveFavourites();renderFavourites();toast('Spot saved');
 });
 const fpsLabel=$('fps');let fpsValue=-1;
 function update(ms,composition=null){
  const frame=composition?composition.dt:(ms-old)/1000,dt=clamp(frame,0,.105);old=ms;
  if(!composition&&(!isActive()||document.hidden)){fpsStart=0;fpsFrames=0;frameInactive=true;return;}clock+=dt;frames++;
  if(!fpsStart){fpsStart=ms;fpsFrames=0;fpsLabel.textContent='… FPS';fpsValue=-1;}
  else if(++fpsFrames&&ms-fpsStart>=500){
   const next=Math.round(fpsFrames*1000/(ms-fpsStart));if(next!==fpsValue){fpsLabel.textContent=next+' FPS';fpsValue=next;}
   fpsStart=ms;fpsFrames=0;
  }
  const pad=input.tick(clock);const stopped=blocked(),elapsedTrial=frameInactive?0:frame*1000;motionClock+=dt*(reduced?.24:1);if(!reduced&&(!stopped||composition))cloud.time.value+=dt;
  if(challenge.current&&!stopped){if(swimming||Math.hypot(pos.x-challenge.course.start.x,pos.z-challenge.course.start.z)>22)endChallenge();else challenge.advance(elapsedTrial);}
  if(reduced)boardOut=Number(skating);else if(!stopped)boardOut=skating?Math.min(1,boardOut+dt/.33):Math.max(0,boardOut-dt/.40);
  if(stopped){frameInactive=true;}else if(frameInactive){adapt.reset();frameInactive=false;}
  else if((graphicsMode==='auto'||graphicsMode==='high')&&!low){
   // High keeps every visual setting but scales its own resolution, so a laptop
   // that cannot hold 60 loses sharpness rather than detail.
   const change=adapt.sample(frame*1000,adaptiveStep>0),floor=graphicsMode==='high'?.62:.55;
   if(change<0&&ratio>floor+.001||change>0&&adaptiveStep>0){
    adaptiveStep-=change;ratio=Math.max(floor,baseRatio(graphicsMode,compact,devicePixelRatio,low)*.90**adaptiveStep);syncGraphics();syncCloud();resize();
   }
  }
  let dx=0,dz=0,intentX=0,intentZ=0,sprintJumpHeld=false;
  const swimOk=(x,z)=>!inManowar(x,z)&&!inLink(x,z)&&grid.inBounds(x,z,8)&&grid.terrain(x,z)<=WATER+.16&&grid.sample(x,z,1)>-140&&!world.blocks(x,z)&&!afloat(x,z);
  if(!stopped){
   if(flying||skating||parkour||trick||roofFeet)swimming=false;
   else{const depth=WATER-grid.terrain(pos.x,pos.z);if(!swimming&&depth>.95&&swimOk(pos.x,pos.z))swimming=true;else if(swimming&&depth<.70)swimming=false;}
   if(!keyboardSteering)steerEase=0;
   const padMove=pad?.move??idleAxes,padLook=pad?.look??idleAxes;heldPadAxes=Math.abs(padMove[0])+Math.abs(padMove[1]);
   const steer=clamp(Number(keys.has('d'))-Number(keys.has('a'))+padMove[0],-1,1);
   if(keyboardSteering){steerEase=T.MathUtils.damp(steerEase,skating?0:steer,steer?12:16,dt);if(Math.abs(steerEase)<.003)steerEase=0;if(!skating)yaw+=steerEase*1.9*dt;}
   else if(!oneThumb()||padPrompts)yaw+=(((keys.has('e')?1:0)-(keys.has('q')?1:0))*1.6+(look.x+padLook[0])*2.25)*dt;
   if(!oneThumb()||padPrompts)pitch=clamp(pitch+(look.y+padLook[1])*dt*1.30,-.48,1.18);
   const follow=oneThumb()&&!keyboardSteering&&!padPrompts;
   if(follow&&move.id!==null&&move.anchor===null)move.anchor=displayYaw;
   const intent=follow&&move.id!==null?thumbIntent(move.x,move.y,move.anchor,skating):null;
   if(follow&&!skating){if(intent)followAim=intent.yaw;if(followAim!==null)yaw=followHeading(yaw,followAim,dt);}
   if(recenterInputYaw!==null&&!moveHeld())recenterInputYaw=null;
   const moveYaw=recenterInputYaw??yaw,sin=Math.sin(moveYaw),cos=Math.cos(moveYaw);
   const f=Number(keys.has('w'))-Number(keys.has('s'))-padMove[1]-(follow?0:move.y)+(skating&&intent?(intent.brake?-intent.amount:intent.amount):0);
   const s=(keyboardSteering&&!skating?0:steer)+(follow?0:move.x);
   const sprint=keys.has('shift')||running||pad?.sprint,slow=keys.has('slow')||pad?.slow;
   sprintJumpHeld=Boolean(sprint&&!slow&&!bikeRiding);
   const len=Math.max(1,Math.hypot(f,s)),pace=flying?(sprint?96:56):swimming?(sprint?2.9:1.9):bikeRiding?bikePace(boardGroundAt(pos.x,pos.z),grid.terrain(pos.x+Math.sin(yaw)*4,pos.z-Math.cos(yaw)*4)-pos.y,sprint):slow?WALK_PACE*.43:sprint?SPRINT_PACE:WALK_PACE;
   if(skating&&!trick){
    if(boardSpeed<.40&&f>.1&&!keyboardSteering&&!follow)boardYaw=yaw;
    boardGround=boardGroundAt(pos.x,pos.z);const ground=boardSurfaces[boardGround];
    boardSpeed=rideStep(boardSpeed,clamp(f,-1,1),ground,dt);
    const boardInput=intent?.yaw!=null?clamp(angleDifference(boardYaw,intent.yaw)*2.1,-1,1):clamp(s,-1,1);
    boardSteer=T.MathUtils.damp(boardSteer,boardInput,14,dt);
    boardYaw+=boardSteer*dt*ground.turn*(1.82-Math.min(1,boardSpeed/BOARD_TOP)*.64);
    if(keyboardSteering||follow)yaw=boardYaw;
    boardLean=T.MathUtils.damp(boardLean,-boardSteer*clamp(boardSpeed/3.4,0,1),8,dt);
    const pushing=f>.1?clamp((ground.top*f-boardSpeed)/2+.32,.25,1):0;
    boardPush=T.MathUtils.damp(boardPush,pushing,11,dt);boardBrake=T.MathUtils.damp(boardBrake,f<-.12?clamp(-f,0,1):0,13,dt);
    if(boardPush>.035)boardPhase=(boardPhase+dt*(6.4+boardSpeed*.19))%(Math.PI*2);
    dx=Math.sin(boardYaw)*boardSpeed;dz=-Math.cos(boardYaw)*boardSpeed;
   }else if(intent){dx=Math.sin(intent.yaw)*pace*intent.amount;dz=-Math.cos(intent.yaw)*pace*intent.amount;}
   else{dx=(sin*f+cos*s)*pace/len;dz=(-cos*f+sin*s)*pace/len;}
   if(!flying&&!skating){intentX=dx;intentZ=dz;const accel=Math.abs(dx)+Math.abs(dz)>.02?15:25;vx=T.MathUtils.damp(vx,dx,accel,dt);vz=T.MathUtils.damp(vz,dz,accel,dt);dx=Math.abs(vx)<.022?0:vx;dz=Math.abs(vz)<.022?0:vz;}
  }
  if(stopped){vx=vz=boardSpeed=0;boardSteer=boardLean=boardPush=boardBrake=0;}
  let vMode=skating?'skate':'walk';
  if(flying){flyer.x=clamp(flyer.x+dx*dt,-2280,2280);flyer.z=clamp(flyer.z+dz*dt,-2280,2280);
   const floor=Math.max(WATER,inFlightGrid(flyer.x,flyer.z)?grid.terrain(flyer.x,flyer.z):WATER);
   const flyFast=keys.has('shift')||running||pad?.sprint;
   flyer.y=T.MathUtils.damp(flyer.y,inspectionAltitude??Math.max(7,floor+flyHeight),flyFast?7:6,dt);
  }else{
   prev.copy(pos);
   let vPhase=boardPhase,gaitMetres=0,boardPose=null;roofGrip=null;
   if(jumpQueued&&(stopped||!skating||boardOut>=.99)){
    jumpQueued=false;
    if(!stopped&&skating&&!trick&&clock>=trickAfter){
     trick={...planSkateTrick([pos.x,pos.y,pos.z],boardYaw,boardSpeed,grid,world),t:0};
     boardPush=boardBrake=boardSteer=0;lastTrick=trick.kind;
     skateChain.recordTrick(trick.track?'boardslide':(trick.kind==='kickflip'?'kickflip':'ollie'),clock);
     skateCombo=comboScore(skateCombo,trick.kind==='ollie'?'ollie':'grind',boardSpeed);toast(`${trick.kind==='ollie'?'Ollie':'Grind'} · combo x${skateCombo.combo}`);syncLiving();
    }else if(!stopped&&!skating&&!parkour&&clock>=vaultAfter){
     const pace=Math.hypot(intentX,intentZ),heading=pace>.7?Math.atan2(intentX,-intentZ):Math.PI-face;
     if(roofFeet){
      // On a roof top, a jump first looks for a higher roof within reach, so the
      // player can step up to the next section, and only then looks for a way down.
      const up=pickRoofLedge(pos.x,pos.z,heading,grid,parkourWorld,sprintJumpHeld&&pace>WALK_PACE*1.35,footLevel(pos.x,pos.z));
      const leap=pickRoofLeap(roofFeet,pos.x,pos.z,heading,grid,parkourWorld,sprintJumpHeld&&pace>WALK_PACE*1.35);
      beginVault(up&&up.roofTarget!==roofFeet?up:leap??pickRoofDeparture(roofFeet,pos.x,pos.z,heading,pace,grid,parkourWorld,sprintJumpHeld&&pace>WALK_PACE*1.35));
     }
     else{
      const obstacle=bikeRiding?(pickMantle(pos.x,pos.z,heading,grid,parkourWorld)??pickVault(pos.x,pos.z,heading,grid,parkourWorld,true)):pickObstacleJump(pos.x,pos.z,heading,grid,parkourWorld)??pickRoofLedge(pos.x,pos.z,heading,grid,parkourWorld,sprintJumpHeld&&pace>WALK_PACE*1.35);
      const run=pickWallRun(pos.x,pos.z,heading,grid,parkourWorld,sprintJumpHeld&&pace>WALK_PACE*1.35,footLevel(pos.x,pos.z));
      beginVault(obstacle??run??probeClimb(pos.x,pos.z,heading)??pickHop(pos.x,pos.z,heading,pace,grid,{blocks:(x,z)=>world.blocks(x,z)||afloat(x,z)},sprintJumpHeld));
     }
    }
   }
   if(composition?.actor){
    const {xz,heading}=composition.actor;pos.set(xz[0],footLevel(...xz),xz[1]);face=Math.PI-heading;
    if(dt===0)character.root.rotation.y=face;
    gaitMetres=Math.hypot(pos.x-prev.x,pos.z-prev.z);if((pos.x-prev.x)*Math.sin(face)+(pos.z-prev.z)*Math.cos(face)<0)gaitMetres=-gaitMetres;
    movement=dt?Math.abs(gaitMetres)/dt:0;
   }else if(trick){
    if(!stopped)trick.t+=dt;
    boardPose=skateTrickPose(trick,trick.t);pos.set(boardPose.x,boardPose.y,boardPose.z);boardYaw=boardPose.yaw;
    if(keyboardSteering||oneThumb())yaw=boardYaw;
    face=Math.PI-boardYaw;vMode=boardPose.mode;vPhase=boardPose.phase;
    if(trick.t>=trick.pop+trick.slide+trick.out){const landSurface=boardGroundAt(pos.x,pos.z);motionEffects.emitLandingDust(pos.x,pos.y,pos.z,landSurface,trick.track?1.15:.85,{lite:graphicsMode==='fast'||adaptiveStep>1,reduced});boardSpeed=trick.speed*(trick.track?.72:1);audio.foot(landSurface,1.8);trick=null;trickAfter=clock+.19;if(pendingDisembark)skateMode(false);}
   }else if(parkour){
    if(!stopped)parkour.t=Math.min(1,parkour.t+dt/parkour.duration);
    const t=parkour.t,ease=t*t*(3-2*t),progress=parkour.sprintHop?.78*t+.22*ease:ease;
    if(parkour.kind==='mantle'){const q=mantlePose(parkour,t);pos.set(q.x,q.y,q.z);}
    else if(parkour.kind==='roof-grab'){const q=roofClimbPose(parkour,t);pos.set(q.x,q.y,q.z);if(q.grip>0)roofGrip={x:parkour.hx,y:parkour.top+.026,z:parkour.hz,ux:parkour.ux,uz:parkour.uz,strength:q.grip};}
    else if(parkour.kind==='roof-drop'){const q=roofDropPose(parkour,t);pos.set(q.x,q.y,q.z);}
    else{pos.x=T.MathUtils.lerp(parkour.fromX,parkour.x,progress);pos.z=T.MathUtils.lerp(parkour.fromZ,parkour.z,progress);pos.y=T.MathUtils.lerp(parkour.fromY,parkour.y,progress)+Math.sin(t*Math.PI)*parkour.arc;}
    face=parkour.yaw!==undefined?Math.PI-parkour.yaw:Math.atan2(parkour.x-parkour.fromX,parkour.z-parkour.fromZ);vMode=parkour.kind||(parkour.climb?'climb':'vault');vPhase=t;
    if(t>=1){const mode=parkour.kind;if(Object.hasOwn(parkour,'roofTarget'))roofFeet=parkour.roofTarget;
     // A climb that ends on top of a scanned roof should leave the player standing
     // on it, not falling through geometry the map data never described.
     if(!roofFeet){
      const landed=[...world.roofsNear?.(pos.x,pos.z)??[]].find(r=>r.inside(pos.x,pos.z)&&Math.abs(pos.y-r.heightAt(pos.x,pos.z))<.62&&roofWalkable(r,pos.x,pos.z,parkourWorld));
      if(landed){roofFeet=landed;pos.y=landed.heightAt(pos.x,pos.z);}
     }
     const chain=mode==='wall-run'?parkour.grab:null;
     parkour=null;
     if(chain)beginVault(chain);
     if(challenge.current)recordChallengeLanding(mode);vaultAfter=clock+(mode==='jump'?.24:.44);audio.foot(roofFeet?'rock':mode==='jump'||mode==='roof-drop'?boardGroundAt(pos.x,pos.z):'rock',2);}
   } else {
    function pass(x,z){if(roofFeet)return roofWalkable(roofFeet,x,z,parkourWorld)&&Math.abs(footLevel(x,z)-footLevel(pos.x,pos.z))<.30;return !afloat(x,z)&&(gamePassable(grid,x,z,world.blocks)&&Math.abs(grid.terrain(x,z)-grid.terrain(pos.x,pos.z))<(!skating&&grid.terrain(pos.x,pos.z)<=WATER+.16?1.7:.46)||!skating&&swimOk(x,z));}
    // Keep collision probes close together at the higher paved board speed.
    const steps=Math.max(1,Math.ceil(dt/.024),skating?Math.ceil(boardSpeed*dt/.20):1);
    if(Math.abs(dx)+Math.abs(dz)>.01)for(let j=0;j<steps;j++){
     const xx=pos.x+dx*dt/steps,zz=pos.z+dz*dt/steps;
     if(pass(xx,zz)){pos.x=xx;pos.z=zz;}else if(skating){boardSpeed*=.28;break;}else{
      if(!roofFeet&&!stopped&&!swimming&&clock>=vaultAfter&&clock>=nextVaultProbe){
       nextVaultProbe=clock+.13;
       const exit=autoVaultPlan(pos.x,pos.z,dx,dz,intentX,intentZ,grid,parkourWorld,xx,zz);
       if(exit){beginVault(exit);break;}
      }
      if(pass(xx,pos.z))pos.x=xx;if(pass(pos.x,zz))pos.z=zz;
     }
    }
    const change=Math.hypot(pos.x-prev.x,pos.z-prev.z);
    if(skating)face=Math.PI-boardYaw;
    else if(keyboardSteering){keyFace+=angleDifference(keyFace,Math.PI-yaw)*(1-Math.exp(-12*dt));face=keyFace;}
    else if(change>.0003)face=Math.atan2(pos.x-prev.x,pos.z-prev.z);
    if(!skating&&change>.0003){const forward=(pos.x-prev.x)*Math.sin(face)+(pos.z-prev.z)*Math.cos(face);gaitMetres=forward<0?-change:change;}
    movement=T.MathUtils.damp(movement,dt?change/dt:0,9,dt);swimPhase=(swimPhase+dt*(1.2+Math.min(movement,3)*1.5))%(Math.PI*2);pos.y=T.MathUtils.damp(pos.y,swimming?WATER-.24+Math.sin(clock*1.6)*.025:footLevel(pos.x,pos.z),swimming?7:18,dt);
   }
   character.root.position.copy(pos);if(!boardPose&&!roofFeet&&parkour?.kind!=='roof-grab')character.root.position.y+=clamp(shadowSurface(pos.x,pos.z)-grid.terrain(pos.x,pos.z),-.30,.30);
   swimBlend=T.MathUtils.damp(swimBlend,swimming&&vMode==='walk'?1:0,6,dt);if(swimBlend>.02&&vMode==='walk')vMode='swim';
   if(character.update(dt,movement,face,{swim:swimBlend,mode:vMode,lean:boardLean,phase:vMode==='swim'?swimPhase:vPhase,pushWeight:boardPush,brake:boardBrake,roll:boardSpeed,metres:gaitMetres,deckTurn:boardPose?.deckTurn||0,packGesture:Math.sin(Math.PI*boardOut),roofGrip,sprintJump:parkour?.sprintHop?1:0,weaponHold:!capture&&!flying&&!skating&&!swimming&&weapons.held!==null?1:0,weaponSwing:weapons.swing??0}))audio.foot(roofFeet?'rock':rural?boardGroundAt(pos.x,pos.z):grid.sample(pos.x,pos.z,1)<11||grid.accessible(pos.x,pos.z)?'rock':'grass',movement);
   if(boardPose&&skateChain.snapshot().manualActive)boardPose.deckPitch=(boardPose.deckPitch||0)+0.22;showDeck(boardPose);
  }
  if(!stopped&&skating)updateTrial(elapsedTrial);
  switchArea(flying?flyer.x:pos.x,flying?flyer.z:pos.z);
  contactShadow.update(pos.x,pos.z,character.root.rotation.y,pos.y-footLevel(pos.x,pos.z),roofFeet?roofShadowSurface:shadowSurface,(!composition||!!composition.actor)&&!flying&&swimBlend<.3&&parkour?.kind!=='roof-grab'&&parkour?.kind!=='roof-drop'&&(!roofFeet||!closeToRoofEdge(roofFeet,pos.x,pos.z,1.65)));
  audio.update(clock,grid.sample(flying?flyer.x:pos.x,flying?flyer.z:pos.z,1),flying);
  audio.board?.(boardGround,skating&&!trick&&!flying&&!stopped&&boardOut>=.99?boardSpeed:0,boardBrake);
  if(!keyboardSteering||skating)keyFace=Math.PI-yaw;displayYaw=T.MathUtils.damp(displayYaw,yaw,keyboardSteering&&!skating?12:18,dt);displayPitch=T.MathUtils.damp(displayPitch,pitch,19,dt);
  const sy=Math.sin(displayYaw),cy=Math.cos(displayYaw),sp=Math.sin(displayPitch),cp=Math.cos(displayPitch);
  if(composition){
   const {eye,look,roll}=composition.camera;camera.position.fromArray(eye);camera.lookAt(aim.fromArray(look));camera.rotateZ(roll);
   if(shot.fill){const [x,y,z]=shot.fill.offset;shotFill.position.set(pos.x+x,pos.y+y,pos.z+z);}
  }else if(flying){
   // Bank into turns so the flight reads as a body rolling through the air.
   const turn=angleDifference(yaw,lastFlyYaw);lastFlyYaw=yaw;
   flyBank=T.MathUtils.damp(flyBank,clamp((dt>0?turn/dt:0)*.09,-.5,.5),5,dt);
   camera.position.copy(flyer);camera.lookAt(aim.set(flyer.x+sy*cp*50,flyer.y-sp*50,flyer.z-cy*cp*50));camera.rotateZ(flyBank);
  }
  else if(benchRest.active&&benchRest.bench){
   const by=benchRest.bench.viewYaw+(reduced?0:Math.sin(clock*.22)*.14);
   const bsy=Math.sin(by),bcy=Math.cos(by);
   const dist=6.8,h=2.55;
   aim.set(pos.x+bsy*10,pos.y+1.45,pos.z-bcy*10);
   ideal.set(pos.x-bsy*dist+bcy*1.9,pos.y+h,pos.z+bcy*dist+bsy*1.9);
   camera.position.lerp(ideal,reduced?1:Math.min(1,dt*4.5));
   camera.lookAt(aim);
  }
  else{
  const shoulderBase=keyboardSteering||oneThumb()?0:compact&&camera.aspect<1?.42:.80;
  const shoulder=shoulderBase*cameraFraming.step(dt,{reduced});
  shoulderOffset=T.MathUtils.damp(shoulderOffset,shoulder,15,dt);
  aim.set(pos.x+cy*shoulderOffset,pos.y+1.36-swimBlend*.42,pos.z+sy*shoulderOffset);
  const distance=cameraClearance(zoom,i=>{
   const x=aim.x-sy*cp*i,z=aim.z+cy*cp*i,y=aim.y+sp*i,floor=grid.terrain(x,z);
   if(roofFeet?.inside(x,z)&&y<roofFeet.heightAt(x,z)+.26)return true;
   if(y<Math.max(floor,WATER)+.32)return true;
   if(solidAbove(x,z)){
    // Above the roof is clear, so a roof-top camera never collapses into the hiker.
    let over=false;for(const r of world.roofsNear?.(x,z)??[])if(r.inside(x,z)&&y>=r.heightAt(x,z)+.24){over=true;break;}
    if(!over)return true;
   }
   if(y>=floor+1.85||!world.blocks(x,z))return false;
   // Low vaultable walls should not force the camera into the hiker on landing.
   const lowWall=world.vaultable(x,z)||world.narrowHeight(x,z);
   return !lowWall||y<floor+lowWall+.32;
  });
  // Clear space first, then ease back out after the corner instead of snapping twice.
  cameraDistance=Math.min(distance,T.MathUtils.damp(cameraDistance,distance,9,dt));
  ideal.set(aim.x-sy*cp*cameraDistance,aim.y+sp*cameraDistance,aim.z+cy*cp*cameraDistance);camera.position.copy(ideal);camera.lookAt(aim);
  }
  const seaTime=motionClock*seaMotionRate;
  let fishCount=0;if(pubWorld?.root.visible){pubWorld.update();pubPhoto?.update(clock);pubLight?.update(clock,sunDir,camera);pubSurroundings?.update(clock);}if(coast.root.visible){visitors.update(clock,camera.position,capture);quay.update(clock,seaTime);fishCount=fishing.update(clock,camera.position,graphicsMode!=='fast'&&adaptiveStep<2,camera,capture);}
  if(renderer.shadowMap.enabled&&(forceShadow||Math.abs(pos.x-sun.target.position.x)>3.0||Math.abs(pos.z-sun.target.position.z)>3.0)){forceShadow=false;shiftShadow();}
  const wasLookout=lookoutZoom.active;
  const targetZoomFov=lookoutZoom.step(dt,{reduced,blocked:stopped});
  // A little lens stretch at speed, so sprinting and skating read faster than
  // walking without a post-processing pass.
  const speedFov=composition||lookoutZoom.active?0:Math.min(3.4,Math.max(0,movement-4.2)*0.5)+(flying?Math.min(9,Math.max(0,Math.hypot(dx,dz)-46)*.18):0);
  const nextCamFov=(composition?.camera.fov??targetZoomFov)+speedFov;
  if(Math.abs(camera.fov-nextCamFov)>.02){camera.fov+=(nextCamFov-camera.fov)*Math.min(1,dt*7);camera.updateProjectionMatrix();}
  if(wasLookout!==lookoutZoom.active)syncLookoutBtn();
  const liteFx=graphicsMode==='fast'||adaptiveStep>1;
  motionEffects.update(dt,{swimming,speed:movement,x:pos.x,z:pos.z,lite:liteFx,reduced});
  const currentGround=rural?boardGroundAt(pos.x,pos.z):grid.sample(pos.x,pos.z,1)<11?'sand':(grid.accessible(pos.x,pos.z)?'concrete':'grass');
  const rainActive=sceneKind==='rain'&&rainToggle.checked;
  coastalExtras.update(dt,{clock,cameraX:camera.position.x,cameraY:camera.position.y,cameraZ:camera.position.z,playerX:pos.x,playerY:pos.y,playerZ:pos.z,playerYaw:displayYaw,speed:movement,skating,swimming,flying,surface:currentGround,surfaceY:(sx,sz)=>grid.terrain(sx,sz),raining:rainActive,waterLevel:WATER,night:sceneKind==='night'?1:sceneKind==='golden'?0.35:0,overcast:sceneKind==='rain'?0.9:0.1,mist:sceneKind==='rain'?0.65:0.18,wetness:wetness.value,coastVisible:coast.root.visible,lite:liteFx,reduced});
  if(skating&&!stopped)skateChain.step(dt,clock,{steer:boardSteer,speed:boardSpeed});
  rain.update(rainActive&&!reduced,camera,motionClock,reduced);air.update(dt,{camera,sunDir,active:!capture&&inManowar(pos.x,pos.z),night:sceneKind==='night',lite:liteFx});groundDetail.update();const zombieFrame=zombies.update(dt,{pos,yaw,active:!capture&&!flying&&!stopped&&weapons.held!==null});weapons.update(dt,clock,{hidden:capture||flying||stopped});
  const livingFrame=livingWorld.update({time:clock,dt,pos,yaw,sceneKind,rainActive,fps:fpsValue,graphicsMode,skating,bikeRiding,boardGround});if(!composition&&livingFrame.collected&&!living.postcards.includes(livingFrame.collected.id)){setLiving({postcards:[...living.postcards,livingFrame.collected.id]});toast(`Postcard stamped: ${livingFrame.collected.name}`);subtitle(livingFrame.collected.note);}
  atmosphere.uniforms.uTime.value=motionClock;water.uniforms.uTime.value=seaTime;if(coast.root.visible)world.plants.update(pos.x,pos.z,motionClock);
  if(!composition&&ms>uiAt){uiAt=ms+95;compass(displayYaw);const inCity=inDublin(flying?flyer.x:pos.x,flying?flyer.z:pos.z);if(inCity!==headerInCity){headerInCity=inCity;setHudText($('hudRegion'),inCity?'DUBLIN':'SKERRIES');setHudText($('hudPlace'),inCity?'Dublin city centre':'Red Island');setHudText($('hudPlaceIrish'),inCity?'Baile Átha Cliath':'An tOileán Rua');}refreshTrialHud();if(challenge.current&&!stopped)challengeTimer.textContent=trialTime(challenge.ms);const seen=landmarks.filter(p=>Math.hypot(pos.x-p.x,pos.z-p.z)<26).map(p=>p.id);if(seen.some(id=>!living.visited.includes(id)))setLiving({visited:[...living.visited,...seen]});setHudText($('livingPerf'),`Performance: ${fpsValue>0?fpsValue+' FPS':'measuring FPS'} · Graphics ${graphicsMode} · Living groups culled by distance · Instanced harbour and seasonal props.`);if(mapDialog.open)mapOverlay(mapCache[mapMode],flying?flyer.x:pos.x,flying?flyer.z:pos.z,yaw);setWaypointDistance(flying?flyer:pos,displayYaw);
   const nearBench=findNearestBench(pos.x,pos.z,{maxDist:6.5});const restBtn=$('restButton');if(restBtn){const showRest=benchRest.active||(!flying&&!skating&&!swimming&&!roofFeet&&parkour?.kind!=='roof-grab'&&!!nearBench);showHud(restBtn,showRest);const pressed=String(benchRest.active);if(restBtn.getAttribute('aria-pressed')!==pressed)restBtn.setAttribute('aria-pressed',pressed);setHudText(restBtn,benchRest.active?'Stand up':'Sit & rest');}
   const cueEl=$('skateCue');if(cueEl){const cue=skateCueStabilizer.update(evaluateSkateCue({skating,swimming,flying,pendingDisembark,trick,trickTime:trick?.t??0,speed:boardSpeed,from:[pos.x,pos.y,pos.z],yaw:boardYaw,grid,world,touch}),clock);const showing=showHud(cueEl,!!cue);if(cue){setHudText(cueEl,cue.label,showing);if(cueEl.dataset.urgency!==cue.urgency)cueEl.dataset.urgency=cue.urgency;}
   const zombieEl=$('zombieHud');if(zombieEl){const zs=zombieFrame??zombies.status();const ws=weapons.status();const near=zs.nearest!==null&&zs.nearest<26;const armed=ws.armed;const showing=showHud(zombieEl,near||zs.kills>0||armed);const gun=armed?`${ws.name} ${ws.ammo}/${ws.magazine}${ws.reloading?' · reloading':''}`:`${ws.name} ready`;if(near||zs.kills>0||armed)setHudText(zombieEl,near||zs.kills>0?`Zombies ${zs.alive} · Down ${zs.kills} · ${gun}`:gun,showing);}
   const crossEl=$('crosshair');if(crossEl)showHud(crossEl,!capture&&!flying&&!stopped&&weapons.held!==null);
   // Nothing in hand means nothing to shoot with: the shoot and weapon buttons
   // stay out of the way until a weapon is picked up.
   const armed=weapons.held!==null;for(const id of ['shootButton','weaponButton']){const b=$(id);if(b)showHud(b,armed);}
   if(!armed&&zombies.status().alive>0)zombies.clear();
   const chainEl=$('skateChain');if(chainEl){const cs=skateChain.snapshot();const showChain=skating&&cs.active&&cs.count>0;const showing=showHud(chainEl,showChain);if(showChain)setHudText(chainEl,`${cs.manualActive?'Manual · ':''}${cs.count}× line · ${cs.totalScore}`,showing);}
   const lmEl=$('landmarkBanner');if(lmEl){const lm=stopped||challenge.course?null:landmarkBanner.update(flying?flyer.x:pos.x,flying?flyer.z:pos.z,clock);const showing=showHud(lmEl,!!lm);if(lm){setHudText($('landmarkTitle'),lm.title,showing);setHudText($('landmarkSubtitle'),lm.subtitle||'',showing);}}}}
  const renderAt=debug?performance.now():0;
  renderer.render(scene,camera);
  if(debug)window.__pick=(nx,ny)=>{const rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(nx,ny),camera);const hits=rc.intersectObjects(scene.children,true).filter(h=>h.object.isMesh||h.object.isSprite);return hits.slice(0,3).map(h=>{const chain=[];let o=h.object;while(o&&chain.length<8){chain.push(o.name||o.type);o=o.parent;}const m=h.object.material;return {dist:+h.distance.toFixed(1),point:[+h.point.x.toFixed(1),+h.point.y.toFixed(1),+h.point.z.toFixed(1)],geo:h.object.geometry?.type,params:h.object.geometry?.parameters?Object.entries(h.object.geometry.parameters).map(([k,v])=>k+'='+v).join(','):'',mat:m?.type,colour:m?.color?m.color.getHexString():null,hasMap:!!m?.map,chain};});};
 if(debug)window.__probe=(x,z,yaw)=>{
  const w=parkourWorld,dir=[Math.sin(yaw),-Math.cos(yaw)],short=v=>v?{kind:v.kind,x:+v.x.toFixed(1),z:+v.z.toFixed(1),y:+v.y.toFixed(2),top:v.top!==undefined?+v.top.toFixed(2):null}:null;
  const ground=grid.terrain(x,z),rises=[];
  for(const r of w.roofsNear?.(x,z)??[])for(const e of r.edges)rises.push(+((r.heightAt((e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2))-ground).toFixed(2));
  return {rises:rises.slice(0,24),ground:+ground.toFixed(2),blocks:w.blocks(x,z),vaultable:w.vaultable(x,z),mantle:w.mantleContact?.(x,z,dir[0],dir[1])??null,narrow:w.narrowHeight(x,z),fence:w.fenceContact?.(x,z,dir[0],dir[1])??0,rail:w.railContact?.(x,z,dir[0],dir[1])??0,roofs:[...(w.roofsNear?.(x,z)??[])].length,
   obstacle:short(pickObstacleJump(x,z,yaw,grid,w)),vault:short(pickVault(x,z,yaw,grid,w,true)),roof:short(pickRoofLedge(x,z,yaw,grid,w,true))};
 };
 if(debug)window.__rocks=()=>world.plants.rocks;
 if(debug)window.__meshGroups=(gi)=>{const c=scene.children[gi];if(!c)return null;const m=new Map();c.traverse(n=>{if(!n.isMesh||n.isInstancedMesh)return;const g=n.geometry,mat=Array.isArray(n.material)?n.material[0]:n.material;const verts=g?.attributes?.position?.count??0;const k=`${verts}v|${mat?.type??''}|${mat?.color?.getHexString?.()??''}|${n.castShadow?'s':''}`;const e=m.get(k)||{key:k,count:0,names:new Set()};e.count++;if(n.name)e.names.add(n.name);m.set(k,e);});return [...m.values()].map(e=>({key:e.key,count:e.count,names:[...e.names].slice(0,3)})).sort((a,b)=>b.count-a.count).slice(0,10);};
 if(debug)window.__meshes=(gi)=>{const c=scene.children[gi];if(!c)return null;const m=new Map();c.traverse(n=>{if(n.isMesh||n.isInstancedMesh){const k=n.name||n.type;const e=m.get(k)||{name:k,count:0,inst:n.isInstancedMesh?n.count:0};e.count++;m.set(k,e);}});return [...m.values()].sort((a,b)=>b.count-a.count).slice(0,12);};
 if(debug)window.__chainTry=(x,z,yaw)=>{
  const run=pickWallRun(x,z,yaw,grid,parkourWorld,true,footLevel(x,z));
  if(!run)return null;
  const grab=pickRoofLedge(run.x,run.z,run.yaw,grid,parkourWorld,true,run.y);
  const why=[];
  if(!grab){
   const vx=Math.sin(run.yaw),vz=-Math.cos(run.yaw),cross=(ax,az,bx,bz)=>ax*bz-az*bx;
   for(const roof of parkourWorld.roofsNear?.(run.x,run.z)??[]){
    if(roof.inside(run.x,run.z)){why.push({roof:roof.id,why:'on it'});continue;}
    for(const {a,b,dx,dz,length,ux,uz} of roof.edges){
     if(length<1.12)continue;
     const det=cross(vx,vz,dx,dz);
     if(Math.abs(det)<length*.78){why.push({roof:roof.id,why:'not crossing'});continue;}
     const ax=a[0]-run.x,az=a[1]-run.z,d=cross(ax,az,dx,dz)/det,u=cross(ax,az,vx,vz)/det;
     if(d<.28||d>1.85||u*length<.43||(1-u)*length<.43){why.push({roof:roof.id,why:'approach',d:+d.toFixed(2)});continue;}
     const hx=run.x+vx*d,hz=run.z+vz*d,top=roof.heightAt(hx,hz),rise=top-run.y;
     if(!Number.isFinite(top)||rise<1.34||rise>3.24){why.push({roof:roof.id,why:'rise',rise:+rise.toFixed(2)});continue;}
     why.push({roof:roof.id,why:'would grab',rise:+rise.toFixed(2)});
    }
   }
  }
  return {run:{x:+run.x.toFixed(2),z:+run.z.toFixed(2),y:+run.y.toFixed(2),top:+run.wallTop.toFixed(2)},grab:grab?{kind:grab.kind,top:+grab.top.toFixed(2)}:null,why:why.slice(0,6)};
 };
 if(debug)window.__wallWhy=(x,z,yaw,sprint=true)=>{
  const from=footLevel(x,z),vx=Math.sin(yaw),vz=-Math.cos(yaw),out={from:+from.toFixed(2),unsafe:!!afloat(x,z)};
  if(!sprint)return {...out,why:'not sprinting'};
  let wall=null;
  for(let d=.40;d<=1.10;d+=.05){const px=x+vx*d,pz=z+vz*d;if(afloat(px,pz)||world.blocks(px,pz)){wall=[px,pz,d];break;}}
  if(!wall)return {...out,why:'no wall within 1.1 m'};
  out.wall=[+wall[0].toFixed(1),+wall[1].toFixed(1),+wall[2].toFixed(2)];
  const top=topProbe(wall[0]+vx*.30,wall[1]+vz*.30,from+1.1);
  out.top=top===null?null:+Number(top).toFixed(2);
  out.rise=top===null?null:+(top-from).toFixed(2);
  return out;
 };
 if(debug)window.__wallTry=(x,z,yaw,sprint=true,feetY=null)=>pickWallRun(x,z,yaw,grid,parkourWorld,sprint,feetY??footLevel(x,z));
 if(debug)window.__ledgeTry=(x,z,yaw,sprint=false)=>{
  const grid2=grid,w=parkourWorld,vx=Math.sin(yaw),vz=-Math.cos(yaw),from=grid2.terrain(x,z),out=[];
  const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
  for(const roof of w.roofsNear?.(x,z)??[]){
   if(roof.inside(x,z)){out.push({roof:roof.id,why:'already on it'});continue;}
   for(const {a,b,dx,dz,length,ux,uz} of roof.edges){
    if(length<1.12){out.push({roof:roof.id,why:'edge short',length:+length.toFixed(2)});continue;}
    const det=cross(vx,vz,dx,dz);
    if(Math.abs(det)<length*.78){out.push({roof:roof.id,why:'not crossing',det:+det.toFixed(2)});continue;}
    const ax=a[0]-x,az=a[1]-z,d=cross(ax,az,dx,dz)/det,u=cross(ax,az,vx,vz)/det;
    if(d<.28||d>1.85||u*length<.43||(1-u)*length<.43){out.push({roof:roof.id,why:'approach',d:+d.toFixed(2)});continue;}
    const hx=x+vx*d,hz=z+vz*d;
    let nx=-uz,nz=ux;
    if(!roof.inside(hx+nx*.15,hz+nz*.15)){nx=-nx;nz=-nz;}
    if(vx*nx+vz*nz<.78){out.push({roof:roof.id,why:'facing'});continue;}
    const top=roof.heightAt(hx,hz),rise=top-from;
    if(!Number.isFinite(top)||rise<1.34||rise>(sprint?3.24:2.94)){out.push({roof:roof.id,why:'rise',rise:+rise.toFixed(2)});continue;}
    const landX=hx+nx*.90,landZ=hz+nz*.90,y=roof.heightAt(landX,landZ);
    if(Math.abs(y-top)>(roof.pitched?.85:.49)){out.push({roof:roof.id,why:'landing height',delta:+(y-top).toFixed(2)});continue;}
    if(!roofWalkable(roof,landX,landZ,w)){out.push({roof:roof.id,why:'landing not walkable',delta:+(y-top).toFixed(2)});continue;}
    out.push({roof:roof.id,ok:true,top:+top.toFixed(2),rise:+rise.toFixed(2)});
   }
  }
  return out.slice(0,14);
 };
 if(debug)window.__roofProbe=(x,z)=>[...world.roofsNear?.(x,z)??[]].map(r=>({id:r.id,inside:r.inside(x,z),h:+r.heightAt(x,z).toFixed(2),clear:r.clear(x,z),walk:roofWalkable(r,x,z,parkourWorld),blocksExcept:world.blocksExceptRoof(x,z,r.id),blocks:world.blocks(x,z)}));
 if(debug)window.__mergeTest=(name)=>{const r=name==='pub'?pubWorld?.root:name==='coast'?coast.root:name==='link'?linkWorld?.root:null;if(!r)return null;return mergeStaticGroup(r);};
 if(debug)window.__whatAt=(x,z)=>{
  const list=[];
  scene.traverse(o=>{if((o.isMesh||o.isInstancedMesh)&&o.matrixWorld&&o.visible)list.push(o);});
  const ray=new T.Raycaster(new T.Vector3(x,60,z),new T.Vector3(0,-1,0),0,200);
  let hits=[];
  try{hits=ray.intersectObjects(list,false).slice(0,3);}catch(e){return [{error:String(e).slice(0,80)}];}
  return hits.map(h=>{const o=h.object;const chain=[];let p=o;while(p){chain.push(p.name||p.type);p=p.parent;}return {y:+h.point.y.toFixed(2),geo:o.geometry?.type,color:o.material?.color?.getHexString?.(),chain:chain.slice(0,4)};});
 };
 if(debug)window.__rings=()=>{
  const out=[];scene.traverse(o=>{
   if(!o.isMesh||!o.geometry)return;
   const g=o.geometry.type;
   if(g!=='TorusGeometry'&&g!=='RingGeometry')return;
   const v=new T.Vector3();o.getWorldPosition(v);
   const chain=[];let p=o.parent;while(p&&chain.length<3){chain.push(p.name||p.type);p=p.parent;}
   out.push({geo:g,color:o.material?.color?.getHexString?.(),x:+v.x.toFixed(1),y:+v.y.toFixed(1),z:+v.z.toFixed(1),chain});
  });
  return out;
 };
 if(debug){let snap=null;window.__movingMeshes=()=>{
  const now=[];scene.traverse(o=>{if(o.isMesh||o.isInstancedMesh){const v=new T.Vector3();o.getWorldPosition(v);now.push([o.uuid,v.x,v.y,v.z]);}});
  if(!snap){snap=now;return {sampled:now.length,moved:0};}
  let moved=0;for(let i=0;i<Math.min(snap.length,now.length);i++){const a=snap[i],b=now[i];if(a[0]===b[0]&&(Math.abs(a[1]-b[1])>.002||Math.abs(a[2]-b[2])>.002||Math.abs(a[3]-b[3])>.002))moved++;}
  const out={sampled:now.length,moved};snap=null;return out;
 };}
 if(debug)window.__scan=()=>scanReport;
 if(debug)window.__draws=()=>scene.children.map((c,i)=>{let meshes=0,instanced=0,hidden=0;c.traverse(n=>{if(n.isInstancedMesh)instanced++;else if(n.isMesh){if(n.visible)meshes++;else hidden++;}});return {i,name:c.name||c.type,visible:c.visible,meshes,instanced,hidden};}).sort((a,b)=>b.meshes-a.meshes);
 if(debug)window.__leapTry=(x,z,yaw,sprint=false)=>{
  const roof=[...world.roofsNear?.(x,z)??[]].find(r=>r.inside(x,z));
  if(!roof)return {why:'no roof here'};
  const start=roof.heightAt(x,z),vx=Math.sin(yaw),vz=-Math.cos(yaw),trace=[];let edge=0;
  for(let d=.1;d<=4.1;d+=.1){
   const px=x+vx*d,pz=z+vz*d;
   if(roof.inside(px,pz)){edge=d;continue;}
   if(!edge)return {why:'not on roof along heading',trace};
   const gap=d-edge;
   if(gap>3.6)break;
   const near=[...world.roofsNear?.(px,pz)??[]];
   for(const other of near){
    if(other===roof||!other.inside(px,pz))continue;
    const top=other.heightAt(px,pz),diff=top-start,walk=roofWalkable(other,px,pz,world);
    trace.push({d:+d.toFixed(1),gap:+gap.toFixed(1),other:other.id,diff:+diff.toFixed(2),walk,unsafe:world.unsafe?.(px,pz)});
    if(diff<=1.45&&diff>=-3.3&&walk&&!world.unsafe?.(px,pz))return {ok:true,x:+px.toFixed(1),z:+pz.toFixed(1),top:+top.toFixed(2),trace};
   }
  }
  return {why:'no leap found',trace};
 };
 if(debug)window.__climbPlan=(x,z,yaw)=>probeClimb(x,z,yaw);
 if(debug)window.__topAt=(x,z,minY)=>topProbe(x,z,minY);
 if(debug)window.__roofs=(x,z)=>[...world.roofsNear?.(x,z)??[]].map(r=>{
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const e of r.edges){for(const p of [e.a,e.b]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}}
  return {id:r.id,y:r.heightAt(x,z),inside:r.inside(x,z),box:[+x0.toFixed(1),+z0.toFixed(1),+x1.toFixed(1),+z1.toFixed(1)]};
 });
 if(debug)window.__benches=()=>world.benches;
 if(debug)window.__setLight=setLight;
 if(debug)window.__zombies=zombies;
 if(debug)window.__character=character;
 if(debug)window.__walk={wardrobe:wardrobe(),reduced,padPrompts,cloudShadows:cloudSetting,cloudShade:cloud.shade.value,cloudTime:cloud.time.value,swimming,swimBlend,trialMode:trial.mode,trialGate:trial.index,trialMs:trial.ms,x:pos.x,z:pos.z,y:pos.y,scene:sceneKind,wetness:wetness.value,windowGain:windowGain.value,localLightGain:localLightGain.value,lightCount:nightFeatures.lights.length,graphicsMode,adaptiveStep,detailedShadows:renderer.shadowMap.enabled,grassCount:world.plants.grassCount(),groundDetail:groundDetail.counts,harbourProps:harbourProps?.counts??null,geometryCount:renderer.info.memory.geometries,textureCount:renderer.info.memory.textures,programCount:renderer.info.programs?.length,spawn:startPoint.id,region:rural?'manowar':inLink(pos.x,pos.z)?'link':'coast',activeRegion:inManowar(flying?flyer.x:pos.x,flying?flyer.z:pos.z)?'manowar':inLink(flying?flyer.x:pos.x,flying?flyer.z:pos.z)?'link':'coast',coastVisible:coast.root.visible,pubVisible:!!pubWorld?.root.visible,linkVisible:!!linkWorld?.root.visible,linkBuilt:!!linkWorld,pubBuilt:!!pubWorld,linkNearPub,yaw,face,displayYaw,pitch,zoom,keyboardSteering,oneThumb:oneThumb(),touchOptions:settings,stickMove:[move.x,move.y],stickLook:[look.x,look.y],cameraX:camera.position.x,cameraY:camera.position.y,cameraZ:camera.position.z,cameraDistance,flyX:flyer.x,flyZ:flyer.z,flying,skating,boardSpeed,boardGround,boardLean,boardPush,boardBrake,boardPhase,skateMode:vMode,skateTrick:lastTrick,boardOut,boardPlacement:flying?'hidden':boardOut===0?'backpack':boardOut===1?'ground':'transfer',pendingDisembark,deckVisible:deck.visible,deckY:skating?deckGround.y:null,deckPitch:skating?deckAngles.x:null,deckYaw:skating?deckAngles.y:null,simulationSeconds:clock,parkour:!!parkour,jumpStyle:parkour?.kind==='jump'?(parkour.sprintHop?'sprint':'normal'):null,vaultProgress:parkour?.t??0,lastVault,parkourStage:parkour?.kind==='mantle'?mantlePose(parkour,parkour.t).stage:parkour?.kind==='roof-grab'?roofClimbPose(parkour,parkour.t).stage:null,roof:roofFeet?.id??null,roofHandError:roofGrip?character.roofHandError?.()??null:null,npc:visitors.positions(),routes:routes.length,model:character.model,fishCount,joysticks:[move.id!==null,look.id!==null],audio:audio.debug(),living:{...living,bikeRiding,combo:skateCombo,counts:livingWorld.counts,weather:livingFrame.weather,culled:livingFrame.culled},zombies:{...zombies.status(),positions:zombies.positions()},speed:movement,gait:character.gaitPhase?.()??null,bodyYaw:character.root.rotation.y,turnPose:character.turnPose?.()??null,shore:grid.sample(pos.x,pos.z,1),frames,ratio,triangles:renderer.info.render.triangles,draws:renderer.info.render.calls,frameMs:frame*1000,renderCpuMs:performance.now()-renderAt,pressed:[...keys],modal:stopped,water:WATER,lookoutActive:lookoutZoom.active,fov:camera.fov,spotLink:buildSpotUrl(),favouritesCount:favourites.length,cameraSide:cameraFraming.side,landmark:landmarkBanner.current?.id??null,skateChain:skateChain.snapshot(),resting:benchRest.active,restingBench:benchRest.bench?.id??null,scenicCameraActive:benchRest.active,rainWind:rain.wind,mapView:{zoom:mapZoom,panX:mapPanX,panY:mapPanY},customTarget:target?{id:target.id,name:target.name,x:target.x,z:target.z}:null,inlandLazy:{pubLoaded:!!pubWorld,linkLoaded:!!linkWorld,dublinBuilt:!!dublinWorld,dublinChildren:dublinWorld?.root.children.length??0,dublinVisible:!!dublinWorld?.root.visible,dublinTris:dublinWorld?dublinWorld.root.children.reduce((n,c)=>n+(c.geometry?.index?.count??c.geometry?.attributes?.position?.count??0)/3,0):0},coastalExtras:{loaded:coastalExtrasLoaded,...coastalExtras.inspect()},harbourPropsLoaded:!!harbourProps,lightShafts:pubLight?{count:pubLight.root.children.length,visible:pubLight.root.visible,opacity:+(pubLight.root.children[0]?.material.opacity??0).toFixed(3),lowSun:+airState.uLowSun.value.toFixed(2)}:null};
 }
 character.root.rotation.y=face;
 if(debug)window.__setWalkFixture=(x,z,newYaw,newPitch=.23,onRoof=false)=>{
   // onRoof puts the test fixture on a registered roof top instead of the ground.
   const roofAt=onRoof?[...world.roofsNear?.(x,z)??[]].find(r=>r.inside(x,z)):null;
   if(!roofAt&&!gamePassable(grid,x,z,world.blocks))throw new Error('Fixture is outside the playable land');
   halt();vx=vz=boardSpeed=0;if(flying)flyMode(false);trick=null;trickAfter=0;lastTrick=null;if(skating)skateMode(false,true);boardOut=0;pendingDisembark=false;parkour=null;roofFeet=roofGrip=null;lastVault=null;vaultAfter=nextVaultProbe=0;pos.set(x,roofAt?roofAt.heightAt(x,z):grid.terrain(x,z),z);if(roofAt)roofFeet=roofAt;switchArea(x,z);yaw=displayYaw=newYaw;pitch=displayPitch=newPitch;face=Math.PI-yaw;
   character.root.rotation.y=face;character.resetMotion?.();movement=0;zoom=cameraDistance=5.25;forceShadow=true;
 };
 if(debug){
  window.__findSkateFixture=kind=>{
   const compact=['kerb','ledge','short-rail'].includes(kind),target=kind==='short-rail'?'rail':kind;
   for(const track of [...world.skateTracks].sort((a,b)=>Math.hypot(a.x-44,a.z+181)-Math.hypot(b.x-44,b.z+181))){
    if(track.kind!==target||(!compact&&track.length<5.5)||(kind==='short-rail'&&track.length>=3.15))continue;
    const {x,z,length,ux,uz}=track;
    const entries=compact?[-.40,-.22,0,.18,.36,.58]:[length*.12,length*.25,length*.45];
    for(const dir of [1,-1])for(const u of entries)for(const side of [1,-1]){
     const d=dir>0?u:length-u,a=x+ux*d-uz*side*1.12,b=z+uz*d+ux*side*1.12,y=Math.atan2(ux*dir,-uz*dir);
     if(!gamePassable(grid,a,b,world.blocks))continue;
     const offsets=compact?[.30,.48,.64]:[.60,1.25,1.88];
     const plans=offsets.map((step,i)=>{const ax=a+ux*dir*step,bz=b+uz*dir*step;return gamePassable(grid,ax,bz,world.blocks)?planSkateTrick([ax,grid.terrain(ax,bz),bz],y,(compact?[1.45,1.65,1.85]:[1.7,2.3,2.8])[i],grid,world):null;});
     if(plans.every(p=>p?.track===track))return {fixture:[a,b,y],plan:plans[0]};
    }
   }return null;
  };
  window.__turnWalkFixture=angle=>{halt();vx=vz=0;yaw=displayYaw=angle;face=Math.PI-angle;};
  window.__sceneProbe=(x,z)=>({haz:quay.hazards,gp:gamePassable(grid,x,z,world.blocks),terr:grid.terrain(x,z),acc:grid.accessible(x,z),shore:grid.sample(x,z,1),hz:quay.hazards.some(h=>(x-h.x)**2+(z-h.z)**2<h.r*h.r),blocked:world.blocks(x,z),vaultable:world.vaultable(x,z),surface:shadowSurface(x,z),boardGround:boardGroundAt(x,z)});
  window.__grassState=world.plants.inspectGrass;
  window.__vaultPlan=()=>pickVault(pos.x,pos.z,yaw,grid,world);
  window.__setFlyFixture=(x,z,newYaw,newPitch=.62,alt=18)=>{
   if(!flying)flyMode(true);inspectionAltitude=alt;flyHeight=16;flyer.set(x,alt,z);yaw=displayYaw=newYaw;pitch=displayPitch=newPitch;
  };
  window.__findFenceFixture=()=>{
   const lines=data.barriers.filter(a=>a[2]==='fence'&&a[3]<=1.25).map(a=>a[1]);
   for(const line of [...playgroundEdges(data),...lines])for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.65)continue;
    for(const t of [.5,.25,.75])for(const side of [-1,1]){const x=a[0]+dx*t+side*dz/l*1.34,z=a[1]+dz*t-side*dx/l*1.34,yaw=Math.atan2(-side*dz,-side*dx);
     if(gamePassable(grid,x,z,world.blocks)){const plan=pickVault(x,z,yaw,grid,world,true);if(plan)return {fixture:[x,z,yaw],plan};}
    }
   }
   return null;
  };
  window.__findMantleFixture=()=>{
   const line=data.barriers.find(a=>a[0]===1363522590)[1];
   for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    if(l<1.1)continue;
    for(const t of [.5,.25,.75])for(const side of [-1,1]){const x=a[0]+dx*t+side*dz/l*1.31,z=a[1]+dz*t-side*dx/l*1.31,yaw=Math.atan2(-side*dz,-side*dx);
     if(gamePassable(grid,x,z,world.blocks)){const plan=pickMantle(x,z,yaw,grid,world);if(plan)return {fixture:[x,z,yaw],plan};}
    }
   }
   return null;
  };
  window.__findRoofFixture=()=>{
   const ids=[594691006,594691009,1363522600,1302308435];
   for(const [id,ring] of [...data.buildings].sort((a,b)=>(ids.includes(b[0])?10-ids.indexOf(b[0]):0)-(ids.includes(a[0])?10-ids.indexOf(a[0]):0))){
    for(let i=1;i<ring.length;i++){
     const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1.2)continue;
     for(const t of [.50,.30,.70])for(const s of [-1,1]){
      const x=a[0]+dx*t+s*dz/l*1.35,z=a[1]+dz*t-s*dx/l*1.35,h=Math.atan2(-s*dz,-s*dx);
      const plan=pickRoofLedge(x,z,h,grid,parkourWorld);
      if(plan?.roofTarget.id===id&&pickRoofDeparture(plan.roofTarget,plan.x,plan.z,h+Math.PI,WALK_PACE,grid,parkourWorld,false).kind==='roof-drop')return {fixture:[x,z,h],target:[plan.x,plan.y,plan.z],rise:plan.top-grid.terrain(x,z),roof:id};
     }
    }
   }
   return null;
  };
  window.__findNarrowVault=(kind='rail')=>{
   const spans=kind==='bench'?data.props.filter(p=>p[1]==='bench').map(([, , [x,z]])=>{const h=benchHeading(x,z),vx=Math.cos(h)*.81,vz=-Math.sin(h)*.81;return [[x-vx,z-vz],[x+vx,z+vz]];}):roadJunctions(data,grid).rails;
   for(const [a,b] of spans){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.7)continue;
    for(const t of [.5,.34,.66])for(const side of [-1,1]){
     const x=a[0]+dx*t+side*dz/l*1.29,z=a[1]+dz*t-side*dx/l*1.29,yaw=Math.atan2(-side*dz,-side*dx);
     if(!gamePassable(grid,x,z,world.blocks))continue;
     const plan=pickObstacleJump(x,z,yaw,grid,parkourWorld);if(plan?.kind==='rail')return {fixture:[x,z,yaw],plan};
    }
   }
   return null;
  };
  window.__findVaultFixture=(manual=false)=>{
   for(const id of [1363381883,467987149,1363522586]){const line=data.barriers.find(a=>a[0]===id)[1];
    for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
     for(const t of [.25,.5,.75])for(const side of [-1,1]){const x=a[0]+dx*t+side*dz/l*1.65,z=a[1]+dz*t-side*dx/l*1.65,yaw=Math.atan2(-side*dz,-side*dx);
      if(gamePassable(grid,x,z,world.blocks)){const goal=pickVault(x,z,yaw,grid,parkourWorld,false,manual);if(goal)return [x,z,yaw];}
     }
    }
   }
   return null;
  };
 }

 if(!low){camera.position.set(pos.x,pos.y+1.7,pos.z);camera.lookAt(pos.x+Math.sin(yaw),pos.y+1.5,pos.z-Math.cos(yaw));await renderer.compileAsync(scene,camera);}
 old=performance.now();renderer.render(scene,camera);loading.hidden=true;
 if(!capture)renderer.setAnimationLoop(ms=>update(ms));
 else window.redCinematic=Object.freeze({
  point:(x,z)=>({x,z,ground:grid.terrain(x,z),dry:gamePassable(grid,x,z,world.blocks)}),
  async load(spec){
   const next=prepareShot(spec);
   if(!Object.hasOwn(lightPresets,next.light))throw new RangeError('Use noon, golden, rain or night');
   if(next.actor?.some(k=>!gamePassable(grid,...k.xz,world.blocks)))throw new RangeError('An actor key is outside playable land');
   const eye=next.camera[0].eye,where=next.actor?.[0]?.xz??[eye[0],eye[2]];
   // Pin the union of regions along the entire take, including what the
   // camera looks toward. Do not toggle a root while the shutter is open.
   const visibility=areaVisibility(...where),areas={...visibility};
   const include=(x,z)=>{
    const view=areaVisibility(x,z);
    for(const k of ['coast','link','pub','buildLink','buildPub'])areas[k]||=view[k];
   };
   const samples=Math.max(1,Math.ceil(next.duration*4));
   for(let i=0;i<=samples;i++){
    const {camera,actor}=sampleShot(next,i*next.duration/samples);
    for(const [x,,z] of [camera.eye,camera.look])include(x,z);
    if(actor)include(...actor.xz);
   }
   const [,props,pub,link]=await Promise.all([coastalExtrasPromise,harbourPropsPromise,areas.pub&&ensurePub(),areas.link&&ensureLink()]);
   if(!coastalExtrasLoaded||!props||areas.pub&&!pub||areas.link&&!link)throw new Error('Shot scene assets could not be loaded');
   shotAreas=areas;
   shot=next;shotFrame=-1;shotOrigin=performance.now();clock=motionClock=cloud.time.value=0;
   halt();character.root.visible=deck.visible=straps.visible=!!shot.actor;setLight(shot.light);renderer.toneMappingExposure=lit.exposure*shot.exposure;
   shotFill.intensity=shot.fill?.intensity??0;if(shot.fill){shotFill.color.set(shot.fill.colour);shotFill.distance=shot.fill.distance;}
   pos.set(where[0],footLevel(...where),where[1]);character.resetMotion?.();switchArea(...where);forceShadow=true;
   return {fps:shot.fps,frames:Math.max(1,Math.ceil(shot.duration*shot.fps)+1),duration:shot.duration};
  },
  frame(index,format='png'){
   if(!shot||!Number.isInteger(index)||index!==shotFrame+1)throw new RangeError('Load a shot, then render frames in ascending order from zero');
   const t=Math.min(index/shot.fps,shot.duration),composition=sampleShot(shot,t);composition.dt=index?1/shot.fps:0;
   update(shotOrigin+index*1000/shot.fps,composition);shotFrame=index;
   return {index,t,camera:camera.position.toArray(),fov:camera.fov,position:pos.toArray(),heading:shot.actor?Math.PI-character.root.rotation.y:null,model:character.model,width:canvas.width,height:canvas.height,...(format==='png'?{image:canvas.toDataURL('image/png')}:format==='jpeg'?{image:canvas.toDataURL('image/jpeg',.94)}:{})};
  }
 });
}
const ready=start().catch(err=>{console.error(err);status.textContent=err.message||'Cannot start the walk in this browser.';throw err;});
return {ready,pause:()=>pause(),restart:(preset)=>restart(preset),setQuality:id=>changeGraphics(id)};
}
if(document.body.classList.contains('red-walk'))mountWalk(document.body).ready.catch(()=>{});
