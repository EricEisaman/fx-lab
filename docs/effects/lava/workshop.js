import { moveVessel } from "./vessels.js";
import { STEP, clamp, key, mould, cavity } from "./bath.js";
import { LIMIT, UNIT } from "./particles.js";

export function vesselLevel(o) {
  return o.y - (o.glass ? 0.32 : 0.17) * (1 - clamp((o.count + o.water / UNIT) / LIMIT));
}

// Both liquids cross the mouth before hitting the contents. Constrain
// lateral drift inside the walls, even when the vessel is moved mid-pour.
export function enterVessel(p, o) {
  if (!o || p.y > o.y + 0.012) return;
  p.inside = o;
  const dx = p.x - o.x,
    dz = p.z - o.z;
  const limit = o.r * (o.glass ? 0.88 : 0.88 * Math.sqrt(clamp((p.y - o.y + 0.17) / 0.17, 0.04, 1)));
  const dist = Math.hypot(dx, dz);
  if (dist > limit) {
    p.x = o.x + (dx * limit) / dist;
    p.z = o.z + (dz * limit) / dist;
    p.vx *= 0.3;
    p.vz *= 0.3;
  }
  return o;
}

export const extras = ["receiver", "glass", "ice", "wood", "stamp", "break", "dam", "channel"];
export function workshop(s, particle, voice, flare, puff, rand) {
  const { bath: b, cup: c, stones } = s;
  const vessel = (x, z, glass = false) => ({
    x,
    z,
    y: 0,
    glass,
    axis: [0, 1, 0],
    angle: 0,
    water: 0,
    count: 0,
    heat: 0,
    r: glass ? 0.15 : 0.21,
  });
  function reset() {
    s.vessels = [];
    s.stamp = null;
    s.bubbles = [];
    s.jaw = 0;
    s.fractures = 0;
    s.dragging = null;
  }
  const under = (x, z) => s.vessels.find((o) => Math.hypot(o.x - x, o.z - z) < o.r);
  function place(t, x, z) {
    let o = s.vessels.find((v) => v.glass === (t === "glass"));
    if (!o) {
      o = vessel(x, z, t === "glass");
      s.vessels.push(o);
    }
    s.dragging = o;
    if (s.volume && o.y) {
      o.home = s.handling === "tip" ? o.home || [o.x, o.z] : s.handling === "place" ? [x, z] : null;
      return;
    }
    o.x = x;
    o.z = z;
    o.y = b.height(x, z) + (o.glass ? 0.35 : 0.23);
  }
  function intercept(p) {
    if (p.kind === "spray") return false;
    const o = enterVessel(p, p.inside || under(p.x, p.z));
    if (!o || p.y > vesselLevel(o) + 0.012) return false;
    if (o.count === LIMIT) {
      p.inside = null;
      // Release overflow just outside the rim, without adding launch speed.
      p.x = p.ox = o.x - o.r - 0.03;
      p.y = p.oy = o.y;
      return false;
    }
    o.heat = (o.heat * o.count + p.heat) / (o.count + 1);
    o.count++;
    s.landed++;
    voice("land", o.x, o.y, o.z, 0.55);
    return true;
  }
  function scoop(o) {
    if (!o || !o.count || c.count >= LIMIT || o.heat < 0.25) return;
    const prev = c.count;
    particle.fill(c, Math.min(o.count, 7), o.heat);
    o.count -= c.count - prev;
    voice("dip", o.x, o.y, o.z);
  }
  function fracture(x, z) {
    const o = stones.find(
      (o) => !o.wood && !o.ice && Math.hypot(o.x - x, o.z - z) < (o.cast ? 0.37 : o.r + 0.085),
    );
    if (o) {
      stones.splice(stones.indexOf(o), 1);
      const n = o.binding ? 0 : o.cast ? 6 : 3;
      for (let j = 0; j < n; j++) {
        const a = (j * 6.28) / n,
          r = o.r / Math.cbrt(n);
        stones.push({
          x: o.x + Math.sin(a) * o.r * 1.12,
          y: o.y + 0.045,
          z: o.z + Math.cos(a) * o.r * 1.12,
          r,
          vy: 0.6 * rand(),
          age: 0,
          crust: true,
          heat: Math.max(o.core || 0, o.heat),
          volume: (o.volume || 0) / n,
        });
      }
    } else {
      b.patch(x, z, 0.167, (i, w) => {
        const amount = b.ice[i] * w;
        b.ice[i] -= amount;
        if (b.wet[i]) {
          b.shell[i] *= 1 - w;
          b.T[i] = Math.max(b.T[i], 0.96 * w);
        } else {
          b.melt[i] += amount;
          b.T[i] = Math.max(b.T[i], b.core[i] * w);
        }
        b.stress[i] = w;
      });
      if (cavity(x, z) < 0) s.stamp = null;
    }
    s.fractures++;
    flare(x, b.height(x, z), z, 6);
    voice("rock", x, 0.13, z, 1.3);
  }
  function imprint(x, z) {
    const inside = cavity(x, z) < 0;
    if (inside) [x, z] = mould;
    const i = key(x, z);
    if (s.volume ? !(inside && b.cast().volume > 0.0001) : !b.molten(i) || b.wet[i] || b.T[i] < 0.16) return;
    s.stamp = { x, z, inside };
    b.patch(x, z, 0.16, (j, w) => {
      b.dent[j] = w * 0.014;
      b.stress[j] += w * 0.35;
    });
    voice("metal", x, b.surface(i), z);
  }
  function press(t, x, z) {
    if (t === "receiver" || t === "glass") place(t, x, z);
    if (t === "ice" || t === "wood") {
      stones.push({ x, y: 0.74, z, heat: 0, age: 0, r: 0.097, vy: 0, [t]: true, burn: 0 });
    }
    if (t === "break") fracture(x, z);
    if (t === "stamp") imprint(x, z);
    if (t === "dam" || t === "channel") b.carve(x, z, 0.16, t === "dam" ? 0.062 : -0.043);
  }
  function tick(active, vx, vz) {
    for (const o of s.vessels) {
      if (s.volume) moveVessel(s, o);
      else {
        if (o === s.dragging && s.held) {
          o.x = s.tx;
          o.z = s.tz;
        }
        o.y = b.height(o.x, o.z) + (o.glass ? 0.35 : 0.23);
      }
      o.heat = Math.max(0, o.heat - STEP * (o.glass ? 0.025 : 0.037));
      if (b.wet[key(o.x, o.z)]) o.heat += (b.T[key(o.x, o.z)] - o.heat) * 0.018;
    }
    const { x, z, tool: t } = s;
    if (active && (t === "dam" || t === "channel")) b.carve(x, z, 0.15, t === "dam" ? 0.012 : -0.009);
    const speed = Math.hypot(vx, vz);
    s.jaw += ((active ? s.grip : 0) - s.jaw) * 0.24;
    if (s.grab && t === "tongs") {
      const o = s.grab;
      if (s.grip < 0.22 + speed * 0.034 + (o.coat || 0) * 0.14) {
        s.grab = null;
        voice("scrape", x, o.y, z);
      } else if (s.grip > 0.94 && o.crust && o.r > 0.072) {
        s.grab = null;
        fracture(o.x, o.z);
      }
    }
    if (active && t === "rod") {
      b.patch(x, z, 0.082, (i, w) => {
        const cut = Math.min(b.ice[i], (0.00075 + speed * 0.003) * w);
        b.ice[i] -= cut;
        if (!b.wet[i]) b.melt[i] += cut;
        b.T[i] = Math.max(b.T[i], w * b.core[i]);
        if (b.wet[i] && b.shell[i] > 0.01) {
          b.shell[i] *= 1 - 0.39 * w;
          b.T[i] += w * 0.09 * (1 - b.T[i]);
        }
        if (cut > 0) b.stress[i] = w;
      });
      for (const o of stones)
        if (Math.hypot(o.x - x, o.z - z) < o.r + 0.055) {
          o.x = clamp(o.x + vx * 0.013, -2, 2);
          o.z = clamp(o.z + vz * 0.013, -1.7, 1.7);
        }
    }
    for (let j = stones.length - 1; j >= 0; j--) {
      const o = stones[j],
        i = key(o.x, o.z);
      o.core ??= o.heat;
      o.core += (o.heat - o.core) * 0.012;
      if (o === s.grab || o.y > b.surface(i) + o.r + 0.02) continue;
      const local = o.contactHeat ?? b.T[i];
      const hot = local > 0.36;
      if (o.ice && local > 0.08) s.water.meltIce(o);
      if (o.soaked > 0) {
        o.soaked = Math.max(0, o.soaked - STEP * (hot ? 0.21 : 0.045));
        o.heat *= 0.92;
      }
      if (o.wood && !(o.soaked > 0.15) && (hot || o.burn > 0.16)) {
        o.burn += STEP * 0.24;
        o.heat = 0.63 + rand() * 0.28;
        if (rand() < 0.16) {
          puff(o.x, o.y, o.z);
          flare(o.x, o.y, o.z, 2);
          voice("bubble", o.x, o.y, o.z, 0.43);
        }
        if (o.burn >= 1) {
          o.wood = false;
          o.crust = true;
          o.r = 0.046;
          o.heat = 0.31;
        }
      }
      if (o.crust && o.volume > 0 && o.heat > 0.5 && b.wet[i]) {
        const take = Math.min(o.volume, STEP * 0.0012 * (o.heat - 0.49) * 4);
        b.pour(o.x, o.z, take, o.heat);
        o.r *= Math.cbrt(1 - take / o.volume);
        o.volume -= take;
        if (o.r < 0.018 && o.volume > 0) {
          b.pour(o.x, o.z, o.volume, o.heat);
          o.volume = 0;
        }
      }
      if (!s.volume && o.cast && o.heat > 0.55 && b.wet[i]) {
        const take = Math.min(o.volume, UNIT);
        b.pour(o.x, o.z, take, o.heat);
        o.volume -= take;
        o.fill *= o.volume / (o.volume + take);
      }
      if (o.r < 0.018 || (o.cast && !o.binding && o.volume < 0.00001)) stones.splice(j, 1);
    }
    for (let j = s.bubbles.length - 1; j >= 0; j--) {
      const o = s.bubbles[j];
      o.t += STEP;
      if (b.shell[key(o.x, o.z)] > 0.34) {
        s.bubbles.splice(j, 1);
        continue;
      }
      if (o.t > o.life) {
        s.bubbles.splice(j, 1);
        const y = b.height(o.x, o.z);
        b.disturb(o.x, o.z, o.r * 2.7, -0.57, 0.026);
        voice("bubble", o.x, y, o.z, o.r * 7);
        for (let n = 0; n < 4; n++)
          particle.add(
            o.x,
            y + 0.023,
            o.z,
            rand() - 0.5,
            0.44 + rand() * 0.7,
            rand() - 0.5,
            0.95,
            false,
            "spray",
          );
        puff(o.x, y, o.z);
      }
    }
    if (s.stamp && b.T[key(s.stamp.x, s.stamp.z)] > 1.02) s.stamp = null;
    while (stones.length > 22) {
      const old = stones.shift();
      if (old === s.grab) s.grab = null;
      if (old.volume > 0) b.pour(old.x, old.z, old.volume, old.heat);
    }
  }
  return { reset, press, under, tick, scoop, intercept };
}
