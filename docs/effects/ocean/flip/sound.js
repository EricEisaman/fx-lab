// The same graph accepts real-time GPU samples and offline automation.
// All sound sources are procedural. Delay in the air is short at this scale.
export function createSound(ctx) {
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-16;
  compressor.knee.value=9;
  compressor.ratio.value=5;
  compressor.attack.value=.004;
  compressor.release.value=.24;
  compressor.connect(ctx.destination);
  const surface=ctx.createBiquadFilter();
  surface.type="lowpass";
  surface.Q.value=-2;
  surface.connect(compressor);
  const master=ctx.createGain();
  master.gain.value=0;
  master.connect(surface);
  let seed=923;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=ctx.createBuffer(2,Math.floor(ctx.sampleRate*8.13),ctx.sampleRate);
  for(let i=0;i<2;i++) {
    const data=noise.getChannelData(i);
    for(let j=0;j<data.length;j++) data[j]=2*random()-1;
  }
  function layer(frequency,q,offset) {
    const source=ctx.createBufferSource();
    source.buffer=noise;
    source.loop=true;
    const eq=ctx.createBiquadFilter();
    eq.type="bandpass";
    eq.frequency.value=frequency;
    eq.Q.value=q;
    const gain=ctx.createGain();
    gain.gain.value=0;
    const stereo=ctx.createStereoPanner();
    source.connect(eq).connect(gain).connect(stereo).connect(master);
    source.start(0,offset);
    return (at,volume,pan=0,attack=.13)=>{
      gain.gain.setTargetAtTime(volume,at,attack);
      stereo.pan.setTargetAtTime(Math.max(-1,Math.min(1,pan)),at,.061);
    };
  }
  const swell=layer(211,.68,0);
  const wind=layer(697,.71,2.1);
  const foam=layer(3150,.81,.97);
  const rumble=layer(96,.86,4);
  const wash=layer(762,.56,6);
  const rain=layer(5800,.88,1.18);
  const deep=layer(147,1.24,2.72);
  const thunder=layer(54,1.2,5.3);
  function partial(at,hz,end,life,volume,pan) {
    const tone=ctx.createOscillator(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    tone.frequency.setValueAtTime(hz,at);
    tone.frequency.exponentialRampToValueAtTime(end,at+life);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(volume,at+.003);
    gain.gain.exponentialRampToValueAtTime(.00001,at+life);
    stereo.pan.value=pan;
    tone.connect(gain).connect(stereo).connect(master);
    tone.start(at);
    tone.stop(at+life);
  }
  // Irregular short splashes give transients their own position and
  // spectrum, separate from the longer wash of the collapsing wave.
  function spatter(at,volume,pan) {
    const source=ctx.createBufferSource(),eq=ctx.createBiquadFilter();
    const env=ctx.createGain(),stereo=ctx.createStereoPanner();
    const life=.04+random()*.16;
    source.buffer=noise;
    eq.type="bandpass";
    eq.Q.value=1.5+random()*3;
    const hz=400+random()**2*2500;
    eq.frequency.setValueAtTime(hz,at);
    eq.frequency.exponentialRampToValueAtTime(hz*.56,at+life);
    stereo.pan.value=Math.min(.99,Math.max(-.99,pan));
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(volume,at+.004);
    env.gain.exponentialRampToValueAtTime(.0001,at+life);
    source.connect(eq).connect(env).connect(stereo).connect(master);
    source.start(at,random()*7.8,life);
  }
  let previous,travel=0,air=0,spray=0;
  function update(sample,at=ctx.currentTime) {
    const {motion,stretch,hull,hit,sky,wet,time,energy,weight}=sample;
    const dt=previous ? Math.min(.13,Math.max(0,time-previous.time)) : 0;
    const crash=Math.min(1.46,Math.sqrt(energy/845))*Math.min(1.28,7/(1.3+hit.distance));
    const splash=Math.min(1.2,motion*.48)*weight;
    const tide=.65+.22*Math.sin(1.73*time)+.1*Math.sin(.71*time+1);
    const boom=Math.max(0,sky.age-1.08);
    master.gain.setTargetAtTime(.85,at,.04);
    surface.frequency.setTargetAtTime(wet ? 545 : 15300,at,wet ? .042 : .09);
    swell(at,.63*tide+.19*sky.wind);
    wind(at,.108*sky.wind,-.23*Math.sin(.47*time));
    foam(at,.026*tide+.137*crash,hit.pan,.095);
    rumble(at,2.26*crash+sky.wind*.15,hit.pan,.082);
    wash(at,.77*crash+.21*splash,hit.pan,.14);
    if(!wet) {
      spray+=dt*(39*crash+13*splash+9*sky.storm);
      while(spray>.72) {
        const strength=.18+.16*random()+.21*crash;
        spatter(at+random()*.034,strength,hit.pan+.85*(random()-.5));
        spray-=.38+random();
      }
    }
    rain(at,.085*sky.storm);
    thunder(at,sky.age>1.08 ? 3.6*sky.storm**3*Math.exp(-boom*1.49)*(.83+.17*Math.cos(23*boom)) : 0,.26,.065);
    deep(at,wet ? .87+.92*crash : 0,hull.pan,.046);
    if(previous && wet!==previous.wet) air+=3;
    if(wet) air+=dt*(2+27*crash);
    while(air>=1) {
      const hz=135+random()*287;
      partial(at+random()*.05,hz,hz*2.35,.052+.08*random(),.027+.024*random(),random()*1.6-.8);
      air--;
    }
    // Link strikes follow shackle travel and slack being taken up.
    if(dt>0){
      const distance=Math.hypot(...sample.shackle.map((v,i)=>v-previous.shackle[i]));
      travel+=Math.min(.24,distance)*(.29+Math.max(0,stretch));
    }
    if((dt>0 && stretch>0 && previous.stretch<=0) || travel>.27) {
      const level=(.049+.09*splash)*Math.min(1.6,6/(hull.distance+1));
      for(const ratio of [1,2.41,4.27,6.53]) {
        const hz=(430+random()*59)*ratio;
        partial(at,hz,hz*.982,.116+random()*.28,level/Math.sqrt(ratio),hull.pan);
      }
      partial(at+.026,956,911,.143,level*.49,hull.pan);
      travel=0;
    }
    previous=sample;
  }
  function silence() {
    master.gain.setTargetAtTime(0,ctx.currentTime,.017);
    previous=null;
    travel=air=spray=0;
  }
  return {update,silence};
}
