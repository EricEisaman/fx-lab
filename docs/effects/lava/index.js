import { N, STEP, wx, wz } from "./bath.js";
import { createModel } from "./model.js";
import { geometry, instances, add, cross } from "./geometry.js";
import { makeGPU } from "./webgpu.js";
import { makeGL } from "./webgl.js";
import { panel } from "./panel.js";
import { createFoley } from "./audio.js";

function camera(cam, w, h) {
  const aspect = w / h,
    scale = cam.macro ? Math.max(0.94, cam.dist * 0.38) : cam.dist;
  const co = Math.cos(cam.yaw),
    si = Math.sin(cam.yaw);
  const a = Math.cos(cam.pitch),
    b = Math.sin(cam.pitch);
  const fwd = [-si * a, -b, -co * a],
    right = [co, 0, -si];
  const up = cross(right, fwd);
  const th = Math.tan((cam.fovDeg * Math.PI) / 360) * Math.max(1, 1.02 / aspect);
  return { eye: add(cam.focus ?? [0, cam.lookY, 0.07], fwd, -scale), right, up, fwd, th, aspect };
}
function point(x, y, w, h, cam, s) {
  const assess = s.tool === "water" || s.tool === "ladle" || (s.tool === "tongs" && !s.grab);
  const height = (x, z) => (assess ? s.water.solidAt(x, z, true).level : s.bath.height(x, z));
  const v = camera(cam, w, h),
    dir = add(add(v.fwd, v.right, x * v.th * v.aspect), v.up, y * v.th);
  if (dir[1] >= -0.01) return null;
  // First intersection with the displaced bath or dry ledge, refined
  // locally. Do not select liquid through the front bank.
  const at = (t) => add(v.eye, dir, t);
  const t0 = Math.max(0, (0.72 - v.eye[1]) / dir[1]);
  const end = (v.eye[1] + 0.23) / -dir[1];
  for (let t = t0; t <= end; t += 0.026) {
    const p = at(t);
    if (Math.abs(p[0]) > 2.31 || Math.abs(p[2]) > 1.92) continue;
    if (p[1] > height(p[0], p[2])) continue;
    let lo = t - 0.026,
      hi = t;
    for (let i = 0; i < 5; i++) {
      const m = (lo + hi) * 0.5,
        q = at(m);
      if (q[1] > height(q[0], q[2])) lo = m;
      else hi = m;
    }
    const hit = at(hi);
    if (assess) {
      const o = s.water.solidAt(hit[0], hit[2], true).best;
      // An elevated opening projects onto ground behind the glass. Aim at
      // its interior when the ray reaches the mouth or the near wall.
      if (o && "count" in o && s.tool !== "tongs")
        return [o.x + 0.48 * (hit[0] - o.x), o.z + 0.48 * (hit[2] - o.z)];
    }
    return [hit[0], hit[2]];
  }
  return null;
}
export async function createLavaEffect(gl, opts) {
  const requested = opts.params.get("renderer"),
    shapes = geometry(),
    batch = instances(shapes);
  const audio = createFoley(opts.audio),
    s = createModel(audio.play);
  const frame = new Float32Array(48);
  let dirty = true;
  let backend,
    reason = "",
    visible = false,
    stage = 7,
    acc = 0,
    width = 0,
    height = 0,
    work = {},
    paused = false;
  const fallback = (msg) => {
    reason = msg;
    dirty = true;
    if (s.volume) {
      s.volume = null;
      s.reset();
    }
    backend = makeGL(gl || opts.getWebGL(), shapes, s.bath);
    if (visible) {
      backend.resize(width, height);
      opts.onRendererChange?.();
    }
  };
  if (requested === "webgl2") fallback("");
  else {
    try {
      backend = await makeGPU(shapes, fallback, opts.canvas, s, opts.params.get("director") === "1");
    } catch (e) {
      fallback(e.message);
    }
  }
  const ui = panel(s);
  function toggle() {
    s.thermal = !s.thermal;
    document.getElementById("actionBtn").setAttribute("aria-pressed", String(s.thermal));
  }
  function hover(ev) {
    if (
      !visible ||
      paused ||
      s.held ||
      s.latch > 0 ||
      ev.pointerType !== "mouse" ||
      s.tool === "orbit" ||
      ev.buttons ||
      !lastCamera
    )
      return;
    const v = point(
      (ev.clientX / window.innerWidth) * 2 - 1,
      1 - (ev.clientY / window.innerHeight) * 2,
      width,
      height,
      lastCamera,
      s,
    );
    if (v) s.aim(...v);
  }
  const focus = (cam) => (s.macro ? { ...cam, macro: true, focus: s.focus } : cam);
  let lastCamera = null;
  const cancel = () => s.release(true);
  const info = () => ({ backend: backend.backend, fallbackReason: reason });
  const api = {
    getRendererInfo: info,
    getPerfStats() {
      const { indirectWater, ...stats } = work;
      if (indirectWater) {
        // The two water draws each submit two triangles per surviving drop.
        // Live telemetry can lag. The director awaits the sample at checkpoints.
        stats.waterSampleTick = s.volume?.stats.tick;
        stats.triangles += 4 * (s.volume?.stats.waterParticles ?? 0);
      }
      return stats;
    },
    selectTool: (name) => s.select(name),
    setOption: (key, value) => ui.option(key, value),
    getState: () => ({
      fluid: s.volume?.stats || null,
      time: s.time,
      tool: s.tool,
      load: s.cup.count,
      temperature: s.cup.heat,
      landed: s.landed,
      balance: s.balance(),
      water: {
        ...(s.volume?.stats.water || s.water.stats()),
        rate: s.rate,
        jug: s.water.jug.remaining,
        dispensed: s.water.jug.dosed,
        refilled: s.water.jug.added,
        head: s.water.jug.head,
        dose: s.water.jug.dose,
        flow: s.water.jug.flow,
      },
      mould: s.bath.cast(),
      casts: s.casts,
      stones: s.stones.length,
      bodies: s.stones.map(({ x, y, z, q, immersion }) => ({ x, y, z, q: q?.slice(), immersion })),
      grabbed: !!s.grab,
      steam: s.smoke.filter((p) => p.steam).length,
      thermal: s.thermal,
      slow: s.slow,
      cut: s.cut,
      hands: s.hands,
      macro: s.macro,
      tilt: s.tilt,
      handling: s.handling,
      direction: s.direction,
      continuous: s.continuous,
      feed: s.feed,
      sluice: s.sluice,
      grip: s.grip,
      vessels: s.vessels.map((o) => ({ ...o })),
      stamp: !!s.stamp,
      fractures: s.fractures,
      gridNodes: s.cup.nodes,
      voices: audio.count,
      samples: audio.loaded,
      played: audio.played,
      x: s.x,
      z: s.z,
    }),
  };
  return {
    id: "lava",
    disableDblClickReset: true,
    get backend() {
      return backend.backend;
    },
    get usesExternalCanvas() {
      return backend.backend === "webgpu";
    },
    keepCanvasInput: true,
    getRendererInfo: info,
    getUrlParams: () => (requested === backend.backend ? { renderer: requested } : {}),
    defaultCamera: {
      yaw: 0,
      pitch: 0.838,
      dist: 3.37,
      lookY: 0.112,
      fovDeg: 48,
      minDist: 1.55,
      maxDist: 4.85,
      minPitch: 0.48,
      maxPitch: 1.48,
      autoOrbitSpeed: 0,
    },
    maxPixels: 1250000,
    getTechBadge: () =>
      (s.volume ? "WebGPU · FLIP" : backend.backend.toUpperCase()) +
      " · " +
      ["XYZ", "WAVES", "FLOW", "HEAT", "CRUST", "HDR", "AIR", "3D"][stage],
    setLanguage: ui.language,
    setVisible(v) {
      visible = v;
      ui.show(v);
      if (backend.backend === "webgpu") backend.canvas.style.display = v ? "block" : "none";
      if (v) {
        window.FXLAB.lava = api;
        opts.canvas.addEventListener("pointermove", hover);
        window.addEventListener("blur", cancel);
      } else {
        opts.canvas.removeEventListener("pointermove", hover);
        window.removeEventListener("blur", cancel);
        cancel();
        audio.set(null);
        delete window.FXLAB.lava;
      }
    },
    enterStep(i) {
      stage = i;
    },
    onReset() {
      s.reset();
      backend.solver?.onReset();
      ui.close();
      dirty = true;
      acc = 0;
      ui.update();
    },
    onKeyDown(e) {
      if (e.key.toLowerCase() !== "t" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return false;
      toggle();
      return true;
    },
    triggerAction(id) {
      if (id === "thermal") toggle();
    },
    isActionActive: () => s.thermal,
    onPointerDown(x, y, w, h, st, cam) {
      cam = focus(cam);
      if (s.tool === "orbit" || paused) return false;
      const v = point(x, y, w, h, cam, s);
      if (!v) return false;
      ui.close();
      s.press(...v);
      dirty = true;
      return true;
    },
    onPointerMove(x, y, w, h, st, cam) {
      cam = focus(cam);
      const v = point(x, y, w, h, cam, s);
      if (v && s.held) s.aim(...v);
    },
    onPointerUp(id, cancelled = false) {
      s.release(cancelled);
    },
    resize(w, h) {
      width = w;
      height = h;
      backend.resize(w, h);
    },
    update(dt, halt) {
      if (halt && !paused) {
        cancel();
        audio.set(null);
      }
      paused = halt;
      if (halt) return;
      acc += Math.min(0.1, dt) * (s.slow ? 0.25 : 1);
      while (acc >= STEP - 1e-10) {
        s.step();
        backend.solver?.command();
        dirty = true;
        acc -= STEP;
      }
      ui.update();
    },
    render(w, h, st, split, cam) {
      cam = focus(cam);
      lastCamera = cam;
      const view = camera(cam, w, h),
        { eye, right, up, fwd, th, aspect } = view;
      s.rx = right[0];
      s.rz = right[2];
      if (!paused) audio.set(view, s);
      frame.set([
        ...eye,
        1.07 - 0.11 * s.cup.heat - 0.08 * s.bath.cast().heat,
        ...right,
        1 / (aspect * th),
        ...up,
        1 / th,
        ...fwd,
        0,
        s.time,
        stage,
        split.enabled ? split.pos : -1,
        +s.thermal,
        w,
        h,
        +s.cut,
        s.bath.cast().peak,
      ]);
      const c = s.cup;
      frame.set([c.x, c.y, c.z, s.tool === "ladle" ? Math.max(0.001, c.heat * 0.063) : 0], 24);
      if (dirty && !s.volume) {
        // Three independent, energy-weighted pools keep the casting and
        // glowing traces on opposite banks from stealing each other's light.
        const zones = [28, 40, 44];
        for (const k of zones) frame.fill(0, k, k + 4);
        for (let i = 0; i < N; i++) {
          const b = s.bath;
          if (b.wet[i] || b.T[i] < 0.24) continue;
          const weight = b.T[i] ** 4 * Math.min(1, (b.melt[i] + b.ice[i]) * 80);
          if (!weight) continue;
          const x = wx(i),
            z = wz(i),
            k = Math.abs(x - 1.06) < 0.24 && Math.abs(z) < 0.45 ? 28 : z > 0 ? 40 : 44;
          frame[k] += x * weight;
          frame[k + 1] += (b.surface(i) + 0.08) * weight;
          frame[k + 2] += z * weight;
          frame[k + 3] += weight;
        }
        for (const k of zones) {
          const power = frame[k + 3];
          if (!power) continue;
          for (let j = 0; j < 3; j++) frame[k + j] /= power;
          frame[k + 3] = (0.061 * power) / (power + 7);
        }
      }
      const flow = s.particles.find((p) => !p.held && p.kind === "lava");
      frame.set(flow ? [flow.x, flow.y, flow.z, flow.heat * 0.026] : [0, 0, 0, 0], 32);
      frame.set([s.x, s.y, s.z, s.tool === "orbit" ? 0 : s.wind > 0.2 ? -s.wind : 1], 36);
      if (s.volume) {
        const { lights, mould } = s.volume.stats;
        frame.set(
          mould?.volume ? [1.06, 0.12 + mould.volume / 0.272, 0.02, 0.061 * mould.heat ** 4] : [0, 0, 0, 0],
          28,
        );
        [32, 40, 44].forEach((index, i) => frame.set(lights?.[i] || [0, 0, 0, 0], index));
      }
      const groups = batch(s, view, stage);
      const uploaded = backend.draw(frame, dirty, groups);
      work = {
        drawCalls: groups.length + (uploaded?.drawCalls || 1),
        submissions: uploaded?.submissions || 0,
        readbacks: uploaded?.readbacks || 0,
        readbackBytes: uploaded?.readbackBytes || 0,
        simulationSteps: uploaded?.frames || 0,
        computeDispatches: uploaded?.dispatches || 0,
        bufferUploadBytes: uploaded.bytes,
        indirectWater: uploaded?.indirectWater,
        triangles:
          (uploaded?.triangles ?? 1) +
          groups.reduce((v, g) => v + (shapes[g.name].indices.length / 3) * g.count, 0),
      };
      dirty = false;
    },
    finishFrame: () => backend.finish?.(),
  };
}
