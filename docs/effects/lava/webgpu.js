import { vertex, fragment, post } from "./shaders.js";
import { makeVolume } from "./volume.js";
import { makeSolver } from "./solver.js";
import { N } from "./bath.js";

// Six small box reductions supply the halo without any readback or per-frame textures.
const reduce = `
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var dst:texture_storage_2d<rgba8unorm,write>;
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
  if(any(id.xy>=textureDimensions(dst))){return;}
  let p=vec2i(id.xy*2u);
  let a=textureLoad(src,p,0)+textureLoad(src,p+vec2i(1,0),0);
  let b=textureLoad(src,p+vec2i(0,1),0)+textureLoad(src,p+vec2i(1,1),0);
  textureStore(dst,id.xy,(a+b)*0.25);
}`;
const layout = (arrayStride, stepMode, index, ...formats) => {
  let offset = 0;
  return {
    arrayStride,
    stepMode,
    attributes: formats.map((format, i) => {
      const a = { format, offset, shaderLocation: index + i };
      offset += format === "unorm8x4" ? 4 : format === "float16x4" ? 8 : format === "float32x3" ? 12 : 16;
      return a;
    }),
  };
};
export async function makeGPU(shapes, lost, host, s, diagnostics) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error("No WebGPU adapter");
  const device = await adapter.requestDevice();
  const canvas = document.createElement("canvas");
  try {
    const ctx = canvas.getContext("webgpu"),
      format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: "opaque" });
    device.pushErrorScope("validation");
    const B = GPUBufferUsage,
      U = GPUTextureUsage;
    const buffer = (size, usage, data) => {
      const b = device.createBuffer({ size: Math.ceil(size / 4) * 4, usage: usage | B.COPY_DST });
      if (data) device.queue.writeBuffer(b, 0, data);
      return b;
    };
    const field = buffer(
        Math.max(N, ...Object.values(shapes).map((s) => s.vertices.length / 6)) * 8,
        B.VERTEX | B.STORAGE,
      ),
      params = buffer(192, B.UNIFORM);
    const Half = globalThis.Float16Array ?? Float32Array;
    const stride = Half.BYTES_PER_ELEMENT * 16;
    const table = {};
    for (const [name, s] of Object.entries(shapes)) {
      table[name] = {
        v: buffer(s.vertices.byteLength, B.VERTEX, s.vertices),
        i: buffer(s.indices.byteLength, B.INDEX, s.indices),
        a: buffer(65536, B.VERTEX),
        cache: new Half(16 * 1024),
        data: new Half(16 * 1024),
        count: s.indices.length,
      };
    }
    const module = (code) => device.createShaderModule({ code });
    const vert = module(vertex(true)),
      frag = module(fragment(true)),
      screen = module(post(true));
    const create = (blend) =>
      device.createRenderPipelineAsync({
        layout: "auto",
        vertex: {
          module: vert,
          entryPoint: "vertex",
          buffers: [
            layout(24, "vertex", 0, "float32x3", "float32x3"),
            layout(8, "vertex", 2, "unorm8x4", "unorm8x4"),
            layout(stride, "instance", 4, ...Array(4).fill(stride === 32 ? "float16x4" : "float32x4")),
          ],
        },
        fragment: {
          module: frag,
          entryPoint: "fragment",
          targets: [
            {
              format: "rgba8unorm",
              blend: blend
                ? {
                    color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" },
                    alpha: { srcFactor: "one", dstFactor: "zero" },
                  }
                : undefined,
            },
          ],
        },
        depthStencil: { depthWriteEnabled: !blend, depthCompare: "less", format: "depth24plus" },
      });
    const opaque = await create(false),
      smoke = await create(true);
    const bloom = await device.createComputePipelineAsync({
      layout: "auto",
      compute: { module: module(reduce), entryPoint: "main" },
    });
    const finish = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: screen, entryPoint: "vertex" },
      fragment: { module: screen, entryPoint: "fragment", targets: [{ format }] },
    });
    const group = (pipeline, ...resources) =>
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: resources.map((resource, binding) => ({ binding, resource })),
      });
    const solver = await makeSolver(device, module, group, params, field, s, diagnostics);
    const solidGroup = group(opaque, { buffer: params }),
      gasGroup = group(smoke, { buffer: params });
    const sampler = device.createSampler({
      minFilter: "linear",
      magFilter: "linear",
      mipmapFilter: "linear",
    });
    const air = await makeVolume(device, module, group, params, solver.floor, sampler);
    let color, depth, levels, postGroup, first, depthView;
    function resize(w, h) {
      if (color && w === canvas.width && h === canvas.height) return;
      color?.destroy();
      depth?.destroy();
      solver.display.resize(w, h);
      canvas.width = w;
      canvas.height = h;
      const size = [w, h];
      depth = device.createTexture({
        format: "depth24plus",
        size,
        usage: U.RENDER_ATTACHMENT | U.TEXTURE_BINDING,
      });
      depthView = depth.createView();
      color = device.createTexture({
        format: "rgba8unorm",
        size,
        mipLevelCount: 7,
        usage: U.RENDER_ATTACHMENT | U.TEXTURE_BINDING | U.STORAGE_BINDING,
      });
      const view = (i) => color.createView({ baseMipLevel: i, mipLevelCount: 1 });
      first = view(0);
      levels = Array.from({ length: 6 }, (_, i) => group(bloom, view(i), view(i + 1)));
      postGroup = air.views.map((v) =>
        group(finish, { buffer: params }, color.createView(), sampler, depthView, v),
      );
    }
    let prevTime = Infinity;
    function draw(uniforms, dirty, batches) {
      const enc = device.createCommandEncoder();
      let bytes = uniforms.byteLength;
      // Retain static ironwork and scenery. Only stream the changing span.
      for (const q of batches) {
        const { cache, data, a } = table[q.name];
        const len = q.count * 16;
        data.set(q.data.subarray(0, len));
        let lo = 0,
          hi = len;
        while (lo < hi && data[lo] === cache[lo]) lo++;
        while (hi > lo && data[hi - 1] === cache[hi - 1]) hi--;
        if (lo === hi) continue;
        lo &= ~1;
        hi = (hi + 1) & ~1;
        const part = data.subarray(lo, hi);
        device.queue.writeBuffer(a, lo * Half.BYTES_PER_ELEMENT, part);
        cache.set(part, lo);
        bytes += part.byteLength;
      }
      const res = solver.advance(enc, diagnostics);
      const costs = solver.frameWork(res);
      bytes += costs.bytes;
      if (dirty) {
        uniforms[15] = prevTime > uniforms[16] ? -0.01667 : Math.min(0.11, uniforms[16] - prevTime);
        air.step(enc);
        prevTime = uniforms[16];
      }
      const water = solver.hasWater;
      if (water) solver.display.prepareWater();
      const filter = uniforms[17] >= 0.5;
      solver.display.reconstruct(enc, false, filter);
      let pass = enc.beginRenderPass({
        colorAttachments: [
          {
            view: water ? solver.display.background : first,
            clearValue: [0.16, 0.093, 0.092, 1],
            loadOp: "clear",
            storeOp: "store",
          },
        ],
        depthStencilAttachment: {
          view: water ? solver.display.opaqueDepth : depthView,
          depthClearValue: 1,
          depthLoadOp: "clear",
          depthStoreOp: "store",
        },
      });
      device.queue.writeBuffer(params, 0, uniforms);

      solver.display.draw(pass);
      pass.setPipeline(opaque);
      pass.setBindGroup(0, solidGroup);
      pass.setVertexBuffer(1, field);
      function batch(b) {
        const { a, i, v, count } = table[b.name];

        pass.setVertexBuffer(0, v);
        pass.setVertexBuffer(2, a);
        pass.setIndexBuffer(i, "uint16");
        pass.drawIndexed(count, b.count);
      }
      const translucent = (b) => b.name === "puff" || b.name === "glass";
      for (const b of batches) if (!translucent(b)) batch(b);

      if (water) {
        // Reuse the depth reconstruction attachments. Keep the opaque
        // lava intersection behind the sheet and composite the glass last.
        pass.end();
        solver.display.reconstruct(enc, true, filter);
        pass = enc.beginRenderPass({
          colorAttachments: [{ view: first, loadOp: "clear", clearValue: [0, 0, 0, 1], storeOp: "store" }],
          depthStencilAttachment: {
            view: depthView,
            depthLoadOp: "clear",
            depthClearValue: 1,
            depthStoreOp: "store",
          },
        });
        solver.display.draw(pass, true);
        pass.setVertexBuffer(1, field);
      }
      pass.setPipeline(smoke);
      pass.setBindGroup(0, gasGroup);
      for (const b of batches) if (translucent(b)) batch(b);
      pass.end();
      const cp = enc.beginComputePass();
      cp.setPipeline(bloom);
      levels.forEach((g, i) => {
        cp.setBindGroup(0, g);
        cp.dispatchWorkgroups(
          Math.ceil((canvas.width >> (i + 1)) / 8),
          Math.ceil((canvas.height >> (i + 1)) / 8),
        );
      });
      cp.end();
      const fp = enc.beginRenderPass({
        colorAttachments: [
          {
            view: ctx.getCurrentTexture().createView(),
            loadOp: "clear",
            storeOp: "store",
            clearValue: [0, 0, 0, 1],
          },
        ],
      });
      fp.setPipeline(finish);
      fp.setBindGroup(0, postGroup[air.live]);
      fp.draw(3);
      fp.end();
      device.queue.submit([enc.finish()]);
      solver.submitted(res);
      return {
        bytes,
        submissions: 1 + costs.submissions,
        readbacks: costs.readbacks,
        readbackBytes: costs.readbackBytes,
        drawCalls: water ? 6 : 3,
        dispatches: costs.dispatches + 6 + Number(dirty) + (filter ? (water ? 4 : 2) : 0),
        frames: costs.frames,
        indirectWater: water,
        triangles: 2 + Number(water) + 2 * solver.count,
      };
    }
    const error = await device.popErrorScope();
    if (error) throw Error(error.message);
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;z-index:-3;pointer-events:none;display:none";
    canvas.setAttribute("aria-hidden", "true");
    host.after(canvas);
    device.lost.then((info) => {
      canvas.remove();
      lost(info.message || "WebGPU device lost");
    });
    solver.onReset();
    return { canvas, resize, draw, solver, backend: "webgpu", finish: solver.finish };
  } catch (e) {
    device.destroy();
    throw e;
  }
}
