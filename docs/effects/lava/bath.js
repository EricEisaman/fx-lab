// Metres, seconds and a normalized enthalpy. The gridded bath handles long
// waves and irregular banks. Detached fluid lives in particles.js.
export const NX = 97,
  NZ = 81,
  DX = 0.05,
  N = NX * NZ,
  STEP = 1 / 60;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const wx = (i) => ((i % NX) - 48) * DX,
  wz = (i) => (((i / NX) | 0) - 40) * DX;
export const key = (x, z) =>
  clamp(Math.round(x / DX) + 48, 0, NX - 1) + NX * clamp(Math.round(z / DX) + 40, 0, NZ - 1);
export const mould = [1.06, 0.02];
export function cavity(x, z) {
  const u = Math.abs(x - mould[0]),
    v = Math.abs(z - mould[1]);
  return Math.max(u - 0.185, v - 0.405, u + v - 0.5);
}
export function bank(x, z) {
  const a = Math.atan2(z, x + 0.42);
  return (
    Math.hypot((x + 0.42) * 0.88, z) -
    1.21 +
    0.068 * Math.sin(5 * a) +
    0.035 * Math.sin(11 * a + 0.3) +
    0.04 * Math.sin(x * 11 + z * 13)
  );
}
export function terrain(x, z) {
  const m = cavity(x, z);
  if (m < 0) return 0.042;
  if (m < 0.065) return 0.205;
  const d = bank(x, z);
  const ledge = 0.105 + 0.02 * Math.sin(x * 10 + z * 3) * Math.cos(8 * z) + 0.011 * Math.sin(z * 26 - x * 27);
  return Math.min(ledge, 0.027 + d * 1.52);
}
export function createBath() {
  const field = () => new Float32Array(N);
  const bed = field(),
    base = field(),
    core = field(),
    stress = field(),
    dent = field(),
    shell = field(),
    h = field(),
    u = field(),
    v = field(),
    q = field(),
    ice = field(),
    melt = field(),
    dx = field(),
    dz = field(),
    T = field(),
    temp = field(),
    xx = field(),
    zz = field(),
    delta = field(),
    source = field();
  const wet = new Uint8Array(N);
  const water = [],
    shore = [];
  let reservoir = 0;
  const surface = (i) =>
    bed[i] +
    ice[i] * (1 - 0.045 * stress[i]) +
    shell[i] * 0.008 +
    melt[i] -
    Math.min(dent[i], (ice[i] + melt[i]) * 0.4) +
    (wet[i] ? h[i] + clamp(reservoir / (water.length * DX * DX), -0.044, 0.044) - bed[i] : 0);
  const height = (x, z) => surface(key(x, z));
  const molten = (i) => wet[i] || melt[i] > 0.0001 || ice[i] > 0.001;
  const film = { depth: field(), stain: field(), vapour: field() };
  function reset() {
    for (const f of Object.values(film)) f.fill(0);
    reservoir = 0;
    for (const f of [h, u, v, q, ice, melt, dx, dz, delta, T, core, stress, dent, shell]) f.fill(0);
    water.length = shore.length = 0;
    for (let i = 0; i < N; i++) {
      const x = wx(i),
        z = wz(i);
      bed[i] = base[i] = terrain(x, z);
      wet[i] = +(bed[i] < 0.006);
      (wet[i] ? water : shore).push(i);
      if (!wet[i]) continue;
      const a =
        Math.sin(x * 4.3 + Math.sin(z * 6)) + 0.65 * Math.cos(z * 5.2 - x * 3) + 0.3 * Math.sin(z * 13);
      source[i] = 0.79 + 0.092 * a + 0.05 * Math.cos(12 * x - 3 * z);
      T[i] = source[i];
      h[i] = 0.011 * a;
    }
  }
  reset();
  function patch(x, z, r, fn) {
    const l = clamp(Math.floor(x / DX + 48 - r / DX), 1, NX - 2),
      b = clamp(Math.ceil(x / DX + 48 + r / DX), 1, NX - 2);
    for (
      let k = clamp(Math.floor(z / DX + 40 - r / DX), 1, NZ - 2);
      k <= Math.min(NZ - 2, z / DX + 40 + r / DX);
      k++
    ) {
      for (let j = l; j <= b; j++) {
        const i = k * NX + j,
          rx = wx(i) - x,
          rz = wz(i) - z,
          w = 1 - (rx * rx + rz * rz) / (r * r);
        if (w > 0) fn(i, w, rx / r, rz / r);
      }
    }
  }
  function carve(x, z, r, amount) {
    patch(x, z, r, (i, w) => {
      if (cavity(wx(i), wz(i)) < 0.095) return;
      if (wet[i]) {
        // Put a cooled shelf above the liquid. Eroding the shelf reconnects the pool.
        ice[i] = clamp(ice[i] + amount * w, 0, 0.24);
        T[i] = amount > 0 ? Math.min(T[i], 0.19) : Math.min(1, T[i] + 0.16 * w);
      } else bed[i] = clamp(bed[i] + amount * w, Math.max(0.009, base[i] - 0.098), base[i] + 0.26);
    });
  }
  function disturb(x, z, r, power, heat = 0, vx = 0, vz = 0) {
    patch(x, z, r, (i, w, rx, rz) => {
      if (!molten(i)) return;
      T[i] = clamp(T[i] + heat * w, 0, 1.3);
      if (!wet[i]) return;
      q[i] = clamp(q[i] + power * w * (1 - 2 * w), -1.6, 1.6);
      u[i] += w * (power * rx + vx);
      v[i] += w * (power * rz + vz);
    });
  }
  // Deposited volume is distributed in cubic metres. The bath is a large
  // thermal reservoir, but solid and mobile deposits on land conserve volume.
  function pour(x, z, volume, heat) {
    const i = key(x, z);
    if (wet[i]) {
      reservoir += volume;
      disturb(x, z, 0.15, volume * 280, volume * 150 * heat);
      return;
    }
    // Resolve the impact footprint before advancing the thinner downhill film.
    // The lip of the mould is a barrier even inside this small stencil.
    const add = volume / (DX * DX);
    const radius = heat > 0.5 ? 0.097 : 0.043;
    const inside = cavity(x, z) < 0;
    let total = 0;
    function weight(j, w) {
      if (wet[j] || inside !== cavity(wx(j), wz(j)) < 0 || bed[j] > bed[i] + 0.06) return 0;
      return w * w;
    }
    function deposit(j, amount) {
      core[j] = (core[j] * (ice[j] + melt[j]) + amount * heat) / (ice[j] + melt[j] + amount);
      T[j] = (T[j] * (ice[j] + melt[j]) + amount * heat) / (ice[j] + melt[j] + amount);
      melt[j] += amount;
    }
    patch(x, z, radius, (j, w) => {
      total += weight(j, w);
    });
    if (total < 0.001) deposit(i, add);
    else
      patch(x, z, radius, (j, w) => {
        const part = weight(j, w);
        if (part) deposit(j, (add * part) / total);
      });
  }
  const adjacent = [1, -1, NX, -NX];
  const castCells = shore.filter((i) => cavity(wx(i), wz(i)) < 0);
  function cast() {
    let solid = 0,
      peak = 0,
      trapped = 0,
      volume = 0,
      heat = 0;
    for (const i of castCells) {
      solid += ice[i] * DX * DX;
      if (ice[i] + melt[i] > 0.0001) peak = Math.max(peak, core[i]);
      if (core[i] > 0.5 || T[i] > 0.48) trapped += melt[i] * DX * DX;
      volume += (ice[i] + melt[i]) * DX * DX;
      heat += T[i] * (ice[i] + melt[i]) * DX * DX;
    }
    return {
      volume,
      solid,
      peak,
      trapped,
      ready: volume > 0.0008 && solid >= volume * 0.975 && trapped < 0.00002 && peak < 0.5,
      heat: heat / Math.max(volume, 1e-8),
    };
  }
  function extract() {
    const profile = [];
    for (const i of castCells) {
      const h = ice[i] + melt[i];
      if (h > 0.000001)
        profile.push({
          x: wx(i) - mould[0],
          z: wz(i) - mould[1],
          h,
          heat: T[i],
          core: core[i],
          stress: stress[i],
          dent: dent[i],
        });
      ice[i] = melt[i] = T[i] = core[i] = stress[i] = dent[i] = 0;
    }
    return profile;
  }
  function sample(f, x, z) {
    const i = Math.floor(x) + NX * Math.floor(z),
      a = x % 1,
      b = z % 1;
    return (1 - b) * (f[i] * (1 - a) + f[i + 1] * a) + b * (f[i + NX] * (1 - a) + f[i + NX + 1] * a);
  }
  function step(t) {
    // Damped wave equation and semi-Lagrangian temperature and tracer transport.
    for (const i of water) {
      const x = wx(i),
        z = wz(i);
      const l = wet[i - 1] ? h[i - 1] : h[i],
        r = wet[i + 1] ? h[i + 1] : h[i],
        b = wet[i - NX] ? h[i - NX] : h[i],
        f = wet[i + NX] ? h[i + NX] : h[i];
      // A quenched skin has its own lifetime. Reheating, shear and the
      // rod break it up. It slows advection and suppresses capillary waves.
      const cold = clamp((0.51 - T[i]) * 3.6);
      const shear = Math.hypot(u[i], v[i]);
      stress[i] *= 0.96;
      shell[i] = clamp(
        shell[i] +
          0.083 * cold * (1 - shell[i]) -
          shell[i] * (0.043 * clamp((T[i] - 0.37) * 3) + 0.038 * clamp(shear - 0.22)),
      );
      const mobility = clamp((T[i] - 0.24) * 1.48, 0.06, 1) * (1 - 0.92 * shell[i]);
      const swirl = 0.7 * Math.sin(t * 0.66 + z * 3 + x * 2);
      const drive = 0.18 * Math.sin(t * 2.7 + x * 5 + Math.sin(5 * z + t)) + 0.16 * Math.cos(z * 6 - t * 2);
      q[i] = clamp(
        (q[i] + (l + r + b + f - 4 * h[i]) * 9.4 + STEP * (drive - h[i] * 9)) * (0.79 + 0.177 * mobility),
        -2,
        2,
      );
      u[i] = clamp(u[i] * (0.74 + 0.21 * mobility) + 0.008 * (swirl - z) + 0.19 * (l - r), -1.8, 1.8);
      v[i] = clamp(
        v[i] * (0.74 + 0.21 * mobility) + 0.008 * (x + 0.48 + 0.64 * Math.cos(x * 3 - t)) + 0.19 * (b - f),
        -1.8,
        1.8,
      );
      q[i] *= 1 - 0.48 * shell[i];
      u[i] *= 1 - 0.49 * shell[i];
      v[i] *= 1 - 0.49 * shell[i];
      const a = (i % NX) - (u[i] * STEP) / DX,
        c = ((i / NX) | 0) - (v[i] * STEP) / DX;
      const back = sample(T, a, c);
      const cooling = 0.00038 + 0.00025 * Math.max(0, 1 + bed[i]);
      const carry = back < T[i] - 0.24 ? T[i] : T[i] + (back - T[i]) * (1 - shell[i]);
      temp[i] = clamp(carry + (source[i] - carry) * 0.006 + Math.abs(q[i]) * 0.003 - cooling, 0, 1.2);
      xx[i] = (sample(dx, a, c) - u[i] * STEP) * 0.991;
      zz[i] = (sample(dz, a, c) - v[i] * STEP) * 0.991;
    }
    for (const i of water) {
      if (ice[i] > 0) ice[i] = Math.max(0, ice[i] - 0.00065 * clamp(T[i] - 0.54));
      h[i] = clamp(h[i] + q[i] * STEP, -0.095, 0.115);
      T[i] = temp[i];
      dx[i] = xx[i];
      dz[i] = zz[i];
    }
    delta.fill(0);
    temp.fill(0);
    for (const i of shore) {
      if (dent[i] && T[i] > 0.75) dent[i] *= 0.997;
      if (ice[i] + melt[i] < 0.000001) continue;
      // Surface energy loss, conduction into the casting and latent heat
      // exchange. Normalized units, deliberately accelerated foundry time.
      const mass = ice[i] + melt[i],
        skin = ice[i] / mass;
      let conduction = 0;
      for (const d of adjacent) {
        const j = i + d;
        if (ice[j] + melt[j] > 0.0001 && Math.abs((j % NX) - (i % NX)) < 2)
          conduction += (T[j] - T[i]) * Math.min(1, (ice[j] + melt[j]) / mass);
      }
      const exchange = (core[i] - T[i]) * (0.092 + 0.048 / (1 + mass * 18)) * (1 - 0.5 * skin);
      const cooling = STEP * (0.032 * T[i] ** 4 + 0.038 * T[i] + 0.051 / (1 + 38 * mass));
      T[i] = clamp(T[i] + conduction * 0.034 + exchange - cooling, 0, 1.3);
      core[i] = clamp(core[i] - exchange / (1 + 2 * mass), 0, 1.3);
      stress[i] = clamp(stress[i] * 0.994 + Math.max(0, core[i] - T[i] - 0.085) * 0.15 * skin);
      const solidus = Math.max(T[i], core[i] - 0.035);
      const freeze =
        solidus < 0.46
          ? melt[i] * Math.min(1, 0.052 + (0.46 - solidus) * 0.57)
          : -ice[i] * Math.max(0, T[i] - 0.54) * 0.125;
      T[i] = clamp(T[i] + (0.098 * freeze) / mass, 0, 1.3);
      ice[i] += freeze;
      melt[i] -= freeze;
      if (melt[i] < 1e-7) continue;
      const top = surface(i),
        k = clamp((T[i] - 0.24) * 0.22, 0.002, 0.2);
      for (const d of adjacent) {
        const j = i + d;
        if (j < 0 || j >= N || Math.abs((j % NX) - (i % NX)) > 1) continue;
        const cling = 0.0007 + 0.0035 * skin + 0.002 * (1 - clamp(T[i]));
        const out = Math.min(melt[i] * 0.246, Math.max(0, top - surface(j) - cling) * k);
        if (out === 0) continue;
        delta[i] -= out;
        temp[i] -= T[i] * out;
        if (wet[j]) {
          reservoir += out * DX * DX;
          T[j] = Math.min(1.25, T[j] + out * 0.08);
          q[j] = Math.min(1, q[j] + out * 0.65);
        } else {
          delta[j] += out;
          temp[j] += out * T[i];
        }
      }
    }
    for (const i of shore) {
      if (delta[i] === 0 && temp[i] === 0) continue;
      const total = melt[i] + ice[i];
      if (delta[i] > 0) core[i] = clamp((core[i] * total + temp[i]) / (total + delta[i]), 0, 1.3);
      T[i] = clamp((T[i] * total + temp[i]) / Math.max(1e-9, total + delta[i]), 0, 1.3);
      melt[i] = Math.max(0, melt[i] + delta[i]);
    }
  }
  return {
    reset,
    step,
    debit(amount) {
      reservoir -= amount;
    },
    get reservoir() {
      return reservoir;
    },
    wet,
    core,
    stress,
    dent,
    film,
    shell,
    carve,
    castCells,
    shore,
    bed,
    ice,
    melt,
    T,
    dx,
    dz,
    q,
    surface,
    height,
    molten,
    disturb,
    pour,
    patch,
    cast,
    extract,
    water,
  };
}
