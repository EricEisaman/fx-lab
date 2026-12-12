import { impulse } from "./rigid.js";
import { createBath, key, N, clamp } from "./bath.js";
import {
  SLOTS,
  GRAIN,
  WATER,
  ITERATIONS,
  HEADER,
  CONTROL_VECTORS,
  COMMAND_VECTORS,
  MAX_MELT,
  kernel,
  contact,
} from "./flip.js";
import { makeLiquidRender } from "./liquid-render.js";

const stride = 24,
  grain = GRAIN * 1e-6,
  commandBytes = COMMAND_VECTORS * 16,
  frameBatch = 3;
export function seedFluid() {
  const b = createBath(),
    bed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    bed[i * 4] = b.wet[i] ? -0.264 : b.bed[i];
    bed[i * 4 + 1] = b.wet[i];
  }
  const seed = [];
  function drop(x, y, z, t, tag) {
    seed.push(x, y, z, t, 0, 0, 0, GRAIN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, tag);
  }
  const step = Math.cbrt(grain);
  // Seed the cup from the bottom up, without intersecting the hemisphere.
  const bowl = [];
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++)
      for (let k = 0; k < 6; k++) {
        let x = i * 0.029,
          y = -(k + 0.5) * 0.029,
          z = j * 0.029;
        if (Math.hypot(x, y, z) < 0.204) bowl.push([x, y, z]);
      }
  bowl.sort((a, b) => a[1] - b[1] || Math.hypot(...a) - Math.hypot(...b));
  if (bowl.length < 620) throw Error("Ladle seed is incomplete");
  for (const [x, y, z] of bowl.slice(0, 620)) drop(0.035 + x, 0.46 + y, 0.08 + z, 1.04, 1);
  for (let z = -1.52; z < 1.52; z += step)
    for (let x = -2.08; x < 1.18; x += step) {
      const j = key(x, z);
      if (!b.wet[j] || (x > 0.8 && Math.abs(z) < 0.5)) continue;
      for (let k = 0; k < 8; k++)
        drop(x, -0.264 + (k + 0.5) * step, z, clamp(b.T[j] + (7 - k) * 0.017, 0, 1.15), 0);
    }
  return { seed: Float32Array.from(seed), bed, count: seed.length / stride };
}

