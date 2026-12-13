import test from "node:test";
import assert from "node:assert/strict";
import { createSpectrum, inversePlan, SIZE } from "../docs/effects/ocean/spectrum.js";
import { createBreaker, breakerEvent, EXTENT, FIRST_IMPACT, PERIOD } from "../docs/effects/ocean/breaker.js";
import { createGlass } from "../docs/effects/ocean/glass.js";
import { oceanLesson } from "../docs/effects/ocean/lesson.js";
import { lensClearance, lensParcel, NEAR, oceanCamera, orbitAxes, VIEWS } from "../docs/effects/ocean/camera.js";

test("the 2D inverse FFT matches a direct complex sum on both axes", () => {
  const n = 8;
  const a = Float64Array.from({ length: n * n }, (_, i) => Math.sin(i * 0.65));
  const b = Float64Array.from(a, (_, i) => Math.cos(i * 0.38));
  const re = a.slice(), im = b.slice();
  inversePlan(n)(re, im);
  for (let i = 0; i < n * n; i++) {
    let x = 0, y = 0;
    for (let j = 0; j < n * n; j++) {
      const phase = 2 * Math.PI / n * ((i % n) * (j % n) + Math.floor(i / n) * Math.floor(j / n));
      x += a[j] * Math.cos(phase) - b[j] * Math.sin(phase);
      y += a[j] * Math.sin(phase) + b[j] * Math.cos(phase);
    }
    assert.ok(Math.abs(x - re[i]) < 1e-10);
    assert.ok(Math.abs(y - im[i]) < 1e-10);
  }
});

test("displacement is centred and choppy peaks compress the horizontal grid", () => {
  const model = createSpectrum();
  model.evaluate(2, 0);
  const a = model.displacements;
  const sum = [0, 0, 0];
  let h2 = 0, breaking = 0, crestHeight = 0;
  for (let i = 0; i < a.length; i += 4) {
    for (let k = 0; k < 3; k++) sum[k] += a[i + k];
    h2 += a[i + 1] ** 2;
    assert.ok(a[i + 3] >= 0 && a[i + 3] <= 1);
    if (a[i + 3] > 0.1) {
      breaking++;
      crestHeight += a[i + 1];
    }
  }
  assert.ok(sum.every(v => Math.abs(v / SIZE ** 2) < 1e-6));
  assert.ok(h2 / SIZE ** 2 > 0.4 && h2 / SIZE ** 2 < 2);
  assert.ok(breaking > 0 && breaking < SIZE ** 2 / 4);
  assert.ok(crestHeight / breaking > 0.5);
});

test("foam follows parcels, decays after breaking and clears on reset", () => {
  const model = createSpectrum();
  model.evaluate(0, 0);
  const initial = model.surface.slice();
  const vertices = model.displacements.slice();
  model.evaluate(0.5, 0.5);
  assert.notDeepEqual(model.displacements, vertices);
  let residual = 0;
  for (let i = 2; i < initial.length; i += 4) {
    const expected = Math.max(model.surface[i + 1], initial[i] * Math.exp(-0.5 / 1.45));
    assert.ok(Math.abs(model.surface[i] - expected) <= 1);
    if (!model.surface[i + 1] && model.surface[i] > 32) residual++;
  }
  assert.ok(residual > 0);
  model.clearFoam();
  model.evaluate(0, 0);
  assert.deepEqual(model.surface, initial);
  assert.deepEqual(model.displacements, vertices);
});

test("each chapter has a distinct reference, with a flat baseline and a sine-to-storm finale", () => {
  const { steps } = oceanLesson;
  assert.equal(steps.length, 8);
  assert.deepEqual(steps.map(s => s.compareLeft), [-1, 0, 1, 2, 3, 4, 5, 0]);
  for (const [i, step] of steps.entries()) {
    assert.equal(step.compareRight, i);
    assert.equal(step.stage, i);
    assert.equal(Boolean(step.action), i >= 6);
    for (const field of ["en", "pl", "noteEn", "notePl", "leftTagEn", "leftTagPl", "rightTagEn", "rightTagPl"]) {
      assert.ok(step[field]);
    }
  }
});

