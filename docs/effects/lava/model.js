import { integrateSpin, floatBody, extent } from "./rigid.js";
import { createWater } from "./water.js";
import { createBath, STEP, clamp, key, wx, wz, mould, DX } from "./bath.js";
import { createParticles, LIMIT, UNIT } from "./particles.js";

import { extras, workshop } from "./workshop.js";
export const tools = ["ladle", "rod", "tongs", "stone", "water", "mould", "bellows", "orbit", ...extras];
export function createModel(sound = () => {}, method = "apic") {
  const bath = createBath(),
    cup = {},
    smoke = [],
    sparks = [],
    stones = [];
  let seed;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const state = { bath, cup, smoke, sparks, stones, threads: [] };
  const particle = createParticles(bath, emit, method);
  const shop = workshop(state, particle, voice, flare, puff, rand);
  const last = {};
  state.water = createWater(state, voice, puff, rand);
  const oldCast = bath.cast,
    oldSurface = bath.surface;
  bath.cast = () => state.volume?.cast || oldCast();
  bath.surface = (i) =>
    state.volume && bath.castCells.includes(i) ? 0.042 + bath.cast().volume / 0.272 : oldSurface(i);
  state.feedback = (data, a) => {
    const g = state.volume;
    if (!g) return;
    if (data.boiledML > 0.06) {
      const volume = clamp(data.boiledML / 28);
      const [x, y, z] = data.steamAt;
      voice("steam", x, y, z, 0.85 * Math.sqrt(volume));
      puff(x, y + 0.04, z, true, volume);
    }
    if (data.landed > g.last) voice("land", ...data.lights[0].slice(0, 3), 0.6);
    g.last = data.landed;
    if (a[26] > 0 && state.mode === "dip") voice("dip", state.x, state.y, state.z, 0.65);
    if (data.splash) voice("splash", ...data.splash, 0.16 + 0.78 * clamp(Math.sqrt(data.impulse / 26)));
    if (data.damage && data.crackAt)
      voice("crackle", ...data.crackAt, 0.34 + 0.63 * clamp(Math.sqrt(data.damage / 12)));
    if (data.boiledML > 0)
      g.hiss = {
        at: data.steamAt,
        time: state.time,
        level: clamp(Math.sqrt(data.boiledML / 17)),
        pressure: data.exchange.pressure,
      };
  };
  function voice(kind, x, y, z, energy = 1) {
    if (state.time - (last[kind] ?? -9) < (kind === "steam" ? 0.095 : 0.068)) return;
    last[kind] = state.time;
    sound(kind, x, y, z, energy);
  }
  function puff(x, y, z, steam = false, strength = 1) {
    if (smoke.length < 95)
      smoke.push({
        x,
        y,
        z,
        steam,
        strength,
        t: 0,
        dx: rand() * 0.32 - 0.16,
        dz: rand() * 0.27 - 0.135,
        rate: 0.38 + rand() * 0.34,
      });
  }
  function flare(x, y, z, n) {
    for (let i = 0; i < n && sparks.length < 170; i++) {
      sparks.push({
        x,
        y,
        z,
        t: 0,
        dx: (rand() - 0.5) * 1.1,
        dz: (rand() - 0.5) * 1.1,
        dy: 0.5 + rand() * 1.7,
      });
    }
  }
  function emit(kind, x, y, z, heat, material) {
    if (material === "lava") {
      state.landed++;
      if (heat > 0.48 && rand() < 0.16) flare(x, y, z, 2);
      if (!bath.wet[key(x, z)] && rand() < 0.14) puff(x, y, z);
      voice(kind, x, y, z, 0.6);
    }
  }
  function reset() {
    seed = 417;
    bath.reset();
    shop.reset();
    state.water.reset();
    state.threads.length = 0;
    particle.list.length = smoke.length = sparks.length = stones.length = 0;
    for (const k in last) delete last[k];
    Object.assign(state, {
      x: -0.28,
      z: 0.08,
      tx: -0.28,
      tz: 0.08,
      y: 0,
      time: 0,
      tool: "ladle",
      held: false,
      mode: "carry",
      age: 0,
      latch: 0,
      wind: 0,
      landed: 0,
      casts: 0,
      slow: false,
      tilt: 1,
      grip: 0.75,
      handling: "place",
      direction: 0,
      continuous: false,
      feed: 1,
      sluice: 0,
      macro: false,
      cut: false,
      hands: false,
      focus: null,
      startCount: 0,
      thermal: false,
      grab: null,
      rodHeat: 0,
      rx: 1,
      rz: 0,
    });
    Object.assign(cup, {
      x: 0.035,
      y: 0.46,
      z: 0.08,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 1,
      rz: 0,
      angle: 0.26,
      heat: 1.04,
      count: 0,
      memoryX: 0,
      memoryZ: 0,
      credit: 0,
      stopAt: 0,
      iron: 0.32,
      coat: 0,
      sloshX: 0,
      sloshZ: 0,
    });
    if (state.volume) cup.count = LIMIT;
    else particle.fill(cup, LIMIT, 1.04);
  }
  function select(name) {
    if (!tools.includes(name)) return false;
    state.threads.length = 0;
    release(true);
    state.tool = name;
    state.mode = "carry";
    state.latch = 0;
    if (name === "mould") {
      state.tx = mould[0];
      state.tz = mould[1];
    }
    return true;
  }
  function aim(x, z) {
    if (state.tool === "mould" && !state.grab) return;
    state.tx = clamp(x, -1.98, 1.91);
    state.tz = clamp(z, -1.61, 1.61);
  }
  function press(x, z) {
    aim(x, z);
    state.held = true;
    state.age = 0;
    state.latch = 0;
    const t = state.tool;
    shop.press(t, state.tx, state.tz);
    if (state.volume && ["dam", "channel", "break", "stamp"].includes(t))
      state.volume.action = { kind: 3, x, y: state.y, z, id: 0 };

    if (t === "water") state.water.start();
    if (t === "ladle") {
      state.startCount = cup.count;
      cup.stopAt = 0;
      state.mode = sManual(state)
        ? state.handling === "tip"
          ? "pour"
          : "dip"
        : cup.count && cup.heat > 0.255
          ? "pour"
          : "dip";
    } else if (t === "stone") {
      stones.push({ x: state.tx, y: 0.96, z: state.tz, vy: 0, r: 0.072 + 0.068 * rand(), heat: 0, age: 0 });
    } else if (t === "mould") {
      const c = bath.cast();
      if (c.ready) {
        state.casts++;
        state.grab = {
          x: mould[0],
          z: mould[1],
          y: 0.25,
          heat: c.heat,
          r: 0.083,
          cast: true,
          original: c.volume,
          profile: state.volume ? [] : bath.extract(),
          volume: c.volume,
          stamp: !!state.stamp?.inside,
          core: c.peak,
          fill: clamp(c.volume / 0.024, 0.16, 1),
          vy: 0,
          age: 0,
        };
        if (state.volume) {
          const id = (state.grab.binding = state.volume.nextId++);
          state.volume.action = { kind: 1, x: mould[0], y: 0.042 + c.volume / 0.544, z: mould[1], id };
          state.grab.volume = 0;
        }
        if (state.stamp?.inside) state.stamp = null;
        stones.push(state.grab);

        voice("metal", mould[0], 0.25, mould[1]);
      }
    } else if (t === "tongs") {
      state.grab = stones.find((o) => Math.hypot(o.x - x, o.z - z) < (o.cast ? 0.37 : 0.25)) || null;
      if (!state.grab && state.volume && state.volume.stats.solid) {
        const id = state.volume.nextId++;
        const y = bath.surface(key(x, z));
        state.volume.action = { kind: 2, x, y, z, id };
        state.grab = { x, y, z, vy: 0, r: 0.12, age: 0, volume: 0, crust: true, heat: 0.26, binding: id };
        stones.push(state.grab);
      }
      if (!state.grab && !state.volume) {
        const i = key(x, z);
        if (bath.T[i] < 0.5 && (bath.ice[i] > 0.002 || bath.shell[i] > 0.16)) {
          const o = { x, y: bath.height(x, z), z, r: 0.12, heat: bath.T[i], vy: 0, age: 0, crust: true };
          o.volume = 0;
          bath.patch(x, z, 0.154, (j, w) => {
            const take = (bath.ice[j] + 0.008 * bath.shell[j]) * w * DX * DX;
            o.volume += take;
            if (bath.wet[j]) bath.debit(take);
            bath.ice[j] *= 1 - w;
            if (bath.wet[j]) {
              bath.T[j] = Math.min(1, bath.T[j] + w * 0.65);
              bath.shell[j] *= 1 - w;
            }
          });
          state.grab = o;
          stones.push(o);
        }
      }
      voice("metal", x, 0.24, z);
    }
  }
  function sManual(s) {
    return !!s.volume && s.tool === "ladle" && s.handling !== "place";
  }
  function release(cancel = false) {
    if (sManual(state)) cancel = true;
    if (state.tool === "water" && (state.held || cancel)) state.water.release(cancel);
    if (state.held && state.age < 0.2 && !cancel) {
      if (state.mode === "dip") state.latch = 1.2;
      if (["bellows", "rod"].includes(state.tool)) state.latch = 0.47;
    } else if (!cancel && state.held && state.mode === "dip" && cup.count === 0) state.latch = 0.56;
    // A click is an automatic pour. A longer press queues only the dose
    // requested, even when released while travelling to the target.
    if (!cancel && state.held && state.mode === "pour") {
      const ticks = Math.round(state.age / STEP);
      const full = ticks <= 6 && state.tilt >= 0.98;
      const dose = full ? LIMIT : Math.max(1, Math.floor(ticks * 1.72 * state.tilt));
      cup.stopAt = Math.max(0, state.startCount - dose);
      state.latch = full ? 1.95 : cup.count > cup.stopAt ? 1.2 : 0;
    }
    if (cancel) {
      state.latch = 0;
      state.mode = "carry";
    }
    if (
      !cancel &&
      state.held &&
      !state.volume &&
      state.tool === "rod" &&
      state.age >= 0.2 &&
      bath.wet[key(state.x, state.z)]
    ) {
      state.threads.push({ rod: true, x: state.x, z: state.z, t: 0, life: 0.27 });
    }
    if (state.tool === "mould" && state.grab?.cast && !cancel && state.age < 0.2) {
      state.grab.x = 1.585;
      state.grab.z = 0.02;
      state.grab.y = 0.41;
    }
    state.dragging = null;
    state.held = false;
    state.grab = null;
  }
  function moveCup(active) {
    const s = state;
    const dipping = s.tool === "ladle" && s.mode === "dip" && active;
    const pour = s.tool === "ladle" && s.mode === "pour" && active && cup.count > 0;
    if (!active || (cup.count <= cup.stopAt && s.mode === "pour")) s.mode = "carry";
    const i = key(s.x, s.z),
      base = bath.surface(i);
    const aligned = Math.hypot(s.tx - s.x, s.tz - s.z) < 0.18 || s.age > 0.57;
    const receiver = shop.under(s.x, s.z);
    const down = dipping && bath.wet[i] && aligned && !receiver;
    if (!s.volume && dipping && aligned && receiver) {
      shop.scoop(receiver);
      if (!receiver.count || cup.count >= LIMIT) {
        s.mode = "carry";
        s.latch = 0;
      }
    }
    const wantAngle = down
      ? 0
      : pour && aligned
        ? 0.43 + (s.volume ? (sManual(s) ? 2.0 : 1.46) : 0.84) * s.tilt
        : 0.115;
    cup.angle += (wantAngle - cup.angle) * 0.16;
    cup.rx = s.rx;
    cup.rz = s.rz;
    const offset = down || (dipping && receiver) ? 0 : 0.224 * Math.cos(cup.angle) + (pour ? 0.027 : 0.068);
    const ty =
      dipping && receiver && aligned
        ? receiver.y + (s.volume ? -0.072 : 0.107)
        : down
          ? base - 0.064
          : Math.max(0.48, Math.min(1.08, (receiver?.y ?? base) + 0.44 + (pour ? 0.159 : 0))) +
            0.008 * Math.sin(s.time * 1.78);
    const f = (a, b) => clamp((b - a) * (0.245 - (0.046 * cup.count) / LIMIT), -0.07, 0.07);
    const prevX = cup.vx,
      prevZ = cup.vz;
    cup.vx = f(cup.x, s.x + offset * s.rx) * 60;
    cup.vz = f(cup.z, s.z + offset * s.rz) * 60;
    cup.vy = f(cup.y, ty) * 60;
    cup.sloshX += clamp((prevX - cup.vx) * 0.018, -0.055, 0.055);
    cup.sloshZ += clamp((prevZ - cup.vz) * 0.018, -0.055, 0.055);
    cup.x += cup.vx * STEP;
    cup.z += cup.vz * STEP;
    cup.y += cup.vy * STEP;
    const contact = down && cup.y < base + 0.025;
    cup.iron += STEP * ((contact ? 1 : cup.heat * 0.86) - cup.iron) * (contact ? 1.4 : 0.22);
    if (s.volume) {
      s.volume.intake = contact
        ? 1
        : receiver && dipping && aligned && cup.y < receiver.y + 0.05
          ? 2 + s.vessels.indexOf(receiver)
          : 0;
      if (!sManual(s) && dipping && cup.count >= LIMIT && cup.heat > 0.56) {
        s.mode = "carry";
        s.latch = 0;
      }
      s.volume.discharge = pour && cup.angle > 0.47 && aligned && cup.heat > 0.24 ? Math.ceil(9 * s.tilt) : 0;
      if (s.volume.discharge) {
        cup.coat = cup.heat;
        voice("flow", cup.x, cup.y, cup.z, 0.6);
      }
      cup.coat = Math.max(0, cup.coat - STEP * 0.23);
      return;
    }
    if (contact) {
      const before = cup.count;
      if (cup.count < LIMIT)
        particle.fill(cup, Math.ceil(3 + 6 * clamp((base - cup.y) * 15)), Math.max(0.64, bath.T[i]));
      bath.debit((cup.count - before) * UNIT);
      bath.disturb(cup.x, cup.z, 0.35, 0.052, 0.006, cup.vx * 0.12, cup.vz * 0.12);
      voice("dip", cup.x, base, cup.z, 0.72);
      if (cup.count === LIMIT && cup.heat > 0.56) {
        s.mode = "carry";
        s.latch = 0;
        cup.coat = 1;
        for (let j = 0; j < 4; j++) {
          const a = j * 1.72,
            dx = 0.14 * Math.cos(a),
            dz = 0.14 * Math.sin(a);
          s.threads.push({ x: cup.x + dx, z: cup.z + dz, dx, dz, t: 0, life: 0.25 + 0.145 * rand() });
        }
        bath.disturb(s.x, s.z, 0.41, -0.8);
        for (let j = 0; j < 7; j++)
          particle.add(
            s.x + rand() * 0.32 - 0.16,
            base + 0.07,
            s.z + rand() * 0.26 - 0.13,
            rand() - 0.5,
            0.45 + rand(),
            rand() - 0.5,
            0.94,
            false,
            "spray",
          );
      }
    }
    cup.coat = Math.max(0, cup.coat - STEP * 0.15);
    const inertiaX = cup.memoryX ?? 0,
      inertiaZ = cup.memoryZ ?? 0;
    cup.memoryX = inertiaX * 0.87 + cup.vx * 0.13;
    cup.memoryZ = inertiaZ * 0.87 + cup.vz * 0.13;
    if (
      s.tool === "ladle" &&
      !active &&
      cup.count > 0 &&
      cup.heat > 0.54 &&
      Math.hypot(inertiaX - cup.vx, inertiaZ - cup.vz) > 4.95 &&
      inertiaX * cup.vx + inertiaZ * cup.vz < -1.8
    ) {
      cup.memoryX = cup.memoryZ = 0;
      const o = particle.list.find((p) => p.held);
      if (o) {
        o.held = false;
        o.age = 0;
        o.vy = 1.12;
        o.vx = inertiaX * 0.4;
        o.vz = inertiaZ * 0.4;
        cup.count--;
      }
    }
    if (pour && aligned && cup.angle > 0.47 && cup.heat > 0.24) {
      cup.coat = cup.heat;
      voice("flow", cup.x, cup.y, cup.z, 0.6);
    }
    particle.step(cup, pour && aligned, contact, s.wind * s.rx, shop.intercept);
  }
  function step() {
    const s = state;
    s.time += STEP;
    s.age += STEP;
    const active = s.held || s.latch > 0;
    s.latch = Math.max(0, s.latch - STEP);
    const entry = active && s.tool === "water" ? s.water.entry : null;
    const vx = clamp(((entry?.x ?? s.tx) - s.x) * 19, -5, 5),
      vz = clamp(((entry?.z ?? s.tz) - s.z) * 19, -5, 5);
    s.x += vx * STEP;
    s.z += vz * STEP;
    const x = s.x,
      z = s.z,
      i = key(x, z),
      y = (s.y = bath.surface(i));
    const tool = s.tool;
    if (active && tool === "rod") {
      bath.disturb(x, z, 0.242, 0.058, 0.021, vx * 0.36, vz * 0.36);
      s.rodHeat += (bath.T[i] - s.rodHeat) * 0.045;
      if (rand() < 0.15) flare(x, y, z, 1);
      voice("scrape", x, y, z, 0.42 + Math.min(0.5, Math.hypot(vx, vz) * 0.12));
    } else s.rodHeat *= 0.996;
    s.wind += (Number(active && tool === "bellows") * 3 - s.wind) * 0.145;
    if (s.wind > 0.2) {
      bath.disturb(x, z, 0.53, 0.013, -0.002, s.wind * s.rx * 0.08, s.wind * s.rz * 0.08);
      if (rand() < 0.36) flare(x, y, z, 2);
      voice("wind", x, y, z, s.wind * 0.3);
    }
    if (s.volume) {
      s.volume.vx = vx;
      s.volume.vz = vz;
    }
    shop.tick(active, vx, vz);
    moveCup(active);
    s.water.step(active && tool === "water", vx, vz);
    for (let k = s.threads.length - 1; k >= 0; k--) {
      const thread = s.threads[k];
      thread.t += STEP;
      if (thread.t >= thread.life || Math.hypot(thread.x - x, thread.z - z) > 0.86) {
        particle.add(thread.x, 0.18, thread.z, 0.08, -0.7, 0.04, 0.94, false, "spray");
        s.threads.splice(k, 1);
      }
    }
    for (const o of stones) {
      if (o.coat > 0) o.coat = Math.max(0, o.coat - STEP * 0.103);
      if (s.volume) integrateSpin(o, o === s.grab, !!bath.wet[key(o.x, o.z)], o.age > 0, s.wind, vx, vz);
      if (o === s.grab) {
        o.x = x;
        o.z = z;
        o.y = y + 0.42;
        o.vy = 0;
        if (!s.volume && o.coat > 0.57 && rand() < 0.13) {
          particle.add(o.x, o.y - o.r, o.z, 0.04, -0.48, 0.01, o.coat, false, "spray");
          o.coat -= 0.046;
        }
        continue;
      }
      const j = key(o.x, o.z),
        liquid = bath.wet[j],
        floor = liquid && s.volume && o.level != null ? o.level : bath.surface(j);
      if (s.volume && liquid && !o.binding) {
        o.driftX = clamp((o.driftX || 0) * 0.94, -0.46, 0.46);
        o.driftZ = clamp((o.driftZ || 0) * 0.94, -0.46, 0.46);
        o.x += STEP * o.driftX;
        o.z += STEP * o.driftZ;
      }
      o.vy -= STEP * 9.81;
      const buoyant = s.volume && liquid && !o.binding;
      const support = buoyant ? floatBody(o, floor) : floor + (s.volume ? extent(o) : o.r);
      const entering = buoyant && o.age === 0 && o.y < floor + o.r;
      o.y += o.vy * STEP;
      if (entering || o.y < support) {
        if (o.vy < -1.2) {
          const power = Math.min(1.9, -o.vy * 0.45);
          // Energy spent breaking the cold crust does not drive a full splash.
          const skin = bath.shell[j];
          if (liquid && skin > 0.1) {
            bath.patch(o.x, o.z, o.r * 2, (k, w) => {
              if (!bath.wet[k]) return;
              const crack = bath.shell[k] * clamp(w * power);
              bath.shell[k] -= crack;
              bath.T[k] += crack * Math.max(0, 0.84 - bath.T[k]);
              bath.stress[k] = crack;
            });
            voice("rock", o.x, floor, o.z, skin);
          }
          bath.disturb(o.x, o.z, 0.41, power * (1 - 0.71 * skin), 0.024);
          voice(liquid ? "dip" : "rock", o.x, floor, o.z);
          if (liquid && !s.volume)
            for (let k = 0; k < 23 - 13 * skin; k++) {
              const a = rand() * 6.28;
              particle.add(
                o.x,
                floor + 0.07,
                o.z,
                Math.cos(a) * 1.42,
                rand() * 2.2 + 0.65,
                Math.sin(a) * 1.42,
                0.97,
                false,
                "spray",
              );
            }
        }
        o.age += STEP;
        if (liquid && !o.crust && !o.ice && !o.wood) o.coat = bath.T[j];
        if (s.volume) {
          if (o.y < support) {
            o.y = support;
            o.vy = Math.max(0, -o.vy * 0.08);
          }
        } else {
          o.y =
            floor +
            o.r *
              (liquid && (o.wood || o.ice || o.crust)
                ? 0.55
                : liquid
                  ? 0.33 - 0.68 * clamp(o.age / 3)
                  : 0.87);
          o.vy = 0;
        }
        o.heat += ((o.contactHeat ?? bath.T[j]) - o.heat) * (liquid ? 0.009 : 0.0025);
      }
    }
    if (Math.floor(s.time * 60) % 7 === 0) bath.disturb(-0.55, -1.05, 0.211, 0.18, 0.014, 0.025, 0.12);
    if (!s.volume && rand() < 0.073) {
      const j = bath.water[Math.floor(rand() * bath.water.length)];
      const a = wx(j),
        b = wz(j);
      if (bath.T[j] > 0.6 && bath.shell[j] < 0.24) {
        if (s.bubbles.length < 6)
          s.bubbles.push({ x: a, z: b, t: 0, r: 0.034 + 0.07 * rand(), life: 0.31 + rand() * 0.64 });
      }
    }
    for (const group of [smoke, sparks]) {
      for (let j = group.length - 1; j >= 0; j--) {
        const p = group[j];
        p.t += STEP;
        const f = s.wind * clamp(1.4 - Math.hypot(p.x - x, p.z - z));
        p.x += STEP * (p.dx + f * s.rx);
        p.z += STEP * (p.dz + f * s.rz);
        if (group === smoke) {
          p.y += STEP * p.rate;
          if (s.grab?.cast && p.steam) {
            p.x += STEP * (p.x > s.grab.x ? 0.54 : -0.54);
            p.t += STEP * 0.51;
          }
        } else {
          p.y += p.dy * STEP;
          p.dy -= STEP * 2.7;
        }
        if (p.steam) p.t += STEP * 0.51;
        if (p.t > (group === smoke ? 2.45 : 0.84) || p.y < -0.05) group.splice(j, 1);
      }
    }
    if (!s.volume) bath.step(s.time);
  }
  function balance() {
    if (state.volume) return state.volume.stats.balance || null;
    let carried = 0;
    for (const p of particle.list) if (p.kind === "lava") carried += UNIT;
    for (const v of state.vessels) carried += v.count * UNIT;
    for (const o of stones) carried += o.volume || 0;
    let deposited = 0;
    for (const i of bath.shore) deposited += (bath.melt[i] + bath.ice[i]) * DX * DX;
    return {
      carried,
      deposited,
      reservoir: bath.reservoir,
      error: carried + deposited + bath.reservoir - LIMIT * UNIT,
    };
  }
  reset();
  return Object.assign(state, {
    balance,
    step,
    reset,
    select,
    aim,
    press,
    release,
    particles: particle.list,
  });
}
