import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";

// Installed by the diagnostic CDP session only. These counters deliberately
// do not trust the renderer's own accounting. Probes run after the frame.
export function watchGPU(){
  if(!navigator.gpu)return;
  const buffers=new Map(),textures=new Map();
  let device,work,include=false;
  let webglContexts=0;
  tap(HTMLCanvasElement,"getContext",(ctx,name)=>{if(ctx && name==="webgl2")webglContexts++;});
  window.hasGLContext=()=>webglContexts>0;
  window.beginGPUFrame=()=>{
    include=true;
    work={drawCalls:0,indirectDraws:0,computeDispatches:0,indirectDispatches:0,
      bufferUploadBytes:0,clearBytes:0,textureWrites:0,readbacks:0,submissions:0};
  };
  window.endGPUFrame=()=>{include=false;return work;};
  function tap(type,key,callback){
    const original=type.prototype[key];
    type.prototype[key]=function(...args){
      const value=original.apply(this,args);
      callback.call(this,value,...args);
      return value;
    };
  }
  tap(GPUDevice,"createBuffer",function(b){device=this;buffers.set(b.label,b);});
  tap(GPUDevice,"createTexture",function(t){textures.set(t.label,t);});
  for(const name of ["draw","drawIndexed","drawIndirect","drawIndexedIndirect"])
    tap(GPURenderPassEncoder,name,()=>{
      if(!include)return;
      work.drawCalls++;
      if(name.endsWith("Indirect"))work.indirectDraws++;
    });
  for(const name of ["dispatchWorkgroups","dispatchWorkgroupsIndirect"])
    tap(GPUComputePassEncoder,name,()=>{
      if(!include)return;
      work.computeDispatches++;
      if(name.endsWith("Indirect"))work.indirectDispatches++;
    });
  tap(GPUCommandEncoder,"clearBuffer",(_,b,offset=0,size)=>{
    if(include)work.clearBytes+=size??(b.size-offset);
  });
  tap(GPUQueue,"submit",()=>{if(include)work.submissions++;});
  tap(GPUQueue,"writeBuffer",(_,b,offset,data,start=0,size)=>{
    if(!include)return;
    const stride=data.BYTES_PER_ELEMENT||1;
    work.bufferUploadBytes+=size===undefined?data.byteLength-start*stride:size*stride;
  });
  for(const op of ["writeTexture","copyExternalImageToTexture"])
    tap(GPUQueue,op,()=>{if(include)work.textureWrites++;});
  tap(GPUBuffer,"mapAsync",(_,mode)=>{if(include && (mode&GPUMapMode.READ))work.readbacks++;});

  async function copy(label){
    const tex=textures.get(label),src=buffers.get(label);
    const size=tex?tex.width*tex.height*tex.depthOrArrayLayers*8:src.size;
    const b=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    try{
      const e=device.createCommandEncoder();
      if(tex)e.copyTextureToBuffer({texture:tex},{buffer:b,bytesPerRow:tex.width*8,rowsPerImage:tex.height},
        [tex.width,tex.height,tex.depthOrArrayLayers]);
      else e.copyBufferToBuffer(src,0,b,0,size);
      device.queue.submit([e.finish()]);
      await b.mapAsync(GPUMapMode.READ);
      return b.getMappedRange().slice(0);
    }finally{b.destroy();}
  }
  window.inspectGPU=async()=>{
    if(include)throw Error("Diagnostic read during production frame");
    const result={indirect:new Uint32Array(await copy("particle arguments"))[1],secondary:0,
      rimParcels:0,ruptures:0,aloft:0,maxWave:0,clipped:0,hot:0,solid:0,density:0,apron:0,links:0};
    // Inactive solver slots retain their history until reuse. Only count
    // tears owned by a sheet drawn in this frame, including its generation.
    const slots=new Map();
    const strips=new Float32Array(await copy("contact strips"));
    for(let i=0;i<v.getPerfStats().activeSheets;i++){
      const id=strips[i*16+15];
      if(slots.has(id&31))throw Error("Duplicate active chain "+id);
      slots.set(id&31,id+1);
    }
    const heat=new Uint32Array(await copy("airborne heat"));
    // Row 8 starts over eight metres above the world origin.
    for(let i=0;i<heat.length;i++)if(Math.floor(i/32)%24>=8 && heat[i]>0)result.aloft++;
    for(const label of ["secondary spray","XPBD chains"]){
      const bytes=new Float32Array(await copy(label));
      for(let j=0;j<bytes.length;j++){
        if(!Number.isFinite(bytes[j]))throw Error("Nonfinite "+label+" at "+j);
        if(label==="secondary spray" && j%8===3 && bytes[j]>0){
          result.secondary++;
          // The scatter pass emits at most 78 mm. Larger parcels can
          // only enter the simulation at a solved XPBD sheet edge.
          if(bytes[j]>.079)result.rimParcels++;
        }
        if(label==="XPBD chains" && j%8===3 && bytes[j]!==0){
          if(j<9*25*8)result.apron=Math.max(result.apron,Math.abs(bytes[j-3]));
          else {
            const chain=Math.floor(j/(25*8))-9;
            const key=slots.get(Math.floor(chain/3));
            if(key===undefined)continue;
            if(bytes[j]!==key)throw Error("Wrong sheet generation "+bytes[j]+" vs "+key);
            result.links++;
            if(chain%3!==0 && bytes[j+4]>=.49)result.ruptures++;
          }
        }
      }
    }
    for(const field of ["surface","crust","plume"]){
      for(const ping of [0,1]){
        const a=new Float16Array(await copy(field+ping));
        for(let i=0;i<a.length;i+=4){
          if(!Number.isFinite(a[i]+a[i+1]+a[i+2]+a[i+3]))throw Error("Nonfinite "+field+" at "+i);
          if(field==="surface"){
            result.maxWave=Math.max(result.maxWave,Math.abs(a[i]));
            if(a[i]>3.79||a[i]<-2.19)result.clipped++;
          }else if(field==="crust" && a[i+3]<-.5){
            result.hot+=a[i+2];result.solid+=a[i];
          }else if(field==="plume")result.density+=a[i+3];
        }
      }
    }
    return result;
  };
}

