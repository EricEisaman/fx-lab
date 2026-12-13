import { mulberry32 } from "../../src/gl-utils.js";

export const SIZE = 128;
export const PATCH = 96; // metres
export const CHOP_PATCH = 23; // independent, shorter wind waves
const COUNT = SIZE * SIZE;
const TAU = 2 * Math.PI;

// Positive-exponent, unnormalised inverse FFT. The coefficients below already
// have units of metres. Reuse the same bit reversal and twiddles on both axes.
export function inversePlan(n) {
  const reverse = new Uint32Array(n);
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) {
    reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * (n >> 1));
    if (i < n / 2) {
      cos[i] = Math.cos(TAU * i / n);
      sin[i] = Math.sin(TAU * i / n);
    }
  }
  function line(a, b, offset, stride) {
    for (let i = 0; i < n; i++) {
      if (reverse[i] <= i) continue;
      const j = offset + i * stride, k = offset + reverse[i] * stride;
      const r = a[j], s = b[j];
      a[j] = a[k]; b[j] = b[k]; a[k] = r; b[k] = s;
    }
    for (let m = 1; m < n; m *= 2) {
      const step = n / (2 * m);
      for (let i = offset; i < offset + n * stride; i += 2 * m * stride) {
        for (let j = i, l = 0; j < i + m * stride; j += stride, l += step) {
          const k = j + m * stride;
          const re = a[k] * cos[l] - b[k] * sin[l];
          const im = a[k] * sin[l] + b[k] * cos[l];
          a[k] = a[j] - re; b[k] = b[j] - im;
          a[j] += re; b[j] += im;
        }
      }
    }
  }
  return (a, b) => {
    for (let i = 0; i < n; i++) line(a, b, i * n, 1);
    for (let i = 0; i < n; i++) line(a, b, i, n);
  };
}

