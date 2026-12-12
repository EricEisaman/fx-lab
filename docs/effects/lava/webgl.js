import { vertex, fragment, post, screenVS } from "./shaders.js";
import { N } from "./bath.js";

export function makeGL(gl, shapes) {
  const array = gl.ARRAY_BUFFER;
  const buf = (target, data, usage = gl.STATIC_DRAW) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    return b;
  };
  function program(vs, fs) {
    const p = gl.createProgram();
    function add(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    add(gl.VERTEX_SHADER, vs);
    add(gl.FRAGMENT_SHADER, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, "Frame"), 0);
    return p;
  }
  const main = program(vertex(false), fragment(false)),
    screen = program(screenVS, post(false));
  const table = {},
    field = buf(array, N * 8, gl.DYNAMIC_DRAW),
    params = buf(gl.UNIFORM_BUFFER, 192, gl.DYNAMIC_DRAW);
  function attr(i, n, stride, offset, unit = false) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, unit ? gl.UNSIGNED_BYTE : gl.FLOAT, unit, stride, offset);
    if (i >= 4) gl.vertexAttribDivisor(i, 1);
  }
  for (const [name, s] of Object.entries(shapes)) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buf(array, s.vertices);
    attr(0, 3, 24, 0);
    attr(1, 3, 24, 12);
    if (name === "grid") {
      gl.bindBuffer(array, field);
      attr(2, 4, 8, 0, true);
      attr(3, 4, 8, 4, true);
    }
    buf(gl.ELEMENT_ARRAY_BUFFER, s.indices);
    const a = buf(array, 65536, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) attr(i + 4, 4, 64, i * 16);
    table[name] = { vao, a, count: s.indices.length };
  }
  gl.bindVertexArray(null);
  const target = gl.createFramebuffer();
  let depth;
  let color, width, height;
  function resize(w, h) {
    if (w === width && h === height) return;
    width = w;
    height = h;
    if (color) gl.deleteTexture(color);
    color = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, color);
    gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 6);
    for (const dir of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, dir, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (depth) gl.deleteTexture(depth);
    depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error("Lava framebuffer");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function draw(uniforms, packed, batches) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clearColor(0.16, 0.093, 0.092, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, params);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, uniforms);
    if (packed) {
      gl.bindBuffer(array, field);
      gl.bufferSubData(array, 0, packed);
    }
    gl.useProgram(main);
    for (const b of batches) {
      const { vao, a, count } = table[b.name];
      if (b.name === "puff" || b.name === "glass") {
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.bindVertexArray(vao);
      gl.bindBuffer(array, a);
      gl.bufferSubData(array, 0, b.data, 0, b.count * 16);
      gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, b.count);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindSampler(0, null);
    gl.bindTexture(gl.TEXTURE_2D, color);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(screen);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindSampler(1, null);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.uniform1i(gl.getUniformLocation(screen, "depthTex"), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, null);
  }
  return { backend: "webgl2", canvas: gl.canvas, draw, resize };
}
