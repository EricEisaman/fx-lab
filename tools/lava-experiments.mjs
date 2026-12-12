import { createModel } from "../docs/effects/lava/model.js";
import { mould } from "../docs/effects/lava/bath.js";
import { UNIT, LIMIT } from "../docs/effects/lava/particles.js";
export function replay(method, hold = 0) {
  const s = createModel(undefined, method);
  let nodes = 0,
    kinetic = 0,
    samples = 0;
  function run(n) {
    for (let j = 0; j < n; j++) {
      s.step();
      nodes = Math.max(nodes, s.cup.nodes);
      for (const p of s.particles)
        if (p.held) {
          kinetic += p.vx ** 2 + p.vy ** 2 + p.vz ** 2;
          samples++;
        }
    }
  }
  s.press(...mould);
  run(hold);
  s.release();
  run(138 - hold);
  const filled = s.bath.cast(),
    landed = s.landed;
  s.select("water");
  s.press(...mould);
  run(21);
  const early = s.bath.cast();
  run(31);
  const middle = s.bath.cast();
  run(120);
  const final = s.bath.cast();
  const water = s.water.stats();
  s.release();
  s.select("mould");
  s.press(...mould);
  run(6);
  return {
    method,
    hold,
    nodes,
    landed,
    retainedPct: +((100 * filled.volume) / (LIMIT * UNIT)).toFixed(2),
    rms: +Math.sqrt(kinetic / samples).toFixed(4),
    earlySolidPct: +((100 * (early.solid ?? 0)) / Math.max(early.volume, 1e-8)).toFixed(1),
    midSolidPct: +((100 * middle.solid) / Math.max(middle.volume, 1e-8)).toFixed(1),
    ready: final.ready,
    waterL: +(water.supplied * 1000).toFixed(3),
    waterResidualML: +(water.error * 1e6).toFixed(6),
    lifted: s.casts,
  };
}
for (const method of ["apic", "mls"])
  for (const n of [0, 12, 13, 29]) console.log(JSON.stringify(replay(method, n)));