export function createSpectrum(seed = 413, short = false, groups = false) {
  const patch = short ? CHOP_PATCH : PATCH;
  const random = mulberry32(seed);
  const field = () => new Float32Array(COUNT);
  const amplitude = field(), phase = field(), omega = field(), xDir = field(), zDir = field();
  const height = field(), imaginary = field(), dx = field(), dz = field(), foam = field();
  const displacements = new Float32Array(COUNT * 4);
  const surface = new Uint8ClampedArray(COUNT * 4);
  const inverse = inversePlan(SIZE);
  const focused = field();
  const modes = [];
  const windLength = short ? 1.92 : 8.3;
  const cutoff = short ? .095 : .39;
  const rms = short ? .155 : .91;
  let variance = 0, focusSum = 0;
  for (let i = 0; i < COUNT; i++) {
    const x = i % SIZE, z = Math.floor(i / SIZE);
    const kx = (x > SIZE / 2 ? x - SIZE : x) * TAU / patch;
    const kz = (z > SIZE / 2 ? z - SIZE : z) * TAU / patch;
    const k = Math.hypot(kx, kz);
    if (!k || x === SIZE / 2 || z === SIZE / 2) continue;
    xDir[i] = kx / k; zDir[i] = kz / k;
    const wind = xDir[i] * .6 + zDir[i] * .8;
    const cross = -xDir[i] * .8944 + zDir[i] * .4472;
    const spread = short ? .54 : .24;
    const directional = (1 - spread) * wind ** 2 * (wind < 0 ? .045 : 1)
      + spread * cross ** 4 * (cross < 0 ? .08 : 1);
    // Directional Phillips spectrum with a short-wave cutoff and reduced
    // energy travelling upwind. Rayleigh radius + uniform phase = complex Gaussian.
    const power = directional *
      Math.exp(-1 / (k * windLength) ** 2 - (cutoff * k) ** 2) / k ** 4;
    amplitude[i] = Math.sqrt(-2 * Math.log(1 - random()) * power);
    phase[i] = TAU * random();
    omega[i] = Math.sqrt(9.81 * k);
    // A user-triggered wave is dispersive focusing. Different wavelengths
    // and headings come into phase at the buoy, then separate again.
    if (!short && k < .82 && wind > 0) {
      focused[i] = wind ** 3 * Math.exp(-(((k - .192) / .115) ** 2)) * (.12 + 1.76 * random());
      modes.push(i);
      focusSum += focused[i];
    }
    variance += amplitude[i] ** 2 * 0.5;
  }
  for (let i = 0; i < COUNT; i++) {
    amplitude[i] *= rms / Math.sqrt(variance);
    if (!short) focused[i] /= focusSum;
  }

  // Superpose narrow directional trains in complex space. Neighbours
  // align at the specified space-time point, then disperse at their own
  // gravity-wave frequencies. No envelope is animated on the surface.
  if (groups) {
    const trains = short
      ? [[5, 8, 3, 5, 14, .15], [-6, 9, 8, 2, 24, .12]]
      : [[9, 13, -7, 5, 17, .41], [-6, 14, 8, 4, 25, .32], [8, 6, 13, -7, 36, .34]];
    for (const [x, z, u, v, t, height] of trains) {
      for (let j = -3; j <= 3; j++) for (let k = -2; k <= 2; k++) {
        const a = x + j, b = z + k;
        const i = ((a + SIZE) % SIZE) + b * SIZE;
        const angle = omega[i] * t - TAU * (a * u + b * v) / patch;
        const w = height * (4 - Math.abs(j)) * (3 - Math.abs(k)) / 144;
        const re = amplitude[i] * Math.cos(phase[i]) + w * Math.cos(angle);
        const im = amplitude[i] * Math.sin(phase[i]) + w * Math.sin(angle);
        amplitude[i] = Math.hypot(re, im);
        phase[i] = Math.atan2(im, re);
      }
    }
  }

  // Predict the background height at the focus so an arriving trough cannot
  // completely cancel the requested event, or a passing crest double it.
  function focusGain(time) {
    let base = 0;
    for (let i = 0; i < COUNT; i++) base += amplitude[i] * Math.cos(phase[i] - omega[i] * (time + 3));
    return Math.max(1.5, Math.min(3.9, 2.47 - base));
  }

  function evaluate(time, dt, rogue = -1, gain = 2.47) {
    const envelope = rogue < 0 || rogue > 7 ? 0 : Math.min(1, rogue / 1.1, (7 - rogue) / 1.6);
    const focus = gain * envelope * envelope * (3 - 2 * envelope);
    for (let i = 0; i < COUNT; i++) {
      const angle = phase[i] - omega[i] * time;
      height[i] = amplitude[i] * Math.cos(angle);
      imaginary[i] = amplitude[i] * Math.sin(angle);
    }
    // Limit horizontal convergence of the packet independently of its
    // height. Full orbital displacements would invert the entire front.
    const orbital = .33;
    if (focus > 0) for (const i of modes) {
      const a = omega[i] * (3 - rogue);
      height[i] += orbital * focus * focused[i] * Math.cos(a);
      imaginary[i] += orbital * focus * focused[i] * Math.sin(a);
    }
    // Taking the real part after inversion is equivalent to adding the
    // conjugate mirror and dividing by two. Pack Dx + i Dz in one more IFFT.
    for (let i = 0; i < COUNT; i++) {
      const mirror = ((-i) & (SIZE - 1)) + ((-(i & -SIZE)) & (COUNT - 1));
      const re = (height[i] + height[mirror]) * 0.5;
      const im = (imaginary[i] - imaginary[mirror]) * 0.5;
      dx[i] = -xDir[i] * im - zDir[i] * re;
      dz[i] = xDir[i] * re - zDir[i] * im;
    }
    if (focus > 0) for (const i of modes) {
      const a = omega[i] * (3 - rogue);
      height[i] += (1 - orbital) * focus * focused[i] * Math.cos(a);
      imaginary[i] += (1 - orbital) * focus * focused[i] * Math.sin(a);
    }
    inverse(height, imaginary);
    inverse(dx, dz);

    const scale = 0.5 * SIZE / patch;
    const chop = short ? 1.22 : 1.44;
    const decay = Math.exp(-dt / (short ? .78 : 1.45));
    let activity = 0;
    for (let i = 0; i < COUNT; i++) {
      const l = (i & -SIZE) | ((i - 1) & (SIZE - 1));
      const r = (i & -SIZE) | ((i + 1) & (SIZE - 1));
      const d = (i - SIZE) & (COUNT - 1), u = (i + SIZE) & (COUNT - 1);
      const xx = 1 + chop * scale * (dx[r] - dx[l]), xz = chop * scale * (dx[u] - dx[d]);
      const zx = chop * scale * (dz[r] - dz[l]), zz = 1 + chop * scale * (dz[u] - dz[d]);
      const hx = scale * (height[r] - height[l]), hz = scale * (height[u] - height[d]);
      const jacobian = xx * zz - zx * xz;
      const breaking = Math.min(1, Math.max(0, (.59 - jacobian) * 3.15));
      // Measure the actual breakers in the foreground for the sound engine.
      if ((i % SIZE < 12 || i % SIZE > SIZE - 12) && (i < 12 * SIZE || i >= COUNT - 12 * SIZE))
        activity += breaking * breaking;
      // Foam persists on displaced water parcels after a crest has passed.
      foam[i] = Math.max(foam[i] * decay, breaking);
      const j = 4 * i;
      displacements[j] = chop * dx[i];
      displacements[j + 1] = height[i];
      displacements[j + 2] = chop * dz[i];
      displacements[j + 3] = breaking;
      const divisor = Math.max(0.32, jacobian);
      surface[j] = 128 + 104 * (hx * zz - hz * zx) / divisor;
      surface[j + 1] = 128 + 104 * (hz * xx - hx * xz) / divisor;
      surface[j + 2] = foam[i] * 255;
      surface[j + 3] = breaking * 255;
    }
    return activity;
  }
  return { displacements, surface, evaluate, focusGain, clearFoam: () => foam.fill(0) };
}