export function telemetry(a, n, total = a) {
  const volume = a[3] * grain,
    solid = a[4] * grain,
    peak = a[5] * 0.001;
  const mould = {
    volume,
    solid,
    peak,
    heat: (0.001 * a[6]) / Math.max(1, a[3]),
    trapped: volume - solid,
    ready: volume > 0.0008 && solid >= volume * 0.975 && peak < 0.5,
  };
  const contained = (a[10] + a[11]) * 1e-9;
  const water = {
    supplied: (total[33] - total[42]) * 1e-9,
    melted: total[42] * 1e-9,
    flight: a[14] * 1e-9,
    contained,
    retained: (a[13] - a[14]) * 1e-9 - contained,
    evaporated: (total[34] + total[43]) * 1e-9,
    drained: total[35] * 1e-9,
    boiling: clamp(a[15] / 28000),
    error: (total[33] - total[34] - total[35] - total[43] - a[13]) * 1e-9,
  };
  const balance = {
    initial: n * grain,
    current: a[31] * 1e-9,
    error: (a[31] - n * GRAIN * 1000) * 1e-9,
    held: a[2] * grain,
    carried: a[24] * grain,
    flight: a[7] * grain,
  };
  const steamAt = [45, 46, 47].map((i) => (a[49] ? (a[i] / a[49]) * 0.0001 - 3 : 0));
  const lights = [51, 55, 59].map((offset) => {
    const w = a[offset + 3];
    if (!w) return [0, 0, 0, 0];
    return [
      ...[0, 1, 2].map((j) => a[offset + j] / (32 * w) - 3 + (j === 1 ? 0.06 : 0)),
      (0.061 * w) / (w + 5700),
    ];
  });
  return {
    balance,
    exchange: {
      out: a[64] || 0,
      in: a[65] || 0,
      error: (a[64] || 0) - (a[65] || 0),
      contacts: a[67] || 0,
      pressure: (a[66] || 0) / 1800,
    },
    splash: a[73] ? [74, 75, 76].map((i) => a[i] / a[73] - 3) : null,
    impulse: (a[73] || 0) * 0.001,
    cracks: a[77] || 0,
    damage: a[68] || 0,
    crackAt: a[68] ? [69, 70, 71].map((i) => (a[i] / a[68]) * 0.0001 - 3) : null,
    steamAt,
    lights,
    tick: a[40],
    particles: n + a[12],
    lavaParticles: n,
    waterParticles: a[12],
    mergedDrops: a[41],
    recirculated: a[32] * grain,
    nodes: a[0],
    projectionGroups: a[16],
    peakNodes: a[39],
    faults: a[44],
    rejectedDrops: a[38],
    iterations: ITERATIONS,
    held: a[2],
    flying: a[7],
    landed: a[36],
    lifted: a[24],
    deep: a[21],
    solid: a[17],
    displaced: a[26],
    divergence: (a[22] * 0.001) / Math.max(1, a[0]),
    mould,
    water,
    heat: (a[25] * 0.001) / Math.max(1, a[2]),
    heatToWater: a[48] * 0.001,
    boiledML: a[15] * 0.001,
  };
}
export async function makeSolver(device, module, group, params, field, s, diagnostics) {
  const { seed, bed, count } = seedFluid();
  const code = module(kernel + contact);
  const log = await code.getCompilationInfo();
  const issues = log.messages.filter((m) => m.type === "error");
  if (issues.length)
    throw Error(
      issues
        .slice(0, 4)
        .map((m) => "Fluid " + m.lineNum + " " + m.message)
        .join(" / "),
    );
  const B = GPUBufferUsage;
  let storage = 0;
  function allocate(label, size, usage = B.STORAGE, data) {
    storage += size;
    const buf = device.createBuffer({
      label: "lava-" + label,
      size,
      usage: usage | B.COPY_DST,
      ...(data ? { mappedAtCreation: true } : {}),
    });
    if (data) {
      new data.constructor(buf.getMappedRange()).set(data);
      buf.unmap();
    }
    return buf;
  }
  const points = allocate(
    "particles",
    (count + WATER) * stride * 4,
    B.STORAGE | (diagnostics ? B.COPY_SRC : 0),
  );
  const floor = allocate("floor", bed.byteLength, B.STORAGE | (diagnostics ? B.COPY_SRC : 0));
  const initial = allocate("seed", seed.byteLength, B.COPY_SRC, seed);
  const base = allocate("base", bed.byteLength, B.COPY_SRC, bed);
  const bins = allocate("scatter", (SLOTS + 1) * 28);
  const neighbours = allocate("neighbours", (count + WATER) * 48);
  const grid = allocate("pressure", (SLOTS + 1) * 80);
  const waterOffset = (HEADER + SLOTS + count + WATER + N) * 4;
  const headOffset = waterOffset + WATER * 4;
  const report = allocate("counters", headOffset + SLOTS * 4, B.STORAGE | B.COPY_SRC | B.VERTEX);
  // dispatch(x,1,1) followed by draw(4,liveWater,0,0). Only x and liveWater
  // change. Keep indirect arguments separate from writable shader bindings.
  const args = allocate(
    "indirect",
    28,
    B.INDIRECT | (diagnostics ? B.COPY_SRC : 0),
    new Uint32Array([0, 1, 1, 4, 0, 0, 0]),
  );
  const summary = allocate("sample", HEADER * 4, B.COPY_DST | B.MAP_READ);
  const alignment = device.limits.minUniformBufferOffsetAlignment;
  const align = (bytes) => Math.ceil(bytes / alignment) * alignment;
  const uniforms = allocate("commands", align(commandBytes) * frameBatch, B.UNIFORM);
  const layout = device.createBindGroupLayout({
    entries: [uniforms, points, bins, grid, report, floor, field, neighbours].map((_, binding) => ({
      binding,
      visibility: GPUShaderStage.COMPUTE,
      buffer: binding ? { type: "storage" } : { type: "uniform", hasDynamicOffset: true },
    })),
  });
  const bg = device.createBindGroup({
    layout,
    entries: [uniforms, points, bins, grid, report, floor, field, neighbours].map((buffer, binding) => ({
      binding,
      resource: binding ? { buffer } : { buffer, size: commandBytes },
    })),
  });
  const pipeLayout = device.createPipelineLayout({ bindGroupLayouts: [layout] });
  const pipes = {};
  for (const entryPoint of [
    "prepare",
    "scatter",
    "exchange",
    "predict",
    "divergence",
    "evenPass",
    "oddPass",
    "project",
    "gather",
    "finish",
  ]) {
    pipes[entryPoint] = await device.createComputePipelineAsync({
      layout: pipeLayout,
      compute: { module: code, entryPoint },
    });
  }
  const display = await makeLiquidRender(device, module, group, params, points, count, {
    args,
    report,
    waterOffset,
  });
  const controls = new Float32Array(uniforms.size / 4);
  const offsets = new Uint32Array(frameBatch);
  let usedBytes = 0,
    lastWaterSource = 0;
  let hasWater = false,
    pending = 0,
    reset = true,
    serial = 0,
    lastSample = -99,
    reading = null,
    tick = 0;
  const backlog = { bytes: 0, dispatches: 0, frames: 0, readbacks: 0, readbackBytes: 0, submissions: 0 };
  let stagedStones = [],
    sampleKey = 0,
    stagedKey = 0;
  let prior = [0, 0, 0],
    sampledStones = [];
  const extended = new Float64Array(64);
  const api = { tick: 0, nodes: 0, volumeBytes: storage, water: null };
  function onReset() {
    pending = 0;
    lastWaterSource = 0;
    reset = true;
    serial++;
    lastSample = -99;
    tick = 0;
    sampledStones = [];
    stagedStones = [];
    for (const k in backlog) backlog[k] = 0;
    prior = [0, 0, 0];
    extended.fill(0);
    hasWater = false;
    for (const k in api) delete api[k];
    Object.assign(api, { tick: 0, nodes: 0, volumeBytes: storage, water: null });
    s.particles.length = 0;
    s.volume = {
      stats: api,
      cast: null,
      discharge: 0,
      intake: 0,
      ice: new Map(),
      action: null,
      nextId: 10,
      contact: s.feedback,
      last: 0,
      rounding: 0,
    };
  }
  function command() {
    if (pending === frameBatch) flush();
    // Dynamic bindings have a fixed maximum range. Upload only the prefix
    // consumed by this step and align the start of the next one in a batch.
    const start = pending ? align(usedBytes) : 0;
    offsets[pending++] = start;
    const frame = controls.subarray(start / 4, (start + commandBytes) / 4);
    frame.fill(0, 0, CONTROL_VECTORS * 4);
    const put = (i, ...a) => frame.set(a, i * 4);
    const c = s.cup,
      m = s.volume;
    const action = m.action;
    put(0, ++tick, count, s.stones.length, action?.kind || 0);
    put(1, c.x, c.y, c.z, c.angle);
    put(2, c.vx, c.vy, c.vz, c.heat);
    put(3, s.rx, s.rz, +(s.tool === "ladle"), m.discharge);
    const active = s.held || s.latch > 0 || action;
    const tool = active ? { rod: 1, bellows: 2, dam: 3, channel: 4, break: 5, stamp: 6 }[s.tool] || 0 : 0;
    if (action?.kind === 3) put(4, action.x, action.y, action.z, tool);
    else put(4, s.x, s.y, s.z, tool);
    put(5, m.vx || 0, 0, m.vz || 0, m.intake);
    const inlet = s.water.jet.pop();
    if (inlet || m.ice.size) {
      lastWaterSource = tick;
      hasWater = true;
    }
    if (inlet) {
      const exact = inlet.amount * 1e9 + m.rounding;
      const uL = Math.round(exact);
      m.rounding = exact - uL;
      put(6, inlet.x, inlet.y, inlet.z, uL);
      put(7, inlet.vx, inlet.vy, inlet.vz, Math.ceil(uL / 2900));
    }
    for (const [i, o] of s.vessels.entries()) {
      put(8 + i, o.x, o.y, o.z, o.r);
      put(12 + i, ...o.axis, o.angle);
      put(14 + i, ...(o.oldCenter || [o.x, o.y, o.z]), o.r);
      put(16 + i, ...(o.oldAxis || o.axis), 0);
      o.oldAxis = o.axis.slice();
      o.oldCenter = [o.x, o.y, o.z];
    }
    put(18, s.feed, +(s.handling !== "place"), s.direction, s.sluice);
    if (action) put(10, action.x, action.y, action.z, action.id);
    put(11, ...prior, c.stopAt * 5);
    prior = [c.vx, c.vy, c.vz];
    const meltStart = CONTROL_VECTORS + 3 * s.stones.length;
    let meltCount = 0,
      source = meltStart;
    for (const [o, dose] of m.ice) {
      put(source++, o.x, o.y, o.z, dose);
      meltCount += Math.ceil(dose / 6000);
      m.ice.delete(o);
      if (source === meltStart + MAX_MELT) break;
    }
    put(19, +hasWater, 0, 0, meltCount);
    usedBytes = start + source * 16;
    for (const [j, o] of s.stones.entries()) {
      const slot = CONTROL_VECTORS + 3 * j;
      put(slot + 2, ...(o.q || [0, 0, 0, 1]));
      put(slot, o.x, o.y, o.z, o.cast ? -o.r : o.r);
      const prev = o.prev || [o.x, o.y, o.z];
      put(
        slot + 1,
        (o.x - prev[0]) * 60,
        (o.y - prev[1]) * 60,
        (o.z - prev[2]) * 60,
        o.binding || (o.wood ? 1 : o.ice ? 2 : o.cast ? 3 : o.crust ? 4 : 0),
      );
      o.prev = [o.x, o.y, o.z];
    }
    stagedStones = s.stones.slice();
    stagedKey = key(s.x, s.z);
    m.action = null;
  }
  function apply(a) {
    // Extend the cumulative microlitre counters across u32 rollovers.
    for (const k of [33, 34, 35, 42, 43]) extended[k] += (a[k] - extended[k]) >>> 0;
    const data = telemetry(a, count, extended);
    Object.assign(api, data);
    // A delayed sample is valid for dryness until a new water source runs.
    if (!data.waterParticles && data.tick >= lastWaterSource) hasWater = false;
    if (!s.volume) return;
    s.volume.cast = data.mould;
    s.cup.count = data.held / 5;
    s.cup.heat = data.heat;
    s.cup.nodes = data.nodes;
    s.landed = data.landed / 5;
    for (const [i, v] of s.vessels.entries()) {
      v.count = a[8 + i] / 5;
      v.water = a[10 + i] * 1e-9;
    }
    for (const [i, o] of sampledStones.entries()) {
      if (o.wood && (a[18] >>> i) & 1) o.soaked = 1;
      const offset = 80 + 7 * i;
      const h = a[offset];
      o.level = h ? (h >>> 16) * 0.0001 - 0.405 : undefined;
      o.contactHeat = h ? (h & 65535) * 0.0001 : undefined;
      if (o !== s.grab && h) impulse(o, a, offset);
      if (o.binding && !((a[50] >>> i) & 1)) {
        const index = s.stones.indexOf(o);
        if (index >= 0) s.stones.splice(index, 1);
        if (s.grab === o) s.grab = null;
      }
    }
    const i = sampleKey;
    if (a[23] > 0) {
      s.bath.T[i] = (a[20] / a[23]) * 0.001;
    }
    s.volume.contact?.(data, a);
  }
  function advance(enc, force = false) {
    if (reset && !pending) command();
    const frames = pending;
    if (!frames) return { bytes: 0, dispatches: 0, readbacks: 0 };
    const bytes = usedBytes;
    device.queue.writeBuffer(uniforms, 0, controls, 0, bytes / 4);
    if (reset) {
      enc.clearBuffer(bins);
      enc.clearBuffer(points);
      enc.clearBuffer(report);
      enc.copyBufferToBuffer(initial, 0, points, 0, seed.byteLength);
      enc.copyBufferToBuffer(base, 0, floor, 0, bed.byteLength);
      reset = false;
    }
    let dispatches = 0;
    for (let f = 0; f < frames; f++) {
      // Only the independent contact hash needs a full clear every step.
      // finish retires occupied projection bins using the active node list.
      enc.clearBuffer(report, headOffset, SLOTS * 4);
      enc.clearBuffer(report, 0, 32 * 4);
      enc.clearBuffer(report, 45 * 4, (77 - 45) * 4);
      enc.clearBuffer(report, 80 * 4, (HEADER - 80) * 4);
      const offset = offsets[f];
      const wet = controls[offset / 4 + 19 * 4] !== 0;
      const slots = count + (wet ? WATER : 0);
      let pass = enc.beginComputePass();
      function run(name, n) {
        pass.setPipeline(pipes[name]);
        if (n === undefined) pass.dispatchWorkgroupsIndirect(args, 0);
        else pass.dispatchWorkgroups(Math.ceil(n / 128));
        dispatches++;
      }
      pass.setBindGroup(0, bg, [offset]);
      run("prepare", wet ? WATER : N);
      run("scatter", slots);
      if (wet) run("exchange", WATER);
      pass.end();
      enc.copyBufferToBuffer(report, 16 * 4, args, 0, 4);
      pass = enc.beginComputePass();
      pass.setBindGroup(0, bg, [offset]);
      run("predict");
      run("divergence");
      for (let j = 1; j < ITERATIONS; j++) run(j % 2 ? "oddPass" : "evenPass");
      run("project");
      run("gather", slots);
      run("finish", N);
      pass.end();
    }
    if (hasWater) enc.copyBufferToBuffer(report, 12 * 4, args, 16, 4);
    pending = 0;
    // The director samples only rendered checkpoints, after all catch-up batches.
    const sample = !reading && (diagnostics ? force : tick - lastSample >= 6);
    const readbackBytes = sample ? 320 + stagedStones.length * 28 : 0;
    if (sample) {
      enc.copyBufferToBuffer(report, 0, summary, 0, readbackBytes);
      lastSample = tick;
    }
    return { bytes, dispatches, readbacks: +sample, readbackBytes, frames };
  }
  function submitted(res) {
    if (!res.readbacks) return;
    const token = serial;
    sampledStones = stagedStones;
    sampleKey = stagedKey;
    reading = summary
      .mapAsync(GPUMapMode.READ, 0, res.readbackBytes)
      .then(() => {
        const a = new Uint32Array(summary.getMappedRange(0, res.readbackBytes)).slice();
        summary.unmap();
        if (token === serial) apply(a);
      })
      .catch((e) => {
        if (token === serial) console.error("Liquid counters", e);
      })
      .finally(() => {
        reading = null;
      });
  }
  function flush() {
    const enc = device.createCommandEncoder();
    const res = advance(enc);
    device.queue.submit([enc.finish()]);
    submitted(res);
    backlog.submissions++;
    for (const k of ["bytes", "dispatches", "frames", "readbacks", "readbackBytes"])
      backlog[k] += res[k] || 0;
  }
  function frameWork(res) {
    const costs = { ...backlog };
    for (const k in costs) {
      costs[k] += res[k] || 0;
      backlog[k] = 0;
    }
    return costs;
  }
  async function finish() {
    await device.queue.onSubmittedWorkDone();
    await reading;
    // The director can advance a long replay without rendering. Sample
    // after the backlog only when it explicitly asks for a checkpoint.
    if (diagnostics && tick !== api.tick && tick) {
      const enc = device.createCommandEncoder();
      const readbackBytes = 320 + stagedStones.length * 28;
      enc.copyBufferToBuffer(report, 0, summary, 0, readbackBytes);
      device.queue.submit([enc.finish()]);
      submitted({ readbacks: 1, readbackBytes });
      await reading;
    }
  }
  return {
    display,
    frameWork,
    floor,
    api,
    get hasWater() {
      return hasWater;
    },
    advance,
    submitted,
    command,
    onReset,
    finish,
    count,
  };
}
