import test from "node:test";
import assert from "node:assert/strict";
import { createModel, tools } from "../docs/effects/lava/model.js";
import { createBath, key, mould, N, DX } from "../docs/effects/lava/bath.js";
import { LIMIT, UNIT } from "../docs/effects/lava/particles.js";
import { geometry, instances, packSurface } from "../docs/effects/lava/geometry.js";
import { streamGrid } from "../docs/effects/lava/webgl.js";
import { EFFECTS } from "../docs/src/catalog.js";
const advance = (s, n) => {
  for (let i = 0; i < n; i++) s.step();
};
const tap = (s, ...p) => {
  s.press(...p);
  s.release();
};

test("lesson URLs and step IDs do not shadow another effect", () => {
  const lab = EFFECTS.find((e) => e.id === "lava");
  assert.equal(lab.steps.length, 8);
  assert.equal(lab.defaultStep, 7);
  for (const [i, st] of lab.steps.entries()) {
    assert.equal(st.stage, i);
    assert.equal(st.compareLeft, Math.max(0, i - 1));
    assert.equal(EFFECTS.flatMap((e) => e.steps).filter((x) => x.id === st.id).length, 1);
  }
});
test("tap, pour, cool, extract and scoop with a visible withdrawal strand", () => {
  const s = createModel();
  tap(s, ...mould);
  advance(s, 40);
  assert.ok(s.particles.some((p) => p.link && !p.held));
  assert.ok(s.cup.count > 0 && s.cup.count < LIMIT);
  advance(s, 95);
  assert.equal(s.cup.count, 0);
  assert.equal(s.landed, LIMIT);
  assert.ok(s.bath.cast().volume > LIMIT * UNIT * 0.92);
  s.select("mould");
  tap(s, ...mould);
  assert.equal(s.casts, 0);
  s.select("water");
  s.press(...mould);
  advance(s, 82);
  const mid = s.bath.cast();
  assert.ok(!mid.ready && mid.solid > mid.volume * 0.3 && mid.solid < mid.volume * 0.9);
  for (let k = 0; k < 110; k++) {
    s.aim(mould[0], mould[1] + 0.285 * Math.sin((k * Math.PI) / 36));
    s.step();
  }
  assert.ok(s.bath.cast().ready);
  assert.ok(s.smoke.some((p) => p.steam));
  s.release();
  assert.ok(s.bath.cast().heat < 0.46);
  s.select("mould");
  s.press(...mould);
  advance(s, 12);
  assert.ok(s.grab?.cast);
  assert.equal(s.bath.cast().volume, 0);
  s.aim(1.65, 0.5);
  advance(s, 46);
  s.release();
  advance(s, 30);
  assert.ok(s.stones[0].x > 1.55);
  s.select("ladle");
  tap(s, -0.5, 0);
  for (let i = 0; i < 80 && s.cup.count < LIMIT; i++) s.step();
  assert.equal(s.cup.count, LIMIT);
  assert.ok(s.threads.length > 0);
  advance(s, 32);
  assert.equal(s.threads.length, 0);
});
test("a cold ladle cannot pour until the bath remelts the plug", () => {
  const s = createModel();
  advance(s, 1350);
  assert.ok(s.cup.heat < 0.23);
  tap(s, 1.3, 1.2);
  advance(s, 100);
  assert.equal(s.landed, 0);
  assert.equal(s.cup.count, LIMIT);
  tap(s, -0.43, 0);
  advance(s, 74);
  assert.ok(s.cup.heat > 0.5);
  s.press(-0.08, 0.12);
  advance(s, 29);
  s.release();
  advance(s, 55);
  assert.ok(s.landed > 0 && s.landed < LIMIT);
});
test("bank mass freezes in place and partially remelts under a fresh pour", () => {
  const b = createBath(),
    i = key(...mould);
  b.pour(...mould, 0.00028, 0.33);
  for (let j = 0; j < 90; j++) b.step(j / 60);
  assert.ok(b.ice[i] > 0);
  const mass = b.ice[i];
  b.pour(...mould, 0.00096, 1.17);
  b.step(1.6);
  assert.ok(b.ice[i] < mass);
  assert.ok(Math.abs(b.cast().volume - 0.00124) < 1e-6);
  assert.ok(b.surface(i) > b.bed[i]);
});
test("disturbance, cooling, pickup, splash, bellows and cancellation", () => {
  const s = createModel(),
    i = key(-0.51, 0);
  s.press(0.9, 0);
  s.release(true);
  advance(s, 39);
  assert.equal(s.landed, 0);
  s.select("rod");
  s.press(-0.6, 0.1);
  advance(s, 20);
  s.aim(0.31, 0);
  advance(s, 12);
  assert.ok(s.rodHeat > 0.12);
  s.select("water");
  s.press(-0.51, 0);
  advance(s, 64);
  s.release();
  assert.ok(s.bath.T[i] < 0.24);
  s.select("tongs");
  s.press(-0.51, 0);
  assert.ok(s.grab?.crust && s.grab.volume > 0);
  assert.ok(Math.abs(s.balance().error) < 1e-7);
  s.aim(0.88, 0.76);
  advance(s, 54);
  s.release();
  assert.ok(s.stones[0].x > 0.84);
  s.select("stone");
  tap(s, -0.51, 0);
  advance(s, 29);
  assert.ok(s.particles.filter((p) => p.kind === "spray").length >= 10);
  s.select("bellows");
  s.press(-0.51, 0);
  advance(s, 32);
  assert.ok(s.wind > 1 && s.sparks.length > 0);
  s.reset();
  assert.equal(s.stones.length, 0);
  assert.equal(s.held, false);
});
test("WebGL streaming preserves grid topology and every packed byte, including distant spills", () => {
  const { grid } = geometry(),
    b = createBath();
  const { slot, vertices, indices, poolSize } = streamGrid(grid, b.wet);
  assert.equal(new Set(slot).size, N);
  assert.ok(poolSize < N / 2 && b.water.every((i) => slot[i] < poolSize));
  assert.deepEqual(
    indices,
    grid.indices.map((i) => slot[i]),
  );
  const far = key(2.2, -1.7);
  assert.ok(slot[far] >= poolSize);
  b.melt[far] = 0.024;
  b.T[far] = 0.82;
  b.film.depth[far + 1] = 0.003;
  const linear = new Uint8Array(N * 8),
    reordered = new Uint8Array(N * 8);
  packSurface(b, linear);
  packSurface(b, reordered, slot);
  for (let i = 0; i < N; i++) {
    const j = slot[i];
    for (let k = 0; k < 6; k++) assert.equal(vertices[j * 6 + k], grid.vertices[i * 6 + k]);
    for (let k = 0; k < 8; k++) assert.equal(reordered[j * 8 + k], linear[i * 8 + k]);
  }
});

