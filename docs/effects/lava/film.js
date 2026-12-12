import { N, NX, DX, STEP, key, wx, wz, clamp, cavity } from "./bath.js";

const area = DX * DX;
// Film thickness and shared face discharges, in metres and metres per tick.
// At most 1/4 of a column can leave through one face in a step. Each flux
// is subtracted and added once, even when both cells were already wet.
export function createFilm(b) {
  const field = () => new Float32Array(N);
  const { depth, stain, vapour } = b.film,
    change = field(),
    east = field(),
    south = field();
  const live = new Set();
  const next = new Set();
  let evaporated = 0,
    drained = 0;
  function reset() {
    for (const f of [depth, stain, vapour, east, south, change]) f.fill(0);
    live.clear();
    next.clear();
    evaporated = drained = 0;
  }
  const head = (i) => b.surface(i) + depth[i];
  function add(i, volume) {
    if (volume <= 0) return;
    live.add(i);
    depth[i] += volume / area;
  }
  function land(x, z, volume, speed, vx, vz) {
    const i = key(x, z),
      top = head(i);
    // Resolve the impact disc on this side of a wall. Spread by normal
    // momentum and steer the sheet with the tangential component of the jet.
    const radius = clamp(0.035 + 0.021 * speed, 0.052, 0.125);
    const inside = cavity(x, z) < 0;
    const weight = (j, w) => {
      const inMould = cavity(wx(j), wz(j)) < 0;
      return Math.abs(head(j) - top) > 0.048 || inside !== inMould ? 0 : w;
    };
    let sum = 0;
    b.patch(x, z, radius, (j, w) => {
      sum += weight(j, w);
    });
    if (!sum) {
      add(i, volume);
      return;
    }
    b.patch(x, z, radius, (j, w, a, c) => {
      const v = (volume * weight(j, w)) / sum;
      if (!v) return;
      add(j, v);
      const force = v / area;
      east[j] += force * (0.34 * a * speed + 0.12 * vx);
      east[j - 1] += force * (0.34 * a * speed + 0.12 * vx);
      south[j] += force * (0.34 * c * speed + 0.12 * vz);
      south[j - NX] += force * (0.34 * c * speed + 0.12 * vz);
    });
  }
  // Lateral drag of a rod or a gust moves existing film, without adding water.
  function push(x, z, radius, vx, vz) {
    b.patch(x, z, radius, (i, w) => {
      const q = w * Math.min(0.003, depth[i]) * 0.28;
      east[i] += q * vx;
      east[i - 1] += q * vx;
      south[i] += q * vz;
      south[i - NX] += q * vz;
    });
  }
  function flux(i, j, f) {
    const slope = head(i) - head(j);
    const q = 0.79 * f[i] + 0.16 * slope;
    // An uphill rim requires enough head. Do not retain momentum on a dry face.
    const src = q > 0 ? i : j;
    const uphill = q > 0 ? -slope : slope;
    const amount = uphill > 0.003 || depth[src] < 0.000018 ? 0 : Math.min(depth[src] * 0.245, Math.abs(q));
    const flow = amount * Math.sign(q);
    f[i] = flow;
    change[i] -= flow;
    change[j] += flow;
    if (flow && !live.has(q > 0 ? j : i)) next.add(q > 0 ? j : i);
  }
  function step(steam) {
    for (const i of live) {
      if (i % NX < NX - 1) flux(i, i + 1, east);
      if (i + NX < N) flux(i, i + NX, south);
      if (i % NX && !live.has(i - 1)) flux(i - 1, i, east);
      if (i >= NX && !live.has(i - NX)) flux(i - NX, i, south);
    }
    for (const i of next) live.add(i);
    next.clear();
    for (const i of live) {
      let h = Math.max(0, depth[i] + change[i]);
      change[i] = 0;
      vapour[i] = 0;
      if (i < NX || i >= N - NX || i % NX === 0 || i % NX === NX - 1) {
        drained += h * area;
        h = 0;
      }
      if (h > 0) {
        stain[i] = clamp(stain[i] + h * 750);
        const t = b.T[i];
        if (t > 0.125 && b.molten(i)) {
          // The surface pays the evaporation cost. A thick deposit has more
          // thermal inertia. The core can only lose heat through conduction.
          const capacity = b.wet[i] ? 0.015 : 0.004 + 0.31 * (b.ice[i] + b.melt[i]);
          const rate = STEP * (0.003 + 0.025 * clamp((t - 0.125) * 1.6));
          const boil = Math.min(h, rate, ((t - 0.125) * capacity) / 5.4);
          b.T[i] = Math.max(0.125, t - (boil * 5.4) / capacity);
          vapour[i] = clamp(boil * 2400);
          h -= boil;
          evaporated += boil * area;
          if (boil > 0) steam(wx(i), b.surface(i), wz(i), boil * area);
        }
        // Thin traces on a cold stone air-dry without a hot steam plume.
        const dry = Math.min(h, STEP * (0.00019 + 0.00044 * t));
        h -= dry;
        evaporated += dry * area;
      }
      depth[i] = h;
      if (h < 0.00002) stain[i] = Math.max(0, stain[i] - STEP * (0.48 + 2 * b.T[i]));
      if (h === 0 && !stain[i] && !vapour[i]) live.delete(i);
    }
  }

  function total() {
    let retained = 0;
    for (const i of live) retained += depth[i] * area;
    return { retained, evaporated, drained };
  }
  return { land, push, step, total, reset };
}

// The caller adds the two surface class bits. Low bits store boiling
// intensity and a wet trace. Dry cells reuse the two unused flow channels.
export function filmBits(b, i) {
  const wet = b.film;
  const moisture = Math.round(15 * clamp(0.27 * wet.stain[i] + 0.73 * Math.sqrt(wet.depth[i] / 0.004)));
  const bubbles = Math.round(clamp(wet.vapour[i]) * 3);
  return moisture + 16 * bubbles;
}
export function heatBits(b, i) {
  return Math.round(255 * clamp(b.core[i] / 1.3)) + (Math.round(clamp(b.stress[i]) * 255) << 8);
}
