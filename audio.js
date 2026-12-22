// All sounds are synthesised locally. Audio only starts after an explicit tap.
export function coastAudio(button, notice, isActive) {
  let context, master, ambience, bus, grit, swell, windGain, enabled=false, steps=0;
  function boot() {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw new Error('Web Audio is unavailable');
    context=new Audio();
    master=context.createGain();master.gain.value=0;master.connect(context.destination);
    ambience=context.createGain();ambience.gain.value=.19;ambience.connect(master);
    bus=context.createGain();bus.gain.value=.64;bus.connect(master);
    const makeNoise=(duration,pink=false)=>{
      const buffer=context.createBuffer(1,Math.round(context.sampleRate*duration),context.sampleRate),a=buffer.getChannelData(0);
      for(let i=0,last=0;i<a.length;i++)a[i]=pink?(last=last*.84+(Math.random()*2-1)*.16):Math.random()*2-1;
      return buffer;
    };
    grit=makeNoise(.24);
    const layer=(buffer,frequency,type,volume)=>{
      const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=frequency;gain.gain.value=volume;
      src.connect(filter).connect(gain).connect(ambience);src.start();return gain;
    };
    swell=layer(makeNoise(5,true),510,'lowpass',.76);
    windGain=layer(makeNoise(3,true),830,'bandpass',.28);
  }
  function state(){button.setAttribute('aria-pressed',String(enabled));button.title=enabled?'Mute audio':'Enable audio';button.setAttribute('aria-label',button.title);button.querySelector('[aria-hidden]').textContent=enabled?'♫':'♪';}
  button.addEventListener('click',async()=>{
    if(!isActive())return;
    try{
      if(!context)boot();const turnOn=!enabled;
      if(turnOn)await context.resume();
      enabled=turnOn&&isActive();master.gain.setTargetAtTime(enabled?.88:0,context.currentTime,.045);state();
    }catch{notice('Audio is not available in this browser');}
  });
  function stop(){if(!enabled)return;enabled=false;master.gain.setTargetAtTime(0,context.currentTime,.045);state();}
  function update(time,shore,fly){if(!enabled)return;const t=context.currentTime;
    if(context.state!=='running')return;
    const nearness=Math.max(0,Math.min(1,1-Math.max(0,shore)/44));
    swell.gain.setTargetAtTime((.17+.76*nearness)*(.76+.24*Math.sin(time*1.10)),t,.3);
    windGain.gain.setTargetAtTime((fly?.67:.31)+Math.sin(time*.98)*.12,t,.27);
  }
  function foot(surface,speed){
    if(!enabled||context.state!=='running')return;
    const t=context.currentTime,hard=surface==='rock',volume=Math.min(.18,.055+speed*.013);
    const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    src.buffer=grit;src.playbackRate.value=.90+Math.random()*.25;filter.type='bandpass';filter.frequency.value=hard?1240:640;filter.Q.value=hard?.88:.66;
    src.connect(filter).connect(gain).connect(bus);gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.014);gain.gain.exponentialRampToValueAtTime(.001,t+(hard?.17:.12));src.start(t);src.stop(t+.19);
    const thud=context.createOscillator(),low=context.createGain();thud.type='triangle';thud.frequency.setValueAtTime(hard?124:88,t);thud.frequency.exponentialRampToValueAtTime(46,t+.06);low.gain.setValueAtTime(volume*.26,t);low.gain.exponentialRampToValueAtTime(.001,t+.07);thud.connect(low).connect(bus);thud.start(t);thud.stop(t+.08);steps++;
  }
  return {update,foot,stop,debug:()=>({enabled,steps,status:context?.state||'inactive'})};
}