// Exercise the real control card and its links before the explicit WebGPU take.
export async function verifyRendererSelection({call,loadTake,evaluate}){
  await loadTake("default",null);
  await evaluate(`(() => {
    if (FXLAB.backend() !== "webgpu" || hasGLContext() || new URLSearchParams(location.search).has("renderer"))
      throw Error("The default route must select WebGPU without forcing a renderer in the URL");
    d.setHud(true);
    d.setStep(5);
    d.setSplit(true,.42);
    document.getElementById("lang").click();
  })()`);
  for (const backend of ["webgl2","webgpu"]) {
    await evaluate(`document.querySelector('#volcanoRenderer [data-renderer="${backend}"]').click()`);
    const deadline=Date.now()+60000;
    for (;;) {
      await new Promise(resolve=>setTimeout(resolve,150));
      const ready=await evaluate(`window.FXLAB?.volcano?.getRendererInfo().backend === "${backend}"`)
        .catch(error=>{ if (!/context.*destroyed|Cannot find context/i.test(error.message)) throw error; });
      if (ready) break;
      if (Date.now()>=deadline) throw Error("Renderer switch timed out: "+backend);
    }
    await evaluate(`(() => {
      const q=new URLSearchParams(location.search);
      const active=document.querySelectorAll('#volcanoRenderer button[aria-pressed=true]');
      if (active.length!==1 || active[0].dataset.renderer!=="${backend}" || !active[0].getClientRects().length ||
          FXLAB.lang()!=="pl" || FXLAB.current().stepIdx!==5 || !FXLAB.current().split ||
          q.get("renderer")!=="${backend}" || q.get("pos")!=="0.42" || hasGLContext()!==("${backend}"==="webgl2"))
        throw Error("Wrong renderer or lost lesson state: "+location.href);
    })()`);
  }
  const {identifier}=await call("Page.addScriptToEvaluateOnNewDocument",{
    source:'Object.defineProperty(navigator,"gpu",{value:undefined})',
  });
  try {
    await loadTake("no-webgpu",null);
    await evaluate(`(async()=>{
      await d.step(1/60);
      if (FXLAB.backend()!=="webgl2" || !v.getRendererInfo().fallbackReason || !v.getPerfStats().drawCalls ||
          !document.querySelector('#volcanoRenderer [data-renderer="webgpu"]').disabled ||
          document.getElementById("volcano-gpu") || new URLSearchParams(location.search).has("renderer"))
        throw Error("Automatic WebGL2 fallback failed");
    })()`);
  } finally {
    await call("Page.removeScriptToEvaluateOnNewDocument",{identifier});
  }
  console.log("Default WebGPU, manual switches and automatic WebGL2 fallback passed");
}