test("mesh, particle pool and packed dynamic fields stay bounded under repeated input", () => {
  const meshes = geometry(),
    batch = instances(meshes),
    s = createModel();
  for (const mesh of Object.values(meshes)) {
    assert.ok(mesh.vertices.length / 6 < 65536);
    assert.ok(mesh.indices.every((n) => n < mesh.vertices.length / 6));
  }
  for (let n = 0; n < 65; n++) {
    s.select(tools[n % 7]);
    s.press(Math.cos(n) * 1.32, Math.sin(n) * 0.85);
    for (let i = 0; i < 28; i++) {
      s.aim(Math.cos(n + i * 0.14) * 1.3, Math.sin(n - i * 0.11));
      s.step();
    }
    s.release();
    const groups = batch(s, { right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1] }, 7, false);
    for (const g of groups) assert.ok(g.data.every(Number.isFinite));
    assert.ok(s.particles.length <= 520 && s.stones.length <= 22);
    assert.ok(s.particles.every((o) => Number.isFinite(o.x + o.y + o.z)));
    assert.equal(s.cup.count, s.particles.filter((p) => p.held).length);
  }
  for (const arr of [s.bath.T, s.bath.ice, s.bath.melt]) {
    assert.ok(arr.every((n) => Number.isFinite(n) && n >= 0));
  }
  assert.ok(s.bath.water.every((i) => Math.abs(s.bath.surface(i)) < DX * 3));
  const p = new Uint8Array(N * 8);
  packSurface(s.bath, p);
  assert.ok(p.some((n) => n > 0));
});

