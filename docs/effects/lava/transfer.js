import { clamp, STEP } from "./bath.js";

// Local 3-D grid, rebuilt around occupied cells only. Coordinates relative to
// each particle in cell widths. Quadratic B-splines have second moment I/4.
// Identical stencils and constraints for the two transfer experiments.
export function transfer(method) {
  const size = 0.064,
    nodes = new Map(),
    pool = [],
    weights = new Float32Array(9);
  let used = 0;
  function stencil(p, scatter) {
    const x = p.x / size,
      y = p.y / size,
      z = p.z / size;
    const a = Math.floor(x - 0.5),
      b = Math.floor(y - 0.5),
      c = Math.floor(z - 0.5);
    function axis(i, f) {
      weights[i] = 0.5 * (1.5 - f) ** 2;
      weights[i + 1] = 0.75 - (f - 1) ** 2;
      weights[i + 2] = 0.5 * (f - 0.5) ** 2;
    }
    axis(0, x - a);
    axis(3, y - b);
    axis(6, z - c);
    const C = (p.C ??= new Float32Array(9));
    // Volumetric MLS-MPM stress, J is the determinant in the
    // weakly compressible fluid model. No elastic shear in hot liquid.
    const stress = method === "mls" ? clamp((((1 - (p.J ?? 1)) * 4 * STEP) / size) * 1.6, -0.48, 0.48) : 0;
    const carry = method === "mls" ? 0.9 : 0.7;
    if (!scatter) C.fill(0);
    let vx = 0,
      vy = 0,
      vz = 0,
      dx = 0,
      dy = 0,
      dz = 0;
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          const id = a + i + 256 * (b + j) + 65536 * (c + k) + (p.held ? 16777216 : 0);
          const w = weights[i] * weights[j + 3] * weights[k + 6];
          let g = nodes.get(id);
          const u = a + i - x,
            v = b + j - y,
            t = c + k - z;
          if (scatter) {
            if (!g) {
              g = pool[used] ??= new Float32Array(7);
              g.fill(0);
              used++;
              nodes.set(id, g);
            }
            g[0] += w;
            g[1] += w * (p.vx + carry * (C[0] * u + C[1] * v + C[2] * t) + stress * u);
            g[2] += w * (p.vy + carry * (C[3] * u + C[4] * v + C[5] * t) + stress * v);
            g[3] += w * (p.vz + carry * (C[6] * u + C[7] * v + C[8] * t) + stress * t);
          } else {
            const X = w * g[1],
              Y = w * g[2],
              Z = w * g[3];
            vx += X;
            vy += Y;
            vz += Z;
            dx += w * g[4];
            dy += w * g[5];
            dz += w * g[6];
            C[0] += 4 * X * u;
            C[1] += 4 * X * v;
            C[2] += 4 * X * t;
            C[3] += 4 * Y * u;
            C[4] += 4 * Y * v;
            C[5] += 4 * Y * t;
            C[6] += 4 * Z * u;
            C[7] += 4 * Z * v;
            C[8] += 4 * Z * t;
          }
        }
    if (!scatter) {
      const flip = method === "mls" ? 0 : 0.67 * clamp((p.heat - 0.23) * 1.3);
      p.vx = vx + (p.vx + dx - vx) * flip;
      p.vy = vy + (p.vy + dy - vy) * flip;
      p.vz = vz + (p.vz + dz - vz) * flip;
      p.J = clamp((p.J ?? 1) * (1 + (STEP / size) * (C[0] + C[4] + C[8])), 0.72, 1.28);
    }
  }
  return (list) => {
    nodes.clear();
    used = 0;
    for (const p of list) if (p.kind === "lava") stencil(p, true);
    for (let j = 0; j < used; j++) {
      const n = pool[j],
        m = 1 / Math.max(1e-10, n[0]);
      n[1] *= m;
      n[2] *= m;
      n[3] *= m;
      n[5] = -STEP * 9.81;
      n[2] += n[5];
    }
    for (const p of list) if (p.kind === "lava") stencil(p, false);
    return used;
  };
}
