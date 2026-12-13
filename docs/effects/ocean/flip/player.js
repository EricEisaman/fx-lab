import { createSound } from "./sound.js";
import { climates } from "./weather.js";
import { durationSteps, tank } from "./seed.js";
import { packetAt } from "./sea.js";
import { createOpenWave, createWave } from "./solve.js";
import { createRenderer, oceanViews, views as labViews } from "./render.js";

const $=selector=>document.querySelector(selector);
const params=new URLSearchParams(location.search);
const pl=(params.get("lang") || navigator.language).startsWith("pl");
const label=(en,polish)=>pl ? polish : en;
const canvas=$("#wave");
const back=$(".back");
const stage=$("#notice");
document.documentElement.lang=label("en","pl");
// Preserve old paused section links, which predate the mode parameter.
const ocean=params.has("mode") ? params.get("mode")!=="lab"
  : !params.has("frame") && params.get("view")!=="slice";
const views=ocean ? oceanViews : labViews;
const title=ocean ? label("Open ocean","Otwarty ocean") : label("Breaking wave","Załamanie fali");
params.set("mode",ocean ? "sea" : "lab");
document.title=title+" · WebGPU | FX Lab";
$("#mode").href="?lang="+document.documentElement.lang+"&mode="+(ocean ? "lab" : "sea");
$("#mode").textContent=ocean ? label("Single wave","Jedna fala") : label("Open ocean","Otwarty ocean");
if(ocean) {
  $('[data-view="slice"]').dataset.view="surface";
  for(const name of ["swim","film"]){
    const button=document.createElement("button");
    button.dataset.view=name;
    $("nav").append(button);
  }
  $(".track").hidden=true;
}
back.href="../?lang="+document.documentElement.lang;
back.title=label("Return to Ocean in WebGL2","Wróć do oceanu w WebGL2");

function nameButton(id,text) {
  $(id).title=text;
  $(id).setAttribute("aria-label",text);
}