test("both local solvers deliver predictable doses and reproduce the same replay", () => {
  function dose(mode, n) {
    const s = createModel(undefined, mode);
    s.press(...mould);
    advance(s, n);
    s.release();
    advance(s, 138 - n);
    assert.ok(s.cup.nodes > 0);
    assert.equal(s.landed + s.cup.count, LIMIT);
    return [s.landed, s.bath.cast().volume];
  }
  for (const mode of ["apic", "mls"]) {
    const a = dose(mode, 12),
      b = dose(mode, 13);
    assert.ok(a[0] > 0 && a[0] < b[0] && b[0] < LIMIT);
    assert.deepEqual(dose(mode, 13), b);
  }
});
test("hot cores block early extraction, stamp and fill profile travel with the casting", () => {
  const s = createModel();
  tap(s, ...mould);
  advance(s, 138);
  s.select("stamp");
  tap(s, ...mould);
  assert.ok(s.stamp?.inside);
  s.select("water");
  s.press(...mould);
  advance(s, 21);
  s.release();
  const early = s.bath.cast();
  assert.ok(!early.ready && early.solid < early.volume * 0.95 && early.peak > 0.5);
  s.select("mould");
  tap(s, ...mould);
  assert.equal(s.casts, 0);
  s.select("water");
  s.press(...mould);
  advance(s, 150);
  s.release();
  const c = s.bath.cast();
  assert.ok(c.ready);
  s.select("mould");
  s.press(...mould);
  assert.ok(s.grab.stamp && s.grab.profile.length > 15);
  const stored = s.grab.profile.reduce((v, p) => v + p.h * DX * DX, 0);
  assert.ok(Math.abs(stored - c.volume) < 1e-6);
  s.release();
  s.select("break");
  tap(s, 1.585, 0.02);
  assert.equal(s.fractures, 1);
  assert.equal(s.stones.length, 6);
  assert.ok(Math.abs(s.stones.reduce((v, p) => v + p.volume, 0) - stored) < 1e-6);
});
test("catch, pour back and place either vessel without duplicating parcels", () => {
  for (const tool of ["receiver", "glass"]) {
    const s = createModel(),
      target = [1.42, 0.55];
    s.select(tool);
    tap(s, ...target);
    s.select("ladle");
    tap(s, ...target);
    advance(s, 140);
    const captured = s.vessels[0].count;
    assert.equal(s.cup.count, 0);
    assert.ok(captured >= LIMIT - 3 && captured <= LIMIT);
    tap(s, ...target);
    advance(s, 76);
    assert.equal(s.cup.count, captured);
    assert.equal(s.vessels[0].count, 0);
    s.reset();
    assert.equal(s.vessels.length, 0);
  }
});
test("ice quenches, wood chars, tongs slip, channels and islands persist until reset", () => {
  const s = createModel(),
    a = [-0.42, 0.1],
    b = [1.46, 0.74],
    i = key(...a),
    j = key(...b);
  const ground = s.bath.bed[j];
  s.select("ice");
  tap(s, ...a);
  advance(s, 41);
  assert.ok(s.smoke.some((p) => p.steam));
  s.select("wood");
  tap(s, -0.6, -0.3);
  advance(s, 68);
  assert.ok(s.stones.some((o) => o.wood && o.burn > 0));
  s.select("dam");
  tap(s, ...a);
  tap(s, ...b);
  advance(s, 15);
  assert.ok(s.bath.ice[i] > 0.02 && s.bath.bed[j] > ground);
  s.select("channel");
  tap(s, ...b);
  tap(s, ...b);
  assert.ok(s.bath.bed[j] < ground);
  s.select("stone");
  tap(s, ...b);
  advance(s, 32);
  s.grip = 0.06;
  s.select("tongs");
  s.press(...b);
  assert.ok(s.grab);
  advance(s, 4);
  assert.equal(s.grab, null);
  s.reset();
  assert.equal(s.bath.bed[j], ground);
});
test("packed GPU anchor packet and bounded shore deltas eventually converge", async () => {
  const { fieldCodec } = await import("../docs/effects/lava/field.js");
  const b = createBath(),
    codec = fieldCodec();
  const empty = codec.encode(b, 4096);
  assert.equal(empty[0], 0);
  assert.ok(empty.byteLength <= 2200);
  for (const i of b.shore) b.bed[i] += 0.01;
  let updates = 0;
  for (let i = 0; i < 32; i++) {
    const words = codec.encode(b, 3060);
    updates += words[0];
    assert.ok(words.byteLength <= 3060);
  }
  assert.equal(updates, b.shore.length);
  assert.equal(codec.encode(b, 3060)[0], 0);
});

