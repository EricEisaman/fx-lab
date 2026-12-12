import { vesselLevel } from "./workshop.js";
import { clamp } from "./bath.js";
import { mark } from "./mark.js";

// Static chains, rim hooks, resting tools and a cut-stone spillway.
// Bake repeated details once, instead of submitting a transform per link.
export function foundry(shape) {
  function block(m, x, y, z, w, h, d) {
    const pts = Array.from({ length: 8 }, (_, i) => [
      x + (i & 1 ? w : -w),
      y + (i & 2 ? h : -h),
      z + (i & 4 ? d : -d),
    ]);
    for (const f of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [1, 3, 7, 5],
      [0, 4, 6, 2],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
    ])
      m.face(...f.map((i) => pts[i]));
  }
  shape("seal", (m) => {
    for (let j = 0; j < mark.length; j += 3) {
      const x = mark[j],
        y = mark[j + 1],
        w = mark[j + 2];
      block(m, (x + w * 0.5 - 35) / 35, 0, (y - 29) / 35, w / 70, 1, 0.0147);
    }
  });
  shape("cage", (m) => {
    function ring(cx, cy, cz, turn) {
      const start = m.data.length / 6;
      for (let i = 0; i < 14; i++) {
        const t = (i * Math.PI) / 7,
          cs = Math.cos(t),
          sn = Math.sin(t);
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3,
            r = 0.012 * Math.cos(a);
          const p = [(0.052 + r) * cs, (0.096 + r) * sn, 0.012 * Math.sin(a)];
          const n = [cs * Math.cos(a), sn * Math.cos(a), Math.sin(a)];
          if (turn) {
            p.reverse();
            n.reverse();
          }
          m.vertex([cx + p[0], cy + p[1], cz + p[2]], n);
          const k = start + i * 6,
            l = start + ((i + 1) % 14) * 6;
          m.quad(k + j, k + ((j + 1) % 6), l + ((j + 1) % 6), l + j);
        }
      }
    }
    for (const [x, z] of [
      [-1.83, -1.05],
      [1.68, -1.04],
      [1.89, 0.88],
      [-2.06, 0.53],
    ]) {
      for (let j = 0; j < 10; j++) ring(x, 0.27 + j * 0.155, z, j % 2);
      block(m, x, 0.187, z, 0.103, 0.071, 0.074);
      ring(x, 0.23, z + 0.09, false);
    }
    for (const k of [-1, 1]) {
      block(m, -0.55 + k * 0.203, 0.36, -1.59, 0.034, 0.27, 0.39);
      block(m, -0.55 + k * 0.205, 0.62, -1.59, 0.048, 0.023, 0.404);
    }
    block(m, -0.55, 0.29, -1.59, 0.21, 0.061, 0.39);
    for (const x of [1.5, 1.8]) {
      block(m, x, 0.24, -0.56, 0.022, 0.122, 0.021);
      block(m, x, 0.348, -0.56, 0.055, 0.021, 0.083);
    }
    for (let j = 0; j < 2; j++) block(m, 1.62, 0.39, -0.52 - j * 0.073, 0.415, 0.018, 0.019);
    block(m, 1.3, 0.39, -0.55, 0.091, 0.058, 0.084);
  });
  shape("meniscus", (m) => {
    m.lathe(
      Array.from({ length: 17 }, (_, j) => [j / 16, 0.0]),
      48,
    );
  });
  shape("thread", (m) =>
    m.lathe(
      Array.from({ length: 9 }, (_, i) => [1, i / 8]),
      16,
    ),
  );
  shape("glass", (m) =>
    m.lathe(
      [
        [0, -1],
        [1, -1],
        [1, 1],
        [0.94, 1],
        [0.94, -0.92],
        [0, -0.92],
      ],
      32,
    ),
  );
}

