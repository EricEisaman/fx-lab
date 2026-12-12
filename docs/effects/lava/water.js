import { capacity, fillJug, tipJug } from "./vessels.js";
import { enterVessel, vesselLevel } from "./workshop.js";
import { createFilm } from "./film.js";
import { STEP, clamp, key } from "./bath.js";
import { LIMIT, UNIT } from "./particles.js";

// A packet contains a measured fraction of a second of flow. The renderer
// joins successive packets, including the moving lip, only while connected.
export function createWater(s, voice, puff, rand) {
  const b = s.bath,
    film = createFilm(b);
  const jug = {},
    jet = [],
    drops = [],
    ripples = [];
  let supplied, melted, boiled, steam, nominal, armed, contact, elapsed, trail, plume, entry;
  const heads = new Map();
  function reset() {
    film.reset();
    Object.assign(jug, { angle: 0.3, flow: 0, dose: 0, bead: 0, lip: [0, 0, 0], center: [0, 0, 0] });
    s.rate = 1;
    jet.length = drops.length = ripples.length = 0;
    supplied = melted = boiled = steam = nominal = elapsed = trail = 0;
    jug.height = 0;
    fillJug(jug);
    armed = false;
    entry = null;
    heads.clear();
    contact = plume = null;
  }
  function start() {
    // Reach the first point of the stroke even if a fast drag has already
    // moved the pointer farther than the jug can travel in a single step.
    entry = { x: s.tx, z: s.tz };
    armed = false;
    elapsed = 0;
    if (!s.volume) jug.bead = 0;
    jug.dose = 0;
    trail++;
  }
  function release(cancel) {
    if (cancel) {
      armed = false;
      entry = null;
      jug.flow = 0;
      // A bead still at the lip returns to the jug on cancellation.
      if (s.volume && jug.bead > 0) {
        jug.remaining += jug.bead;
        jug.dosed -= jug.bead;
      }
      jug.bead = 0;
      return;
    }
    // One small splash for a tap. Do not pour along the path to the target.
    if (!armed || elapsed < 0.15) s.latch = 1.15;
  }
  function top(x, z) {
    const i = key(x, z);
    return b.surface(i) + b.film.depth[i];
  }
  function solidAt(x, z, rim = false) {
    let best = null,
      level = top(x, z);
    for (const v of s.vessels)
      if (v.y > level && Math.hypot(x - v.x, z - v.z) < v.r * 0.98) {
        best = v;
        level = rim ? v.y : vesselLevel(v);
      }
    for (const o of s.stones) {
      const u = x - o.x,
        v = z - o.z;
      const inside = o.wood
        ? Math.abs(u) < 0.062 && Math.abs(v) < 0.19
        : o.cast
          ? Math.abs(u) < 0.183 && Math.abs(v) < 0.39
          : u * u + v * v < o.r * o.r;
      const h = o.y + (o.wood ? 0.059 : o.cast ? 0.045 : o.crust ? 0.35 * o.r : o.r);
      if (inside && h > level) {
        level = h;
        best = o;
      }
    }
    return { level, best };
  }
  function emit(active, vx, vz) {
    if (active && entry && Math.hypot(entry.x - s.x, entry.z - s.z) < 0.09) {
      entry = null;
      armed = true;
      elapsed = 0;
    }
    const on = active && armed;
    if (on) {
      elapsed += STEP;
      if (!s.held && elapsed >= 0.15) s.latch = 0;
    }
    let fromJug = 0;
    if (s.volume) {
      fromJug = tipJug(jug, s.rate, on, vx * s.rx + vz * s.rz, s.continuous);
    } else {
      const tilt = on ? 1.52 + 0.58 * s.rate : 0.3;
      jug.angle += (tilt - jug.angle) * (on ? 0.255 : 0.185);
      const flow = on ? clamp((jug.angle - 1.09) / Math.min(0.69, tilt - 1.09)) * s.rate : 0;
      jug.flow += (flow - jug.flow) * (on ? 0.42 : 0.78);
      if (jug.flow < 0.0004 || jug.angle < 1.09) jug.flow = 0;
    }
    const speed = s.volume ? 0.34 + Math.sqrt(19.62 * jug.head) * 0.35 : 0.36 + 0.55 * jug.flow,
      down = s.volume ? 0.26 + 0.32 * Math.sqrt(19.62 * jug.head) : 0.31 + 0.41 * jug.flow;
    const head = 0.305 + 0.046 * jug.flow;
    const fall = (Math.sqrt(down * down + 19.62 * head) - down) / 9.81;
    const reach = fall * speed;
    const sin = Math.sin(jug.angle),
      cos = Math.cos(jug.angle);
    const shift = reach + 0.197 * sin + 0.052 * cos;
    const want = solidAt(s.x, s.z, true).level + head;
    if (!jug.height) jug.height = want;
    jug.height += (want - jug.height) * 0.26;
    jug.center = [
      s.x + shift * s.rx,
      jug.height - 0.197 * cos + 0.052 * sin + 0.27 * (1 - clamp((jug.angle - 0.3) / 0.93)),
      s.z + shift * s.rz,
    ];
    jug.lip = [s.x + reach * s.rx, jug.center[1] + 0.197 * cos - 0.052 * sin, s.z + reach * s.rz];
    if (!jug.flow && !(s.volume && jug.bead > 0)) {
      jug.bead = 0;
      return;
    }
    // A narrow opening accumulates a bead at the lip between drips.
    jug.bead += s.volume ? fromJug : 0.00225 * jug.flow * STEP;
    if (s.rate < 0.2 && jug.bead < 0.000005 && on && (s.held || s.latch > 0)) return;
    const amount = jug.bead;
    jug.bead = 0;
    const jitter = (rand() - 0.5) * 0.043;
    const [x, y, z] = jug.lip;
    jet.push({
      x,
      y,
      z,
      amount,
      age: 0,
      kind: "water",
      trail,
      vx: -speed * s.rx + 0.13 * vx + jitter * s.rz,
      vy: -down,
      vz: -speed * s.rz + 0.13 * vz - jitter * s.rx,
    });
    supplied += amount;
    jug.dose += amount;
    voice("trickle", x, y, z, 0.34 + 0.61 * jug.flow);
  }
  function vapor(x, y, z, amount) {
    if (amount <= 0) return;
    steam += amount;
    // Volume-weighted selection makes the individual puffs track spreading
    // edges. Avoid a plume at the cursor or the average of disconnected pools.
    if (rand() * steam < amount) plume = { x, y, z };
  }
  // Boiling continues after the pour, including when lava is added second.
  // A full vessel only rejects the fraction left after the contact flash.
  function exchange(v) {
    if (!v.water || v.heat <= 0.13) return;
    const mass = v.count ? v.count * UNIT : 0.00072;
    const dose = Math.min(v.water, ((v.heat - 0.13) * mass) / 5.4, STEP * 0.0028);
    v.heat -= (5.4 * dose) / mass;
    v.water -= dose;
    boiled += dose;
    vapor(v.x, solidAt(v.x, v.z).level, v.z, dose);
  }
  function overflow(v) {
    const excess = Math.max(0, v.water - (LIMIT - v.count) * UNIT);
    if (excess > 0) {
      v.water -= excess;
      // Follow the low side of the rim, then fall onto the bank.
      const side = b.height(v.x - v.r - 0.04, v.z) <= b.height(v.x + v.r + 0.04, v.z) ? -1 : 1;
      jet.push({
        kind: "water",
        x: v.x + side * (v.r + 0.012),
        z: v.z,
        y: v.y,
        vx: side * 0.41,
        vy: -0.24,
        vz: 0,
        age: 0,
        amount: excess,
        trail: v,
      });
    }
  }
  function impact(p, hit) {
    const { x, z, amount } = p,
      y = hit.level,
      o = hit.best;
    const speed = -p.vy;
    let splash = amount;
    if (o && "count" in o) {
      o.water += amount;
      splash = 0;
    } else if (o) {
      const heat = o.ice ? 0 : Math.max(o.heat, o.coat || 0);
      const dissipate = Math.min(amount, Math.max(0, heat - 0.125) * 0.00014);
      o.heat = Math.max(0, o.heat - dissipate / 0.00014);
      if (o.coat) o.coat = Math.max(0, o.coat - dissipate / 0.00014);
      if (o.wood) o.soaked = clamp((o.soaked || 0) + amount * 3800);
      boiled += dissipate;
      vapor(x, y, z, dissipate);
      splash -= dissipate;
    }
    const i = key(x, z);
    const energy = clamp(amount / 0.000036) * clamp(speed / 2.5);
    const hot = b.molten(i) && b.T[i] > 0.4 && !o;
    if (splash > 0) {
      const fraction = energy * 0.12;
      if (fraction > 0 && drops.length < 26) {
        const angle = rand() * 6.283;
        const v = 0.46 + 0.64 * rand();
        drops.push({
          x,
          y: y + 0.007,
          z,
          vx: Math.cos(angle) * v + p.vx * 0.12,
          vy: 0.24 + rand() * 0.65,
          vz: Math.sin(angle) * v + p.vz * 0.12,
          r: 0.005 + rand() * 0.004,
          amount: splash * fraction,
        });
        splash *= 1 - fraction;
      }
      const along = o ? (o.r + 0.012) / Math.max(0.001, Math.hypot(p.vx, p.vz)) : 0;
      film.land(x + along * p.vx, z + along * p.vz, splash, speed, p.vx, p.vz);
      if (b.wet[i]) {
        const impulse = energy * (1 - 0.91 * b.shell[i]);
        b.disturb(x, z, 0.144, 0.082 * impulse, 0, p.vx * 0.053 * impulse, p.vz * 0.053 * impulse);
      }
    }
    if (
      !o &&
      (!contact || s.time - contact.time > 0.116 || Math.hypot(contact.x - x, contact.z - z) > 0.11)
    ) {
      contact = { x, y, z, time: s.time, hot };
      ripples.push({ x, y, z, t: 0, energy, hot });
      if (ripples.length > 5) ripples.shift();
    }
    if (!hot && (!o || o.heat < 0.13)) voice("splash", x, y, z, 0.24 + 0.69 * energy);
  }
  function move() {
    for (let j = drops.length - 1; j >= 0; j--) {
      const p = drops[j];
      p.vy -= 9.81 * STEP;
      p.y += p.vy * STEP;
      p.x += p.vx * STEP;
      p.z += p.vz * STEP;
      if (p.y <= top(p.x, p.z)) {
        film.land(p.x, p.z, p.amount, 0.4, p.vx, p.vz);
        drops.splice(j, 1);
      }
    }
    for (let j = ripples.length - 1; j >= 0; j--) {
      const r = ripples[j];
      r.y = top(r.x, r.z);
      r.t += STEP;
      if (r.t > 0.37) ripples.splice(j, 1);
    }
    for (let j = jet.length - 1; j >= 0; j--) {
      const p = jet[j];
      p.age += STEP;
      // Two swept samples per tick prevent the jet crossing the iron rim.
      for (let k = 0; k < 2; k++) {
        const dt = STEP * 0.5;
        p.x += dt * p.vx;
        p.y += dt * (p.vy - 4.905 * dt);
        p.z += dt * p.vz;
        p.vy -= 9.81 * dt;
        const hit = solidAt(p.x, p.z);
        const target = p.inside || (hit.best && "count" in hit.best ? hit.best : null);
        if (enterVessel(p, target)) {
          hit.best = target;
          hit.level = vesselLevel(target);
        }
        if (p.y <= hit.level + 0.004) {
          impact(p, hit);
          jet.splice(j, 1);
          break;
        }
      }
    }
    for (const v of s.vessels) {
      exchange(v);
      overflow(v);
    }
    heads.clear();
    for (let j = jet.length - 1; j >= 0; j--) {
      const a = jet[j],
        next = heads.get(a.trail);
      heads.set(a.trail, a);
      a.link =
        next &&
        Math.abs(a.age - next.age) < 0.023 &&
        Math.hypot(a.x - next.x, a.y - next.y, a.z - next.z) < 0.107
          ? next
          : null;
    }
  }
  function step(active, vx, vz) {
    steam = 0;
    plume = null;
    if (s.tool === "water") emit(active, vx, vz);
    else {
      jug.flow = 0;
      jug.height = 0;
      jug.angle = 0.3;
    }
    if (s.volume) {
      if (s.tool !== "water" && jug.remaining < capacity) tipJug(jug, s.rate, false, 0, s.continuous);
      return;
    }
    move();
    if (s.wind > 0.2) film.push(s.x, s.z, 0.5, s.rx * s.wind, s.rz * s.wind);
    if (s.tool === "rod" && (s.held || s.latch > 0)) film.push(s.x, s.z, 0.14, vx, vz);
    film.step(vapor);
    nominal = clamp(steam / 0.000028);
    if (plume && nominal > 0.012) {
      const { x, y, z } = plume;
      if (rand() < 0.52 * Math.sqrt(nominal)) puff(x, y + 0.017, z, true, nominal);
      voice("steam", x, y, z, 0.9 * Math.sqrt(nominal));
    }
  }
  // The ice cube feeds the same surface film. Melting absorbs heat at
  // contact. Only the water that boils produces steam and a hiss.
  function meltIce(o) {
    const volume = 7.32 * o.r ** 3;
    const rate = clamp(((o.contactHeat ?? b.T[key(o.x, o.z)]) - 0.08) * 1.5) * STEP * 0.0022;
    const amount = volume - rate < 7.32 * 0.018 ** 3 ? volume : rate;
    if (!amount) return;
    o.r = Math.cbrt(Math.max(0, volume - amount) / 7.32);
    melted += amount;
    if (s.volume) {
      s.volume.ice.set(o, (s.volume.ice.get(o) || 0) + Math.round(amount * 1e9));
      return;
    }
    b.disturb(o.x, o.z, 0.18, 0, -amount * 110);
    film.land(o.x, o.z, amount, 0.7, 0, 0);
  }
  function stats() {
    const { retained, evaporated, drained } = film.total();
    let flight = 0;
    for (const p of jet) flight += p.amount;
    for (const p of drops) flight += p.amount;
    const contained = s.vessels.reduce((v, o) => v + (o.water || 0), 0);
    return {
      supplied,
      melted,
      flight,
      contained,
      retained,
      evaporated: evaporated + boiled,
      drained,
      boiling: nominal,
      error: supplied + melted - flight - retained - contained - evaporated - boiled - drained,
    };
  }
  return {
    start,
    get entry() {
      return entry;
    },
    release,
    meltIce,
    step,
    reset,
    jug,
    jet,
    drops,
    ripples,
    stats,
    solidAt,
    get plume() {
      return plume;
    },
    get boiling() {
      return nominal;
    },
  };
}
