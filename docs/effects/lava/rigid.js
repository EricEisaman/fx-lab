import { STEP, clamp } from "./bath.js";

// World-space angular velocity, local-to-world unit quaternion (x,y,z,w).
export function rotate(q, v) {
  if (!q) return v;
  const [x, y, z, w] = q,
    [a, b, c] = v;
  const u = 2 * (y * c - z * b),
    h = 2 * (z * a - x * c),
    k = 2 * (x * b - y * a);
  return [a + w * u + y * k - z * h, b + w * h + z * u - x * k, c + w * k + x * h - y * u];
}
export function geometryOf(o) {
  const r = o.r;
  if (o.wood) return [0.061, 0.059, 0.19, 620];
  if (o.ice) return [r, r, r, 915];
  if (o.cast) return [0.181, 0.043, 0.39, 2630];
  if (o.crust) return [r, r * 0.35, r, 2040];
  return [r, r, r, 2870];
}
export function impulse(o, data, offset) {
  const [a, b, c, rho] = geometryOf(o);
  const mass = Math.max(0.08, a * b * c * rho * (o.ice || o.wood || o.cast ? 8 : 4.19));
  const dv = (k) => clamp(((data[offset + k] | 0) * 1e-5) / mass, -0.6, 0.6);
  o.driftX = (o.driftX || 0) + dv(1);
  o.vy += dv(2);
  o.driftZ = (o.driftZ || 0) + dv(3);
  const moment = [b * b + c * c, c * c + a * a, a * a + b * b];
  o.spin ??= [0, 0, 0];
  for (let j = 0; j < 3; j++) o.spin[j] += clamp((3 * dv(4 + j)) / moment[j], -1.6, 1.6);
}
export function integrateSpin(o, held, liquid, grounded, wind, dx, dz) {
  const [x, y, z, w] = o.q ?? [0, 0, 0, 1];
  const spin = o.spin ?? (o.spin = [0, 0, 0]);
  const friction = held ? 0.76 : grounded ? (liquid ? 0.964 : 0.81) : 0.998;
  if (held) {
    spin[0] += 0.074 * dz;
    spin[2] -= 0.074 * dx;
    spin[1] += 0.14 * (dx * o.z - dz * o.x);
  } else if (grounded) {
    const up = rotate(o.q, [0, 1, 0]);
    const restoring = o.wood || o.cast ? 0.28 : 0.055;
    spin[0] -= up[2] * restoring;
    spin[2] += up[0] * restoring;
    if (liquid) spin[1] += 0.019 * wind;
  }
  for (let i = 0; i < 3; i++) spin[i] = clamp(spin[i] * friction, -5, 5);
  const [u, v, t] = spin.map((k) => k * STEP * 0.5);
  const q = [
    x + w * u + v * z - t * y,
    y + w * v + t * x - u * z,
    z + w * t + u * y - v * x,
    w - u * x - v * y - t * z,
  ];
  const scale = 1 / Math.hypot(...q);
  o.q = q.map((k) => k * scale);
}
// Return the current vertical support of the oriented solid.
export function extent(o) {
  const [a, b, c] = geometryOf(o);
  if (!o.wood && !o.cast && !o.ice) return b;
  return (
    Math.abs(rotate(o.q, [a, 0, 0])[1]) +
    Math.abs(rotate(o.q, [0, b, 0])[1]) +
    Math.abs(rotate(o.q, [0, 0, c])[1])
  );
}
export function floatBody(o, level) {
  const h = extent(o);
  const immersed = clamp((level + h - o.y) / (2 * h));
  const rho = geometryOf(o)[3];
  o.vy += (STEP * 9.81 * immersed * 2600) / rho;
  o.vy *= Math.exp(-STEP * immersed * 5.2);
  o.immersion = immersed;
  return -0.264 + h;
}
