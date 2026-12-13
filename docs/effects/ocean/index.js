import { lensClearance, oceanCamera, VIEWS } from "./camera.js";
import { cameraControls } from "./controls.js";
import { FULL_VS, linkPrograms, makeTex2D, smoothstep } from "../../src/gl-utils.js";
import { createSpectrum, SIZE } from "./spectrum.js";
import { createGlass, FILM_W, FILM_H, BEAD_W, BEAD_H } from "./glass.js";
import { createBreaker, breakerEvent, FIRST_IMPACT } from "./breaker.js";
import { buoyMesh, noiseTile } from "./geometry.js";
import * as shader from "./shaders.js";

const GRID_X = 480, GRID_Z = 480;
const badges = ["SIN", "3 × SIN", "GERSTNER", "128² IFFT", "FRESNEL", "DET J", "3D + SPRAY", "FFT + 3D + RAIN"];

function gridIndices() {
  const data = new Uint32Array((2 * (GRID_X + 1) + 1) * GRID_Z);
  let index = 0;
  for (let j = 0; j < GRID_Z; j++) {
    for (let i = 0; i <= GRID_X; i++) {
      data[index++] = j * (GRID_X + 1) + i;
      data[index++] = (j + 1) * (GRID_X + 1) + i;
    }
    data[index++] = 0xffffffff; // WebGL2 fixed primitive restart
  }
  return data;
}