test("closed transfer keeps the same inventory across a pour, refill, return and reset", () => {
  const s = createModel();
  for (const p of [mould, [-0.2, 0], [-0.3, 0]]) {
    tap(s, ...p);
    for (let i = 0; i < 145; i++) {
      s.step();
      assert.ok(Math.abs(s.balance().error) < 1e-7);
    }
  }
  assert.ok(s.balance().deposited > 0.021);
  s.reset();
  assert.equal(s.balance().reservoir, 0);
});
test("grip and manual tilt alter the result of the same gesture", () => {
  const pour = (tilt) => {
    const s = createModel();
    s.tilt = tilt;
    s.press(...mould);
    advance(s, 40);
    s.release();
    advance(s, 88);
    return s.landed;
  };
  const low = pour(0.25),
    high = pour(1);
  assert.ok(low > 0 && low < high && high < LIMIT);
  const s = createModel();
  s.select("water");
  s.press(-0.5, 0);
  advance(s, 68);
  s.release();
  s.select("tongs");
  s.grip = 1;
  s.press(-0.5, 0);
  advance(s, 4);
  assert.ok(s.fractures > 0 && s.stones.length > 1);
});

const checkWater = (s) => {
  const w = s.water.stats();
  assert.ok(Math.abs(w.error) < 1e-8, JSON.stringify(w));
  assert.ok(s.bath.film.depth.every((v) => Number.isFinite(v) && v >= 0));
  return w;
};
test("a tap, a sustained pour and a one-sided pour make different castings", () => {
  function cool(z, ticks) {
    const s = createModel();
    tap(s, ...mould);
    advance(s, 138);
    s.select("water");
    s.press(mould[0], z);
    advance(s, ticks);
    s.release();
    advance(s, 52 - ticks);
    checkWater(s);
    return s;
  }
  const tapOnly = cool(0.02, 0),
    full = cool(0.02, 52),
    end = cool(-0.31, 52);
  const a = tapOnly.bath.cast(),
    b = full.bath.cast(),
    c = end.bath.cast();
  assert.ok(a.solid < a.volume * 0.015 && tapOnly.water.stats().supplied < 0.00025);
  assert.ok(b.solid > b.volume * 0.15 && b.solid < b.volume * 0.5 && !b.ready);
  assert.ok(c.solid < b.solid && end.bath.T[key(1.06, -0.31)] < 0.27 && end.bath.T[key(1.06, 0.31)] > 0.8);
  const middle = key(...mould);
  assert.ok(full.bath.T[middle] + 0.02 < full.bath.core[middle]);
  assert.ok(tapOnly.bath.T[middle] > full.bath.T[middle] + 0.25);
  advance(tapOnly, 110);
  assert.equal(tapOnly.water.boiling, 0);
  assert.ok(!tapOnly.bath.cast().ready);
});
test("water waits for aim, falls after release and only hisses at a hot contact", () => {
  const sounds = [];
  const s = createModel((...args) => sounds.push(args));
  s.select("water");
  const target = [1.51, 0.71];
  tap(s, ...target);
  advance(s, 13);
  assert.equal(s.water.stats().supplied, 0);
  advance(s, 15);
  assert.ok(s.water.stats().flight > 0);
  assert.equal(s.water.stats().retained, 0);
  s.select("rod");
  advance(s, 44);
  const wet = checkWater(s);
  assert.ok(wet.retained > 0 && wet.flight === 0);
  assert.ok(s.bath.film.stain[key(...target)] > 0);
  assert.ok(sounds.some(([k]) => k === "trickle") && sounds.some(([k]) => k === "splash"));
  assert.ok(!sounds.some(([k]) => k === "steam"));
  s.reset();
  assert.equal(checkWater(s).supplied, 0);
  assert.ok(s.bath.film.stain.every((v) => v === 0));
  s.select("water");
  s.press(-0.28, 0.08);
  advance(s, 10);
  assert.equal(s.water.boiling, 0);
  advance(s, 24);
  assert.ok(sounds.some(([k, x, y, z]) => k === "steam" && Math.hypot(x + 0.28, z - 0.08) < 0.2));
});
test("flow dial spans drips to a stream even for a tap at a distant target", () => {
  const dose = (rate) => {
    const s = createModel();
    s.select("water");
    s.rate = rate;
    tap(s, 1.9, -1.6);
    advance(s, 112);
    return checkWater(s).supplied;
  };
  const tiny = dose(0.05),
    medium = dose(0.5),
    full = dose(1);
  assert.ok(tiny > 0 && tiny < medium * 0.3 && medium < full * 0.6);
});
test("water flows downhill, stays on its side of a high rim, and drains at the boundary", async () => {
  const { createFilm } = await import("../docs/effects/lava/film.js");
  const b = createBath(),
    film = createFilm(b);
  const start = key(1.65, 0.6);
  b.bed.fill(0.26);
  for (let j = 0; j <= 15; j++) b.bed[start + j] = 0.16 - 0.006 * j;
  film.land(1.65, 0.6, 0.00005, 0, 0, 0);
  for (let j = 0; j < 76; j++) film.step(() => assert.fail("cold bank boiled"));
  assert.ok(b.film.stain[start + 5] > 0 && b.film.stain[start - 1] === 0);
  assert.ok(film.total().drained > 0);
  const w = film.total();
  assert.ok(Math.abs(w.drained + w.retained + w.evaporated - 0.00005) < 1e-9);
});
test("a glass traps water, boils on contact in either order and spills excess down the outside", () => {
  const target = [1.42, 0.55];
  for (const first of ["water", "ladle"]) {
    const s = createModel();
    s.select("glass");
    tap(s, ...target);
    for (const tool of [first, first === "water" ? "ladle" : "water"]) {
      s.select(tool);
      if (tool === "water") {
        s.press(...target);
        advance(s, 120);
        s.release();
        advance(s, 30);
      } else {
        tap(s, ...target);
        advance(s, 144);
      }
      const w = checkWater(s);
      const v = s.vessels[0];
      assert.ok(w.contained + v.count * UNIT <= LIMIT * UNIT + 1e-9);
      if (first === tool && first === "water") {
        assert.ok(w.contained > 0.002 && w.evaporated === 0 && w.retained === 0);
        assert.ok(s.water.solidAt(...target).level < v.y - 0.18);
      }
    }
    const w = checkWater(s);
    assert.ok(w.evaporated > 0.001 && w.retained > 0 && s.vessels[0].heat < 0.46);
    assert.ok(Math.abs(s.balance().error) < 1e-7);
  }
});
test("water extinguishes wood, melting ice feeds the film, and a rock breaks the cold skin", () => {
  const s = createModel(),
    p = [-0.5, 0],
    i = key(...p);
  s.select("wood");
  tap(s, ...p);
  advance(s, 70);
  const log = s.stones[0];
  assert.ok(log.burn > 0.16);
  s.select("water");
  s.press(...p);
  advance(s, 53);
  const char = log.burn;
  advance(s, 18);
  assert.ok(log.soaked > 0.6 && log.heat < 0.18 && log.burn === char);
  checkWater(s);
  s.reset();
  s.select("ice");
  tap(s, ...p);
  advance(s, 80);
  const w = checkWater(s);
  assert.ok(w.melted > 0 && w.supplied === 0 && w.evaporated > 0);
  s.reset();
  s.select("water");
  s.press(...p);
  advance(s, 58);
  s.release();
  assert.ok(s.bath.shell[i] > 0.7);
  s.select("stone");
  tap(s, ...p);
  advance(s, 26);
  assert.ok(s.bath.shell[i] < 0.3 && s.bath.T[i] > 0.45);
  checkWater(s);
});
test("a quenched piece taken with tongs returns its volume to a hotter pool", () => {
  const s = createModel();
  s.select("water");
  s.press(-0.5, 0);
  advance(s, 78);
  s.select("tongs");
  s.press(-0.5, 0);
  assert.ok(s.grab?.volume > 0 && s.balance().reservoir < 0);
  s.aim(0.15, 0.43);
  advance(s, 19);
  s.release();
  advance(s, 320);
  assert.ok(!s.stones.length && Math.abs(s.balance().reservoir) < 1e-8);
  checkWater(s);
});

