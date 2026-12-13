// Run against docs/ served on localhost. PLAYWRIGHT_MODULE can point to
// a locally installed Playwright entry point outside this dependency-free app.
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root=new URL(process.argv[2] || "http://127.0.0.1:8643/");
const breaker=new URL("ocean/breaker/?lang=pl&frame=44",root);
const browser=await chromium.launch({channel:"chrome",headless:true});
try {
  const page=await browser.newPage({viewport:{width:1024,height:576}});
  const failures=[];
  page.on("pageerror",error=>failures.push(error.message));
  page.on("console",message=>{
    if(message.type()==="error") {
      failures.push(message.text());
      console.error(message.text());
    }
  });
  await page.goto(breaker.href);
  await page.locator("footer time").waitFor();
  const clock=page.locator("time");
  const frozen=await clock.innerText();
  assert.match(frozen,/3,20/);
  const speed=page.locator("#speed");
  for(const label of ["1×","0,5×","0,25×","0,125×"]) {
    assert.equal(await speed.innerText(),label);
    await speed.click();
  }
  assert.equal(await speed.innerText(),"1×");
  assert.match(frozen,/0,49/);
  for(const name of ["under","slice","front","side"]) {
    const button=page.locator('[data-view="'+name+'"]');
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"),"true");
    assert.equal(await clock.innerText(),frozen);
  }
  await page.locator("#next").click();
  await page.waitForFunction(()=>document.querySelector("time").textContent.startsWith("0,50"));
  const result=await page.evaluate(async()=>{
    const {createWave}=await import("../../effects/ocean/flip/solve.js");
    const {createVolume}=await import("../../effects/ocean/flip/volume.js");
    const {sprayCapacity}=await import("../../effects/ocean/flip/spray.js");
    const {tank,stride,durationSteps}=await import("../../effects/ocean/flip/seed.js");
    const {nx,ny,nz}=tank;
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope("validation");
    const wave=createWave(device);
    const buffer=device.createBuffer({size:wave.particles.size+wave.mist.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    // Sample the same filtered 3D field as the optics. Particle positions
    // alone cannot catch a packing error in the scatter/reconstruction path.
    const volume=createVolume(device,wave);
    const bytes=nx*ny*nz*4;
    const density=device.createBuffer({size:bytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const readback=device.createBuffer({size:bytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const module=device.createShaderModule({code:`
      @group(0) @binding(0) var field:texture_3d<f32>;
      @group(0) @binding(1) var<storage,read_write> dst:array<f32>;
      @compute @workgroup_size(4,4,4)
      fn sampleField(@builtin(global_invocation_id) p:vec3u) {
        let n=textureDimensions(field,0);
        if(any(p>=n)){return;}
        dst[p.x+n.x*(p.y+n.y*p.z)]=textureLoad(field,vec3i(p),0).x;
      }`});
    const probe=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"sampleField"}});
    const bindings=device.createBindGroup({layout:probe.getBindGroupLayout(0),entries:[
      {binding:0,resource:volume.density},{binding:1,resource:{buffer:density}},
    ]});
    let tick=0;
    async function read(frame) {
      while(tick<frame){
        const encoder=device.createCommandEncoder();
        for(let i=0;i<6 && tick<frame;i++,tick++) wave.step(encoder);
        device.queue.submit([encoder.finish()]);
      }
      const encoder=device.createCommandEncoder();
      volume.update(encoder);
      const pass=encoder.beginComputePass();
      pass.setPipeline(probe);
      pass.setBindGroup(0,bindings);
      pass.dispatchWorkgroups(Math.ceil(nx/4),Math.ceil(ny/4),Math.ceil(nz/4));
      pass.end();
      encoder.copyBufferToBuffer(density,0,readback,0,bytes);
      encoder.copyBufferToBuffer(wave.particles,0,buffer,0,wave.particles.size);
      encoder.copyBufferToBuffer(wave.mist,0,buffer,wave.particles.size,wave.mist.size);
      device.queue.submit([encoder.finish()]);
      await Promise.all([buffer.mapAsync(GPUMapMode.READ),readback.mapAsync(GPUMapMode.READ)]);
      const field=new Float32Array(readback.getMappedRange());
      let mass=0,roof=0;
      for(let k=0;k<field.length;k++){
        mass+=field[k];
        if(Math.floor(k/nx)%ny>=ny-2)roof+=field[k];
      }
      const volumeRatio=+(mass*4/wave.count).toFixed(3);
      readback.unmap();
      const mapped=buffer.getMappedRange();
      const points=new Float32Array(mapped,0,wave.particles.size/4);
      const tracers=new Float32Array(mapped,wave.particles.size);
      const count=new Uint16Array(nx*ny);
      let foam=0,invalid=0;
      for(let i=0;i<points.length;i+=stride) {
        const x=points[i],y=points[i+1],z=points[i+2];
        if(!(x>=0 && x<nx && y>=0 && y<ny && z>=0 && z<nz))invalid++;
        for(let k=3;k<stride;k++) if(!Number.isFinite(points[i+k]))invalid++;
        if(points[i+3]>.3)foam++;
        if(z<3) count[Math.floor(x)*ny+Math.floor(y)]++;
      }
      let spray=0,air=0,deep=0,surface=0;
      for(let i=0;i<tracers.length;i+=8){
        if(tracers[i+3]<=0) continue;
        for(let j=0;j<8;j++) if(!Number.isFinite(tracers[i+j]))invalid++;
        if(i<sprayCapacity*8){spray++;continue;}
        air++;
        if(tracers[i+1]<-.5)deep++;
        if(Math.abs(tracers[i+1])<.25)surface++;
      }
      buffer.unmap();
      // Search a central slab for water above and below an air gap. Reject
      // stray spray by requiring two adjacent occupied rows above it.
      let overhang=0;
      for(let x=0;x<nx;x++) {
        const occupied=y=>count[x*ny+y]>=4;
        let gap=0;
        for(let y=5;y<ny-1;y++) {
          if(!occupied(y)){gap++;continue;}
          if(gap>=3 && occupied(y+1)){overhang++;break;}
          gap=0;
        }
      }
      return {frame,foam,invalid,overhang,spray,air,deep,surface,volumeRatio,roof};
    }
    const before=await read(0), curl=await read(46), crash=await read(96);
    const wake=await read(165), end=await read(durationSteps);
    wave.reset();
    tick=0;
    const reset=await read(0);
    const error=(await device.popErrorScope())?.message;
    device.destroy();
    return {before,curl,crash,wake,end,reset,error,particles:wave.count};
  });
  console.table([result.before,result.curl,result.crash,result.wake,result.end,result.reset]);
  assert.equal(result.error,undefined);
  assert.equal(result.before.overhang,0);
  assert.ok(result.curl.overhang>=4);
  assert.ok(result.crash.foam>result.before.foam);
  assert.ok(result.curl.spray>0 && result.crash.air>result.curl.air);
  assert.ok(result.wake.deep>result.crash.deep && result.end.deep<result.wake.deep);
  assert.ok(result.end.surface>0 && result.end.foam>result.before.foam);
  assert.ok(result.end.spray<result.crash.spray);
  assert.deepEqual(result.reset,result.before);
  for(const row of [result.before,result.curl,result.crash,result.wake,result.end]) {
    assert.equal(row.invalid,0);
    // The foamy interface is slightly eroded by design.
    assert.ok(row.volumeRatio>.95 && row.volumeRatio<1.005);
    assert.equal(row.roof,0);
  }

  // Legacy frozen links open the lab. Its mode link must lead to the
  // free-running ocean, with a different fourth view and no lab clock.
  await page.locator("#mode").click();
  await page.locator('[data-view="surface"]').waitFor();
  assert.equal(await page.locator("h1").innerText(),"Otwarty ocean");
  assert.doesNotMatch(await clock.innerText(),/\//);
  await page.locator("#play").click();
  const stopped=await clock.innerText();
  await page.locator("#weather").click();
  assert.equal(new URL(page.url()).searchParams.get("weather"),"sunset");
  await page.keyboard.press("w");
  assert.equal(await page.locator("#weather").innerText(),"Burza");
  await page.locator("#sound").click();
  await page.locator('#sound[aria-pressed="true"]').waitFor();
  await page.keyboard.press("m");
  assert.equal(await page.locator("#sound").getAttribute("aria-pressed"),"false");
  for(const name of ["swim","film","surface","under","front","side"]) {
    await page.locator('[data-view="'+name+'"]').click();
    assert.equal(await clock.innerText(),stopped);
  }
  assert.equal(new URL(page.url()).searchParams.get("mode"),"sea");

  // Opt in to a real-time run. Report presented clock changes, not GPU
  // dispatch counts. Keep timing separate from correctness assertions.
  if(process.env.OCEAN_BENCH==="1") {
    await page.setViewportSize({width:1440,height:810});
    await page.goto(new URL("ocean/breaker/?lang=pl&mode=sea&frame=0",root).href);
    await clock.waitFor();
    await page.locator("#sound").click();
    await page.locator('#sound[aria-pressed="true"]').waitFor();
    await page.locator("#play").click();
    const timing=await page.evaluate(async()=>{
      const output=document.querySelector("time"),canvas=document.querySelector("canvas");
      const records=[];
      const seconds=()=>parseFloat(output.textContent.replace(",","."));
      let last=seconds(),start=performance.now(),frames=0;
      const timeout=start+30000;
      for(let end=2;end<=16;end+=2){
        while(last<end && performance.now()<timeout){
          await new Promise(requestAnimationFrame);
          const t=seconds();
          if(t!==last){frames++;last=t;}
        }
        const now=performance.now();
        records.push({end,frames,seconds:(now-start)/1000,fps:Math.round(1000*frames/(now-start)),width:canvas.width});
        if(now>timeout) break;
        frames=0;
        start=now;
      }
      return records;
    });
    console.table(timing);
    await page.setViewportSize({width:1024,height:576});
  }

  const open=new URL("ocean/breaker/?lang=pl&mode=sea&frame=737&view=surface",root);
  await page.goto(open.href);
  await clock.waitFor();
  assert.equal(await clock.innerText(),"8,19 s");
  await page.locator("#next").click();
  await page.waitForFunction(()=>document.querySelector("time").textContent==="8,20 s");
  await page.reload();
  await clock.waitFor();
  assert.equal(await clock.innerText(),"8,20 s");
  await page.locator("#play").click();
  await page.waitForFunction(()=>parseFloat(document.querySelector("time").textContent.replace(",","."))>8.5);
  await page.locator("#play").click();

  const buoy=await page.evaluate(async()=>{
    const {createOpenWave}=await import("../../effects/ocean/flip/solve.js");
    const device=await (await navigator.gpu.requestAdapter()).requestDevice();
    device.pushErrorScope("validation");
    const wave=createOpenWave(device);
    const {tank,stride}=await import("../../effects/ocean/flip/seed.js");
    const {nx,ny,nz,depth,h}=tank;
    const points=device.createBuffer({size:wave.particles.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    // Track the leading edge in a narrow central slab. Require several
    // particles per cell so stray spray cannot masquerade as the lip.
    function front(p) {
      const counts=new Uint16Array(nx*ny);
      for(let i=0;i<p.length;i+=stride) {
        if(p[i+2]<3 || p[i+2]>=nz-3) counts[Math.floor(p[i+1])*nx+Math.floor(p[i])]++;
      }
      const edge=[];
      for(let j=depth;j<ny;j++) {
        for(let i=nx-1;i>=0;i--) {
          if(counts[j*nx+i]>=9){edge[j-depth]=i*h;break;}
        }
      }
      const at=fraction=>edge[Math.round((edge.length-1)*fraction)];
      return {foot:at(.23),lip:at(.81)};
    }
    // A fast central section can be hidden behind a slow shoulder.
    // Track the visible edge in the actual side view across the handoff.
    const {createRenderer,oceanViews}=await import("../../effects/ocean/flip/render.js");
    const render=createRenderer(device,"rgba8unorm",wave);
    const width=768, height=432, bytesPerRow=width*4;
    const scene=device.createTexture({size:[width,height],format:"rgba8unorm",
      usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT});
    const pixels=device.createBuffer({size:bytesPerRow*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    function silhouette(rgba) {
      // The blue-green edge against the warm sky, right of the buoy.
      // Ignore isolated drops and average the flank just below the tip.
      const rows=[];
      for(let y=60;y<186 && rows.length<24;y++) {
        let run=0;
        for(let x=width/2;x<710;x++) {
          const i=y*bytesPerRow+4*x;
          run=rgba[i]<204 && rgba[i+1]-rgba[i]>12 ? run+1 : 0;
          if(run===4){ rows.push({x:x-3,y});break; }
        }
      }
      if(rows.length<24) throw Error("No continuous crest in the side view");
      const flank=rows.slice(7);
      return {x:flank.reduce((sum,row)=>sum+row.x,0)/flank.length,y:rows[0].y};
    }
    const views=[],shots=[174,183,192,201,210,219];
    const profiles=[];
    const samples=[187,198,207,216,228];
    const {filmGrid}=await import("../../effects/ocean/flip/film.js");
    const dst=device.createBuffer({size:48+wave.film.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const rows=[];
    // Sample the painted shaft only, excluding the float and the lamp.
    function runoff(film) {
      const {width,height,bottom,span,deck}=filmGrid;
      let amount=0,wet=0,count=0;
      for(let i=0;i<film.length;i+=4) {
        const y=bottom+(Math.floor(i/(4*width))+.5)*span/height-deck;
        if(y<.44 || y>1.17) continue;
        amount+=film[i];
        wet+=film[i+1];
        count++;
      }
      return {amount:amount/count,wet:wet/count};
    }
    // Measure real particle exclusion in the tilted body frame, including
    // the part of the fender wrapped to the other side of the volume.
    function contact(p,row) {
      const {x,y,z,tx,tz}=row;
      const len=Math.hypot(tx,1,tz);
      let inside=0,touch=0;
      for(let i=0;i<p.length;i+=stride) {
        const dx=(p[i]-nx/2)*h-x;
        if(Math.abs(dx)>2) continue;
        const dy=(p[i+1]-depth)*h-y;
        const rawZ=p[i+2]*h-z;
        const dz=rawZ-Math.round(rawZ/(nz*h))*nz*h;
        const axial=(dx*tx+dy+dz*tz)/len;
        const radius=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-axial*axial));
        if(axial>-.12 && axial<.21 && radius<.62) inside++;
        if(axial>.44 && axial<1.17) {
          const gap=radius-(.39-.157*axial);
          if(gap<0) inside++;
          if(gap<h) touch++;
        }
      }
      return {inside,touch};
    }
    const wash=wave.wake.field;
    const foamPitch=wash.width*8;
    const layerBytes=foamPitch*wash.height;
    const tracer=device.createBuffer({size:2*layerBytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const history=device.createBuffer({size:32+nx*nz*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const impacts=[250,276,300,318,384,1020,1045];
    const approach=[...samples,...shots].sort((a,b)=>a-b);
    for(const frame of [0,...approach,250,276,300,318,340,384,420,505,612,738,945,1020,1045,1110,0]){
      const e=device.createCommandEncoder();
      wave.seek(e,frame);
      e.copyBufferToBuffer(wave.hull,0,dst,0,48);
      e.copyBufferToBuffer(wave.measures,0,history,0,32);
      e.copyTextureToBuffer({texture:wave.current.field},{buffer:history,offset:32,bytesPerRow:nx*8},[nx,nz]);
      e.copyBufferToBuffer(wave.film,0,dst,48,wave.film.size);
      e.copyTextureToBuffer({texture:wash},{buffer:tracer,bytesPerRow:foamPitch},[wash.width,wash.height]);
      e.copyTextureToBuffer({texture:wave.wake.foam},{buffer:tracer,offset:layerBytes,bytesPerRow:foamPitch},[wash.width,wash.height]);
      let meter;
      if(shots.includes(frame)) {
        meter=render(e,scene,{...oceanViews.side,meter:true});
        e.copyTextureToBuffer({texture:scene},{buffer:pixels,bytesPerRow},[width,height]);
      }
      const inspect=samples.includes(frame) || impacts.includes(frame);
      if(inspect) e.copyBufferToBuffer(wave.particles,0,points,0,points.size);
      device.queue.submit([e.finish()]);
      if(meter) {
        const sample=await meter();
        if(sample.wet || !Number.isFinite(sample.hit.pan) || sample.energy<0) throw Error("Invalid hydrophone");
        await pixels.mapAsync(GPUMapMode.READ);
        views.push({frame,...silhouette(new Uint8Array(pixels.getMappedRange()))});
        pixels.unmap();
        // Compare identical particle and optical quality settings. Only
        // the coarse ray steps may use the column texture. A shifted lip
        // here is visible as a jump when the playback scale changes.
        const edges=[];
        for(const cacheColumns of [false,true]){
          const draw=device.createCommandEncoder();
          render(draw,scene,{...oceanViews.side,quality:.7,cacheColumns});
          draw.copyTextureToBuffer({texture:scene},{buffer:pixels,bytesPerRow},[width,height]);
          device.queue.submit([draw.finish()]);
          await pixels.mapAsync(GPUMapMode.READ);
          edges.push(silhouette(new Uint8Array(pixels.getMappedRange())));
          pixels.unmap();
        }
        const [direct,cached]=edges;
        if(Math.hypot(direct.x-cached.x,direct.y-cached.y)>3){
          throw Error("Column lookup displaced the crest at "+frame);
        }
      }
      await dst.mapAsync(GPUMapMode.READ);
      const data=dst.getMappedRange();
      const [x,y,z,t,vx,vy,vz,enabled,tx,tz,wx,wz]=new Float32Array(data);
      const row={frame,x,y,z,t,vx,vy,vz,enabled,tx,tz,wx,wz,...runoff(new Float32Array(data,48))};
      await tracer.mapAsync(GPUMapMode.READ);
      const all=tracer.getMappedRange();
      const values=new Float16Array(all,0,layerBytes/2);
      const air=new Float16Array(all,layerBytes);
      let crowns=0,aged=0;
      for(let j=0;j<air.length;j+=4){
        crowns+=air[j];aged+=air[j+1];
        if(!(air[j]>=0 && air[j]<=1 && air[j+1]>=0 && air[j+1]<=1)){
          throw Error("Invalid foam layers");
        }
      }
      let rafts=0,spinning=0;
      for(let j=0;j<values.length;j+=4) {
        if(!(values[j]>=0 && values[j]<=1)) throw Error("Invalid wake coverage");
        if(values[j]>.016) {
          rafts++;
          if(Math.abs(values[j+1])>.025) spinning++;
        }
      }
      await history.mapAsync(GPUMapMode.READ);
      const measured=history.getMappedRange();
      const [extra,near,impact]=new Uint32Array(measured,0,3);
      const currents=new Float16Array(measured,32);
      let residual=0;
      for(let j=0;j<currents.length;j+=4){
        residual+=Math.abs(currents[j])+Math.abs(currents[j+1])+Math.abs(currents[j+2]);
      }
      Object.assign(row,{rafts,spinning,extra,near,impact,residual,crowns,aged});
      history.unmap();
      tracer.unmap();
      if(inspect) {
        await points.mapAsync(GPUMapMode.READ);
        const p=new Float32Array(points.getMappedRange());
        if(samples.includes(frame)) profiles.push(front(p));
        if(impacts.includes(frame)) Object.assign(row,contact(p,row));
        points.unmap();
      }
      rows.push(row);
      dst.unmap();
    }
    // Follow the same lens through the actual plunge. Check the air
    // field in 3D and both physical attachments on the visible chain.
    const field=wave.air.field;
    const bytes=field.width*field.height*field.depthOrArrayLayers*4;
    const readback=device.createBuffer({size:bytes+render.cable.size,
      usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const flight=[];
    for(const tick of [0,222,247,252,258,276,312,380,387,393,396,402,419,441]){
      const e=device.createCommandEncoder();
      wave.seek(e,tick);
      const read=render(e,scene,{...oceanViews.film,climate:"sunset",meter:true});
      e.copyTextureToBuffer({texture:field},{buffer:readback,bytesPerRow:field.width*4,rowsPerImage:field.height},
        [field.width,field.height,field.depthOrArrayLayers]);
      e.copyBufferToBuffer(render.cable,0,readback,bytes,render.cable.size);
      device.queue.submit([e.finish()]);
      const data=await read();
      await readback.mapAsync(GPUMapMode.READ);
      const buffer=readback.getMappedRange();
      const plume=new Uint8Array(buffer,0,bytes), nodes=new Float32Array(buffer,bytes);
      let cells=0,levels=new Set(),maxLink=0;
      for(let j=0;j<plume.length;j+=4) if(plume[j]>24){
        cells++;
        levels.add(Math.floor(j/(field.width*4))%field.height);
      }
      for(let i=8;i<nodes.length;i+=8){
        const d=Math.hypot(...[0,1,2].map(k=>nodes[i+k]-nodes[i+k-8]));
        maxLink=Math.max(maxLink,d);
      }
      if(!nodes.every(Number.isFinite) || maxLink>.32 ||
        data.shackle.some((v,i)=>Math.abs(v-nodes[i])>.001) ||
        [1.05,-9.6,.48].some((v,i)=>Math.abs(v-nodes[nodes.length-8+i])>.001)){
        throw Error("Chain lost an attachment at "+tick+" (max link "+maxLink+")");
      }
      flight.push({tick,cells,levels:levels.size,maxLink,wet:data.wet,film:data.film});
      readback.unmap();
    }
    const immersion=flight.findIndex(s=>s.wet);
    if(!(immersion>0 && flight.slice(immersion+1).some(s=>!s.wet && s.film>0))) throw Error("Cinema missed emergence");
    if(flight[0].cells || !flight.some(s=>s.cells>300 && s.levels>6)) throw Error("Missing volume of entrained air");
    // Sample a 4 m square in the foreground at the end of the film,
    // beyond the lifetime of the local breaker and its wake.
    const {createSeaFields}=await import("../../effects/ocean/flip/sea.js");
    const ocean=createSeaFields();
    const side=128;
    const plane=side*side*8;
    const caps=device.createBuffer({size:plane*2,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    async function openFoam(tick) {
      const e=device.createCommandEncoder();
      wave.seek(e,tick);
      render(e,scene,{...oceanViews.film,climate:"sunset"});
      const texture=render.whitecaps;
      const origin=[texture.width/2,texture.height/2-2*side];
      e.copyTextureToBuffer({texture,origin},{buffer:caps,bytesPerRow:side*8},[side,side]);
      e.copyTextureToBuffer({texture:render.spill,origin},{buffer:caps,offset:plane,bytesPerRow:side*8},[side,side]);
      device.queue.submit([e.finish()]);
      await caps.mapAsync(GPUMapMode.READ);
      const data=new Float16Array(caps.getMappedRange()).slice();
      caps.unmap();
      return data;
    }
    const first=await openFoam(660);
    const stages={};
    let end;
    for(let tick=663;tick<=750;tick+=3) {
      end=await openFoam(tick);
      if(!end.every(Number.isFinite)) throw Error("Nonfinite spilling sheet");
      if(![696,720,750].includes(tick)) continue;
      ocean.update(tick/90);
      let rising=0,falling=0,overhang=0,hit=0,trail=0,centre=0;
      for(let i=0;i<plane/2;i+=4) {
        const k=i+plane/2;
        const x=(i/4%side+.5)/32,z=(Math.floor(i/4/side)+.5)/32-8;
        const r=end[k+2];
        if(r>.012 && end[k+3]>.22) rising++;
        if(r>.012 && end[k+3]<-.22) falling++;
        // The underside must clear both the undisturbed FFT surface
        // and the raised foot, with room for wind and half-float error.
        if(r>.019 && end[k+1]-r>ocean.level(x,z)+end[k]+.016) overhang++;
        if(r>.012 && Math.abs(end[k+3])>.22) centre+=x;
        if(end[i+1]>.22) hit++;
        if(end[i]>.09 && Math.hypot(end[i+2],end[i+3])>.01) trail++;
      }
      stages[tick]={rising,falling,overhang,hit,trail,x:centre/Math.max(1,rising+falling)};
    }
    const rise=stages[696],breakage=stages[720],drain=stages[750];
    if(rise.rising<80 || rise.hit || rise.trail ||
      breakage.x-rise.x<.6 || breakage.overhang<8 || breakage.falling<30 || breakage.hit<50 ||
      drain.rising || drain.hit>10 || drain.trail<120) {
      throw Error("Expected lift, overturn, impact and drifting residue: "+JSON.stringify(stages));
    }
    const paused=await openFoam(750),rewound=await openFoam(660);
    if(!end.every((x,i)=>x===paused[i]) || !first.every((x,i)=>x===rewound[i])){
      throw Error("Open foam changed on pause or retained future history on rewind");
    }
    caps.destroy();
    // Move the glass through the actual water while leaving the orbit
    // target fixed. A preset cut would deliberately clear lens history.
    async function listen(tick,pitch) {
      const e=device.createCommandEncoder();
      wave.seek(e,tick);
      const sample=render(e,scene,{...oceanViews.side,pitch,climate:"storm",meter:true});
      device.queue.submit([e.finish()]);
      return sample();
    }
    const below=await listen(1,-.54);
    const above=await listen(2,.2);
    const later=await listen(10,.2);
    if(!below.wet || above.wet || above.film!==1 || !(later.film<1 && later.film>0)){
      throw Error("Lens did not retain and drain water");
    }
    async function swim(tick,quality) {
      const e=device.createCommandEncoder();
      wave.seek(e,tick);
      const read=render(e,scene,{...oceanViews.swim,quality,meter:true});
      device.queue.submit([e.finish()]);
      return read();
    }
    const ride=[];
    for(let i=170;i<455;i+=6) ride.push(await swim(i,.7));
    const submerged=ride.findIndex(sample=>sample.wet);
    const span=ride.map(sample=>sample.eye);
    if(submerged<0 || !ride.slice(submerged+1).some(sample=>!sample.wet && sample.film>0)){
      throw Error("No swimmer immersion and recovery");
    }
    if(!(Math.max(...span)-Math.min(...span)>.32 && ride.some(s=>Math.abs(s.roll)>.009))){
      throw Error("Swimmer did not heave and roll");
    }
    const held=await swim(452,1);
    if(held.eye!==ride.at(-1).eye || held.roll!==ride.at(-1).roll) throw Error("Camera moved on pause");
    const {createSound}=await import("../../effects/ocean/flip/sound.js");
    const ctx=new OfflineAudioContext(2,48000,24000);
    const audio=createSound(ctx);
    audio.update(above,0);
    audio.update(below,1);
    const sound=await ctx.startRendering();
    const left=sound.getChannelData(0),right=sound.getChannelData(1);
    let dry=0,wet=0,stereo=0;
    for(let i=12000;i<24000;i++) {
      dry+=Math.abs(left[i]-left[i-1]);
      wet+=Math.abs(left[i+24000]-left[i+23999]);
      stereo+=Math.abs(right[i]-left[i]);
    }
    if(!(dry>wet*2 && wet>0 && stereo>0)) throw Error("Missing stereo or immersion filter");
    const error=(await device.popErrorScope())?.message;
    device.destroy();
    return {rows,profiles,views,flight,error,count:wave.count};
  });
  assert.equal(buoy.error,undefined);
  console.table(buoy.views);
  console.table(buoy.flight);
  // Over consecutive 100 ms spans the visible front should advance
  // even when the top of the crest reaches its maximum height.
  const projected=buoy.views;
  for(let i=1;i<projected.length;i++) {
    assert.ok(projected[i-1].x-projected[i].x>8,"Stalled front at step "+projected[i].frame);
  }
  assert.ok(projected[0].y-projected[3].y>10,"Crest reached its peak too early");
  // Start with a slope and cross vertical in motion. The upper front
  // must advance throughout the handoff, even before a cavity forms.
  const fronts=buoy.profiles;
  assert.ok(fronts[0].foot-fronts[0].lip>.85);
  for(let i=1;i<fronts.length;i++) assert.ok(fronts[i].lip>fronts[i-1].lip+.28);
  assert.ok(fronts.at(-1).lip-fronts.at(-1).foot>.85);
  const at=tick=>buoy.rows.find(row=>row.frame===tick);
  for(const row of buoy.rows) {
    assert.ok(Object.values(row).every(Number.isFinite));
    assert.equal(row.enabled,1);
    assert.ok(Math.abs(row.x-1.05)<2 && Math.abs(row.z-.48)<1.5 && Math.abs(row.y)<2);
  }
  assert.ok(at(318).y>.25 && at(318).tx>.16);
  assert.ok(at(384).x>at(207).x+.6 && at(505).x<at(384).x);
  assert.ok(at(1045).y>.18 && at(1045).tx>.14);
  for(const row of buoy.rows.filter(r=>r.inside!==undefined)) {
    assert.equal(row.inside,0,"Water inside buoy at step "+row.frame);
  }
  console.table([276,318,384,1020].map(frame=>{const {amount,touch,wet,y,tx}=at(frame);return {frame,amount,touch,wet,y,tx};}));
  assert.equal(at(228).amount,0);
  for(const frame of [276,1020]) {
    assert.ok(at(frame).touch>30 && at(frame).amount>.35,"Wave missed the shaft at "+frame);
  }
  assert.ok(at(318).amount<at(276).amount && at(318).wet>at(318).amount);
  assert.ok(at(384).amount<.15 && at(384).wet>.15,"Film should drain before paint dries");
  assert.equal(at(738).wet,0);
  assert.ok(at(384).spinning>50,"Missing turbulent wake");
  assert.ok(at(505).rafts>100 && at(612).rafts>0,"Foam vanished with the impact");
  assert.ok(at(276).crowns>0 && at(384).aged>0);
  assert.ok(at(384).aged/at(384).crowns>at(250).aged/at(250).crowns);
  assert.equal(at(738).crowns+at(738).aged,0);
  assert.equal(at(738).rafts,0);
  assert.ok(at(219).extra>at(219).near && at(219).near>0);
  assert.ok(at(276).near>100 && at(276).impact>at(219).impact);
  assert.ok(at(738).residual>0 && at(945).residual>0,"Previous breaker left no current");
  assert.equal(at(738).extra,0);
  assert.equal(at(0).residual,0);
  assert.ok(at(1110).rafts>100,"Missing wake after the second break");
  assert.deepEqual(buoy.rows.at(-1),at(0));

  await page.addInitScript(()=>Object.defineProperty(navigator,"gpu",{value:undefined}));
  await page.goto(breaker.href);
  await page.locator(".ocean-camera a").waitFor();
  assert.equal(await page.locator(".ocean-camera a").textContent(),"WebGL2");
  assert.deepEqual(failures,[]);
  console.log("Ocean WebGPU passed. Particle counts",result.particles,"(section),",buoy.count,"(open ocean).");
} finally {
  await browser.close();
}