async function start() {
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:"high-performance"});
  if(!adapter) {
    location.replace(back.href+"&fallback=webgpu");
    return;
  }
  const device=await adapter.requestDevice();
  let stopped=false,audio,mix,listening=false,sequence=0;
  let climate=climates.includes(params.get("weather")) ? params.get("weather") : "auto";
  const audible=()=>listening && playing && !document.hidden && !stopped;
  const silence=()=>{sequence++;mix?.silence();};
  function describeSound(){
    $("#sound").setAttribute("aria-pressed",String(listening));
    nameButton("#sound",label("Ocean sound","Dźwięk oceanu")+" (M)");
  }
  async function toggleSound() {
    if(!ocean) return;
    if(listening) {
      listening=false;
      silence();
      describeSound();
      return;
    }
    try {
      audio??=new AudioContext();
      await audio.resume();
      mix??=createSound(audio);
      listening=true;
      describeSound();
    } catch(error) {
      console.warn(error);
      $("#sound").disabled=true;
      nameButton("#sound",label("Audio unavailable","Dźwięk niedostępny"));
    }
  }
  function failed(error) {
    stopped=true;
    silence();
    showError(error);
  }
  device.lost.then(info=>failed(info.message));
  device.addEventListener("uncapturederror",event=>failed(event.error));
  const context=canvas.getContext("webgpu");
  const format=navigator.gpu.getPreferredCanvasFormat();
  context.configure({device,format,alphaMode:"opaque"});
  device.pushErrorScope("validation");
  const wave=ocean ? createOpenWave(device) : createWave(device);
  const render=createRenderer(device,format,wave);
  const error=await device.popErrorScope();
  if(error) throw error;

  const end=ocean ? Infinity : durationSteps;
  const speeds=[1,.5,.25,.125];
  const initialSpeed=Number(params.get("speed"));
  let speed=speeds.includes(initialSpeed) ? initialSpeed : 1;
  let tick=0, carry=0, last=0;
  let playing=!params.has("frame") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let goal=Math.max(0,Math.min(end,1e8,parseInt(params.get("frame"),10)||0));
  // A paused URL may open several hundred steps after release. Drain the
  // queue between batches so a deep link cannot monopolise the GPU.
  const packet=ocean ? packetAt(goal) : null;
  let remaining=ocean ? (packet.age<5.45 ? packet.steps : 0) : goal;
  while(remaining>12 && !stopped) {
    const encoder=device.createCommandEncoder();
    remaining-=12;
    if(ocean) {
      tick=goal-remaining;
      wave.seek(encoder,tick);
    } else {
      while(tick<goal-remaining){wave.step(encoder);tick++;}
    }
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
  }
  if(stopped) return;
  let view, camera, dirty=true, pending=0;
  const labels={
    side:label("Side","Z boku"),front:label("Front","Od czoła"),
    under:label("Dive","Pod wodą"),slice:label("Section","Przekrój"),
    film:label("Cinema","Kino"),swim:label("Swimmer","Pływak"),surface:label("Waterline","Linia wody"),
  };
  const buttons=document.querySelectorAll("nav button");
  const names=Array.from(buttons,button=>button.dataset.view);
  const amount=wave.count.toLocaleString(document.documentElement.lang);
  function weather(change) {
    if(!ocean) return;
    if(change) {
      climate=climates[(climates.indexOf(climate)+1)%climates.length];
      if(climate==="auto") params.delete("weather");
      else params.set("weather",climate);
      history.replaceState(null,"","?"+params);
      dirty=true;
    }
    const names=pl ? ["Auto","Zachód","Burza","Noc","Dzień"] : ["Auto","Sunset","Storm","Night","Day"];
    const name=names[climates.indexOf(climate)];
    $("#weather span").textContent=name;
    nameButton("#weather",label("Weather","Pogoda")+" · "+name+" (W)");
  }
  $("#conditions").hidden=!ocean;
  $("#weather").onclick=()=>weather(true);
  $("#sound").onclick=toggleSound;
  describeSound();
  weather(false);
  function select(key) {
    view=key;
    camera={...views[key]};
    for(const button of buttons)button.setAttribute("aria-pressed",String(key===button.dataset.view));
    const section=key==="slice";
    $("h1").textContent=section ? label("Wave section","Przekrój fali") : title;
    $("#meta").textContent=section ? label("Density · grid spacing 1 m","Gęstość · podziałka 1 m")
      : (ocean ? "FFT + FLIP 3D · " : "FLIP 3D · ")+amount+(ocean ? "+" : "")+label(" particles"," cząstek");
    canvas.style.cursor=section ? "zoom-in" : "grab";
    if(params.get("view")!==key) {
      params.set("view",key);
      history.replaceState(null,"","?"+params);
    }
    dirty=true;
  }
  function toggle(force=!playing) {
    const changed=playing!==force;
    playing=force;
    if(!playing) silence();
    if(changed && quality<1) resize();
    carry=0;
    last=0;
    $("#glyph").setAttribute("d",playing ? "M7 5v10M13 5v10" : "M6 4v12l9-6Z");
    nameButton("#play",(playing ? label("Pause","Pauza") : label("Play","Odtwórz"))+label(" (Space)"," (spacja)"));
    if(playing) params.delete("frame");
    else params.set("frame",String(goal));
    history.replaceState(null,"","?"+params);
  }
  function restart() {
    silence();
    if(!ocean) wave.reset();
    tick=goal=0;
    dirty=true;
    toggle(true);
  }
  function advance() {
    if(tick===end){wave.reset();tick=0;}
    goal=tick+1;
    toggle(false);
  }
  function rate(change) {
    if(change) {
      speed=speeds[(speeds.indexOf(speed)+1)%speeds.length];
      if(speed===1) params.delete("speed");
      else params.set("speed",String(speed));
      history.replaceState(null,"","?"+params);
    }
    const value=speed.toLocaleString(document.documentElement.lang)+"×";
    $("#speed").textContent=value;
    nameButton("#speed",label("Playback speed","Prędkość odtwarzania")+" "+value+" (T)");
  }
  function clean(on) { document.body.classList.toggle("clean",on); }
  for(const button of buttons) {
    const key=button.dataset.view;
    button.textContent=labels[key];
    button.onclick=()=>select(key);
  }
  $("nav").setAttribute("aria-label",label("Camera","Kamera"));
  nameButton("#restart",label("Replay","Od początku")+" (R)");
  nameButton("#next",label("One simulation step","Jeden krok symulacji")+" (→)");
  $("#restart").onclick=restart;
  $("#play").onclick=()=>toggle();
  $("#next").onclick=advance;
  $("#speed").onclick=()=>rate(true);
  window.addEventListener("keydown",event=>{
    if(event.altKey || event.metaKey || event.ctrlKey) return;
    if(event.code==="Space" && event.target instanceof HTMLButtonElement) return;
    switch(event.code) {
      case "Space": toggle();break;
      case "ArrowRight": advance();break;
      case "KeyR": restart();break;
      case "KeyV": select(names[(names.indexOf(view)+1)%names.length]);break;
      case "KeyW": weather(true);break;
      case "KeyM": toggleSound();break;
      case "KeyT": rate(true);break;
      case "KeyH": clean(!document.body.classList.contains("clean"));break;
      default:return;
    }
    event.preventDefault();
  });
  const pointers=new Map();
  function zoom(ratio) {
    camera.radius=Math.max(camera.swim ? 2.5 : 1.7,Math.min(10,camera.radius*ratio));
    dirty=true;
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);
    if(!old) return;
    const dx=e.clientX-old[0],dy=e.clientY-old[1];
    if(pointers.size===2) {
      const other=[...pointers.keys()].find(id=>id!==e.pointerId);
      const [x,y]=pointers.get(other);
      zoom(Math.hypot(old[0]-x,old[1]-y)/Math.max(1,Math.hypot(e.clientX-x,e.clientY-y)));
    } else if(view==="slice") {
      zoom(Math.exp(dy*.005));
    } else {
      camera.yaw+=dx*.007;
      camera.pitch+=dy*.007;
      dirty=true;
    }
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    zoom(Math.exp(e.deltaY*.001));
  };
  canvas.ondblclick=()=>select(view);
  // Retain every pressure step. Under sustained GPU load trade some
  // shading resolution for smoother motion, restoring it on pause.
  let quality=1, slow=0, fast=0, breaking=false, lastBreak=.7;
  function resize() {
    const cap=Math.min(devicePixelRatio,Math.sqrt(1280*720/(innerWidth*innerHeight)));
    const scale=cap*(playing ? quality : 1);
    canvas.width=Math.max(1,Math.round(innerWidth*scale));
    canvas.height=Math.max(1,Math.round(innerHeight*scale));
    dirty=true;
  }
  function adapt(elapsed) {
    if(!ocean || !playing || !elapsed) return;
    const packet=wave.getPacket();
    const active=packet.age>=-.08 && packet.age<4.5;
    // Learn the affordable scale from one plunge to the next, starting
    // a few frames before release. Leave slow motion at full detail
    // whenever the measured frame times allow it.
    if(active!==breaking) {
      if(breaking && speed===1) lastBreak=quality;
      breaking=active;
      slow=fast=0;
      if(active && speed===1 && quality>lastBreak){
        quality=lastBreak;
        resize();
      }
    }
    // A mix of 16 ms and 33 ms frames can miss every third refresh.
    slow=elapsed>.0195 ? slow+1 : Math.max(0,slow-.06);
    fast=elapsed<.018 ? fast+1 : Math.max(0,fast-14);
    if((slow>1.82 && quality>.56) || (fast>(breaking ? 192 : 30) && quality<1)) {
      quality=slow>1.82 ? Math.max(.56,quality-.15) : Math.min(1,quality+.15);
      fast=slow=0;
      resize();
    }
  }
  window.addEventListener("resize",resize);
  document.addEventListener("visibilitychange",()=>{last=0;if(document.hidden) silence();});
  resize();
  select(Object.hasOwn(views,params.get("view")) ? params.get("view") : "side");
  toggle(playing);
  rate(false);
  clean(params.get("clean")==="1");
  function frame(now) {
    if(stopped) return;
    requestAnimationFrame(frame);
    if(document.hidden || pending>=2) return;
    const elapsed=last ? Math.min((now-last)*.001,.09) : 0;
    last=now;
    adapt(elapsed);
    if(playing) {
      carry+=elapsed*speed/tank.dt;
      if(tick===end && carry>=1) restart();
      goal=Math.min(end,tick+Math.min(5,Math.floor(carry)));
      carry=Math.min(5,carry-(goal-tick));
    }
    if(!dirty && goal===tick) return;
    const encoder=device.createCommandEncoder();
    if(ocean) {
      wave.seek(encoder,goal);
      tick=goal;
    } else {
      while(tick<goal){wave.step(encoder);tick++;}
    }
    const sample=render(encoder,context.getCurrentTexture(),{
      ...camera,climate,meter:audible(),quality:playing ? quality : 1,
    });
    device.queue.submit([encoder.finish()]);
    if(sample) {
      const session=sequence;
      sample().then(data=>{
        if(session===sequence && audible()) mix.update(data);
      }).catch(error=>{if(!stopped) console.warn(error);});
    }
    pending++;
    device.queue.onSubmittedWorkDone().then(()=>{pending--;});
    dirty=false;
    const sec=v=>(v*tank.dt).toFixed(2).replace(".",label(".",","));
    $("time").textContent=sec(tick)+(ocean ? "" : " / "+sec(end))+" s";
    if(!ocean) $("#progress").style.width=tick/end*100+"%";
    stage.hidden=true;
    $("nav").hidden=$("footer").hidden=false;
  }
  requestAnimationFrame(frame);
}

function showError(error) {
  console.error(error);
  document.body.classList.remove("clean");
  $("nav").hidden=$("footer").hidden=true;
  stage.hidden=false;
  stage.textContent=label("WebGPU unavailable. Use Ocean to return to WebGL2.",
    "WebGPU jest niedostępne. Wybierz Ocean, żeby wrócić do WebGL2.");
}
start().catch(showError);