test("the two spectra have crosswind energy and evolve at different rates", () => {
  function measure(model) {
    model.evaluate(0, 0);
    const start = model.displacements.slice();
    model.evaluate(.3, .3);
    const a = model.displacements;
    let along = 0, across = 0, variance = 0, change = 0;
    for (let i = 0; i < a.length; i += 4) {
      along += (.6 * a[i] + .8 * a[i + 2]) ** 2;
      across += (-.8 * a[i] + .6 * a[i + 2]) ** 2;
      variance += a[i + 1] ** 2;
      change += (a[i + 1] - start[i + 1]) ** 2;
    }
    assert.ok(across > .3 * along && along > .3 * across);
    return change / variance;
  }
  const swell = measure(createSpectrum());
  const chop = measure(createSpectrum(972, true));
  assert.ok(chop > 2 * swell);
});

test("the interactive wave focuses locally at the buoy, then disperses", () => {
  const sea = createSpectrum();
  const baseline = createSpectrum();
  const start = 1.3;
  const gain = sea.focusGain(start);
  for (const age of [0, 1, 3, 5, 7]) {
    const time = start + age;
    baseline.evaluate(time, 0);
    sea.evaluate(time, 0, age, gain);
    if (age === 0 || age === 7) {
      assert.deepEqual(sea.displacements, baseline.displacements);
      continue;
    }
    const extra = i => sea.displacements[4 * i + 1] - baseline.displacements[4 * i + 1];
    if (age === 3) {
      assert.ok(Math.abs(extra(0) - gain) < 1e-5);
      assert.ok(sea.displacements[1] > 2);
      // A wall travelling downwind would also hit points 15 m to either side.
      for (const sign of [-1, 1]) {
        const col = (SIZE + sign * 16) % SIZE;
        const row = (SIZE - sign * 12) % SIZE;
        assert.ok(Math.abs(extra(row * SIZE + col)) < .4 * gain);
      }
    } else {
      assert.ok(extra(0) < .5 * gain);
    }
  }
});

test("360° orbit stays orthonormal through both poles and returns after a full turn", () => {
  const dot = (a,b) => a.reduce((sum,v,i) => sum+v*b[i],0);
  for (const yaw of [0,.9,-2.4]) {
    const start = orbitAxes(yaw,0);
    let last = start;
    for (let i=0; i<=128; i++) {
      const axes = orbitAxes(yaw, i*Math.PI/64);
      for (const [k,v] of Object.entries(axes)) {
        assert.ok(Math.abs(dot(v,v)-1)<1e-12);
        assert.ok(dot(last[k],v)>.998);
        if (i===128) assert.ok(dot(start[k],v)>1-1e-12);
      }
      assert.ok(Math.abs(dot(axes.fwd,axes.right))<1e-12);
      assert.ok(Math.abs(dot(axes.up,axes.right))<1e-12);
      assert.ok(Math.abs(dot(axes.up,axes.fwd))<1e-12);
      last = axes;
    }
  }
});

test("the floating lens intersects its moving parcel in every chapter and split reference", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true);
  const cam = { ...VIEWS.surface, fovDeg: 52, yaw: .7 };
  for (const time of [0,1.3,3.8]) {
    sea.evaluate(time,0);
    chop.evaluate(time,0);
    for (let stage=-1; stage<=7; stage++) {
      const camera = oceanCamera(cam,null,2,true,time,stage,sea.displacements,chop.displacements);
      assert.equal(camera.follow,1);
      const { fwd, right } = orbitAxes(cam.yaw,cam.pitch);
      const offset = cam.dist*.25; // Wide split view uses the maximum lateral offset.
      const q = k => (NEAR-cam.dist)*fwd[k]-offset*right[k];
      const parcel = lensParcel(q(0),q(2),time,stage,sea.displacements,chop.displacements);
      const expected = [q(0)+parcel[0], parcel[1]+NEAR*.10*Math.sin(time*1.94), q(2)+parcel[2]];
      const near = camera.pos.map((v,k) => v+NEAR*camera.view[6+k]);
      assert.ok(near.every((v,k) => Math.abs(v-expected[k])<1e-9));
      assert.ok(Math.abs(Math.hypot(...camera.pose.up)-1)<1e-12);
    }
  }
});