export function createOceanEffect(gl, { audio, params }) {
  const programs = linkPrograms(gl, [
    [FULL_VS, shader.SKY_FS], [shader.SEA_VS, shader.SEA_FS],
    [shader.BUOY_VS, shader.BUOY_FS], [shader.SPRAY_VS, shader.SPRAY_FS],
    [shader.RAIN_VS, shader.RAIN_FS], [shader.BUBBLE_VS, shader.BUBBLE_FS],
    [FULL_VS, shader.LENS_FS],
  ]);
  const [sky, sea, buoy, spray, rain, bubbles, lens] = programs.map(program => {
    const loc = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i);
      loc[name] = gl.getUniformLocation(program, name);
    }
    return { program, loc };
  });

  const empty = gl.createVertexArray();
  const grid = gl.createVertexArray();
  const indices = gridIndices();
  gl.bindVertexArray(grid);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const marker = gl.createVertexArray();
  const mesh = buoyMesh();
  gl.bindVertexArray(marker);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, 12 * i);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  const spectrum = createSpectrum();
  const chop = createSpectrum(972, true);
  const textures = [];
  function tile(size, format, type, data, mip) {
    gl.activeTexture(gl.TEXTURE0 + textures.length);
    textures.push(makeTex2D(gl, size, size, format, gl.RGBA, type, gl.LINEAR, data, gl.REPEAT));
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
  }
  tile(256, gl.RGBA8, gl.UNSIGNED_BYTE, noiseTile(256), true);
  for (let i = 0; i < 2; i++) {
    tile(SIZE, gl.RGBA16F, gl.FLOAT, null, false);
    tile(SIZE, gl.RGBA8, gl.UNSIGNED_BYTE, null, true);
  }
  function upload(field, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIZE, SIZE, gl.RGBA, gl.FLOAT, field.displacements);
    gl.activeTexture(gl.TEXTURE0 + unit + 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, field.surface);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  // Keep the last few launch surfaces on the GPU. Each batch of droplets
  // reconstructs its initial position independently of the current waves.
  const breaker = createBreaker();
  gl.activeTexture(gl.TEXTURE8);
  const curlMap = makeTex2D(gl,SIZE,SIZE,gl.RGBA16F,gl.RGBA,gl.FLOAT,gl.LINEAR,null);
  // Each half of a comparison remembers its own contact with water.
  const glass = [createGlass(), createGlass()];
  gl.activeTexture(gl.TEXTURE9);
  const filmMap=makeTex2D(gl,FILM_W,FILM_H,gl.R8,gl.RED,gl.UNSIGNED_BYTE,gl.LINEAR,null);
  gl.activeTexture(gl.TEXTURE10);
  const beadMap=makeTex2D(gl,BEAD_W,BEAD_H,gl.R8,gl.RED,gl.UNSIGNED_BYTE,gl.LINEAR,null);
  let impact = FIRST_IMPACT, outgoing = FIRST_IMPACT, event;
  function updateBreaker(at) {
    const age = rogue < 0 ? -1 : rogue+at-time;
    const leaving = age>=0 && age<1.46;
    event = breakerEvent(at,leaving ? outgoing : impact,!leaving && age>=0);
    const strength = leaving ? 1-smoothstep(.68,1.46,age) : age>=0 ? smoothstep(1.46,2.21,age) : 1;
    breaker.evaluate(event,strength);
  }
  const history = gl.createTexture();
  const launchFrames = new Float32Array(shader.SPRAY_BATCHES*4);
  const births = new Float32Array(shader.SPRAY_BATCHES).fill(-1);
  let oldest = 0, lastBirth = -1;
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, history);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, SIZE, SIZE, births.length * 3 + 1);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  function emitSpray(at) {
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, history);
    if (stage < 6 || at - lastBirth < 1 / 24) return;
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 3 * oldest, SIZE, SIZE, 1, gl.RGBA, gl.FLOAT, spectrum.displacements);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 3 * oldest + 1, SIZE, SIZE, 1, gl.RGBA, gl.FLOAT, chop.displacements);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 3 * oldest + 2, SIZE, SIZE, 1, gl.RGBA, gl.FLOAT, breaker.field);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, oldest, 3 * births.length, SIZE, 1, 1, gl.RGBA, gl.FLOAT, breaker.launch);
    launchFrames.set(breaker.frame,oldest*4);
    births[oldest] = lastBirth = at;
    oldest = (oldest + 1) % births.length;
  }

  let time = 0, rogue = -1, lastFFT = -1, stage = 7;
  let gain = 0, lastCrash = -5;
  const signal = type => audio.playCue({ type });
  function launch() {
    if (stage >= 6 && rogue < 0) {
      gain = spectrum.focusGain(time);
      outgoing = impact;
      impact = time+3.26;
      rogue = 0;
    }
  }

  const controls = cameraControls(params.get("director") === "1");
  const scene = gl.createFramebuffer(), above = gl.createFramebuffer();
  const depth = gl.createRenderbuffer();
  let sceneTex, aboveTex, width = 0, height = 0;
  let camera, anchor, immersed = null;

  function resize(w,h) {
    if (w === width && h === height) return;
    width=w; height=h;
    gl.deleteTexture(sceneTex ?? null);
    gl.deleteTexture(aboveTex ?? null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    function target(fbo, unit) {
      gl.activeTexture(gl.TEXTURE0+unit);
      const tex=makeTex2D(gl,w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw new Error("Cannot allocate ocean view");
      return tex;
    }
    aboveTex=target(above,6);
    sceneTex=target(scene,7);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
  }

  function draw(stage, w, h, cam, left = 0, right = w) {
    camera = oceanCamera(cam, anchor, w/h, left!==0 || right!==w, time, stage,
      spectrum.displacements, chop.displacements, breaker);
    const { pos, view, lensX, lensY } = camera;
    const flashTime = (time + 5.2) % 13;
    const flash = Math.exp(-7 * flashTime);
    function use({ program, loc }, vao) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1i(loc.uStage, stage);
      gl.uniform1f(loc.uTime, time);
      gl.uniform1f(loc.uImpact, camera.impact);
      gl.uniform1f(loc.uFlash, flash);
      gl.uniform3fv(loc.uEye, pos);
      gl.uniform3fv(loc.uCenter, camera.pose.center);
      gl.uniform3fv(loc.uUp, camera.pose.up);
      gl.uniformMatrix3fv(loc.uView, false, view);
      gl.uniform2f(loc.uLens, lensX, lensY);
      gl.uniform2f(loc.uSize,w,h);
      gl.uniform1f(loc.uFollow, camera.follow);
      if (camera.patch) {
        gl.uniform3fv(loc.uPortCenter,camera.patch.center);
        gl.uniform2fv(loc.uPortSlope,camera.patch.slope);
        gl.uniform3fv(loc.uPortBend,camera.patch.bend);
        gl.uniform2fv(loc.uPortShift,camera.patch.shift);
        gl.uniform4fv(loc.uRipple,camera.patch.ripples);
      }
      gl.uniform1i(loc.uNoise, 0);
      gl.uniform1i(loc.uDisplacement, 1);
      gl.uniform1i(loc.uSurface, 2);
      gl.uniform1i(loc.uChop, 3);
      gl.uniform1i(loc.uChopSurface, 4);
      gl.uniform1i(loc.uCurlMap, 8);
      gl.uniform1i(loc.uLaunchFields, 5);
      if(stage>=6) gl.uniform2fv(loc.uFlowOrigin,event.flowOrigin);
      gl.uniform4fv(loc.uCrest, breaker.frame);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    if(pos[1]<5.2) {
      // Above-water tower for the ray bent by the water/air interface.
      gl.bindFramebuffer(gl.FRAMEBUFFER,above);
      gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      use(buoy,marker);
      gl.uniform1i(buoy.loc.uAirPass,1);
      gl.drawArrays(gl.TRIANGLES,0,mesh.length/7);
    }
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D,aboveTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER,scene);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    use(sky, empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
    use(sea, grid);
    gl.uniform2f(sea.loc.uBounds,(left+.5)/w,(right-.5)/w);
    gl.uniform1i(sea.loc.uAbove,6);
    gl.uniform2f(sea.loc.uGrid, GRID_X, GRID_Z);
    gl.drawElements(gl.TRIANGLE_STRIP, indices.length, gl.UNSIGNED_INT, 0);
    use(buoy, marker);
    gl.uniform1i(buoy.loc.uAirPass,0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 7);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    // Keep scene alpha intact. It gates bubbles to wet lens pixels and
    // rain and spindrift to dry pixels, including a half-submerged view.
    if(pos[1]<5.2) {
      gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA,gl.ONE,gl.ZERO,gl.ONE);
      use(bubbles,empty);
      gl.uniform1f(bubbles.loc.uHeight,h);
      gl.drawArrays(gl.POINTS,0,stage>=5 ? 6200 : 4400);
    }
    // Reuse the tower target (including the scene depth). Composite
    // translucent mist over itself without adding up to blown highlights.
    gl.bindFramebuffer(gl.FRAMEBUFFER,above);
    gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    use(spray, empty);
    gl.uniform1f(spray.loc.uHeight, h);
    gl.uniform1fv(spray.loc["uLaunch[0]"], births);
    gl.uniform4fv(spray.loc["uLaunchFrame[0]"], launchFrames);
    gl.drawArrays(gl.POINTS, 0, stage >= 6 ? 1 + births.length * shader.SPRAY_COUNT + shader.FOAM_COUNT : 1);
    if (stage === 7) {
      use(rain, empty);
      gl.drawArrays(gl.LINES, 0, 13500);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D,sceneTex);
    const wet = glass[right===w ? 0 : 1];
    wet.update(time,camera,stage,w/h);
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D,filmMap);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,FILM_W,FILM_H,gl.RED,gl.UNSIGNED_BYTE,wet.film);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D,beadMap);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,BEAD_W,BEAD_H,gl.RED,gl.UNSIGNED_BYTE,wet.relief);
    use(lens,empty);
    gl.uniform1i(lens.loc.uFilm,9);
    gl.uniform1i(lens.loc.uBeads,10);
    gl.uniform1i(lens.loc.uScene,7);
    gl.uniform1i(lens.loc.uSpray,6);
    gl.uniform2f(lens.loc.uBounds,(left+.5)/w,(right-.5)/w);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    // Air immediately in front of the glass is closer than the turbid
    // plume. Composite it after scattering so its highlights stay sharp.
    if(camera.impact>0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      use(bubbles,empty);
      gl.uniform1f(bubbles.loc.uHeight,h);
      gl.drawArrays(gl.POINTS,6200,2700);
      gl.disable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    }
  }

  return {
    id: "ocean", maxPixels: 1600000,
    defaultCamera: {
      yaw: 0, ...VIEWS.above, fovDeg: 52,
      minPitch: -Number.MAX_VALUE, maxPitch: Number.MAX_VALUE, minDist: 5, maxDist: 47,
    },
    resize,
    setVisible: controls.setVisible,
    setLanguage: controls.setLanguage,
    onKeyDown: controls.onKeyDown,
    getUrlParams: controls.getUrlParams,
    applyUrlParams: controls.applyUrlParams,
    getTechBadge: i => badges[i],
    getDebugState: () => ({ time, stage, rogue, lastFFT, event, camera, beads:glass[0].count(), freeLook: !!anchor }),
    enterStep(i) {
      if (stage !== i && (stage>=6 || i>=6)) lastFFT = -1;
      stage = i;
      if (stage < 6 && rogue >= 0) {
        rogue = lastFFT = -1;
        spectrum.clearFoam();
        births.fill(-1);
        lastBirth = -1;
      }
    },
    onReset(cam) {
      controls.reset(cam);
      glass.forEach(g=>g.reset());
      immersed = null;
      time = 0;
      rogue = lastFFT = -1;
      lastCrash = -5;
      impact = outgoing = FIRST_IMPACT;
      births.fill(-1);
      oldest = 0;
      lastBirth = -1;
      spectrum.clearFoam();
      chop.clearFoam();
    },
    triggerAction: launch,
    onCanvasClick: launch,
    update(dt, paused) {
      if (paused) return;
      const before = time;
      time += dt;
      if (rogue >= 0) {
        rogue += dt;
        if (rogue > 7) rogue = -1;
      }
      if (stage === 7 && (time + 4.4) % 13 < (before + 4.4) % 13) signal("thunderRoll");
    },
    render(w, h, step, split, cam) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      resize(w,h);
      anchor = controls.update(cam,camera?.tilt);
      gl.viewport(0, 0, w, h);
      textures.forEach((tex, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      });
      if (step.stage >= 3 && lastFFT !== time) {
        // Start on a live breaker, with real launch positions and trails
        // from the last half second already present in the first frame.
        const prime = lastFFT < 0 && step.stage >= 6;
        if (prime) for (let k=7; k>0; k--) {
          const at=time-k*.074;
          spectrum.evaluate(at,.074);
          chop.evaluate(at,.074);
          updateBreaker(at);
          emitSpray(at);
        }
        const dt = prime ? .074 : lastFFT < 0 ? 0 : time - lastFFT;
        if (stage>=6) {
          updateBreaker(time);
          // Keep the live edge after the history rows. The surface and
          // foam must agree even between two particle launches.
          gl.activeTexture(gl.TEXTURE5);
          gl.bindTexture(gl.TEXTURE_2D_ARRAY,history);
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,births.length,3*births.length,SIZE,1,1,gl.RGBA,gl.FLOAT,breaker.launch);
          gl.activeTexture(gl.TEXTURE8);
          gl.bindTexture(gl.TEXTURE_2D,curlMap);
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,SIZE,SIZE,gl.RGBA,gl.FLOAT,breaker.field);
        }
        const activity = spectrum.evaluate(time, dt, rogue, gain);
        chop.evaluate(time, dt);
        const plunging = stage >= 6 && event.age>-.46 && event.age<.12;
        if (stage >= 6 && time > .1 && time-lastCrash>1.82 &&
            (plunging || (activity>36 && event.age>.64 && event.age<2.1))) {
          signal("oceanBreak");
          lastCrash = time;
        }
        lastFFT = time;
        upload(spectrum, 1);
        upload(chop, 3);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D,curlMap);
      emitSpray(time);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.SCISSOR_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      gl.clearDepth(1);
      if (split.enabled) {
        const edge = Math.round(w * split.pos);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, edge, h);
        draw(step.compareLeft, w, h, cam, 0, edge);
        gl.scissor(edge, 0, w - edge, h);
        draw(step.compareRight, w, h, cam, edge, w);
        gl.disable(gl.SCISSOR_TEST);
      } else draw(step.stage, w, h, cam);
      const level = lensClearance(camera);
      audio.setOceanImmersion(Math.round(32*(1-smoothstep(-.10,.06,level)))/32);
      if (level < -.08 && immersed === false) signal("oceanDive");
      if (immersed === null || Math.abs(level) > .08) immersed = level < -.08;
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
