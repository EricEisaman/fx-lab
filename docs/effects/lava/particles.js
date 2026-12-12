import { STEP, clamp, key } from "./bath.js";

import { transfer } from "./transfer.js";
// A small position-based solver for the liquid in the bowl and in flight.
// Each parcel carries a fixed volume and enthalpy. Neighbour corrections are
// symmetric and run in 3D, including at the free edge of a pour.
export const UNIT = 0.00018,
  LIMIT = 124,
  R = 0.224;
const D = 0.056,
  reach = 0.092;
export function createParticles(bath, emit, method) {
  const solve = transfer(method);
  const list = [],
    buckets = new Map();
  function add(x, y, z, vx, vy, vz, heat, held = false, kind = "lava") {
    if (list.length >= 520) return false;
    list.push({ x, y, z, vx, vy, vz, heat, held, kind, age: 0 });
    return true;
  }
  function fill(cup, n, heat) {
    const target = Math.min(n, LIMIT - cup.count);
    let made = 0;
    for (let i = cup.count; i < cup.count + target; i++) {
      const a = i * 2.399963,
        r = Math.sqrt(((i % 31) + 0.5) / 31) * 0.172;
      const h = -0.173 + 0.045 * Math.floor(i / 31) + 0.046 * (r / 0.172) ** 2;
      if (add(cup.x + r * Math.cos(a), cup.y + h, cup.z + r * Math.sin(a), 0, 0, 0, heat, true)) made++;
    }
    cup.count += made;
  }
  function neighbours() {
    buckets.clear();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.kind !== "lava") continue;
      const coord = Math.floor(p.x / reach) + Math.floor(p.z / reach) * 128 + Math.floor(p.y / reach) * 16384;
      for (let y = -1; y < 2; y++)
        for (let z = -1; z < 2; z++) {
          let id = coord + y * 16384 + z * 128 - 1;
          for (let x = 0; x < 3; x++, id++) {
            for (let j = buckets.get(id); j !== undefined; j = list[j].next) {
              const o = list[j];
              if (o.held !== p.held) continue;
              const a = p.x - o.x,
                b = p.y - o.y,
                c = p.z - o.z,
                r2 = a * a + b * b + c * c;
              if (r2 >= reach * reach || r2 < 1e-10) continue;
              const r = Math.sqrt(r2),
                w = 1 - r / reach;
              const diameter = p.held ? D : 0.021;
              const correction =
                r < diameter
                  ? ((p.held ? 0.45 : 0.06) * (diameter - r)) / r
                  : (-0.078 * (r - diameter) * w) / r;
              const visc = w * (p.held ? 1 : 0.14) * (0.16 + 0.42 * (1 - clamp(0.5 * (p.heat + o.heat))));
              const dx = a * correction + (o.vx - p.vx) * visc * STEP,
                dy = b * correction + (o.vy - p.vy) * visc * STEP,
                dz = c * correction + (o.vz - p.vz) * visc * STEP;
              p.x += dx;
              o.x -= dx;
              p.y += dy;
              o.y -= dy;
              p.z += dz;
              o.z -= dz;
              const exchange = (p.heat - o.heat) * 0.028 * w;
              p.heat -= exchange;
              o.heat += exchange;
            }
          }
        }
      p.next = buckets.get(coord);
      buckets.set(coord, i);
    }
  }
  function step(cup, tip, contact, wind, intercept) {
    const sn = Math.sin(cup.angle),
      cs = Math.cos(cup.angle);
    const lipX = cup.x - R * cs * cup.rx,
      lipZ = cup.z - R * cs * cup.rz,
      lipY = cup.y - R * sn;
    let sum = 0;
    for (const p of list) {
      p.age += STEP;
      p.ox = p.x;
      p.oy = p.y;
      p.oz = p.z;
      if (p.held) {
        const follow = 0.74 - 0.25 * clamp(p.heat);
        p.vx += (cup.vx - p.vx) * follow;
        p.vz += (cup.vz - p.vz) * follow;
        p.vy += (cup.vy - p.vy) * follow;
        p.heat = clamp(
          p.heat + STEP * ((contact ? 2.3 * (1 - p.heat) : -0.041) + 0.018 * (cup.iron - p.heat)),
          0,
          1.3,
        );
        sum += p.heat;
      }
      if (p.kind !== "lava") p.vy -= 9.81 * STEP;
    }
    cup.nodes = solve(list);
    for (const p of list) {
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.z += p.vz * STEP;
    }
    cup.heat = cup.count ? sum / cup.count : 0;
    neighbours();
    // A cold skin restricts the flux through the lip. The closest parcels
    // detach first. Below solidus they can only be freed by reheating.
    const opening = clamp((cup.angle - 0.39 + cup.sloshX * 0.18) * 1.6) * clamp((cup.heat - 0.23) * 1.8);
    cup.credit = tip ? Math.min(4, cup.credit + opening * 2.18) : 0;
    while (cup.credit >= 1 && cup.count > (cup.stopAt ?? 0)) {
      let best = null,
        dist = Infinity;
      for (const p of list)
        if (p.held) {
          const d = (p.x - lipX) ** 2 + (p.y - lipY) ** 2 + (p.z - lipZ) ** 2;
          if (d < dist) {
            best = p;
            dist = d;
          }
        }
      if (!best) break;
      cup.credit--;
      cup.count--;
      best.held = false;
      best.x = best.ox = lipX;
      best.y = best.oy = lipY;
      best.z = best.oz = lipZ;
      const jitter = 0.008 * Math.sin(cup.count * 2.39);
      best.x -= cup.rx * 0.004 + cup.rz * jitter;
      best.z -= cup.rz * 0.004 - cup.rx * jitter;
      best.y -= 0.014 + cup.credit * 0.01;
      best.age = 0;
      best.ox += clamp(-cup.vx * 0.002, -0.008, 0.008);
      best.oz += clamp(-cup.vz * 0.002, -0.008, 0.008);
      best.stretch = 0;
      best.C?.fill(0);
      best.J = 1;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p.held) {
        // Transform into the tilted hemisphere. The solid shell constrains
        // motion, the free surface and the centre of mass respond to motion.
        let x = p.x - cup.x,
          y = p.y - cup.y,
          z = p.z - cup.z;
        const h = cs * y - sn * (x * cup.rx + z * cup.rz);
        const limit = Math.max(0, h + 0.016);
        x += sn * limit * cup.rx;
        z += sn * limit * cup.rz;
        y -= cs * limit;
        const s = Math.min(1, (R - 0.023) / Math.max(0.0001, Math.hypot(x, y, z)));
        p.x = cup.x + x * s;
        p.y = cup.y + y * s;
        p.z = cup.z + z * s;
      } else {
        if (intercept(p)) {
          list.splice(i, 1);
          continue;
        }
        const floor = bath.height(p.x, p.z);
        if (p.y < floor + 0.016 || p.age > 2) {
          list.splice(i, 1);
          const j = key(p.x, p.z);
          if (p.kind === "lava") {
            const curl = 0.018 * clamp((1.1 - p.heat) * 3);
            bath.pour(
              p.x + curl * Math.sin(cup.count * 0.47),
              p.z + curl * Math.cos(cup.count * 0.47),
              UNIT,
              p.heat,
            );
            bath.disturb(p.x, p.z, 0.115, -p.vy * 0.022, 0, p.vx * 0.03, p.vz * 0.03);
          }
          if (p.kind === "water") bath.quench(p.x, p.z);
          emit(p.kind === "water" ? "steam" : "land", p.x, floor, p.z, bath.T[j], p.kind);
          continue;
        }
      }
      const drag = p.held ? 0.91 : 0.995;
      p.vx = clamp((p.x - p.ox) * 60 * drag + wind * STEP, -4, 4);
      p.vy = clamp((p.y - p.oy) * 60 * drag, -6, 5);
      p.vz = clamp((p.z - p.oz) * 60 * drag, -4, 4);
    }
    // Use the constrained centre of mass to tilt the liquid skin. It rolls
    // back against the iron when the user stops dragging the bowl.
    let mx = 0,
      mz = 0;
    for (const p of list)
      if (p.held) {
        mx += p.x - cup.x;
        mz += p.z - cup.z;
      }
    const slope = (4.2 * cs * clamp(cup.heat)) / Math.max(1, cup.count);
    cup.sloshX += (clamp(mx * slope, -0.185, 0.185) - cup.sloshX) * 0.27;
    cup.sloshZ += (clamp(mz * slope, -0.185, 0.185) - cup.sloshZ) * 0.27;
    // Link fresh parcels into a thinning jet until accumulated stretch tears it.
    let prev = null;
    const falling = list.filter((p) => !p.held).sort((a, b) => a.age - b.age);
    for (const p of falling) {
      p.link = null;
      if (p.held || p.kind === "spray") continue;
      if (prev && prev.kind === p.kind && Math.abs(prev.age - p.age) < 0.04) {
        const d = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
        p.stretch = clamp((p.stretch || 0) * 0.94 + Math.max(0, d - 0.046) * 1.9);
        if (d < 0.135 - 0.04 * p.stretch && p.stretch < 0.96) p.link = prev;
        else if (p.kind === "lava" && !p.torn && p.age > 0.045 && d < 0.24) {
          p.torn = true;
          add(p.x, p.y, p.z, p.vx * 0.3, p.vy * 0.5, p.vz + 0.24, p.heat, false, "spray");
        }
      }
      prev = p;
    }
  }
  return { list, fill, step, add };
}
