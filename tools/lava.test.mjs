import test from "node:test";
import assert from "node:assert/strict";
import { createModel, tools } from "../docs/effects/lava/model.js";
import { createBath, key, mould, N, DX } from "../docs/effects/lava/bath.js";
import { LIMIT, UNIT } from "../docs/effects/lava/particles.js";
import { geometry, instances, packSurface } from "../docs/effects/lava/geometry.js";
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
  assert.ok(s.grab?.crust);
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
  advance(s, 72);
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