test("dive points up at the buoy, free look and optical zoom leave the eye in place", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true);
  sea.evaluate(.3,0);
  chop.evaluate(.3,0);
  for (const preset of Object.values(VIEWS)) {
    const cam = { ...preset, yaw: .87, fovDeg: 52 };
    const view = (cam,anchor=null) => oceanCamera(cam,anchor,.5,false,.3,7,sea.displacements,chop.displacements);
    const start = view(cam);
    if (preset === VIEWS.under) {
      assert.ok(start.pos[1] < start.pose.center[1]-3);
      assert.ok(start.view[7] > .6);
    }
    const anchor = { ...cam, tilt: start.tilt };
    const turned = view({ ...cam, yaw: 2, pitch: 1.6, dist: 5 },anchor);
    assert.ok(turned.pos.every((v,i) => Math.abs(v-start.pos[i])<1e-10));
    assert.notDeepEqual(turned.view,start.view);
    assert.ok(turned.lensY<start.lensY);
  }
});

test("the surface view keeps one waterline through a folding storm crest", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true);
  const gain = sea.focusGain(89/30);
  const cam = { ...VIEWS.surface, fovDeg: 52, yaw: 0 };
  // Reproduce the two folds that used to put a second wet edge across
  // the sky or intersect the line on the lens at 4.97 s and 8 s.
  for (const frame of [0,24,90,144,149,238,239,240]) {
    const time = frame/30;
    sea.evaluate(time,0,frame<90 ? -1 : (frame-89)/30,gain);
    chop.evaluate(time,0);
    const camera = oceanCamera(cam,null,16/9,false,time,7,sea.displacements,chop.displacements);
    assert.ok(Math.abs(lensClearance(camera)-NEAR*.1*Math.sin(time*1.94))<1e-10);
    for (let col=-16; col<=16; col++) {
      let last = -Infinity;
      for (let row=-16; row<=16; row++) {
        const level = lensClearance(camera,col/16,row/16);
        assert.ok(level > last);
        last = level;
      }
    }
    for (const [height,sign] of [[-.12,-1], [.12,1]]) {
      const lifted = { ...cam, lookY: cam.lookY+height };
      const view = oceanCamera(lifted,null,16/9,false,time,7,sea.displacements,chop.displacements);
      assert.ok(lensClearance(view)*sign>0);
    }
  }
});

test("steep slopes near the lens cannot extend into a deep dive", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true);
  sea.evaluate(0,0);
  chop.evaluate(0,0);
  for (const yaw of [1,1.25,1.5]) {
    for (const depth of [1,2.4,2.8,3.3,3.7,3.79,4]) {
      const cam = { ...VIEWS.surface, fovDeg: 52, yaw, lookY: VIEWS.surface.lookY-depth };
      const view = oceanCamera(cam,null,16/9,false,0,7,sea.displacements,chop.displacements);
      for (const x of [-1,0,1]) for (const y of [-1,0,1]) assert.ok(lensClearance(view,x,y)<0);
    }
  }
});

test("the lip overtakes the face, falls into the trough and collapses into foam", () => {
  const breaker = createBreaker();
  const section = age => {
    const event = breakerEvent(FIRST_IMPACT + age, FIRST_IMPACT, false);
    breaker.evaluate(event);
    const { x, z, dx, dz } = event;
    assert.equal(breaker.sample(x + 12*dz, z - 12*dx)[2], 0);
    return [2.1, 4.25, 6.7].map(s => {
      const [shift, height, blend, foam] = breaker.sample(x + s*dx, z + s*dz);
      assert.ok(blend > .98);
      return { forward: s + shift, height, foam };
    });
  };
  const [lip, face, trough] = section(-.7);
  assert.ok(lip.forward > face.forward + 2 && face.forward < trough.forward);
  assert.ok(lip.height > face.height && face.height > trough.height);
  const [falling, , floor] = section(0);
  assert.ok(falling.height < lip.height - 3);
  assert.ok(Math.hypot(falling.forward-floor.forward, falling.height-floor.height) < .5);
  const [surge, wall, wake] = section(.7);
  assert.ok(surge.forward < wall.forward && wall.forward < wake.forward);
  assert.ok(wall.foam > .6 && wake.foam > .4);
});

