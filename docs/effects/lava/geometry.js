import { rotate } from "./rigid.js";
import { LIMIT, UNIT } from "./particles.js";
import { filmBits, heatBits } from "./film.js";
import { NX, NZ, N, wx, wz, bank, clamp, mould, terrain, cavity } from "./bath.js";

import { foundry, stream, meniscus } from "./foundry.js";
export const MAT = {
  ground: 0,
  rock: 1,
  iron: 2,
  brass: 3,
  leather: 4,
  lava: 5,
  water: 6,
  smoke: 7,
  steam: 8,
  spark: 9,
  crust: 10,
  marker: 11,
};
export const up = [0, 1, 0],
  right = [1, 0, 0],
  front = [0, 0, 1],
  origin = [0, 0, 0];
export const mul = (a, k) => a.map((v) => v * k);
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const sub = (a, b) => add(a, b, -1);
export const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
const tau = 2 * Math.PI;
function mesh() {
  const data = [],
    indices = [];
  function vertex(p, n) {
    data.push(...p, ...n);
    return data.length / 6 - 1;
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  function face(a, b, c, d) {
    const n = norm(cross(sub(b, a), sub(d, a)));
    quad(vertex(a, n), vertex(b, n), vertex(c, n), vertex(d, n));
  }
  function lathe(profile, sides = 36, rough = 0) {
    const start = data.length / 6;
    for (let i = 0; i < profile.length; i++) {
      const [r, h] = profile[i],
        l = profile[Math.max(0, i - 1)],
        f = profile[Math.min(i + 1, profile.length - 1)];
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides,
          x = Math.cos(a),
          z = Math.sin(a);
        const radial =
          r *
          (1 +
            rough *
              (0.07 * Math.sin(a * 3 + 2 * h) + 0.063 * Math.cos(5 * a - h) + 0.05 * Math.sin(13 * a + h)));
        const b = vertex(
          [x * radial, h + r * rough * 0.084 * Math.sin(4 * a), z * radial],
          norm([x * (f[1] - l[1]), l[0] - f[0], z * (f[1] - l[1])]),
        );
        const c = start + i * sides + ((j + 1) % sides);
        if (i) quad(b - sides, b, c, c - sides);
      }
    }
  }
  return { data, indices, vertex, quad, face, lathe };
}
export function geometry() {
  const result = {};
  function shape(id, build) {
    const m = mesh();
    build(m);
    result[id] = { vertices: new Float32Array(m.data), indices: new Uint16Array(m.indices) };
  }
  shape("grid", (m) => {
    for (let i = 0; i < N; i++) {
      m.vertex([wx(i), 0, wz(i)], up);
      if (i >= NX && i % NX) m.quad(i - NX - 1, i - 1, i, i - NX);
    }
  });
  const radial = (n = 14) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = Math.PI * (i / n - 0.5);
      return [Math.cos(a), Math.sin(a)];
    });
  // Four equal-volume parcels share a single instance in the particle view.
  shape("samples", (m) => {
    for (let i = 0; i < 4; i++) {
      const start = m.data.length;
      m.lathe(radial(6), 9);
      for (let j = start; j < m.data.length; j += 6) m.data[j + 1] += i * 4;
    }
  });
  shape("drop", (m) => m.lathe(radial(7), 10));
  shape("pebble", (m) => m.lathe(radial(7), 12, 1));
  shape("rod", (m) =>
    m.lathe(
      [
        [0, -1],
        [0.89, -1],
        [1, -0.95],
        [1, 0.95],
        [0.89, 1],
        [0, 1],
      ],
      22,
    ),
  );
  shape("box", (m) => {
    const row = (x, y) => [
      [x, y, -1],
      [x, y, 1],
    ];
    const p = [...row(-1, -1), ...row(-1, 1), ...row(1, -1), ...row(1, 1)];
    for (const f of [
      [0, 2, 6, 4],
      [1, 5, 7, 3],
      [2, 3, 7, 6],
      [0, 4, 5, 1],
      [4, 6, 7, 5],
      [0, 1, 3, 2],
    ])
      m.face(...f.map((i) => p[i]));
  });
  shape("rim", (m) => {
    const ring = Array.from({ length: 13 }, (_, i) => [
      1 + 0.041 * Math.cos((tau * i) / 12),
      0.041 * Math.sin((tau * i) / 12),
    ]);
    m.lathe(ring, 64);
  });
  shape("bowl", (m) => {
    const wall = [];
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * 1.571;
      wall.push([Math.sin(a), -Math.cos(a)]);
    }
    wall.push([1, 0.018], [0.974, 0.043], [0.93, 0.017]);
    for (let i = 22; i >= 0; i--) {
      const a = (i / 22) * 1.571;
      wall.push([0.925 * Math.sin(a), -0.92 * Math.cos(a)]);
    }
    m.lathe(wall, 64, 0.041);
  });
  shape("jug", (m) =>
    m.lathe(
      [
        [0, -0.8],
        [0.74, -0.8],
        [1, -0.41],
        [1, 0.16],
        [0.52, 0.62],
        [0.52, 0.9],
        [0.62, 0.92],
        [0.62, 1],
        [0.46, 1],
        [0.45, 0.64],
        [0, 0.54],
      ],
      32,
    ),
  );
  foundry(shape);
  shape("puff", (m) => m.face([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]));
  // Columnar basalt with broken tops, beveled edges and cooling fractures.
  let seed = 45;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  shape("bank", (m) => {
    const block = (x, z, r, h, base = -0.38) => {
      const n = 5 + Math.floor(rnd() * 3),
        a = rnd() * tau;
      const top = [],
        bevel = [],
        bottom = [],
        mid = [],
        peak = [x, h + 0.03 * r, z];
      for (let j = 0; j < n; j++) {
        const f = a + (j * tau) / n + (0.5 - rnd()) * 0.22,
          dx = r * Math.cos(f),
          dz = r * Math.sin(f),
          y = h + r * (rnd() - 0.55) * 0.32;
        top.push([x + 0.83 * dx, y, z + 0.83 * dz]);
        bevel.push([x + dx, y - 0.16 * r, z + dz]);
        mid.push([x + dx * 1.01, base + (h - base) * 0.46, z + dz * 1.06]);
        bottom.push([x + dx * 1.08, base, z + dz * 1.12]);
      }
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        m.face(bottom[j], mid[j], mid[k], bottom[k]);
        m.face(mid[j], bevel[j], bevel[k], mid[k]);
        m.face(bevel[j], top[j], top[k], bevel[k]);
        m.face(top[j], peak, peak, top[k]);
      }
    };
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 90; j++) {
        const a = (j * tau) / 90,
          x = Math.cos(a) * (2.32 + i * 0.56),
          z = Math.sin(a) * (1.95 + i * 0.65);
        block(x, z, 0.21 + rnd() * 0.27, 0.18 + rnd() * (i ? 1.38 : 0.44));
      }
    for (let j = 0; j < 64; j++) {
      const a = (j * tau) / 64;
      block(Math.sin(a) * 4.4, Math.cos(a) * 4.4, 0.51 + rnd() * 0.39, 1.18 + 1.4 * rnd());
    }
    for (let j = 0; j < 310; j++) {
      const x = rnd() * 4.7 - 2.35,
        z = rnd() * 3.92 - 1.96,
        d = bank(x, z);
      if (d < 0.015 || cavity(x, z) < 0.28) continue;
      const r = 0.023 + rnd() ** 3 * 0.165;
      if (d < 0.25 && r > 0.08) continue;
      // Keep loose slag clear of the casting table and raised mould.
      if (x > 1.17 && x < 2 && Math.abs(z) < 0.86) continue;
      block(x, z, r, terrain(x, z) + r * (0.15 + 0.81 * rnd()), -0.09);
    }
  });
  return result;
}