test("a fast swipe starts over the first target and keeps its falling tail", () => {
  const s = createModel();
  s.select("water");
  s.press(-0.62, 0.08);
  for (let tick = 0; tick < 27; tick++) {
    s.aim(-0.62 + tick * 0.056, 0.08);
    s.step();
  }
  const w = checkWater(s);
  assert.ok(w.flight > 0 && w.evaporated > 0);
  const tail = s.water.jet.at(-1);
  const { x, vx, y } = tail;
  s.select("stone");
  s.step();
  assert.ok(tail.y < y && Math.abs(tail.x - x - vx / 60) < 1e-8);
  advance(s, 40);
  assert.equal(checkWater(s).flight, 0);
});
test("water and core updates share a capped packet with a fully changing bank", async () => {
  const { fieldCodec } = await import("../docs/effects/lava/field.js");
  const b = createBath(),
    codec = fieldCodec();
  const i = key(...mould);
  for (const j of b.shore) b.bed[j] += 0.01;
  b.film.stain[i] = 1;
  b.film.vapour[i] = 1;
  b.core[i] = 1.3;
  b.stress[i] = 1;
  const packet = codec.encode(b, 3060);
  assert.ok(packet.byteLength <= 3060 && (packet[0] & 65535) > 0);
  assert.equal(packet[0] >>> 16, 1);
  const word = packet.at(-1);
  assert.equal(word & 8191, i);
  assert.equal(word >>> 13, 4 + 48 + (63 << 6) + (127 << 12));
  b.reset();
  const next = codec.encode(b, 3060);
  assert.equal(next[0] >>> 16, 1);
  assert.equal(next.at(-1), i);
});