test("a surface camera stays submerged under the lip until the surge clears", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true), breaker = createBreaker();
  const cam = { ...VIEWS.surface, fovDeg: 52, yaw: 0 };
  const start = 3.1, gain = sea.focusGain(start);
  for (const t of [5.8, 6.36, 6.6, 6.8, 7.5]) {
    const event = breakerEvent(t,start+3.26,true);
    breaker.evaluate(event);
    sea.evaluate(t,0,t-start,gain);
    chop.evaluate(t,0);
    const view = oceanCamera(cam,null,16/9,false,t,7,sea.displacements,chop.displacements,breaker);
    if (t<6 || t>7) {
      assert.equal(view.impact,0);
      assert.ok(Math.abs(lensClearance(view))<.015);
    } else {
      for (const x of [-1,0,1]) for (const y of [-1,0,1]) assert.ok(lensClearance(view,x,y)<0);
    }
    const dry = oceanCamera({ ...VIEWS.above, fovDeg: 52, yaw: 0 },null,16/9,false,t,7,
      sea.displacements,chop.displacements,breaker);
    assert.equal(dry.impact,0);
  }
});

test("glass remembers only the wet half, sheds drops on emergence and dries", () => {
  const glass = createGlass(), aspect = 16/9;
  const cam = { ...VIEWS.surface, fovDeg: 52, yaw: 0 };
  const flat = oceanCamera(cam,null,aspect,false,0,-1);
  const above = { ...flat, patch: null, pos: [0,4,0] };
  glass.update(0,flat,6,aspect);
  const half = glass.film.length/2;
  assert.ok(glass.film.subarray(0,half).every(v=>v===255));
  assert.ok(glass.film.subarray(half).every(v=>v===0));
  glass.update(.03,above,6,aspect);
  assert.ok(glass.count()>0 && glass.relief.some(v=>v>0));
  assert.ok(glass.film[0]>0 && glass.film[0]<255);
  assert.ok(glass.film.subarray(half).every(v=>v===0));
  const drops = glass.relief.slice();
  glass.update(.03,above,6,aspect);
  assert.deepEqual(glass.relief,drops);
  glass.update(.4,above,6,aspect);
  assert.notDeepEqual(glass.relief,drops);
  glass.update(5,above,6,aspect);
  assert.equal(glass.count(),0);
  assert.ok(glass.film.every(v=>v===0) && glass.relief.every(v=>v===0));
  glass.update(0,flat,6,aspect);
  glass.update(.03,above,6,aspect);
  assert.deepEqual(glass.relief,drops);
});

test("foam and ripple coordinates travel over the lip on both headings", () => {
  for (const n of [0,1]) {
    const event = t => breakerEvent(FIRST_IMPACT + n*PERIOD + t,FIRST_IMPACT,false);
    const before = event(-.76), after = event(-.33);
    const { dx, dz } = before;
    assert.ok(n === 0 ? dx > 0 : dx < 0);
    const x = after.flowOrigin[0] - before.flowOrigin[0];
    const z = after.flowOrigin[1] - before.flowOrigin[1];
    const distance = (after.x-before.x)*dx + (after.z-before.z)*dz;
    assert.ok(x*dx+z*dz > distance);
    assert.ok(Math.abs(x*dz-z*dx) < 1e-8);
  }
});

test("the tapering lip of the leftward breaker does not cut through its shoulder", () => {
  const sea = createSpectrum(), chop = createSpectrum(972,true), breaker = createBreaker();
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  // Trigger at 3.1 s, then follow the next crest on the opposite heading.
  for (const frame of [340,350,358]) {
    const t = frame/30;
    const event = breakerEvent(t,6.36,false);
    const { dx, dz, x, z } = event;
    breaker.evaluate(event);
    sea.evaluate(t,0);
    chop.evaluate(t,0);
    for (const along of [4,4.2,4.4,4.6,4.8]) {
      const curve = Array.from({length: 61}, (_,i) => {
        const s = i*.1;
        const [u,h,v] = lensParcel(x+dx*s+dz*along,z+dz*s-dx*along,t,7,
          sea.displacements,chop.displacements,1,breaker);
        return [s+dx*u+dz*v,h];
      });
      for (let i=0; i<curve.length-1; i++) for (let j=i+2; j<curve.length-1; j++) {
        const a=curve[i], b=curve[i+1], c=curve[j], d=curve[j+1];
        assert.ok(cross(a,b,c)*cross(a,b,d)>=0 || cross(c,d,a)*cross(c,d,b)>=0);
      }
    }
  }
});

