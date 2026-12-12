import assert from "node:assert/strict";
import { createServer } from "node:http";

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const output = process.argv[2];
if (!output) throw Error("Supply an output directory");
const timeout = setTimeout(() => process.emit("SIGTERM"), 80000);
const mode = process.argv[3] || "auto";
const chrome = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const root = fileURLToPath(new URL("../docs/", import.meta.url));
const server = createServer(async (req, res) => {
  try {
    let path = resolve(root, "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!path.startsWith(root.replace(/\/$/, "") + sep)) throw new Error("outside root");
    if (req.url.split("?")[0].endsWith("/")) path = join(path, "index.html");
    const mime = {
      ".js": "text/javascript",
      ".css": "text/css",
      ".html": "text/html",
      ".json": "application/json",
    };
    res.setHeader("Content-Type", mime[extname(path)] || "application/octet-stream");
    res.end(await readFile(path));
  } catch {
    res.writeHead(404).end();
  }
});
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(output, ".headless-chrome-"));
let browser;
let exiting;
const pending = new Map();
async function cleanup() {
  if (browser && browser.exitCode === null && browser.signalCode === null) {
    browser.kill("SIGTERM");
    await exiting;
  }
  clearTimeout(timeout);
  server.closeAllConnections();
  server.close();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 4,
    retryDelay: 200,
  });
}
process.once("SIGINT", () => {
  void cleanup().finally(() => process.exit(130));
});
process.once("SIGTERM", () => {
  void cleanup().finally(() => process.exit(143));
});
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  browser = spawn(
    chrome,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      "--no-first-run",
      "--disable-background-networking",
      "--disable-extensions",
      "--disable-sync",
      "--mute-audio",
      "--renderer-process-limit=1",
      "--window-size=640,360",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  exiting = once(browser, "exit");
  exiting.then(() => {
    for (const p of pending.values()) p.reject(new Error("Chrome closed"));
  });
  let input = "",
    seq = 0,
    session;
  const errors = [];
  browser.stdio[4].setEncoding("utf8").on("data", (chunk) => {
    input += chunk;
    let end;
    while ((end = input.indexOf("\0")) >= 0) {
      const msg = JSON.parse(input.slice(0, end));
      input = input.slice(end + 1);
      const p = pending.get(msg.id);
      if (p) {
        pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        errors.push(msg.params.args.map((a) => a.description || a.value).join(" "));
      } else if (msg.method === "Log.entryAdded" && msg.params.entry.source === "rendering") {
        if (errors.length < 4) errors.push(msg.params.entry.text);
      } else if (msg.method === "Runtime.exceptionThrown") {
        errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      }
    }
  });
  function call(method, params = {}, sessionId = session) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Timeout: " + method));
      }, 90000);
      pending.set(id, { resolve, reject, timer });
      browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  }
  async function evaluate(expression, userGesture = false) {
    const ans = await call("Runtime.evaluate", {
      expression,
      userGesture,
      returnByValue: true,
      awaitPromise: true,
    });
    if (ans.exceptionDetails)
      throw new Error(ans.exceptionDetails.exception?.description || ans.exceptionDetails.text);
    return ans.result.value;
  }
  const { targetInfos } = await call("Target.getTargets");
  const target = targetInfos.find((t) => t.type === "page");
  ({ sessionId: session } = await call("Target.attachToTarget", {
    targetId: target.targetId,
    flatten: true,
  }));
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Log.enable");
  const size = (width, height, mobile = false) =>
    call("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
  await size(1152, 720);
  if (mode === "fallback") {
    await call("Page.addScriptToEvaluateOnNewDocument", {
      source: "Object.defineProperty(navigator,'gpu',{value:undefined});",
    });
  }
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `(
    function(){
      let measurements;
      window.glStart=()=>measurements={drawCalls:0,textureWrites:0,readbacks:0,bufferUploadBytes:0,bufferUploads:0};
      window.glEnd=()=>{const v=measurements;measurements=null;return v};
      const proto=WebGL2RenderingContext.prototype;
      for(const [name,key] of Object.entries({drawElementsInstanced:"drawCalls",drawArrays:"drawCalls",texSubImage2D:"textureWrites",texImage2D:"textureWrites",readPixels:"readbacks",bufferSubData:"bufferUploadBytes"})){
        const original=proto[name];
        proto[name]=function(...args){
          if(measurements&&name==='bufferSubData')measurements.bufferUploads++;
          if(measurements)measurements[key]+=name==="bufferSubData"?(args[4]?args[4]*args[2].BYTES_PER_ELEMENT:args[2].byteLength):1;
          return original.apply(this,args);
        }
      }
    })()`,
  });
  const { watchGPU } = await import("./volcano-webgpu.mjs");
  const { SLOTS, WATER, ITERATIONS } = await import("../docs/effects/lava/flip.js");
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source:
      "(" +
      watchGPU
        .toString()
        .replace(
          "window.inspectGPU=",
          "window.readGrains=()=>copy('lava-particles');window.readBed=()=>copy('lava-floor');" +
            "window.readArgs=()=>copy('lava-indirect');window.readCounters=()=>copy('lava-counters');window.inspectGPU=",
        ) +
      ")()",
  });
  await call("Page.navigate", {
    url:
      "http://127.0.0.1:" +
      server.address().port +
      "/lava/?director=1&lang=pl" +
      (["auto", "fallback"].includes(mode) ? "" : "&renderer=" + mode),
  });
  for (let i = 0; i < 80; i++) {
    if (await evaluate("!!window.FXLAB?.__director")) break;
    await new Promise((r) => setTimeout(r, 120));
  }
  const ready = await evaluate("window.d=FXLAB.__director; d.waitReady()");
  console.log(ready, await evaluate("window.l=FXLAB.lava;l?.getRendererInfo()"));
  assert.equal(ready.fx, "lava");
  if (mode === "webgpu") assert.equal(ready.backend, "webgpu");
  if (mode === "webgl2" || mode === "fallback") assert.equal(ready.backend, "webgl2");
  if (mode === "fallback") assert.ok(await evaluate("l.getRendererInfo().fallbackReason"));
  if (!(await evaluate("!!l"))) throw Error("Boot failed: " + errors.join("\n"));
  const records = [];
  const gpu = ready.backend === "webgpu";
  // Read the particle buffer independently of telemetry. This is diagnostic
  // work outside the instrumented frame, never part of the production page.
  async function checkGrains() {
    const sample = await evaluate(`(async()=>{
      const f=new Float32Array(await readGrains()), stats=l.getState().fluid
      const args=new Uint32Array(await readArgs())
      const result={lava:0,liquid:0,held:0,lifted:0,deep:0,hot:0,cold:0,bottomWater:0,bottomCrust:0,stats,args:Array.from(args)}
      const active=new Set()
      if(!f.every(Number.isFinite))throw Error("Nonfinite particle")
      for(let i=0;i<f.length;i+=24){
        if(!f[i+7])continue
        const tag=f[i+23],y=f[i+1]
        if(tag===3){active.add(i/24);if(y<-.2)result.bottomWater++;result.liquid+=Math.round(f[i+7]*1000);continue}
        result.lava+=f[i+7]
        if(tag===1)result.held++
        if(tag>=10)result.lifted++
        if(y<-.12){result.deep++;if(f[i+3]>.65)result.hot++}
        if(y>-.10&&f[i+3]<.46)result.cold++
        if(y<-.20&&f[i+3]<.46)result.bottomCrust++
      }
      if(active.size!==stats.waterParticles)throw Error("Incorrect water inventory")
      if(active.size){
        const report=new Uint32Array(await readCounters())
        const start=report.length-${SLOTS}-${WATER}
        for(const id of report.subarray(start,start+args[4])){
          if(!active.delete(id))throw Error("Duplicate or inactive water instance")
        }
        if(active.size)throw Error("Missing water instances")
      }
      return result
    })()`);
    const { stats } = sample;
    const groups = Math.ceil(stats.nodes / 128);
    assert.equal(stats.projectionGroups, groups);
    assert.deepEqual(sample.args.slice(0, 3), [groups, 1, 1]);
    if (stats.waterParticles) assert.deepEqual(sample.args.slice(3), [4, stats.waterParticles, 0, 0]);
    assert.equal(sample.lava, 37364 * 36);
    assert.equal(stats.balance.error, 0);
    assert.equal(stats.exchange.error, 0);
    assert.equal(stats.faults + stats.rejectedDrops, 0);
    assert.equal(sample.lifted, stats.lifted);
    assert.equal(sample.held, stats.held);
    assert.equal(
      sample.liquid,
      Math.round(
        (stats.water.supplied + stats.water.melted - stats.water.drained - stats.water.evaporated) * 1e9,
      ),
    );
    assert.ok(sample.deep > 13000 && sample.hot > sample.deep * 0.8);
    return sample;
  }
  const snap = async (name) => {
    const record = await evaluate(
      "(async()=>{const gpu=l.getRendererInfo().backend==='webgpu';gpu?beginGPUFrame():glStart();await d.step(1/60);return [l.getPerfStats(),gpu?endGPUFrame():glEnd()]})()",
    );
    const [stats, counters] = record;
    assert.equal(stats.bufferUploadBytes, counters.bufferUploadBytes);
    assert.equal(stats.drawCalls, counters.drawCalls);
    if (ready.backend === "webgpu") {
      assert.ok(counters.drawCalls <= 24 && counters.computeDispatches <= 40);
      assert.equal(counters.computeDispatches, stats.computeDispatches);
      assert.equal(counters.indirectDispatches, (ITERATIONS + 2) * stats.simulationSteps);
      if (name === "bank-spill" || name === "water" || name === "pour") {
        assert.ok(counters.clearBytes <= SLOTS * 4 + 1024, "no full projection grid clear");
        assert.ok(counters.bufferUploadBytes <= 2048, "compact command packet");
      }
      assert.equal(counters.readbacks, stats.readbacks);
      assert.ok(counters.readbacks <= 1 && stats.readbackBytes <= (320 + 22 * 28) * counters.readbacks);
      const state = await evaluate("l.getState().fluid");
      if (state.waterParticles) {
        assert.equal(counters.indirectDraws, 2);
        assert.equal(stats.waterSampleTick, state.tick);
      }
      assert.equal(state.faults + state.rejectedDrops, 0);
      assert.equal(state.balance.error, 0);
      assert.equal(state.water.error, 0);
      assert.equal(state.exchange.error, 0);
      assert.equal(counters.submissions, 1);
      assert.equal(stats.submissions, counters.submissions);
    }
    if (ready.backend === "webgpu")
      assert.ok(counters.bufferUploadBytes <= 8192, name + " bytes " + counters.bufferUploadBytes);
    if (!gpu) {
      assert.equal(counters.readbacks, 0);
      if (name === "water" || name === "pour") {
        assert.ok(counters.bufferUploadBytes < 32768);
        assert.ok(counters.bufferUploads <= counters.drawCalls + 1);
        console.log("WebGL2", name, counters);
      }
    }
    assert.equal(counters.textureWrites, 0);
    if (gpu && (name === "water" || name === "bank-spill")) {
      const { nodes, projectionGroups, waterParticles } = await evaluate("l.getState().fluid");
      console.log(name, counters, { nodes, projectionGroups, waterParticles, triangles: stats.triangles });
    }
    records.push([name, counters.bufferUploadBytes]);

    await evaluate("d.step(0)");
    await evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
    const { data } = await call("Page.captureScreenshot", { format: "jpeg", quality: 91, fromSurface: true });
    await writeFile(join(output, mode + "-" + name + ".jpg"), Buffer.from(data, "base64"));
  };
  await evaluate(
    "window.run=async n=>{for(let i=0;i<n;i++)await d.step(1/60,false);return d.step(0)};run(11)",
  );
  await snap("start");
  const mouse = async (type, x, y) =>
    call("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      clickCount: 1,
    });
  await mouse("mousePressed", 812, 367);
  await mouse("mouseReleased", 812, 367);
  await evaluate("run(37)");
  await snap("pour");
  const [state, reported, measured] = await evaluate(
    "(async()=>{const gpu=l.getRendererInfo().backend==='webgpu';gpu?beginGPUFrame():glStart();await d.step(1/60);return [l.getState(),l.getPerfStats(),gpu?endGPUFrame():glEnd()]})()",
  );
  console.log("During pour", state.load, reported, measured);
  assert.ok(state.load > 0 && state.load < 124);
  for (const key of ["drawCalls", "bufferUploadBytes"]) assert.equal(reported[key], measured[key], key);
  assert.equal(measured.readbacks, gpu ? 1 : 0);
  assert.equal(measured.textureWrites, 0);
  if (ready.backend === "webgpu") {
    assert.equal(measured.computeDispatches, 23);
    assert.equal(measured.indirectDraws, 0);
    assert.equal(measured.indirectDispatches, 10);
    await checkGrains();
    assert.equal(measured.computeDispatches, reported.computeDispatches);
    assert.ok(measured.bufferUploadBytes <= 8192);
    assert.equal(measured.submissions, 1);
    assert.equal(await evaluate("hasGLContext()"), false);
  }
  await evaluate("d.setHud(false)");
  await snap("clean");
  await size(640, 360);
  await snap("thumb");
  await size(1152, 720);
  if (errors.length) throw Error(errors.slice(0, 3).join("\n"));
  await evaluate("d.setHud(false);run(77)");
  await snap("bank");
  await evaluate("l.selectTool('water');d.pointerDown(.41,-.02);run(52)");
  await snap("water");
  const early = await evaluate("l.getState()");
  assert.ok(!early.mould.ready && early.mould.solid > 0 && early.mould.solid < early.mould.volume * 0.9);
  assert.ok(early.water.flight > 0 && early.water.evaporated > 0 && Math.abs(early.water.error) < 1e-8);
  if (gpu) {
    await checkGrains();
    await evaluate(
      "(async()=>{for(let j=0;j<12;j++){d.pointerMove(.434, .1*Math.sin(j*1.35));await run(26)}})()",
    );
  } else await evaluate("run(125)");
  await evaluate("d.pointerUp();d.setStep(3);d.setSplit(true,.5);run(18)");
  await snap("heat");
  const cool = await evaluate("l.getState()");
  console.log("Cooling", cool.landed, cool.mould, cool.fluid?.peakNodes);
  assert.ok(cool.landed === 124 && cool.mould.ready && cool.mould.heat < 0.46 && early.steam > 0);
  await evaluate("l.selectTool('mould');d.pointerDown(.41,0);d.pointerMove(.63,.02);run(20)");
  assert.ok(await evaluate("l.getState().casts===1&&l.getState().grabbed"));
  await evaluate(
    "d.pointerUp();d.setSplit(false);d.setStep(7);l.selectTool('ladle');d.pointerDown(-.21,0);d.pointerUp();run(63)",
  );
  await snap("lift");
  if (gpu) assert.ok((await checkGrains()).lifted > 420);
  assert.equal(await evaluate("l.getState().load"), 124);
  for (let i = 0; i < 8; i++) {
    const stage = await evaluate(
      "(async()=>{d.setStep(" +
        i +
        ");d.setSplit(true,.42);await d.step(1/60);return FXLAB.current().stepIdx})()",
    );
    assert.equal(stage, i);
  }
  await evaluate(
    "d.setSplit(false);d.setStep(7);d.setHud(true);document.querySelector('#audioBtn').click();",
    true,
  );
  await evaluate(
    "window.pickTool=i=>document.querySelectorAll('.lavaRack button')[i].click();pickTool(1);d.pointerDown(-.11,0);run(32)",
    true,
  );
  console.log("Audio events", await evaluate("l.getState().voices"));
  assert.ok(await evaluate("l.getState().voices>0"));
  await evaluate("d.pointerUp();pickTool(3);d.pointerDown(-.09,.05);d.pointerUp();run(30)");
  await snap("stone");
  for (let n = 0; n < 40 && (await evaluate("l.getState().samples<3")); n++)
    await new Promise((r) => setTimeout(r, 60));
  assert.equal(await evaluate("l.getState().samples"), 3);
  await evaluate("pickTool(4);d.pointerDown(-.25,.04);run(44)");
  console.log("Decoded/played", await evaluate("[l.getState().samples,l.getState().played]"));
  assert.ok(await evaluate("l.getState().played>0"));
  await evaluate("d.pointerUp()");
  assert.equal(await evaluate("l.getState().stones"), 2);
  await evaluate("pickTool(6);d.pointerDown(.11,0);run(20)");
  await evaluate(
    "d.pointerUp();pickTool(7);document.querySelector('#lang').click();document.querySelector('#actionBtn').click();",
  );
  assert.equal(
    await evaluate("document.documentElement.lang==='en'&&l.getState().thermal&&l.getState().tool==='orbit'"),
    true,
  );
  await mouse("mousePressed", 700, 328);
  await mouse("mouseMoved", 779, 352);
  await mouse("mouseReleased", 779, 352);
  await snap("orbit");
  await evaluate(
    "d.resetEffect();d.setHud(false);d.setStep(7);l.setOption('hands',true);d.pointerDown(.41,-.02);d.pointerUp();run(38)",
  );
  await snap("glove");
  await evaluate("l.setOption('macro',true);run(5)");
  await snap("macro");
  await evaluate("l.setOption('macro',false);run(90)");
  await evaluate("l.selectTool('stamp');d.pointerDown(.41,0);d.pointerUp();run(3)");
  assert.ok(await evaluate("l.getState().stamp"));
  await evaluate("l.selectTool('water');d.pointerDown(.41,0);run(24)");
  await evaluate("l.setOption('cut',true);l.setOption('macro',true)");
  await snap("core");
  await evaluate(gpu ? "run(360)" : "run(156)");
  await evaluate("d.pointerUp();l.setOption('cut',false);l.selectTool('mould');d.pointerDown(.41,0);run(24)");
  assert.ok(await evaluate("l.getState().casts===1&&l.getState().grabbed"), "lift the sealed casting");
  await snap("seal");
  await evaluate(
    "d.pointerUp();d.resetEffect();l.selectTool('glass');d.pointerDown(-.19,0);d.pointerUp();l.selectTool('ladle');d.pointerDown(-.19,0);d.pointerUp();run(48)",
  );
  await snap("glass");
  await evaluate("run(80)");
  await evaluate("l.setOption('hands',true);run(20)");
  await snap("grip");
  const caught = await evaluate("l.getState().vessels[0].count");
  await evaluate("d.setStep(0);d.pointerDown(-.19,0);d.pointerUp();run(67)");
  await snap("particles");
  await evaluate("d.setStep(7);l.selectTool('wood');d.pointerDown(.04,0);d.pointerUp();run(54)");
  await snap("wood");
  if (gpu) {
    const x = await evaluate("l.getState()");
    console.log("Glass dispensed and scooped", caught, x.load, x.vessels[0].count);
    assert.ok(caught > 82 && x.load >= caught - 2 && x.load <= caught + 2 && x.vessels[0].count < 2);
    await checkGrains();
  } else assert.ok(await evaluate("l.getState().load>110 && l.getState().vessels[0].count===0"));
  await evaluate(
    "d.resetEffect();d.setStep(7);l.selectTool('glass');d.pointerDown(.55,-.22);d.pointerUp();run(15)",
  );
  await evaluate("l.selectTool('water');l.setOption('rate',.55);d.pointerDown(.55,-.09);run(100)");
  await snap("fill");
  const cup = await evaluate("l.getState()");
  assert.ok(
    cup.water.contained > 0 && cup.water.rate === 0.55 && Math.abs(cup.water.error) < 1e-8,
    JSON.stringify(cup.water),
  );
  await evaluate("d.pointerUp()");
  if (gpu) {
    await checkGrains();
    await evaluate("d.resetEffect();d.setHud(false);l.selectTool('water');d.pointerDown(-.21,0);run(105)");
    await snap("quench");
    const cold = await checkGrains();
    console.log("Quench", cold.cold, cold.bottomCrust, cold.bottomWater, cold.stats.exchange);
    assert.ok(cold.cold > 100 && cold.bottomCrust < cold.cold * 0.12);
    assert.ok(
      cold.bottomWater < cold.stats.waterParticles * 0.04,
      "a surface jet must not tunnel to the bottom",
    );
    assert.ok(
      cold.stats.exchange.contacts > 0 && cold.stats.exchange.out > 0 && cold.stats.exchange.pressure > 0,
    );
    assert.ok(cold.stats.cracks > 0);
    await evaluate("d.pointerUp();l.selectTool('tongs');d.pointerDown(-.21,0);run(22)");
    await snap("crust");
    assert.ok((await checkGrains()).lifted > 10);
    await evaluate("d.pointerMove(-.07,.15);run(25)");
    await evaluate("d.pointerUp();run(155)");
    assert.equal((await checkGrains()).lifted, 0, "remelt loose crust returned to the lake");
    assert.equal(await evaluate("l.getState().stones"), 0, "release the carrier as well");
    const [burst, actual] = await evaluate(
      "(async()=>{beginGPUFrame();await d.step(.1);return [l.getPerfStats(),endGPUFrame()]})()",
    );
    assert.equal(burst.simulationSteps, 6);
    for (const key of ["drawCalls", "submissions", "readbacks", "computeDispatches", "bufferUploadBytes"])
      assert.equal(burst[key], actual[key], key);
    assert.equal(actual.textureWrites, 0);
    await evaluate(
      "d.pointerUp();d.resetEffect();l.selectTool('ice');d.pointerDown(-.31,.1);d.pointerUp();d.pointerDown(0,0);d.pointerUp();run(102)",
    );
    await snap("melt");
    const melt = (await checkGrains()).stats.water;
    assert.ok(!melt.supplied && melt.melted > 0.0024 && melt.evaporated > 0.0001);
    await evaluate(
      "d.resetEffect();l.selectTool('water');l.setOption('continuous',true);d.pointerDown(.62,-.23);run(1120)",
    );
    await snap("runoff");
    const wet = (await checkGrains()).stats;
    assert.ok(wet.water.supplied > 0.04 && wet.water.retained > 0.025 && wet.mergedDrops > 3000);
    console.log("Continuous stream", wet.water, wet.peakNodes, wet.rejectedDrops);
    await evaluate(
      "d.pointerUp();d.resetEffect();d.setHud(false);l.selectTool('glass');d.pointerDown(-.19,0);d.pointerUp();l.selectTool('ladle');d.pointerDown(-.19,0);d.pointerUp();run(138)",
    );
    const glass = await evaluate("l.getState().vessels[0]");
    assert.ok(glass.count > 80);
    await evaluate("l.selectTool('glass');l.setOption('handling','tip');d.pointerDown(.433,-.025);run(75)");
    await snap("tilted");
    const tilted = await evaluate("l.getState().vessels[0]");
    assert.ok(tilted.angle > 1.5 && tilted.axis[1] < 0);
    await evaluate("run(90)");
    const after = await evaluate("l.getState()");
    console.log("Glass to mould (L)", glass.count * 0.18, after.mould.volume * 1000);
    assert.ok(after.mould.volume > glass.count * 0.00018 * 0.75 && after.vessels[0].count < 4);
    await checkGrains();
    await evaluate("d.pointerUp();run(124)");
    const rest = await evaluate("l.getState().vessels[0]");
    assert.ok(rest.angle < 0.001 && Math.hypot(rest.x - glass.x, rest.z - glass.z) < 0.004);
    await evaluate(
      "d.resetEffect();l.selectTool('glass');l.setOption('handling','dip');d.pointerDown(-.19,0);run(94)",
    );
    const dipped = await evaluate("l.getState().vessels[0]");
    assert.ok(
      dipped.angle > 1 && dipped.y - 0.34 * dipped.axis[1] - dipped.r * Math.sin(dipped.angle) >= -0.2641,
    );
    await evaluate("d.pointerUp();run(80)");
    const scoop = await evaluate("l.getState().vessels[0]");
    assert.ok(scoop.count > 20 && scoop.angle < 0.01 && scoop.y > 0.3);
    await checkGrains();
    await evaluate("d.resetEffect();l.setOption('sluice',1);run(30)");
    const inlet = async () =>
      evaluate(`(async()=>{
      const f=new Float32Array(await readGrains())
      let vx=0,n=0
      for(let i=0;i<f.length;i+=24)if(f[i+23]===4&&f[i+1]>.33){vx+=f[i+4];n++}
      return vx/n
    })()`);
    assert.ok((await inlet()) > 1);
    const total = await evaluate("l.getState().fluid.recirculated");
    assert.ok(total > 0);
    await evaluate("l.setOption('feed',0);l.selectTool('dam');d.pointerDown(-.23,-.15);run(66)");
    await snap("dam");
    const bed = async () =>
      evaluate(`(async()=>{
       const f=new Float32Array(await readBed()),{x,z}=l.getState()
       return f[(Math.round(z*20+40)*97+Math.round(x*20+48))*4]
    })()`);
    assert.ok((await bed()) > 0.27);
    await evaluate("d.pointerUp();l.selectTool('channel');d.pointerDown(-.23,-.15);run(75)");
    assert.ok((await bed()) < -0.12);
    assert.equal(await evaluate("l.getState().fluid.recirculated"), total);
    await evaluate("d.pointerUp();l.setOption('feed',1);l.setOption('sluice',-1);run(34)");
    assert.ok((await inlet()) < -1);
    await checkGrains();
    await evaluate("d.resetEffect();l.selectTool('water');d.pointerDown(-.21,0);run(295)");
    const empty = await evaluate("l.getState().water");
    assert.equal(empty.jug, 0);
    assert.equal(empty.refilled, 0);
    assert.ok(Math.abs(empty.dispensed - empty.supplied) < 1e-9 && empty.supplied > 0.01);
    await evaluate("d.pointerUp();run(160)");
    const full = await evaluate("l.getState().water");
    assert.ok(Math.abs(full.jug - empty.dispensed) < 1e-9 && Math.abs(full.supplied - empty.supplied) < 1e-9);
    await checkGrains();

    // Pour just past the mould. Sample the free grains on the rock, excluding
    // both airborne spray and any offsets that belong to solid carriers.
    await evaluate("d.resetEffect();d.setHud(false);d.pointerDown(.53,.12);d.pointerUp();run(118)");
    await evaluate(
      "l.setOption('macro',true);l.selectTool('rod');d.pointerDown(-.52,-.43);d.pointerUp();run(67)",
    );
    const bank = () =>
      evaluate(`(async()=>{
      const f=new Float32Array(await readGrains());
      let count=0,hot=0,cold=0,linked=0,bare=0,min=2,max=0;
      for(let i=0;i<f.length;i+=24){
        const tag=f[i+23],spread=f[i+22]
        if(f[i]<1.32||!f[i+7]||(tag!==0&&tag!==5))continue;
        if(!spread&&Math.hypot(f[i+4],f[i+5],f[i+6])<.08)bare++
        if(spread<.99)continue;
        count++
        if(f[i+3]>.5)hot++
        if(f[i+3]<.42)cold++
        if(spread>1.24)linked++
        const strength=Math.hypot(f[i+20],f[i+21])
        min=Math.min(min,strength);max=Math.max(max,strength)
      }
      return {count,hot,cold,linked,bare,min,max}
    })()`);
    await snap("bank-spill");
    const fresh = await bank();
    await evaluate("run(330)");
    await snap("bank-basalt");
    const basalt = await bank();
    console.log("Bank deposits", fresh, basalt);
    assert.ok(fresh.count > 30 && fresh.hot > 20 && fresh.linked > 5, "hot spill spreads and pools");
    assert.ok(fresh.max - fresh.min > 0.08, "footprint varies with impact");
    assert.ok(fresh.bare < fresh.count * 0.02, "resting upper layer joins the spill");
    assert.ok(basalt.cold > fresh.cold + 20, "the bank keeps cooled deposits");
    await checkGrains();
  }
  await size(390, 844, true);
  await evaluate("d.resetEffect();d.setHud(true);d.setStep(7);d.setSplit(false);run(28)");
  await snap("mobile");
  await evaluate("pickTool(9)");
  await snap("drawer");
  assert.equal(await evaluate("document.querySelectorAll('.lavaChoices button').length"), 11);
  assert.equal(await evaluate("!document.querySelector('.lavaActions').hidden"), gpu);
  if (gpu) {
    await evaluate("document.querySelectorAll('.lavaActions button')[1].click()");
    assert.equal(await evaluate("l.getState().handling"), "tip");
    await evaluate("document.querySelector('.lavaActions button').click()");
  }
  await evaluate("document.querySelector('.lavaChoices button').click()");
  assert.equal(await evaluate("l.getState().tool"), "receiver");
  await evaluate("pickTool(0)");
  const touch = async (type, x, y) =>
    call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 0 }] });
  await touch("touchStart", 138, 408);
  await touch("touchEnd");
  await evaluate("run(48)");
  assert.ok(await evaluate("l.getState().load<124"));
  await evaluate("pickTool(8)");
  assert.ok(await evaluate("l.getState().slow"));
  await evaluate("d.select('fire',0,false)");
  assert.equal(await evaluate("document.querySelector('#lavaDesk').hidden"), true);
  await evaluate("d.select('lava',7,false)");
  assert.equal(
    await evaluate("!document.querySelector('#lavaDesk').hidden&&FXLAB.current().effect.id==='lava'"),
    true,
  );
  await evaluate("d.step(1/60)");
  console.log("Touch, split, controls, navigation OK", JSON.stringify(records));
  if (mode === "auto") {
    // Also cover the normal animation loop with the regular site UI.
    await size(1152, 720);
    await call("Page.navigate", { url: "http://127.0.0.1:" + server.address().port + "/lava/" });
    for (let i = 0; i < 100; i++) {
      await new Promise((r) => setTimeout(r, 110));
      if (await evaluate("!!window.FXLAB?.lava&&!FXLAB.__director&&FXLAB.lava.getState().time>.15")) break;
    }
    const before = await evaluate("FXLAB.lava.getState()");
    assert.ok(before.time > 0.1 && before.load === 124);
    await mouse("mousePressed", 824, 352);
    await mouse("mouseReleased", 824, 352);
    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 90));
      if (await evaluate("FXLAB.lava.getState().landed>10")) break;
    }
    assert.ok(await evaluate("FXLAB.lava.getState().landed>10"));
    const { data } = await call("Page.captureScreenshot", { format: "jpeg", quality: 90, fromSurface: true });
    await writeFile(join(output, "play.jpg"), Buffer.from(data, "base64"));
    await evaluate("FXLAB.openCatalog(true);");
    assert.ok(await evaluate("!!document.querySelector('.fx-card[data-fx=lava]')"));
    console.log("Normal animation and catalog OK");
  }
  if (errors.length) throw Error(errors.slice(0, 3).join("\n"));
} finally {
  await cleanup();
}