// 8 B per vertex. Height has 16 bits, followed by temperature, coverage,
// octant slopes and advected material coordinates. No CPU texture uploads.
export function packSurface(b, p, slot, heads = new Float64Array(N)) {
  for (let i = 0; i < N; i++) heads[i] = b.surface(i) + b.film.depth[i];
  for (let i = 0; i < N; i++) {
    const j = (slot ? slot[i] : i) * 8,
      l = i % NX ? i - 1 : i,
      r = i % NX < NX - 1 ? i + 1 : i;
    const h = Math.round(clamp((heads[i] + 0.25) * 0.66) * 65535);
    const x = (heads[l] - heads[r]) * 10,
      z = (heads[i < NX ? i : i - NX] - heads[Math.min(N - 1, i + NX)]) * 10;
    const inv = 126 / Math.sqrt(1 + x * x + z * z);
    p[j] = h >> 8;
    p[j + 1] = h & 255;
    p[j + 2] = clamp(b.T[i] / 1.3) * 255;
    p[j + 3] = (b.wet[i] ? 128 : b.molten(i) ? 64 : 0) + filmBits(b, i);
    p[j + 4] = 127 + x * inv;
    p[j + 5] = 127 + z * inv;
    if (!b.wet[i]) {
      const bits = heatBits(b, i);
      p[j + 6] = bits & 255;
      p[j + 7] = bits >> 8;
      continue;
    }
    p[j + 6] = 127 + clamp(b.dx[i] * 205, -126, 126);
    p[j + 7] = 127 + clamp(b.dz[i] * 205, -126, 126);
  }
}

