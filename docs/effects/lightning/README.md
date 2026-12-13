<div align="center">

# Evolution of Force Lightning

**Five ways games have drawn lightning shooting from a sorcerer's hands: from a jagged line re-rolled every tick to noise-driven arcs in shadowed volumetric fog. Era labels are typical for each technique, not a claim about any specific game.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/lightning/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/lightning/?split=1)

<br>

<a href="https://ericeisaman.github.io/fx-lab/lightning/">
  <img src="../../thumbs/lightning.jpg" alt="Evolution of Force Lightning — live WebGL2 preview" width="760">
</a>

*Click the hall to unleash a surge · Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

Interactive 5-step WebGL2 breakdown of one effect: a hooded figure throws lightning at an armoured statue in a stone hall. The hall is a raymarched SDF; every bolt is a polyline built on the CPU and drawn as instanced screen-space quads.

## Steps

1. **Jagged Line (`~1997`)** — Eight straight segments with randomly offset joints, thrown away and re-rolled 11 times a second. One flat color, chunky pixels, and the bolt lights nothing: the room only flashes a little.
2. **Midpoint Displacement + Glow Sprites (`~2002`)** — Recursive midpoint displacement gives 32 segments with large bends and fine jitter. Each segment is a soft additive quad, and glow sprites on the hands and the hit ignore depth, so they shine through the armour.
3. **Forks, HDR Bloom and Real Light (`~2008`)** — Side branches grow from random joints, the core is written far above white into RGBA16F and blurred into bloom, and five point lights along the bolt light the hall. No shadows yet, and the shape still jumps every tick.
4. **Noise-Driven Arcs (`~2019`)** — The path is displaced by layered value noise that scrolls in time (slow octaves sway, fast octaves snap), so the bolt crawls instead of being re-rolled. Forks fade in and out on the moving trunk, small arcs creep over the armour, sparks bounce off the dais, the bolt casts soft shadows and the polished floor mirrors it.
5. **Shadowed Fog and Afterimage (`2026`)** — A 16-step single-scattering march through haze and rolling floor mist. Every sample traces a shadow ray towards the bolt against the columns, the figure and the statue. A decaying maximum of previous bolt frames leaves an afterimage.

## Files

- [`index.js`](./index.js) — deterministic CPU bolt generator (midpoint displacement, noise-driven arcs, forks, surface arcs, sparks), instanced segment buffer, HDR targets, afterimage and bloom passes
- [`shaders.js`](./shaders.js) — hall, figure and statue SDFs, per-era lighting, shadowed fog, bolt quad shaders, afterimage, blur and final composite
