// Pure state and rules for the living-world batch. No DOM or Three.js here,
// so every pick can be tested without a browser.
import type { Point2 } from './geography.js';

/** Season the headland is dressed for. */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** Weather the sky can be asked for. */
export type Weather = 'clear' | 'mist' | 'golden' | 'squall' | 'rainbow';

export interface Postcard {
  id: string;
  name: string;
  x: number;
  z: number;
  note: string;
}

export interface NpcRoutine {
  id: string;
  name: string;
  greeting: string;
  route: Point2[];
}

export interface LocalDetail {
  id: string;
  title: string;
  body: string;
  x: number;
  z: number;
}

export interface MiniGame {
  name: string;
  place: string;
  x: number;
  z: number;
}

export interface Pin {
  x: number;
  z: number;
}

/** Everything the living world remembers between visits. */
export interface LivingState {
  season: Season;
  weather: Weather;
  dayCycle: boolean;
  soundWalk: boolean;
  largeLabels: boolean;
  colourblind: boolean;
  reducedMotion: boolean;
  oneHand: boolean;
  subtitles: boolean;
  bikeUnlocked: boolean;
  gullFed: boolean;
  postcards: string[];
  visited: string[];
  pin: Pin | null;
  scores: Record<string, number>;
  comboBest: number;
  [saved: string]: unknown;
}

export interface ComboScore {
  combo: number;
  score: number;
  best: number;
}

export interface BailResult {
  combo: number;
  score: number;
  best: number;
  bailed: true;
}

export interface MiniGameResult {
  game: string;
  points: number;
  label: string;
  skill: number;
}

export interface SpatialCue {
  distance: number;
  gain: number;
  pan: number;
}

