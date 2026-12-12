import { clamp, key, STEP } from "./bath.js";

// Interior radius vs axial position, in metres. Integrate circular slices
// cut by the free surface rather than treating tilt as a flow control.
const profile = [
  [-0.15, 0.087],
  [-0.08, 0.121],
  [0.032, 0.121],
  [0.122, 0.057],
  [0.197, 0.057],
];
const rings = Array.from({ length: 32 }, (_, i) => {
  const h = 0.347 / 32,
    y = -0.15 + (i + 0.5) * h;
  const j = profile.findIndex((p) => p[0] >= y);
  const [a, r] = profile[j - 1],
    [b, s] = profile[j];
  const radius = r + ((s - r) * (y - a)) / (b - a);
  return { y, radius, volume: Math.PI * radius * radius * h };
});
export const capacity = 0.965 * rings.reduce((n, r) => n + r.volume, 0);
function segment(q) {
  if (q <= -1) return 0;
  if (q >= 1) return 1;
  return 0.5 + (Math.asin(q) + q * Math.sqrt(1 - q * q)) / Math.PI;
}
export function head(fill, angle) {
  const c = Math.cos(angle),
    s = Math.abs(Math.sin(angle));
  let a = -0.25,
    b = 0.25;
  for (let k = 0; k < 14; k++) {
    const h = (a + b) * 0.5;
    let volume = 0;
    for (const r of rings) volume += r.volume * segment((h - r.y * c) / (r.radius * s + 0.000001));
    if (volume < fill) a = h;
    else b = h;
  }
  return { level: (a + b) * 0.5, edge: 0.197 * c - 0.057 * s, span: 0.114 * s };
}
export function fillJug(j) {
  Object.assign(j, {
    remaining: capacity,
    dosed: 0,
    added: 0,
    slosh: 0,
    spin: 0,
    travel: 0,
    head: 0,
    wet: 0,
  });
}
export function tipJug(j, rate, on, along, continuous) {
  const acceleration = clamp((along - j.travel) / STEP, -22, 22);
  j.travel = along;
  j.spin += (acceleration * 0.86 - 96 * j.slosh - 6.5 * j.spin) * STEP;
  j.slosh = clamp(j.slosh + STEP * j.spin, -0.31, 0.31);
  const lean = on ? 1.26 + rate * 0.87 + 0.66 * (1 - j.remaining / capacity) : 0.3;
  j.angle += (lean - j.angle) * (on ? 0.255 : 0.185);
  if (continuous || (!on && j.angle < 0.48 && j.remaining < capacity)) {
    const topUp = Math.min(capacity - j.remaining, STEP * (continuous ? 0.0045 : 0.005));
    j.remaining += topUp;
    j.added += topUp;
  }
  const h = head(j.remaining, j.angle + j.slosh);
  j.head = Math.max(0, h.level - h.edge);
  j.wet = segment((2 * j.head) / (h.span + 0.00001) - 1);
  const speed = Math.sqrt(19.62 * j.head);
  const aperture = 0.00166 * rate * j.wet;
  const amount = on || j.angle > 0.94 ? Math.min(j.remaining, aperture * speed * STEP) : 0;
  j.remaining -= amount;
  j.dosed += amount;
  j.flow = amount / (STEP * 0.00225);
  return amount;
}

// Pivot the rim above the target. Walls and rendered geometry share this pose.
export function moveVessel(s, o) {
  const held = s.held && o === s.dragging;
  const tip = held && s.handling === "tip",
    dip = held && s.handling === "dip";
  const toward = (s.direction * Math.PI) / 180;
  const rx = s.rx * Math.cos(toward) - s.rz * Math.sin(toward);
  const rz = s.rz * Math.cos(toward) + s.rx * Math.sin(toward);
  const distance = Math.hypot(s.tx - o.x, s.tz - o.z);
  if (held && s.handling === "place") o.home = [s.tx, s.tz];
  const returning = !held && !!o.home;
  const lift = returning || (held && !dip && (distance > 0.025 || s.handling !== "place"));
  o.bearing ??= Math.atan2(rz, rx);
  if (held)
    o.bearing += clamp(
      Math.atan2(
        rz * Math.cos(o.bearing) - rx * Math.sin(o.bearing),
        rx * Math.cos(o.bearing) + rz * Math.sin(o.bearing),
      ),
      -0.11,
      0.11,
    );
  // A tall glass has to scoop obliquely to fit in the shallow lake.
  const immersed = dip && distance < 0.27 && s.bath.wet[key(o.x, o.z)];
  const goal = tip && distance < 0.34 ? s.tilt * 2.35 : immersed ? (o.glass ? 1.24 : 0.37) : 0;
  o.angle += clamp((goal - o.angle) * 0.114, -0.065, 0.065);
  // Allow for horizontal travel between the rim and the target. Ease in
  // the extra reach only as the outlet turns downwards.
  const reach = tip ? o.r * Math.cos(o.angle) + 0.085 + 0.132 * clamp(o.angle / 1.65) : 0;
  const dx = Math.cos(o.bearing),
    dz = Math.sin(o.bearing);
  if (held || (returning && o.angle < 0.15)) {
    const mx = (held ? s.tx : o.home[0]) + reach * dx - o.x,
      mz = (held ? s.tz : o.home[1]) + reach * dz - o.z;
    if (returning && Math.hypot(mx, mz) < 0.002) o.home = null;
    const speed = Math.min(0.17, 0.032 / (Math.hypot(mx, mz) + 0.001));
    o.x += mx * speed;
    o.z += mz * speed;
  }
  o.axis = [-dx * Math.sin(o.angle), Math.cos(o.angle), -dz * Math.sin(o.angle)];
  const rim =
    Math.max(s.bath.height(o.x, o.z), Math.abs(o.x - 1.06) < 0.28 && Math.abs(o.z - 0.02) < 0.48 ? 0.23 : 0) +
    (o.glass ? 0.35 : 0.23);
  const other = s.vessels.find((v) => v !== o && Math.hypot(v.x - s.tx, v.z - s.tz) < v.r);
  const depth = o.glass ? 0.34 * Math.max(0, o.axis[1]) + o.r * Math.sin(o.angle) : o.r;
  const y = immersed
    ? Math.max(-0.26 + depth, s.bath.height(o.x, o.z) - 0.038)
    : lift || o.angle > 0.08
      ? Math.max(rim + 0.16, (tip ? other?.y || 0 : 0) + 0.29 + o.r * Math.sin(o.angle))
      : rim;
  o.y = Math.max(-0.264 + depth, o.y + clamp((y - o.y) * 0.19, -0.028, 0.028));
}