test("spray launches from the rolling lip with its local downward velocity", () => {
  const breaker = createBreaker();
  const centre = SIZE/2;
  for (const n of [0,1]) {
    const at = age => breakerEvent(FIRST_IMPACT + n*PERIOD + age,FIRST_IMPACT,false);
    const event = at(-.41);
    breaker.evaluate(at(-1.6));
    assert.equal(Math.abs(breaker.launch[centre*4+3]),0);
    breaker.evaluate(event);
    const { x, z, dx, dz } = event;
    const velocities = [];
    for (let j=centre-11; j<=centre+11; j++) {
      const along = ((j+.5)/SIZE-.5)*EXTENT;
      const [front, clock, speed, vy] = breaker.launch.subarray(4*j,4*j+4);
      assert.ok(speed >= event.speed && Number.isFinite(clock));
      const s = front+2.1;
      const [, , weight, foam] = breaker.sample(x+dx*s+dz*along,z+dz*s-dx*along);
      assert.ok(weight>.94 && foam>.6);
      velocities.push(vy);
    }
    assert.ok(Math.max(...velocities)-Math.min(...velocities)>2);
    assert.ok(Math.min(...velocities)<-4);
    const snapshot = breaker.launch.slice();
    breaker.evaluate(at(1.2));
    assert.equal(Math.abs(breaker.launch[centre*4+3]),0);
    breaker.evaluate(event);
    assert.deepEqual(breaker.launch,snapshot);
  }
});

test("the WebGPU wave starts from a reproducible 3D fluid volume and a sub-cell time step", async () => {
  const { seedWave, stride, tank } = await import("../docs/effects/ocean/flip/seed.js");
  const { nx, ny, nz, h, depth, dt } = tank;
  const points = seedWave();
  assert.equal(points.length % stride, 0);
  assert.deepEqual(points, seedWave());
  const crest = new Float32Array(nz);
  let speedSquared = 0, upper = 0, base = 0, upperCount = 0, baseCount = 0;
  let invalid = 0;
  for (let i=0; i<points.length; i+=stride) {
    const x=points[i], y=points[i+1], z=points[i+2];
    const u=points[i+4], v=points[i+5], w=points[i+6];
    if (!(x>=0 && x<nx && y>=0 && y<ny && z>=0 && z<nz)) invalid++;
    if (!(points[i+3]>=0 && points[i+3]<=1 && points[i+7]===0)) invalid++;
    crest[Math.floor(z)] = Math.max(y, crest[Math.floor(z)]);
    speedSquared = Math.max(speedSquared, u*u+v*v+w*w);
    if ((y-depth)*h > 1.8) { upper += u; upperCount++; }
    if (y<depth) { base += u; baseCount++; }
  }
  assert.equal(invalid, 0);
  assert.ok(Math.sqrt(speedSquared)*dt < h);
  assert.ok((Math.max(...crest)-Math.min(...crest))*h > 1);
  assert.ok(upper/upperCount > base/baseCount + 3);
});

test("the open ocean hides the entire local solve when changing packets", async () => {
  const {packetAt}=await import("../docs/effects/ocean/flip/sea.js");
  let previous=packetAt(0),recycles=0;
  assert.equal(previous.height,0);
  for(let i=1;i<=9000;i++) {
    const next=packetAt(i);
    assert.ok(next.time>previous.time);
    assert.ok(next.height>=0 && next.height<=1);
    assert.ok(Math.abs(next.height-previous.height)<.016);
    if(next.index!==previous.index) {
      assert.equal(previous.height,0);
      assert.equal(next.height,0);
      assert.equal(next.steps,0);
      assert.notEqual(previous.energy,next.energy);
      recycles++;
    } else {
      assert.ok(next.steps>=previous.steps && next.steps-previous.steps<=1);
      assert.ok(next.shift>=previous.shift);
    }
    if(next.age<0 && next.index===previous.index) {
      // The arriving crest must keep steepening, with no stationary
      // vertical shape sliding into place before the solver starts.
      assert.ok(next.height/next.width>previous.height/previous.width);
    }
    if(next.age===0) {
      assert.ok(next.height-previous.height>.003);
      assert.ok(previous.width-next.width>.01);
      assert.equal(next.height,1);
      assert.equal(next.width,1);
      assert.equal(Math.abs(next.shift),0);
    }
    previous=next;
  }
  assert.ok(recycles>10);
});