export const LIVING_STORAGE_KEY='red-island-living-v1';
export const SEASONS: readonly Season[] = ['spring','summer','autumn','winter'];
export const WEATHERS: readonly Weather[] = ['clear','mist','golden','squall','rainbow'];
export const POSTCARDS: readonly Postcard[] = Object.freeze([
 {id:'harbour',name:'Skerries Harbour',x:-107,z:-193,note:'Fishing boats have worked this quay for generations.'},
 {id:'tower',name:'Martello Tower',x:8,z:-101,note:'A coastal defence tower watching the Irish Sea.'},
 {id:'captains',name:'The Captains',x:176,z:-170,note:'A much loved sea swimming spot on the headland.'},
 {id:'springers',name:'The Springboards',x:160,z:-48,note:'Known locally as The Springers.'},
 {id:'green',name:'Red Island Green',x:44,z:-181,note:'Park, playground and a fine view back to town.'},
 {id:'monument',name:'The Monument',x:-279,z:343,note:'The Hamilton Obelisk stands on Strand Street.'},
 {id:'strand',name:'Strand Street',x:-252,z:430,note:'Shops, benches and the daily life of Skerries.'},
 {id:'gerrys',name:"Gerry's",x:-238,z:467,note:'A Strand Street landmark for supplies and chips.'},
 {id:'manowar',name:"Man O'War",x:-507,z:793,note:'A roadside pub on the Old Coach Road at Courtlough.'},
 {id:'pub-garden',name:'Pub garden',x:-497,z:789,note:'Picnic tables and festoon lights opposite the pub.'},
 {id:'courtlough',name:'Courtlough House',x:-523,z:700,note:'The house north of the Man O War.'},
 {id:'coach',name:'Old Coach Road',x:-501,z:798,note:'The lane east of the pub, compressed for play.'},
]);
export const NPC_ROUTINES: readonly NpcRoutine[] = Object.freeze([
 {id:'dog',name:'Dog walker',greeting:'Morning. Grand day for the headland.',route:[[-90,-180],[20,-165],[95,-140],[20,-165]]},
 {id:'jogger',name:'Jogger',greeting:'Just one more lap to the tower.',route:[[-260,360],[-250,455],[-240,500],[-250,455]]},
 {id:'regular',name:'Pub regular',greeting:'You will hear the music before you see the lights.',route:[[-507,793],[-497,789],[-501,798],[-497,789]]},
 {id:'worker',name:'Harbour worker',greeting:'Mind the ropes by the quay.',route:[[-120,-205],[-95,-190],[-80,-175],[-95,-190]]},
]);
export const LOCAL_DETAILS: readonly LocalDetail[] = Object.freeze([
 {id:'irish-sign',title:'An tOileán Rua',body:'Red Island',x:38,z:-150},
 {id:'bus',title:'Bus · Skerries',body:'Town centre · Harbour · Station',x:-266,z:392},
 {id:'notice',title:'Noticeboard',body:'Sea swim · Market · Trad session',x:-248,z:438},
 {id:'plaque',title:'Harbour viewpoint',body:'For quiet views over the harbour',x:-96,z:-186},
 {id:'shop',title:'Shop window',body:'Fresh bread · Local honey · Postcards',x:-243,z:462},
 {id:'pub-sign',title:'Teach Tábhairne',body:'Music and chat inside',x:-503,z:790},
]);
export const MINI_GAMES: Readonly<Record<string, MiniGame>> = Object.freeze({
 skim:{name:'Stone skimming',place:'The Captains',x:176,z:-170},
 crab:{name:'Crab spotting',place:'Skerries Harbour',x:-107,z:-193},
 fishing:{name:'Harbour fishing',place:'The Quay',x:-112,z:-200},
 rings:{name:'Ring toss',place:'Pub garden',x:-497,z:789},
});
const bool=(v: unknown, d=false): boolean => typeof v==='boolean'?v:d;
const list=(v: unknown): string[] => Array.isArray(v)?[...new Set(v.filter((x): x is string => typeof x==='string'))]:[];
export function livingState(raw: unknown = {}): LivingState {
 const src = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Partial<LivingState>;
 const scores = (src.scores && typeof src.scores === 'object' ? src.scores : {}) as Record<string, unknown>;
 return {
  ...src,
  season:SEASONS.includes(src.season as Season)?(src.season as Season):'summer',
  weather:WEATHERS.includes(src.weather as Weather)?(src.weather as Weather):'clear',
  dayCycle:bool(src.dayCycle),soundWalk:bool(src.soundWalk),
  largeLabels:bool(src.largeLabels),colourblind:bool(src.colourblind),
  reducedMotion:bool(src.reducedMotion),oneHand:bool(src.oneHand),subtitles:bool(src.subtitles,true),
  bikeUnlocked:bool(src.bikeUnlocked),gullFed:bool(src.gullFed),
  postcards:list(src.postcards).filter(id=>POSTCARDS.some(p=>p.id===id)),
  visited:list(src.visited),
  pin:src.pin&&Number.isFinite(src.pin.x)&&Number.isFinite(src.pin.z)?{x:src.pin.x,z:src.pin.z}:null,
  scores:Object.fromEntries(Object.keys(MINI_GAMES).map(k=>[k,Math.max(0,Number(scores[k])||0)])),
  comboBest:Math.max(0,Number(src.comboBest)||0),
 };
}
export function mergeLivingState(raw: unknown, patch: Partial<LivingState>): LivingState { return livingState({...livingState(raw),...patch}); }
export function weatherAt(time: number, chosen: Weather = 'clear'): Weather {
 if(chosen!=='clear')return chosen;
 const cycle: readonly Weather[]=['clear','mist','clear','golden','squall','rainbow'];
 return cycle[Math.floor(Math.max(0,time)/75)%cycle.length];
}
export function dayPresetAt(time: number): 'noon' | 'golden' | 'night' {
 const phase=((time%180)+180)%180;
 return phase<65?'noon':phase<105?'golden':phase<160?'night':'noon';
}
export function comboScore(previous: { combo: number; score: number; best?: number }, kind: string, speed=0): ComboScore {
 const base: Record<string, number> = {ollie:100,kickflip:250,grind:180,rail:220,wall:160};
 const value = base[kind] ?? 100;
 const combo=previous.combo+1;
 return {combo,score:previous.score+Math.round(value*combo+speed*12),best:Math.max(previous.best||0,combo)};
}
export function bailResult(previous: { combo: number; score: number; best?: number }): BailResult {
 return {combo:0,score:previous.score,best:Math.max(previous.best||0,previous.combo),bailed:true};
}
export function bikePace(surface: string, slope=0, sprinting=false): number {
 const base: Record<string, number> = {asphalt:7.4,concrete:6.8,gravel:4.6,grass:3.4,sand:2.4,rock:3.0};
 return Math.max(1.6,(base[surface]??4.2)+(sprinting?1.7:0)+Math.max(-1.4,Math.min(2.2,-slope*5)));
}
export function miniGameResult(game: string, phase: number): MiniGameResult {
 const skill=1-Math.abs(((phase%1)+1)%1-.5)*2;
 const points=Math.round(20+skill*80);
 const label=skill>.82?'Perfect':skill>.55?'Great':skill>.28?'Good':'Splash';
 return {game,points,label,skill};
}
export function spatialCue(player: { x: number; z: number }, yaw: number, source: { x: number; z: number; range?: number }): SpatialCue {
 const dx=source.x-player.x,dz=source.z-player.z,distance=Math.hypot(dx,dz);
 const bearing=Math.atan2(dx,-dz);
 let rel=bearing-yaw;rel=Math.atan2(Math.sin(rel),Math.cos(rel));
 return {distance,gain:Math.max(0,Math.min(1,1-distance/(source.range||90))),pan:Math.max(-.85,Math.min(.85,Math.sin(rel)))};
}
export function walkMinutes(distance: number): number { return Math.max(1,Math.round(distance/82)); }
export function shouldCull(distance: number, quality: string = 'auto'): boolean { return distance>(quality==='fast'?95:quality==='high'?260:175); }
export function nearestPostcard(x: number, z: number, radius=16): (Postcard & { distance: number }) | null {
 let best: (Postcard & { distance: number }) | null = null;
 for(const p of POSTCARDS){const d=Math.hypot(x-p.x,z-p.z);if(d<=radius&&(!best||d<best.distance))best={...p,distance:d};}
 return best;
}
export function routinePoint(route: readonly Point2[], time: number, speed=.055): { x: number; z: number } {
 const lengths: number[]=[];let total=0;
 for(let i=1;i<route.length;i++){const d=Math.hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]);lengths.push(d);total+=d;}
 let d=((time*speed)%1+1)%1*total;
 for(let i=0;i<lengths.length;i++){
  if(d<=lengths[i]){const t=lengths[i]?d/lengths[i]:0;return {x:route[i][0]+(route[i+1][0]-route[i][0])*t,z:route[i][1]+(route[i+1][1]-route[i][1])*t};}
  d-=lengths[i];
 }
 return {x:route.at(-1)![0],z:route.at(-1)![1]};
}