test("GPU seed fills eight depths and one calibrated ladle with disjoint mobile grains", async () => {
  const { seedFluid } = await import("../docs/effects/lava/solver.js");
  const { GRAIN } = await import("../docs/effects/lava/flip.js");
  const { seed, count, bed } = seedFluid();
  const depths = new Set();
  let held = 0;
  assert.equal(seed.length, count * 24);
  assert.equal(bed.length, N * 4);
  for (let p = 0; p < seed.length; p += 24) {
    const x = seed[p],
      y = seed[p + 1],
      z = seed[p + 2];
    assert.equal(seed[p + 7], GRAIN);
    if (seed[p + 23] === 1) {
      assert.ok(Math.hypot(x - 0.035, y - 0.46, z - 0.08) < 0.205 && y < 0.46);
      held++;
    } else {
      assert.ok(bed[key(x, z) * 4 + 1] && y > bed[key(x, z) * 4] && y < 0);
      depths.add(y);
    }
  }
  assert.equal(depths.size, 8);
  assert.equal(held, 620);
  assert.ok(Math.abs(held * GRAIN * 1e-6 - LIMIT * UNIT) < 1e-10);
  assert.equal(count, 37364);
});
test("GPU ledger detects lost grains, accounts for melted ice, and blocks lifting a hot core", async () => {
  const { telemetry } = await import("../docs/effects/lava/solver.js");
  const a = new Uint32Array(64);
  a[31] = 36000 * 500;
  a[3] = 450;
  a[4] = 449;
  a[5] = 580;
  a[33] = 128000;
  a[42] = 8000;
  a[34] = 32000;
  a[35] = 6000;
  a[43] = 500;
  a[13] = 89500;
  a[14] = 9000;
  a[10] = 54000;
  const s = telemetry(a, 500);
  assert.equal(s.balance.error, 0);
  assert.equal(s.water.error, 0);
  assert.equal(Math.round(s.water.supplied * 1e9), 120000);
  assert.equal(Math.round(s.water.retained * 1e9), 26500);
  assert.equal(s.mould.ready, false);
  a[5] = 380;
  a[31] -= 36000;
  a[13]--;
  const t = telemetry(a, 500);
  assert.equal(t.mould.ready, true);
  assert.equal(t.water.error, 1e-9);
  assert.equal(Math.round(t.balance.error * 1e9), -36000);
});