export async function verifyWebGPU({loadTake,evaluate,output,record}){
  await loadTake("webgpu");
  const info=await evaluate("v.getRendererInfo()");
  if(info.backend!=="webgpu")throw Error("Not WebGPU: "+JSON.stringify(info));
  console.log("Adapter",info.adapter);
  const layers=await evaluate(`(async()=>{
    if(hasGLContext())throw Error("WebGPU route created a WebGL context");
    const result=[];
    for(let i=0;i<8;i++){
      d.setStep(i);d.setSplit(true,.42);await d.step(1/60);
      result.push([i,v.getPerfStats().drawCalls]);
    }
    d.setMaxPixels(167000);await d.step(1/60);const low=v.getPerfStats().width;
    d.setMaxPixels(1200000);await d.step(1/60);
    if(v.getPerfStats().width<=low)throw Error('Resize failed');
    d.setStep(7); d.setSplit(false); d.resetEffect();
    v.setHeatView(true);v.setHeatHaze(false);v.addPulse(14,16,1.35);
    await d.step(1/60);
    const pulse=await inspectGPU();
    if(pulse.maxWave<1.)throw Error("No response to lake impact");
    v.setHeatView(false);v.setHeatHaze(true);d.resetEffect();
    await d.step(1/60); await d.step(1/60);
    if((await inspectGPU()).maxWave>1.)throw Error("Reset retained previous wave");
    d.resetEffect(); seedCapture(); v.setDirectorCut(true);
    return result;
  })()`);
  const samples=[],peak={},frames=join(output,"sequence");
  if(record)await mkdir(frames);
  const probes=new Set([120,1074,1128,1218,1566,1620,1680,1968,2316,2352,2412,2640,2820]);
  const stride=record?2:1;
  for(let tick=stride;tick<=2820;tick+=stride){
    const probe=probes.has(tick);
    const row=await evaluate(`(async()=>{
      beginGPUFrame(); resetCounts();
      for(let k=0;k<${stride};k++)await d.step(1/60,false);
      d.setCamera(v.getForgeCamera());
      await d.step(0,true);
      const measured=endGPUFrame(),stats=v.getPerfStats();
      const ret={measured,stats,glDraws:counts.draws};
      if(${record||probe})ret.jpg=v.getCanvas().toDataURL('image/jpeg',.946).split(',')[1];
      if(${probe})ret.audit=await inspectGPU();
      return ret;
    })()`);
    const {measured,stats,audit,jpg}=row;
    if(stats.errors.length||stats.deviceLost||row.glDraws||measured.textureWrites||measured.readbacks)
      throw Error("Renderer at tick "+tick+": "+JSON.stringify({...row,jpg:null}));
    for(const key of ["drawCalls","computeDispatches","bufferUploadBytes","submissions"]){
      if(measured[key]!==stats[key])throw Error("Accounting "+key+" "+measured[key]+" vs "+stats[key]);
      peak[key]=Math.max(peak[key]||0,measured[key]);
    }
    if(measured.submissions!==stride||stats.simulationSteps!==stride||stats.dispatches.lake!==stride||stats.dispatches.compact!==1||
       stats.drawCalls>13||stats.computeDispatches>stride*4+3||stats.bufferUploadBytes>125000)
      throw Error("Unexpected compute steps "+JSON.stringify(stats));
    if(audit){
      if(audit.clipped>9000 || audit.indirect>stats.maxSplashes+stats.secondaryCapacity+240)
        throw Error("Unstable field "+JSON.stringify(audit));
      samples.push({tick,audit,stats,measured});
    }
    if(jpg){
      const dest=record?join(frames,String(tick/stride-1).padStart(4,"0")+".jpg"):join(output,"gpu-"+tick+".jpg");
      await writeFile(dest,Buffer.from(jpg,"base64"));
    }
    if(tick%600===0)console.log("Verified through",tick/60,"s");
  }
  for(const k of ["secondary","rimParcels","ruptures","aloft","apron","links","hot","solid","density","maxWave"]){
    if(!samples.some(s=>s.audit[k]>.0001))throw Error("No GPU activity: "+k);
  }
  if(!samples.some(s=>s.tick===1074 && s.audit.aloft>0))
    throw Error("The gathering ceiling melt did not heat the upper volume");
  const last=await evaluate("v.getPerfStats()");
  if(last.errors.length||last.deviceLost)throw Error(JSON.stringify(last));
  console.log("WebGPU checks passed",peak);
  return {info,layers,stride,peak,samples};
}