export function instances(shapes) {
  const groups = {};
  for (const name in shapes) groups[name] = { name, data: new Float32Array(16 * 1024), count: 0 };
  function put(shape, p, x, y, z, mat, heat = 0, arg = 0, age = 0) {
    const g = groups[shape];
    if (g.count >= 1024) return;
    const i = g.count++ * 16,
      a = g.data;
    a.set(x, i);
    a.set(y, i + 4);
    a.set(z, i + 8);
    a.set(p, i + 12);
    a[i + 3] = mat;
    a[i + 7] = heat;
    a[i + 11] = arg;
    a[i + 15] = age;
  }
  function at(shape, p, size, mat, heat = 0, arg = 0, age = 0) {
    put(shape, p, [size[0], 0, 0], [0, size[1], 0], [0, 0, size[2]], mat, heat, arg, age);
  }
  function link(a, b, r, mat, heat = 0, shape = "rod", arg = 0) {
    const axis = sub(b, a),
      v = norm(axis);
    const x = norm(cross(v, Math.abs(v[1]) < 0.95 ? up : front)),
      z = cross(x, v);
    put(shape, add(a, axis, 0.5), mul(x, r), mul(axis, 0.5), mul(z, r), mat, heat, arg);
  }
  const pos = (o) => [o.x, o.y, o.z];
  const { rock, iron, brass, leather, lava, water, crust, marker } = MAT;
  return (s, view, stage) => {
    for (const g of Object.values(groups)) g.count = 0;
    put("grid", origin, right, up, front, 0);
    put("bank", origin, right, up, front, rock);
    put("cage", origin, right, up, front, iron);
    // The GPU stream is made of recirculated grains. Aim its inlet vane.
    if (s.volume) {
      const theta = Math.atan2(1.6 * s.sluice, 0.82),
        sin = Math.sin(theta),
        cos = Math.cos(theta);
      put(
        "box",
        [-0.55, 0.414, -1.34],
        [0.013 * cos, 0, -0.013 * sin],
        [0, 0.029, 0],
        [0.101 * sin, 0, 0.101 * cos],
        brass,
      );
    }
    at(
      "box",
      [-0.55, 0.37, -1.59],
      [0.163, 0.031, 0.389],
      lava,
      s.volume ? 0.22 + 0.64 * s.feed : 0.86,
      0.81,
    );
    if (!s.volume)
      for (let k = 0; k < 3; k++) {
        const x = -0.55 + (k - 1) * 0.083,
          t = s.time + k * 2.7;
        const w = k === 1 ? 0.108 : 0.058 + 0.017 * Math.sin(t * 1.72);
        const lip = [x, 0.372, -1.23],
          bend = [x + 0.014 * Math.sin(t), 0.295, -1.137];
        const base = [x + 0.024 * Math.sin(t * 1.7), -0.012, -1.048 + 0.025 * Math.cos(t)];
        const r = w * (0.69 + 0.06 * Math.sin(t * 4.2));
        put("thread", base, [x, 0.38, -1.52], lip, bend, 14, 0.91 + k * 0.022, w, w * 0.84);
        put("thread", [base[0], -0.38, -1.01], lip, bend, base, 14, 0.95 + k * 0.025, w * 0.84, r);
      }
    for (const k of [-1, 1]) {
      at("box", [mould[0] + k * 0.22, 0.14, mould[1]], [0.036, 0.084, 0.467], iron);
      at("box", [mould[0], 0.14, mould[1] + k * 0.43], [0.19, 0.084, 0.035], iron);
      for (const q of [-1, 1])
        at("drop", [mould[0] + k * 0.22, 0.227, mould[1] + q * 0.375], [0.021, 0.009, 0.021], brass);
    }
    at("box", [mould[0], 0.023, mould[1]], [0.187, 0.02, 0.404], iron);
    for (const k of [-1, 1]) {
      const zz = mould[1] + k * 0.46;
      link([mould[0] - 0.105, 0.145, zz + k * 0.075], [mould[0] + 0.105, 0.145, zz + k * 0.075], 0.018, iron);
      for (const q of [-1, 1]) {
        const xx = mould[0] + q * 0.094;
        link([xx, 0.145, zz], [xx, 0.145, zz + k * 0.078], 0.017, brass);
        at("box", [mould[0] + q * 0.22, 0.212, zz - k * 0.048], [0.04, 0.015, 0.029], brass);
      }
    }
    const c = s.cup,
      r = view.right,
      d = [-r[2], 0, r[0]],
      base = [s.x, s.y, s.z],
      active = s.held || s.latch > 0;
    const offset = (p, x, y, z) => add(add(add(p, r, x), d, z), up, y);
    // Two-link arm constrained by the grip, with a second two-link solve
    // for the fingers. Local axes follow the actual, moving handle.
    function glove(a, b) {
      if (!s.hands) return;
      const axis = norm(sub(b, a)),
        across = norm(cross(axis, up)),
        top = cross(across, axis);
      const wrist = add(add(a, sub(b, a), 0.32), top, 0.061);
      const root = offset(wrist, 0.6, 0.35, 0.75);
      const wa = sub(root, wrist),
        len = Math.hypot(...wa);
      const elbow = add(add(wrist, wa, 0.5), across, Math.sqrt(Math.max(0, 0.57 ** 2 - len ** 2 / 4)));
      link(root, elbow, 0.092, leather);
      at("drop", elbow, [0.095, 0.095, 0.095], leather);
      link(elbow, wrist, 0.084, leather);
      link(add(wrist, sub(elbow, wrist), 0.11), add(wrist, sub(elbow, wrist), 0.29), 0.099, iron);
      const palm = add(wrist, axis, -0.082);
      put("drop", palm, mul(axis, 0.147), mul(top, 0.061), mul(across, 0.085), leather);
      const grip = 0.65 + 0.22 * Number(active) + 0.085 * Math.sin(s.time * 2.7);
      for (let j = 0; j < 4; j++) {
        const finger = add(add(palm, axis, (j - 1.5) * 0.043), across, 0.054);
        const tip = add(add(finger, top, -0.117), across, -0.046 * grip);
        const joint = add(
          add(finger, sub(tip, finger), 0.5),
          across,
          Math.sqrt(Math.max(0, 0.074 ** 2 - Math.hypot(...sub(tip, finger)) ** 2 / 4)),
        );
        link(finger, joint, 0.026, leather, 0, "drop");
        link(joint, tip, 0.023, leather, 0, "drop");
        at("drop", joint, [0.024, 0.025, 0.026], leather);
      }
      link(add(palm, across, -0.065), add(add(palm, axis, -0.11), top, -0.057), 0.033, leather, 0, "drop");
    }
    const handle = (a, b, h) => {
      glove(a, b);
      const u = sub(b, a),
        p = (t) => add(a, u, t);
      link(a, b, 0.025, iron, h);
      link(p(0.39), p(0.99), 0.042, leather);
      for (const t of [0.34, 0.4, 0.42, 0.94, 0.98]) link(p(t), p(t + 0.017), 0.047, brass, h * 0.4);
      for (let i = 0; i < 7; i++) link(p(0.45 + i * 0.066), p(0.464 + i * 0.066), 0.044, iron);
    };
    const showTool = s.tool !== "orbit";
    // Strands on the retreating tool stretch from a fixed point on the bath.
    for (const thread of s.threads) {
      const f = thread.t / thread.life;
      const a = [thread.x, s.bath.height(thread.x, thread.z), thread.z];
      const b = thread.rod ? offset(base, 0.01, 0.139, 0) : [c.x + thread.dx, c.y - 0.141, c.z + thread.dz];
      const belly = add(add(a, sub(b, a), 0.55), up, -0.033);
      link(a, belly, 0.021 * (1 - f) + 0.003, lava, 0.96, "rod", 0.7);
      link(belly, b, 0.019 * (1 - f) + 0.003, lava, 0.94, "rod", 0.7);
    }
    if (s.tool === "ladle") {
      const p = pos(c),
        cs = Math.cos(c.angle),
        sn = Math.sin(c.angle);
      const side = add(mul(r, cs), up, sn),
        axis = add(mul(up, cs), r, -sn);
      const bowl = (id, y, radius, mat, hot = c.iron) =>
        put(id, add(p, axis, y), mul(side, radius), mul(axis, radius), mul(d, radius), mat, hot);
      bowl("bowl", 0, 0.224, iron);
      bowl("rim", 0.003, 0.222, brass);
      bowl("rim", -0.062, 0.215, iron);
      bowl("rim", -0.079, 0.207, brass);
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12;
        at(
          "drop",
          add(add(add(p, axis, -0.038), side, 0.219 * Math.cos(a)), d, 0.219 * Math.sin(a)),
          [0.011, 0.011, 0.011],
          brass,
          c.iron,
        );
      }
      if (c.coat > 0) {
        for (let i = 0; i < 5; i++) {
          const a = 2.57 + i * 0.27,
            k = 0.02 + 0.044 * (1 + Math.sin(7 * i)) * c.coat;
          const lip = add(add(p, side, 0.229 * Math.cos(a)), d, 0.229 * Math.sin(a));
          const end = add(add(lip, axis, -k), side, k * 0.15);
          link(lip, end, 0.012, crust, c.coat, "drop");
          if (c.coat > 0.49) at("drop", end, [0.011, 0.015, 0.011], lava, c.coat);
        }
      }
      const root = add(add(p, side, 0.19), d, 0.095);
      const neck = offset(root, 0.13, 0.075, 0.117);
      link(root, neck, 0.044, iron, c.iron);
      handle(neck, offset(neck, 1.63, 0.02, 1.74), c.iron);
      // A meniscus spanning the submerged parcels, with exposed parcels
      // at the lip and in flight still rendered individually.
      if (!s.volume && c.count > 6 && stage > 0) {
        const f = c.count / 124,
          rad = 0.195 * Math.pow(f, 0.33);
        const o = add(add(p, axis, -0.175 + 0.14 * Math.pow(f, 0.56)), side, -0.036 * sn);
        const sloshX = c.sloshX * r[0] + c.sloshZ * r[2],
          sloshZ = c.sloshX * d[0] + c.sloshZ * d[2];
        // Keep the flowing edge attached to the lip as the centre of mass falls.
        if (s.mode === "pour" && c.angle > 0.49) {
          const lip = add(p, side, -0.224);
          link(add(o, side, -rad * 0.55), lip, 0.033 * f ** 0.25, lava, c.heat, "rod", 0.7);
        }
        const tilted = norm(add(add(axis, side, -sloshX), d, -sloshZ));
        meniscus(s, side, tilted, d, rad, o, put);
      }
    } else if (s.tool === "rod" || s.tool === "tongs") {
      const p = offset(base, 0, s.grab ? 0.48 : active ? 0.007 : 0.21, 0),
        b = offset(p, 1.66, 0.48, 1.64);
      if (s.tool === "rod") {
        link(offset(p, 0, -0.09, 0), b, 0.022, iron, s.rodHeat);
        handle(add(p, sub(b, p), 0.45), b, 0);
      } else {
        glove(p, b);
        for (const k of [-1, 1]) {
          const a = offset(p, k * (0.165 - s.jaw * 0.123), -0.05, 0),
            joint = offset(p, 0.19, 0.16, 0.23);
          link(a, joint, 0.021, iron);
          link(a, offset(a, -k * 0.043, -0.055, 0), 0.026, iron);
          link(joint, offset(b, k * 0.085, 0, 0), 0.024, iron);
        }
      }
    } else if (s.tool === "water") {
      const p = s.water.jug.center,
        th = s.water.jug.angle;
      const axis = add(mul(up, Math.cos(th)), r, -Math.sin(th)),
        side = cross(axis, d);
      put("jug", p, mul(side, 0.128), mul(axis, 0.197), mul(d, 0.128), brass);
      put("rim", add(p, axis, 0.184), mul(side, 0.081), mul(axis, 0.121), mul(d, 0.081), iron);
      // Copper collar, handle and a glint inside the pouring lip.
      put("rim", add(p, axis, 0.131), mul(side, 0.069), mul(axis, 0.092), mul(d, 0.069), iron);
      put("rim", add(p, axis, -0.119), mul(side, 0.115), mul(axis, 0.12), mul(d, 0.115), iron);
      if (s.water.jug.flow > 0)
        put("drop", add(p, axis, 0.172), mul(side, 0.057), mul(axis, 0.018), mul(d, 0.057), water);
      handle(add(p, d, 0.081), offset(p, 1.42, 0.15, 1.53), 0);
    } else if (s.tool === "stone" && !s.held && s.age > 0.85) {
      at("pebble", offset(base, 0, 0.42, 0), [0.116, 0.13, 0.128], rock);
    } else if (s.tool === "bellows") {
      const end = offset(base, -0.15, 0.12, 0),
        a = offset(base, -0.5, 0.24, 0.02);
      link(end, a, 0.039, brass);
      for (let j = 0; j < 8; j++) {
        const w = 0.074 + 0.013 * j,
          t = active ? 0.68 + 0.23 * Math.cos(s.time * 17) : 1;
        link(
          offset(a, -j * t * 0.047, 0, 0),
          offset(a, -(j + 1) * t * 0.047, 0, 0),
          w,
          j % 2 ? leather : iron,
        );
      }
    }
    if (s.tool === "stamp") {
      const p = offset(base, 0, active ? 0.052 : 0.28, 0);
      at("drop", p, [0.162, 0.041, 0.162], brass);
      at("seal", add(p, up, 0.044), [0.113, 0.009, 0.113], iron);
      link(p, offset(p, 0.09, 0.26, 0.12), 0.046, leather);
    }
    if (s.tool === "break" || s.tool === "dam" || s.tool === "channel") {
      const p = offset(base, 0, active ? 0.045 : 0.23, 0);
      at("box", p, s.tool === "break" ? [0.084, 0.055, 0.064] : [0.11, 0.087, 0.014], iron);
      handle(p, offset(p, 1.56, 0.68, 1.58), 0.08);
    }
    for (const o of s.vessels) {
      const p = pos(o);
      if (s.volume) {
        const ax = o.axis,
          bearing = o.bearing ?? 0,
          across = [-Math.sin(bearing), 0, Math.cos(bearing)],
          side = cross(ax, across);
        const shell = (shape, y, h, mat) =>
          put(shape, add(p, ax, y), mul(side, o.r), mul(ax, h), mul(across, o.r), mat, o.heat * 0.41);
        shell(o.glass ? "glass" : "bowl", o.glass ? -0.169 : 0, o.glass ? 0.17 : o.r, o.glass ? 12 : iron);
        shell("rim", 0, o.glass ? 0.17 : o.r, brass);
        if (!o.glass) link(add(p, side, 0.19), add(p, side, 0.72), 0.032, leather);
        continue;
      }
      if (o.glass) {
        at("glass", add(p, up, -0.169), [o.r, 0.17, o.r], 12);
        at("rim", p, [o.r, 0.17, o.r], brass);
      } else {
        at("bowl", p, [o.r, o.r, o.r], iron, o.heat * 0.41);
        at("rim", p, [o.r, o.r, o.r], brass);
        link(add(p, right, -0.19), add(p, right, -0.72), 0.032, leather);
      }
      if (o.water > 0) {
        const f = o.water / (LIMIT * UNIT),
          h = o.count / LIMIT,
          depth = o.glass ? 0.32 : 0.17;
        const radius = o.r * (o.glass ? 0.9 : 0.9 * Math.pow(h + f, 0.33));
        at(
          o.glass ? "rod" : "drop",
          add(p, up, depth * (h + f * 0.5 - 1)),
          [radius, 0.51 * depth * f, radius],
          water,
          0,
          0.49,
        );
      }
      if (o.count > 0) {
        const h = o.count / LIMIT,
          depth = o.glass ? 0.32 : 0.17;
        at(
          o.glass ? "rod" : "drop",
          add(p, up, -depth + depth * h * 0.5),
          [
            o.r * (o.glass ? 0.91 : 0.9 * h ** 0.33),
            depth * h * 0.51,
            o.r * (o.glass ? 0.91 : 0.9 * h ** 0.33),
          ],
          lava,
          o.heat,
        );
      }
    }
    if (s.stamp) {
      const { x, z } = s.stamp;
      at(
        "seal",
        [x, s.volume?.cast ? 0.057 + s.volume.cast.volume / 0.272 : s.bath.height(x, z) + 0.02, z],
        [0.139, 0.006, 0.139],
        iron,
        0.22,
      );
    }
    for (const o of s.bubbles) {
      const f = o.t / o.life,
        rad = o.r * Math.sqrt(f);
      at(
        "drop",
        [o.x, s.bath.height(o.x, o.z) - 0.006, o.z],
        [rad, rad * 0.81, rad],
        lava,
        0.62 + f * 0.23,
        0.24,
      );
    }
    if (showTool && !active && !s.grab && s.tool !== "stone")
      at("rim", offset(base, 0, 0.025, 0), [0.078, 0.055, 0.078], marker);
    for (const o of s.stones) {
      const rigid = (shape, p, size, mat, t) =>
        put(
          shape,
          p,
          rotate(o.q, [size[0], 0, 0]),
          rotate(o.q, [0, size[1], 0]),
          rotate(o.q, [0, 0, size[2]]),
          mat,
          t,
        );
      if (s.volume && o.binding) {
        if (o.stamp) rigid("seal", add(pos(o), rotate(o.q, up), 0.061), [0.145, 0.005, 0.145], brass, 0.58);
        continue;
      }
      // The measured profile is needed at the tool and during extraction.
      // Resting casts use a single proxy after several have accumulated.
      if (o.cast && s.stones.length > 3 && o !== s.grab && o.age > 1) {
        at("box", pos(o), [0.182, 0.055 * o.fill, 0.389], crust, o.heat, 0.6);
        if (o.stamp) at("seal", add(pos(o), up, 0.055 * o.fill + 0.005), [0.145, 0.005, 0.145], brass, 0.58);
      } else if (o.cast) {
        // Bin the measured footprint in 10 cm columns. Preserve voids and
        // varying fill height when the casting moves away from the mould.
        const cells = new Map();
        for (const v of o.profile) {
          const id = Math.floor((v.x + 0.2) * 10) + 4 * Math.floor((v.z + 0.4) * 10);
          if (!cells.has(id)) cells.set(id, { h: 0, n: 0, dent: 0 });
          const bin = cells.get(id);
          bin.h += v.h;
          bin.n++;
          bin.dent += v.dent;
        }
        let top = 0;
        for (const [id, bin] of cells) {
          const h =
            Math.min(0.205, (bin.h - bin.dent) / bin.n) * Math.min(1, o.volume / (o.original || o.volume));
          const dz = Math.floor(id / 4) * 0.1 - 0.35;
          if (s.cut && dz > 0.001) continue;
          at(
            "box",
            [o.x + ((id % 4) - 1.5) * 0.094, o.y - o.r * 0.76 + h * 0.5, o.z + dz],
            [0.0471, h * 0.5, 0.0501],
            crust,
            s.cut ? o.core : o.heat,
            0.6,
          );
          top = Math.max(top, h);
        }
        if (o.stamp && !s.cut)
          at("seal", [o.x, o.y - o.r * 0.76 + top + 0.006, o.z], [0.147, 0.007, 0.147], brass, 0.58);
      } else if (o.wood) {
        rigid("box", pos(o), [0.061, 0.059, 0.19], 13, o.burn);
        if (o.burn > 0 && !(o.soaked > 0.15))
          for (let k = -1; k <= 1; k++) {
            const a = add(pos(o), rotate(o.q, front), k * 0.081);
            link(
              a,
              add(add(a, up, 0.15 + 0.069 * Math.sin(s.time * 12 + k)), right, 0.036),
              0.034,
              lava,
              1,
              "drop",
            );
          }
      } else if (o.ice) rigid("box", pos(o), [o.r, o.r, o.r], water, 0);
      else {
        rigid("pebble", pos(o), [o.r, o.r * (o.crust ? 0.35 : 1), o.r], crust, o.heat);
        if (o.coat > 0.02)
          at("pebble", add(pos(o), up, -o.r * 0.53), [o.r * 0.95, o.r * 0.6, o.r * 0.95], crust, o.coat);
      }
    }
    if (!s.volume) stream(s, put, at, stage);
    for (const o of s.water.drops) {
      link(pos(o), [o.x + o.vx * 0.016, o.y + o.vy * 0.016, o.z + o.vz * 0.016], o.r, water, 0, "drop");
    }
    for (const o of s.water.ripples) {
      const size = 0.018 + o.t * (o.hot ? 0.32 : 0.44);
      at(
        "rim",
        [o.x, o.y + 0.006, o.z],
        [size, 0.093 * (1 - o.t / 0.38) * o.energy, size],
        water,
        0,
        0.7,
        o.t,
      );
    }
    const samples = [];
    let spray = 0;
    for (const o of s.particles) {
      if (o.held && s.tool === "ladle") {
        if (stage <= 1) samples.push(pos(o));
        if (c.count < 7 && stage > 0) at("drop", pos(o), [0.029, 0.029, 0.029], lava, o.heat, 0.3);
      }
      if (o.kind === "spray" && spray++ < 20) at("drop", pos(o), [0.011, 0.016, 0.011], lava, o.heat, 0.1);
    }
    for (let i = 0; i < samples.length; i += 4) {
      const hidden = [0, -10, 0];
      put(
        "samples",
        samples[i + 3] || hidden,
        samples[i],
        samples[i + 1] || hidden,
        samples[i + 2] || hidden,
        17,
        c.heat,
      );
    }
    if (stage >= 6) {
      for (const o of s.sparks.slice(-16)) at("drop", pos(o), [0.0034, 0.012, 0.0034], MAT.spark, 1 - o.t);
      for (const o of s.smoke.slice(-26)) {
        const size = (o.steam ? 0.109 : 0.146) + o.t * 0.19;
        put(
          "puff",
          pos(o),
          mul(r, size),
          mul(view.up, size * 1.3),
          view.fwd,
          o.steam ? MAT.steam : MAT.smoke,
          o.t,
          o.strength ?? 1,
          o.t,
        );
      }
    }
    return Object.values(groups).filter((g) => g.count > 0);
  };
}
