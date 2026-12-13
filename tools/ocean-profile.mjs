// Usage matches ocean-webgpu.mjs. A fixed sequence and viewport isolate
// GPU costs from network, browser refresh and variable resolution.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser=await chromium.launch({channel:"chrome",headless:true});
try {
  const page=await browser.newPage();
  const root=process.argv[2] || "http://127.0.0.1:8643/";
  await page.goto(new URL("effects/ocean/",root).href);
  const rows=await page.evaluate(async cacheColumns=>{
    const {createRenderer,oceanViews}=await import("./flip/render.js");
    const {createOpenWave}=await import("./flip/solve.js");
    const {profiler}=await import("./flip/profile.js");
    const adapter=await navigator.gpu.requestAdapter();
    if(!adapter?.features.has("timestamp-query")) throw Error("GPU timestamps unavailable");
    const device=await adapter.requestDevice({requiredFeatures:["timestamp-query"]});
    device.pushErrorScope("validation");
    const wave=createOpenWave(device);
    const render=createRenderer(device,"rgba8unorm",wave);
    const output=device.createTexture({size:[896,504],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT});
    const meter=profiler(device);
    const error=await device.popErrorScope();
    if(error) throw Error(error.message);
    const samples=[];
    for(let i=0;i<36;i++){
      const encoder=device.createCommandEncoder();
      if(i>3)meter.begin(encoder);
      wave.seek(encoder,230+2*i);
      render(encoder,output,{...oceanViews.side,quality:.7,cacheColumns});
      if(i>3) samples.push(await meter.submit(encoder));
      else device.queue.submit([encoder.finish()]);
    }
    device.destroy();
    return Object.keys(samples[0]).map(pass=>{
      const values=samples.map(v=>v[pass]||0).sort((a,b)=>a-b);
      return {pass,medianMs:values[16],p90Ms:values[28]};
    });
  },process.env.OCEAN_COLUMNS!=="0");
  console.table(rows);
} finally {await browser.close();}