// Smooth the sampled centreline, then integrate segment lengths. The radius
// depends on local mass flux. Gaps after a pinch-off stay disconnected.
export function stream(s, put, at, stage) {
  const list = s.particles.filter((p) => !p.held && p.kind !== "spray");
  list.push(...s.water.jet);
  const child = new Set(list.map((p) => p.link));
  const point = (p) => [p.x, p.y, p.z];
  for (const end of list) {
    if (child.has(end)) continue;
    const chain = [];
    for (let p = end; p; p = p.link) chain.push(p);
    const water = end.kind === "water",
      mat = water ? 6 : 5;
    if (chain.length === 1 || stage === 0) {
      for (const p of chain) {
        const r = water ? Math.cbrt(p.amount * 0.155) : 0.028;
        at("drop", point(p), [r, r * (water ? 1.54 : 1.28), r], mat, p.heat);
      }
      continue;
    }
    const bottom = end.inside
      ? vesselLevel(end.inside)
      : water
        ? s.water.solidAt(end.x, end.z).level
        : s.bath.height(end.x, end.z);
    const origin = point(end);
    if (origin[1] - bottom < (water ? 0.053 : 0.088) && end.vy < 0) {
      if (water) {
        const dt = (origin[1] - bottom) / -end.vy;
        origin[0] += end.vx * dt;
        origin[2] += end.vz * dt;
      }
      origin[1] = bottom;
    }
    const knots = [origin],
      widths = [];
    let mass = 0;
    for (let j = 1; j < chain.length; j++) {
      mass++;
      const p = chain[j],
        prev = chain[j - 1],
        next = chain[j + 1];
      const q = point(p),
        a = knots.at(-1);
      if (next)
        for (const [i, k] of ["x", "y", "z"].entries()) q[i] = q[i] * 0.5 + (prev[k] + next[k]) * 0.25;
      else if (water && typeof p.trail === "number" && p.age < 0.025 && s.water.jug.flow > 0)
        q.splice(0, 3, ...s.water.jug.lip);
      else if (!water && s.mode === "pour" && p.age < 0.027) {
        const c = s.cup;
        q[0] = c.x - 0.224 * Math.cos(c.angle) * c.rx;
        q[2] = c.z - 0.224 * Math.cos(c.angle) * c.rz;
        q[1] = c.y - 0.224 * Math.sin(c.angle);
      }
      const dist = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      if (dist < (water ? 0.042 : 0.066) && next) continue;
      if (dist < 0.005) break;
      const r = water
        ? clamp(
            Math.sqrt(((p.amount + prev.amount) * 0.5 * mass) / (Math.PI * Math.max(0.017, dist))),
            0.003,
            0.033,
          )
        : Math.min(0.052, Math.sqrt((mass * 0.00018) / (Math.PI * Math.max(0.019, dist))) * 0.85) *
          (1 - 0.32 * (p.stretch || 0));
      widths.push(r);
      knots.push(q);
      mass = 0;
    }
    const n = knots.length - 1;
    const radius = (i) =>
      ((widths[Math.max(0, i - 1)] || 0.018) + (widths[Math.min(i, n - 1)] || 0.018)) * 0.5;
    // Four points per instance define one Catmull-Rom span. Shared knots
    // use the same tangent and radius on both sides, including the lip.
    for (let i = 0; i < n; i++)
      put(
        "thread",
        knots[i + 2] || knots[n],
        knots[i - 1] || knots[0],
        knots[i],
        knots[i + 1],
        water ? 15 : 14,
        end.heat,
        radius(i),
        radius(i + 1),
      );
    for (const i of [0, n]) {
      const r = radius(i);
      at("drop", knots[i], [r, r, r], mat, end.heat, 0.14);
    }
  }
}

// Fit the upper envelope of the held particles at nine control points.
// A directionally stretched kernel follows the tilted outlet. Send just
// the control net to the vertex stage, not a second dynamic triangle mesh.
export function meniscus(s, side, axis, d, radius, origin, put) {
  const c = s.cup;
  const levels = new Float32Array(9);
  const weights = new Float32Array(9);
  for (const p of s.particles) {
    if (!p.held) continue;
    const x = p.x - origin[0],
      y = p.y - origin[1],
      z = p.z - origin[2];
    const u = (x * side[0] + y * side[1] + z * side[2]) / radius,
      v = (x * d[0] + z * d[2]) / radius;
    const h = x * axis[0] + y * axis[1] + z * axis[2];
    const stretch = 1 + 0.64 * Math.sin(c.angle);
    for (let j = 0; j < 9; j++) {
      const a = (u - ((j % 3) - 1) * 0.84) / stretch,
        b = v - (Math.floor(j / 3) - 1) * 0.84;
      const w = Math.max(0, 1 - (a * a + b * b) * 0.92) ** 3 * Math.exp(Math.min(2, h * 23));
      weights[j] += w;
      levels[j] += w * h;
    }
  }
  for (let i = 0; i < 9; i++) {
    const h = levels[i] / (0.008 + weights[i]);
    const tilt = (1 - (i % 3)) * Math.sin(c.angle) * 0.048;
    levels[i] = Math.max(-0.054, Math.min(0.039, h * 0.47 + 0.015 + tilt));
  }
  put(
    "meniscus",
    origin,
    levels.subarray(0, 3),
    levels.subarray(3, 6),
    levels.subarray(6, 9),
    16,
    c.heat,
    c.angle,
    radius,
  );
}