test("the lens samples continuous FFT heights across the local reset and on rewind", async () => {
  const {createSeaFields,packetAt}=await import("../docs/effects/ocean/flip/sea.js");
  const fields=createSeaFields();
  const levels=()=>[[-3,1],[0,0],[4.9,-6.8],[34.2,17.4]].map(([x,z])=>fields.level(x,z));
  fields.update(0);
  const initial=levels();
  let seam=1;
  while(packetAt(seam).index===0) seam++;
  fields.update(packetAt(seam-1).time);
  const before=levels();
  assert.ok(fields.update(packetAt(seam).time));
  const after=levels();
  assert.ok(!fields.update(packetAt(seam).time));
  assert.equal(fields.upload().byteLength,8*SIZE*SIZE);
  assert.notDeepEqual(before,after);
  assert.notDeepEqual(after,initial);
  for(let i=0;i<after.length;i++) assert.ok(Math.abs(after[i]-before[i])<.08);
  fields.update(0);
  assert.deepEqual(levels(),initial);
});

test("open sea caps retain partial coverage at the end of the cinema shot", async()=>{
  const {createSeaFields}=await import("../docs/effects/ocean/flip/sea.js");
  const fields=createSeaFields();
  for(let i=180;i<240;i++) fields.update(i/30);
  // Both upload paths store positive IEEE half floats. Compare their
  // monotonic bit patterns to 0.5 and 1, even without Float16Array.
  const data=new Uint16Array(fields.upload().buffer);
  let visible=0, saturated=0;
  for(let i=1;i<data.length;i+=2){
    assert.ok(data[i]<=0x3c00);
    if(data[i]>=0x3800) visible++;
    if(data[i]===0x3c00) saturated++;
  }
  assert.ok(visible>100 && saturated<visible*.15);
});

test("open foam uses parcel travel from both bands and discards it on a seek", async()=>{
  const {createSeaFields}=await import("../docs/effects/ocean/flip/sea.js");
  const sea=createSeaFields();
  const travel=()=>new Uint16Array(sea.uploadTravel().buffer);
  sea.update(7);
  const start=sea.upload().slice();
  assert.ok(travel().every(x=>x===0));
  sea.update(7+1/30);
  const moved=travel().slice();
  const split=2*SIZE*SIZE;
  for(const band of [moved.subarray(0,split),moved.subarray(split)]) {
    assert.ok(band.some(x=>x>0 && x<0x8000) && band.some(x=>x>0x8000));
    assert.ok(band.every(x=>(x&0x7fff)<0x3c00)); // less than a metre per frame
  }
  assert.equal(sea.update(7+1/30),false);
  assert.deepEqual(travel(),moved);
  sea.update(7);
  assert.deepEqual(sea.upload(),start);
  assert.ok(travel().every(x=>x===0));
  sea.update(15);
  assert.ok(travel().every(x=>x===0));
});

test("oblique WebGPU packets change course and impulse without moving water outside the domain", async () => {
  const {seedWave,shapePacket,stride,tank}=await import("../docs/effects/ocean/flip/seed.js");
  const {packetAt}=await import("../docs/effects/ocean/flip/sea.js");
  const source=seedWave(true);
  const out=new Float32Array(source.length);
  const {nx,ny,nz,depth,h,dt}=tank;
  function launch(tick) {
    shapePacket(source,out,packetAt(tick));
    let vx=0,vz=0,x=0,count=0,invalid=0,peak=0;
    for(let i=0;i<out.length;i+=stride) {
      if(!(out[i]>=0 && out[i]<nx && out[i+1]>=0 && out[i+1]<ny && out[i+2]>=0 && out[i+2]<nz)) invalid++;
      peak=Math.max(peak,out[i+4]**2+out[i+5]**2+out[i+6]**2);
      if(out[i+1]>depth+12) {
        vx+=out[i+4];
        vz+=out[i+6];
        x+=out[i]*h;
        count++;
      }
    }
    assert.equal(invalid,0);
    assert.ok(Math.sqrt(peak)*dt<h);
    return {drive:vx/count,cross:vz/count,centre:x/count};
  }
  const first=launch(0),second=launch(738),third=launch(1559);
  assert.ok(second.cross>1 && third.cross<-.5);
  assert.ok(second.drive>first.drive && third.drive<first.drive);
  assert.ok(Math.abs(second.centre-third.centre)>.25);
  assert.deepEqual(launch(738),second);
});