test("tilted jug runs dry, respects the free surface and refills only upright or on supply", async () => {
  const { capacity, fillJug, tipJug, head } = await import("../docs/effects/lava/vessels.js");
  const jug = { angle: 0.3 };
  fillJug(jug);
  assert.ok(capacity > 0.0102 && capacity < 0.0104);
  assert.ok(head(capacity, 0.3).level < head(capacity, 0.3).edge);
  assert.ok(head(capacity, 2).level > head(capacity, 2).edge);
  let out = 0;
  for (let i = 0; i < 320; i++) {
    out += tipJug(jug, 1, true, 0, false);
    assert.ok(jug.remaining >= 0);
    assert.ok(Math.abs(out + jug.remaining - capacity) < 1e-12);
  }
  assert.equal(jug.remaining, 0);
  assert.equal(tipJug(jug, 1, true, 0, false), 0);
  for (let i = 0; i < 165; i++) tipJug(jug, 1, false, 0, false);
  assert.equal(jug.remaining, capacity);
  assert.ok(Math.abs(jug.added - capacity) < 1e-12);
  for (let i = 0; i < 340; i++) tipJug(jug, 1, true, 0, true);
  assert.ok(jug.dosed > capacity * 2);
  assert.ok(Math.abs(jug.dosed + jug.remaining - jug.added - capacity) < 1e-12);
});
test("jug acceleration disturbs head, and the free surface settles when held still", async () => {
  const { fillJug, tipJug } = await import("../docs/effects/lava/vessels.js");
  const a = { angle: 1.55 },
    b = { angle: 1.55 };
  fillJug(a);
  fillJug(b);
  const still = tipJug(a, 0.52, true, 0, false),
    moving = tipJug(b, 0.52, true, 2, false);
  assert.notEqual(still, moving);
  assert.ok(b.slosh > 0);
  for (let i = 0; i < 200; i++) tipJug(b, 0.52, false, 0, false);
  assert.ok(Math.abs(b.slosh) < 0.0001);
});
test("vessel points down toward the target and returns upright after pouring", async () => {
  const { moveVessel } = await import("../docs/effects/lava/vessels.js");
  const o = { glass: true, x: -0.4, y: 0.35, z: 0, r: 0.15, angle: 0, home: [-0.4, 0] };
  const s = {
    rx: 1,
    rz: 0,
    held: true,
    handling: "tip",
    direction: 90,
    tilt: 1,
    tx: 1.06,
    tz: 0,
    bath: createBath(),
    vessels: [o],
    dragging: o,
  };
  for (let i = 0; i < 142; i++) moveVessel(s, o);
  assert.ok(o.axis[1] < -0.6 && o.axis[2] < -0.6 && Math.abs(o.axis[0]) < 1e-6);
  assert.ok(Math.abs(Math.hypot(...o.axis) - 1) < 1e-8);
  s.held = false;
  for (let i = 0; i < 180; i++) moveVessel(s, o);
  assert.ok(o.angle < 0.001 && !o.home && Math.hypot(o.x + 0.4, o.z) < 0.003);
});
test("signed liquid torque rotates the collider, a floating log settles above a stone", async () => {
  const { integrateSpin, floatBody, extent, impulse, rotate } = await import("../docs/effects/lava/rigid.js");
  const log = { wood: true, r: 0.097, y: 0, vy: 0, x: 0, z: 0 },
    stone = { r: 0.097, y: 0, vy: 0, x: 0, z: 0 };
  const report = new Uint32Array(7);
  report[1] = -15000;
  report[5] = 15000;
  impulse(log, report, 0);
  assert.ok(log.spin[1] > 0 && log.driftX < 0);
  for (const o of [log, stone]) {
    for (let i = 0; i < 480; i++) {
      o.vy -= 9.81 / 60;
      const floor = floatBody(o, 0);
      o.y += o.vy / 60;
      if (o.y < floor) {
        o.y = floor;
        o.vy = 0;
      }
      integrateSpin(o, false, true, true, 0, 0, 0);
    }
    assert.ok(Math.abs(Math.hypot(...o.q) - 1) < 1e-10);
  }
  assert.ok(log.y > 0 && log.immersion < 0.3 && stone.immersion === 1);
  assert.ok(rotate(log.q, [1, 0, 0])[2] < 0);
  assert.ok(Math.abs(stone.y - (-0.264 + stone.r)) < 1e-7);
  assert.ok(Math.abs(extent({ ...log, q: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] }) - 0.19) < 1e-6);
});
test("quench audio uses the steam, impact and fracture positions reported by the solver", () => {
  const events = [];
  const s = createModel((...args) => events.push(args));
  s.volume = { last: 0 };
  s.feedback(
    {
      boiledML: 7,
      steamAt: [1, 0.11, 0.21],
      exchange: { pressure: 0.12 },
      splash: [0.27, 0.33, 0.13],
      impulse: 9,
      damage: 5,
      crackAt: [0.39, 0.24, 0.31],
      landed: 0,
    },
    new Uint32Array(80),
  );
  assert.deepEqual(
    events.map((a) => a.slice(0, 4)),
    [
      ["steam", 1, 0.11, 0.21],
      ["splash", 0.27, 0.33, 0.13],
      ["crackle", 0.39, 0.24, 0.31],
    ],
  );
  assert.ok(events.every((e) => e[4] > 0 && e[4] <= 1));
  assert.equal(s.volume.hiss.pressure, 0.12);
});
