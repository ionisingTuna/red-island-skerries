// All sounds are synthesised locally. Nothing plays before a user gesture:
// the Play button or first game input starts the context, and a saved mute
// preference is honoured on later visits.
const VOLUME_KEY='red-island-audio-volume',MUTED_KEY='red-island-audio-muted';
export const VOLUME_STEPS=[.25,.5,.75,1];
export function nextVolume(volume){
 const i=VOLUME_STEPS.findIndex(v=>Math.abs(v-volume)<.01);
 if(i>=0)return VOLUME_STEPS[(i+1)%VOLUME_STEPS.length];
 return VOLUME_STEPS.find(v=>v>volume)??VOLUME_STEPS[0];
}
export function footProfile(surface){
 return {
  asphalt:{frequency:980,q:.7,duration:.10,thud:104,scrape:0},
  concrete:{frequency:1120,q:.8,duration:.11,thud:112,scrape:0},
  rock:{frequency:1240,q:.88,duration:.17,thud:124,scrape:.35},
  gravel:{frequency:760,q:.55,duration:.20,thud:82,scrape:.8},
  grass:{frequency:430,q:.45,duration:.16,thud:66,scrape:.25},
  sand:{frequency:560,q:.4,duration:.24,thud:58,scrape:.9},
 }[surface]??{frequency:640,q:.66,duration:.12,thud:88,scrape:.2};
}
// Crossfaded, local wheel textures. The rougher surfaces have a brighter,
// louder rattle; braking has its own envelope, independent of footsteps.
const wheelSurface={asphalt:[460,.045,1],concrete:[520,.039,1],gravel:[1320,.115,.65],rock:[1460,.122,.74],grass:[660,.068,.42],sand:[580,.058,.35]};
export function wheelSound(surface,speed,brake){
 const [frequency,level,scrape]=Object.hasOwn(wheelSurface,surface)?wheelSurface[surface]:wheelSurface.asphalt;
 const motion=Math.max(0,Math.min(1,(speed-.22)/8));
 return {roll:level*motion,frequency:frequency*(.82+.48*motion),scrape:.10*scrape*motion*Math.max(0,Math.min(1,brake))};
}
// Gulls call more often near the shore and rarely inland. Pure for tests.
export function gullInterval(nearness,random=Math.random()){
 const near=Math.max(0,Math.min(1,nearness));
 return (26-18*near)*(0.65+random*.9);
}
export function coastAudio(button, notice, isActive) {
  const store={
   get(key){try{return window.localStorage?.getItem(key);}catch{return null;}},
   set(key,value){try{window.localStorage?.setItem(key,value);}catch{}}
  };
  let context, master, ambience, bus, grit, swell, windGain, washGain, wheelGain,wheelFilter,brakeGain, wheelTargets={roll:0,frequency:460,scrape:0},nextWheel=0, enabled=false, requested=false, steps=0;
  let preferred=store.get(MUTED_KEY)!=='1';
  let volume=VOLUME_STEPS.includes(Number(store.get(VOLUME_KEY)))?Number(store.get(VOLUME_KEY)):.75;
  let nextCry=0,nextBell=0,nextCrash=0,cries=0,bells=0,crashes=0,clicks=0,longPressed=false,pressTimer=0;
  function boot() {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw new Error('Web Audio is unavailable');
    context=new Audio();
    master=context.createGain();master.gain.value=0;
    // A gentle limiter keeps wave crashes and UI cues from clipping together.
    if(context.createDynamicsCompressor){
      const limiter=context.createDynamicsCompressor();
      limiter.threshold.value=-18;limiter.knee.value=18;limiter.ratio.value=8;
      limiter.attack.value=.004;limiter.release.value=.18;
      master.connect(limiter).connect(context.destination);
    }else master.connect(context.destination);
    ambience=context.createGain();ambience.gain.value=.19;ambience.connect(master);
    bus=context.createGain();bus.gain.value=.64;bus.connect(master);
    const makeNoise=(duration,pink=false)=>{
      const buffer=context.createBuffer(1,Math.round(context.sampleRate*duration),context.sampleRate),a=buffer.getChannelData(0);
      for(let i=0,last=0;i<a.length;i++)a[i]=pink?(last=last*.84+(Math.random()*2-1)*.16):Math.random()*2-1;
      return buffer;
    };
    grit=makeNoise(.32);
    const layer=(buffer,frequency,type,volume)=>{
      const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=frequency;gain.gain.value=volume;
      src.connect(filter).connect(gain).connect(ambience);src.start();return gain;
    };
    swell=layer(makeNoise(5,true),510,'lowpass',.76);
    windGain=layer(makeNoise(3,true),830,'bandpass',.28);
    // Pebble wash: brighter noise that only rises close to the waterline.
    washGain=layer(makeNoise(4,true),2600,'highpass',0);
    const wheelLayer=(frequency,type)=>{
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      source.buffer=grit;source.loop=true;source.loopEnd=.31;filter.type=type;filter.frequency.value=frequency;gain.gain.value=0;
      source.connect(filter).connect(gain).connect(bus);source.start();return {filter,gain:gain.gain};
    };
    const wheels=wheelLayer(460,'lowpass');wheelGain=wheels.gain;wheelFilter=wheels.filter.frequency;
    brakeGain=wheelLayer(1880,'bandpass').gain;

    const now=context.currentTime;
    nextCry=now+5+Math.random()*6;nextBell=now+14+Math.random()*12;nextCrash=now+7+Math.random()*8;
  }
  function state(){
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled?`Mute audio (volume ${Math.round(volume*100)}%, long-press or right-click to change)`:'Enable audio';
    button.setAttribute('aria-label',button.title);
    button.querySelector('[aria-hidden]').textContent=enabled?'♫':'♪';
    button.dataset.volume=String(volume);
  }
  function show(active){enabled=Boolean(active);if(context){master.gain.setTargetAtTime(enabled?.88*volume:0,context.currentTime,.045);if(!enabled)quietWheels();}state();}
  async function start(){
    if(!isActive()||document.hidden||!preferred)return;
    requested=true;
    try{
      if(!context)boot();
      // Call resume before yielding, while the Play or first input gesture is active.
      if(context.state!=='running')await context.resume();
      if(context.state==='running'&&preferred&&isActive()&&!document.hidden)show(true);
    }catch{notice('Audio is not available in this browser');}
  }
  function firstGesture(){if(!requested)void start();}
  function toggle(){
    if(!isActive())return;
    preferred=!enabled;requested=true;store.set(MUTED_KEY,preferred?'0':'1');
    if(preferred)void start();else show(false);
  }
  function setVolume(next){
    volume=next;store.set(VOLUME_KEY,String(volume));
    if(enabled&&context)master.gain.setTargetAtTime(.88*volume,context.currentTime,.04);
    state();notice(`Audio volume ${Math.round(volume*100)}%`);
  }
  function cycleVolume(){if(isActive())setVolume(nextVolume(volume));}
  function stop(){if(enabled)show(false);}
  function pan(node,value){
    if(!context.createStereoPanner)return node.connect(bus);
    const p=context.createStereoPanner();p.pan.value=Math.max(-.8,Math.min(.8,value));
    return node.connect(p).connect(bus);
  }
  function gullCry(){
    const t=context.currentTime,side=Math.random()*1.4-.7,base=1250+Math.random()*350;
    for(let k=0;k<2;k++){
      const start=t+k*.34,osc=context.createOscillator(),filter=context.createBiquadFilter(),gain=context.createGain();
      osc.type='sawtooth';
      osc.frequency.setValueAtTime(base,start);
      osc.frequency.exponentialRampToValueAtTime(base*.72,start+.16);
      osc.frequency.exponentialRampToValueAtTime(base*.88,start+.27);
      filter.type='bandpass';filter.frequency.value=base*1.15;filter.Q.value=4.5;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.055,start+.035);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.30);
      osc.connect(filter).connect(gain);pan(gain,side);
      osc.start(start);osc.stop(start+.32);
    }
    cries++;
  }
  function buoyBell(){
    const t=context.currentTime,side=Math.random()*1.2-.6;
    for(const [ratio,level] of [[1,.045],[2.76,.018],[5.4,.007]]){
      const osc=context.createOscillator(),gain=context.createGain();
      osc.type='sine';osc.frequency.value=620*ratio;
      gain.gain.setValueAtTime(level,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+1.5/ratio);
      osc.connect(gain);pan(gain,side);osc.start(t);osc.stop(t+1.6/ratio);
    }
    bells++;
  }
  function waveCrash(nearness){
    const t=context.currentTime,src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    src.buffer=grit;src.loop=true;src.playbackRate.value=.55+Math.random()*.2;
    filter.type='lowpass';filter.frequency.setValueAtTime(1500,t);
    filter.frequency.exponentialRampToValueAtTime(420,t+1.15);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.10+.16*nearness,t+.22);
    gain.gain.exponentialRampToValueAtTime(.0001,t+1.35);
    src.connect(filter).connect(gain);pan(gain,Math.random()*.8-.4);
    src.start(t);src.stop(t+1.45);crashes++;
  }
  function update(time,shore,fly){if(!enabled)return;const t=context.currentTime;
    if(context.state!=='running')return;
    const nearness=Math.max(0,Math.min(1,1-Math.max(0,shore)/44));
    swell.gain.setTargetAtTime((.17+.76*nearness)*(.76+.24*Math.sin(time*1.10)),t,.3);
    windGain.gain.setTargetAtTime((fly?.67:.31)+Math.sin(time*.98)*.12,t,.27);
    washGain.gain.setTargetAtTime(nearness*nearness*(.10+.07*Math.sin(time*1.58)),t,.35);
    if(t>=nextCry){if(nearness>.18)gullCry();nextCry=t+gullInterval(nearness);}
    if(t>=nextBell){if(nearness>.45&&!fly)buoyBell();nextBell=t+17+Math.random()*18;}
    if(t>=nextCrash){if(nearness>.35)waveCrash(nearness);nextCrash=t+8+Math.random()*9;}
  }
  function quietWheels(){
    if(!context||!(wheelTargets.roll||wheelTargets.scrape))return;
    const t=context.currentTime;wheelGain.setTargetAtTime(0,t,.035);brakeGain.setTargetAtTime(0,t,.025);
    wheelTargets.roll=wheelTargets.scrape=0;nextWheel=t;
  }
  function board(surface,speed,brake){
    if(!enabled||context.state!=='running'||speed<=.22){quietWheels();return;}
    const t=context.currentTime;if(t<nextWheel)return;nextWheel=t+.065;
    const target=wheelSound(surface,speed,brake);
    wheelGain.setTargetAtTime(target.roll,t,.065);wheelFilter.setTargetAtTime(target.frequency,t,.085);brakeGain.setTargetAtTime(target.scrape,t,.04);
    wheelTargets=target;
  }
  function foot(surface,speed){
    if(!enabled||context.state!=='running')return;
    const t=context.currentTime,p=footProfile(surface),volume=Math.min(.18,.055+speed*.013);
    const burst=(at,level,rate)=>{
      const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      src.buffer=grit;src.playbackRate.value=rate;filter.type='bandpass';filter.frequency.value=p.frequency;filter.Q.value=p.q;
      src.connect(filter).connect(gain).connect(bus);
      gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(level,at+.014);
      gain.gain.exponentialRampToValueAtTime(.001,at+p.duration);src.start(at);src.stop(at+p.duration+.03);
    };
    burst(t,volume,.90+Math.random()*.25);
    if(p.scrape)burst(t+.045,volume*p.scrape*.55,.72+Math.random()*.2);
    const thud=context.createOscillator(),low=context.createGain();thud.type='triangle';
    thud.frequency.setValueAtTime(p.thud,t);thud.frequency.exponentialRampToValueAtTime(46,t+.06);
    low.gain.setValueAtTime(volume*.26,t);low.gain.exponentialRampToValueAtTime(.001,t+.07);
    thud.connect(low).connect(bus);thud.start(t);thud.stop(t+.08);steps++;
  }
  function click(kind='ui'){
    if(!enabled||context.state!=='running')return;
    const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(kind==='open'?760:560,t);
    osc.frequency.exponentialRampToValueAtTime(kind==='open'?980:430,t+.07);
    gain.gain.setValueAtTime(.028,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.09);
    osc.connect(gain).connect(bus);osc.start(t);osc.stop(t+.10);clicks++;
  }
  // Volume without new fixed buttons: long-press or right-click the music
  // note, or use [ and ]. The existing tap still mutes and unmutes.
  if(!button.dataset.coastAudio){
    button.dataset.coastAudio='1';
    button.addEventListener('contextmenu',e=>{e.preventDefault();cycleVolume();});
    button.addEventListener('pointerdown',()=>{
      longPressed=false;clearTimeout(pressTimer);
      pressTimer=setTimeout(()=>{longPressed=true;cycleVolume();},550);
    });
    for(const type of ['pointerup','pointercancel','pointerleave']){
      button.addEventListener(type,e=>{
        clearTimeout(pressTimer);
        if(longPressed&&type==='pointerup'){e.stopPropagation();e.preventDefault();longPressed=false;}
      },true);
    }
    document.addEventListener('click',e=>{
      if(!e.isTrusted||!isActive())return;
      const target=e.target.closest?.('button');
      if(target&&target!==button)click(target.id==='mapButton'||target.id==='helpButton'?'open':'ui');
    },true);
    document.addEventListener('keydown',e=>{
      if(!e.isTrusted||!isActive()||e.repeat)return;
      if(e.code==='BracketLeft')setVolume(VOLUME_STEPS[Math.max(0,VOLUME_STEPS.indexOf(volume)-1)]);
      else if(e.code==='BracketRight')setVolume(VOLUME_STEPS[Math.min(VOLUME_STEPS.length-1,VOLUME_STEPS.indexOf(volume)+1)]);
    });
  }
  state();
  return {update,foot,board,stop,toggle,start,firstGesture,click,setVolume,cycleVolume,
    debug:()=>({enabled,steps,cries,bells,crashes,clicks,volume,preferred,wheels:{...wheelTargets},status:context?.state||'inactive'})};
}