test("WebGPU auto weather crosses storm, moonlight and day without a seam at sunrise", async () => {
  const {weatherAt,climates}=await import("../docs/effects/ocean/flip/weather.js");
  assert.equal(weatherAt(3).storm,0);
  assert.equal(weatherAt(15).storm,1);
  assert.equal(weatherAt(32).night,1);
  assert.equal(weatherAt(54).day,1);
  assert.equal(weatherAt(14,"sunset").storm,0);
  assert.equal(weatherAt(0,"storm").storm,1);
  assert.ok(weatherAt(4.111,"storm").flash>.9);
  for(const key of climates) {
    for(let n=0;n<730;n++){
      const sky=weatherAt(n/10,key);
      assert.ok(Math.abs(Math.hypot(...sky.sun)-1)<1e-6);
      assert.ok(sky.wind>0 && sky.ambient>0 && sky.flash<=sky.storm);
    }
  }
  for(const key of ["wind","ambient","day","storm","night"]){
    assert.ok(Math.abs(weatherAt(71.999)[key]-weatherAt(72)[key])<.002);
  }
});

test("preparing the next breaker in small batches matches a direct seek",async()=>{
  const {seedWave,shapePacket,stride,tank}=await import("../docs/effects/ocean/flip/seed.js");
  const {packetAt}=await import("../docs/effects/ocean/flip/sea.js");
  const source=seedWave(true);
  for(let i=0;i<source.length;i+=stride) {
    const speed=Math.hypot(source[i+4],source[i+5],source[i+6]);
    assert.ok(speed*tank.dt<tank.h);
  }
  const next=packetAt(738);
  const direct=new Float32Array(source.length);
  const prepared=new Float32Array(source.length);
  shapePacket(source,direct,next);
  const chunk=6400*stride;
  for(let i=0;i<source.length;i+=chunk) {
    shapePacket(source,prepared,next,i,Math.min(source.length,i+chunk));
  }
  assert.deepEqual(prepared,direct);
});

test("packet arrivals vary beyond the first five and support distant seeks", async()=>{
  const {packetAt}=await import("../docs/effects/ocean/flip/sea.js");
  const gaps=[];
  let last=0;
  for(let i=1;i<=64000;i++) {
    const packet=packetAt(i);
    if(packet.index===gaps.length) continue;
    assert.equal(packet.index,gaps.length+1);
    assert.ok(i-last>=690 && i-last<=890);
    assert.equal(packetAt(i-1).height,0);
    assert.equal(packet.height,0);
    gaps.push(i-last);
    last=i;
  }
  assert.ok(new Set(gaps).size>30);
  const a=packetAt(90000113),b=packetAt(90000114);
  assert.ok(a.index>100000 && b.time>a.time && b.index>=a.index);
});

test("dispersive groups change the locations of breaking crests",()=>{
  const grouped=createSpectrum(413,false,true);
  const regular=createSpectrum(413);
  const caps=(field,t)=>{
    field.evaluate(t,1/90);
    const points=new Set();
    for(let i=3;i<field.displacements.length;i+=4) if(field.displacements[i]>.25)points.add(i);
    return points;
  };
  const a=caps(grouped,17), b=caps(grouped,25);
  assert.ok(a.size>20 && b.size>20);
  assert.ok([...a].filter(i=>!b.has(i)).length>a.size*.6);
  assert.notDeepEqual(a,caps(regular,17));
  assert.deepEqual(a,caps(grouped,17));
});

test("the cinema flight is smooth, orthonormal, submerges and closes",async()=>{
  const {flight}=await import("../docs/effects/ocean/flip/cinema.js");
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  let prev=flight(-3);
  for(let i=-269;i<=540;i++){
    const pose=flight(i/90);
    assert.ok(dist(pose.eye,prev.eye)<.085);
    assert.ok(dist(pose.forward,prev.forward)<.08);
    for(const dir of [pose.forward,pose.right,pose.up])assert.ok(Math.abs(dot(dir,dir)-1)<1e-8);
    assert.ok(Math.abs(dot(pose.right,pose.forward))+Math.abs(dot(pose.up,pose.forward))<1e-8);
    prev=pose;
  }
  assert.ok(flight(1.48).eye[1]<-1 && flight(3).eye[1]>.8);
  assert.ok(dist(prev.eye,flight(-3).eye)<1e-8);
  assert.ok(dist(prev.forward,flight(-3).forward)<1e-8);
  assert.deepEqual(flight(1).eye,flight(1,2.1,-.8,1.3).eye);
});
