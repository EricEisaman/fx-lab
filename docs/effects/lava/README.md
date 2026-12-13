# Molten Lava Playground

[Open the workshop](https://ericeisaman.github.io/fx-lab/lava/) · [Po polsku](https://ericeisaman.github.io/fx-lab/lava/?lang=pl) · [WebGL2](https://ericeisaman.github.io/fx-lab/lava/?renderer=webgl2) · [All FX Lab effects](../../../README.md#effect-gallery)

[![A ladle pouring lava into the iron mould beside the pool](../../thumbs/lava.jpg)](https://ericeisaman.github.io/fx-lab/lava/)

**Can you lift a ladle of lava in one piece?** Pour it into the mould, cool
it with water and pick up the solid casting. On WebGPU, a full ladle holds
620 particles of 36 mL each. Try to get all 22.32 litres into the mould.

For the cinematic forge, hammer strikes and breaking waves, open
[Living Volcano](https://ericeisaman.github.io/fx-lab/volcano/) or
[read the forge guide](../volcano/README.md).

[Layers](#compare-the-eight-layers) · [Controls](#workshop-controls) · [Renderers](#which-simulation-is-running) · [Inspect a pour](#inspect-a-pour) · [Local checks](#run-locally-and-check-the-lab)

## Make your first casting

The lab opens on **Playground**, layer 8, with a full ladle.
Start with the default camera and the tool settings as they are.

1. **Ladle** · Tap the centre of the rectangular iron mould on the right.
   Let the stream finish. A quick tap at full tilt pours the whole ladle.
2. **Water** · Hold over the mould and sweep slowly from end to end.
   Watch the steam and the **% solid** readout. Press **T** for **Thermal**
   and aim at any hot spots that remain. If the jug empties, release to refill.
3. **Mould** · When the hint says **Ready**, hold and drag the casting out
   over the bank. A quick tap ejects it to the right.
4. **Tongs** · Grab the casting again. Pull it towards the lake or put it
   back on the rock. Use **Ladle** and tap the pool to refill for another pour.

### If the casting stays in the mould

The display rounds the solid percentage. A hot pocket can keep a casting
in the mould even at **100%**. Switch on **More → Core** to expose the
interior. Cool both ends and wait for **Ready**. If the pour barely covered
the base, add more lava first.

Both solvers require more than **0.8 L**, at least **97.5% solid** by volume
and peak heat below **0.5** on the simulation's relative scale. WebGL2 also
requires less than **20 mL** of trapped hot melt. The checks are in
[solver.js](./solver.js) and [bath.js](./bath.js).

## Compare the eight layers

Use **←** and **→** to switch [views](./lesson.js) while the same pour keeps running.
**S** opens a draggable divider between adjacent layers. **Slow** runs
at quarter speed. **Space** pauses or resumes. Switching layers preserves
the bath, ladle and casting. Opening a link below starts a new session.

| Layer | Try this |
| --- | --- |
| [1 · Particles](https://ericeisaman.github.io/fx-lab/lava/?step=1) | Pour slowly and follow the individual grains. WebGL2 shows surface samples and ladle parcels. |
| [2 · Waves](https://ericeisaman.github.io/fx-lab/lava/?step=2&split=1) | Drop a **Stone** near the bank. Follow the reflected wave back into the pool. |
| [3 · Viscosity](https://ericeisaman.github.io/fx-lab/lava/?step=3&split=1) | Drag the **Rod** through hot and cold patches. Compare the wakes. |
| [4 · Heat transfer](https://ericeisaman.github.io/fx-lab/lava/?step=4&split=1) | Pour into the mould and cool one end. Watch the cold front spread. |
| [5 · Crust](https://ericeisaman.github.io/fx-lab/lava/?step=5&split=1) | Quench a patch of the pool. Use **Tongs** to lift its skin or **Fracture** to break it. |
| [6 · Emission](https://ericeisaman.github.io/fx-lab/lava/?step=6&split=1) | Spill a little lava onto the bank. Watch thin edges lose their glow first. |
| [7 · Steam](https://ericeisaman.github.io/fx-lab/lava/?step=7&split=1) | Pour water on hot melt, then use **Bellows** to push the plume sideways. |
| [8 · Playground](https://ericeisaman.github.io/fx-lab/lava/?step=8) | Watch how the bowl, falling stream and deposits light nearby surfaces. |

## Workshop controls

Choose **Orbit** on the [tool rack](./panel.js) to drag the camera. Use the wheel or pinch to zoom.
**R** resets the camera and bath, including any casting. **M** toggles
sound. On a narrow screen, **More** is the toolbox at the end of the rack.

| Goal | Controls |
| --- | --- |
| Meter a pour | With **Ladle** in automatic mode, hold longer than 0.1 simulation seconds to set the dose. Hold time counts while travelling. Adjust **More → Tilt** for smaller pours. Changing tools cancels a queued pour. |
| Cool a small area | Select **Water** and adjust **More → Flow**. Tap for a splash. Low flow separates the stream into drops. Water already in flight keeps falling when you change tools. |
| Transfer between vessels | Place a **Glass** or **Spare ladle** from **More**. Pour into it, then use an empty ladle to scoop the contents back. Move the vessel over heat to remelt its contents. |
| Experiment with heat | Drop **Ice** or **Wood** on a hot patch. Ice releases water as it melts. Douse burning wood and see whether it reignites after drying. |
| Redirect a spill | Raise a dam with **Build up**, cut a channel with **Carve** and follow the runoff as it cools. |
| Shape a casting | Use **Stamp** on a warm filled mould. After cooling, try **Fracture**. Use **Tongs → More → Grip** to explore slipping and crushing a crust fragment. |
| Get a closer view | **Macro** locks onto the current tool position. Toggle it again to return. **Core** cuts through the scene at z = 0.02 m. **Glove** shows the jointed grip. |

### WebGPU controls in More

- **Dip**, **Pour** and **Auto** appear for **Ladle**, **Spare ladle** and
  **Glass**. Hold to dip, release to raise the vessel and hold over a target
  to pour. **Auto** restores placement and metered pouring. **Direction**
  is available for the glass and spare ladle.
- **Continuous water** bypasses the finite jug. With it off, the jug starts
  with about 10.284 L. Release to refill it.
- **Lava inlet** recirculates existing material. Turn it on to expose
  **Inlet angle**, steer the jet at a dam and carve a gap.

## Which simulation is running?

The lab tries [WebGPU](https://ericeisaman.github.io/fx-lab/lava/?renderer=webgpu)
first. It falls back to [WebGL2](https://ericeisaman.github.io/fx-lab/lava/?renderer=webgl2)
if initialization fails or the device is lost. The renderer buttons reload
the page and reset the bath. The layer divider uses a single renderer.

| Feature | [WebGPU](./webgpu.js) | [WebGL2](./webgl.js) |
| --- | --- | --- |
| Pool | 3D particles with a sparse pressure grid | Height field with local 3D particles around the ladle and jet |
| Full ladle | 620 × 36 mL | 124 × 180 mL |
| Water | Finite jug by default, 3D drops, refraction and thickness | Continuous supply, ballistic drops and a shallow surface film |
| Steam | 48 × 20 × 40 volume | Billboards |
| Diagnostics | `getState().fluid` contains GPU counters | `getState().fluid` is `null`. Use `mould`, `water` and `balance` on the state object. |

## WebGPU simulation

The lake, casting, spills and contents of both ladles use a shared particle
simulation. Water joins it as it leaves the jug. The solver targets
interactive behaviour. Its relative heat, phase change and fracture rules
are approximations.

### Particle inventory and pressure

- [solver.js](./solver.js) starts with eight layers in the pool and 620 grains in the
  ladle. All 37,364 lava grains carry 36 mL each. Scooping, pouring, casting
  and picking up a crust change the ownership of those same grains. Their
  total volume is 1,345.104 L including the initial 22.32 L in the ladle.
  The inlet recirculates up to six hot grains per step from a submerged
  intake. The adjustable vane changes the outlet velocity. The pump moves
  grains directly to the inlet. Only the exposed jet is simulated.
- [flip.js](./flip.js) scatters affine velocities onto a sparse hashed grid every 1/60 s.
  A 6.6 cm grid covers both liquids. Airborne, shore, vessel and water
  particles also sample a 3.3 cm grid. Each projection uses eight Jacobi
  iterations. The scatter weights momentum by density (2.6 to 1). The
  pressure solver uses the harmonic mean of inverse density at shared faces.
  Scatter records the number of occupied groups of 128 nodes. The GPU uses
  this count for ten indirect dispatches per step. The first Jacobi iteration
  starts at zero pressure and shares the divergence stencil. After gather,
  the solver clears the seven words of each occupied bin and resets the
  independent contact hash on the next step.
  Coarse melt volume supplies buoyancy and drag where the fine grid only
  contains water. A temperature-dependent blend of FLIP and PIC updates the
  particles, with local viscosity, short-range cohesion and separation.
  A second spatial index handles contacts between grains. Signed-distance
  constraints cover vessels, rocks and moving tools. Three swept substeps
  handle thin walls. The terrain is a sampled height field.

### Water, heat and solidification

- [vessels.js](./vessels.js) estimates head from 32 slices of a tilted jug, a damped
  slosh term and the wetted portion of its mouth. This is a reduced model
  inside the jug. Its outflow, both bowls and glass use 3D particles.
  Moving vessel walls share the rendering pose. Surface wetting on glass
  and contact with sloping rock approximate capillary adhesion and runoff.
- Water uses 12,288 reusable slots. Settled droplets coalesce in pairs and
  preserve volume, weighted momentum and heat. A cold drop consumes heat
  before boiling. Vapour is deducted in microlitres and feeds local steam.
  Trace amounts below 20 µL count as evaporated. Counters separate supply,
  melted ice, airborne, contained, retained, evaporated and drained water.
- The heat model uses relative enthalpy, a softened phase interval and a
  heated deep reservoir. Water and melt share a fixed-point contact energy
  budget. Local vapour buildup insulates the interface and pushes nearby
  grains. The steam pressure estimate decays on the bed grid. Hot and cold
  solid grains accumulate damage from cooling and tool impacts.
  `exchange.error` checks the paired transfers only. Reservoir heating,
  losses to air and other heat sources are outside this check.
- Extracted grains follow a rigid carrier until fractured or remelted.
  [rigid.js](./rigid.js) uses quaternion orientation, sampled liquid levels, approximate
  displaced volume and fluid impulses including torque. The CPU integrates
  tools and rigid motion. The primary ladle has an assisted intake and an
  optional metered lip. The simulation has finite spatial resolution and
  approximate surface tension, pressure and phase changes. It does not
  predict physical boiling rates, fracture stresses or thermal equilibrium.

### Surfaces, splashes and steam

- [liquid-render.js](./liquid-render.js) builds depth from velocity-stretched particle splats,
  applies separable bilateral filtering and reconstructs normals. A second
  surface pass refracts the opaque scene. A depth-clipped additive pass
  estimates water thickness for absorption. Both water draws use the same
  compact list of surviving drops and an indirect count from the GPU. Each
  splat uses a four-vertex triangle strip. The extra three render targets
  are allocated on the first wet frame at each size. Refraction uses screen-space
  samples and cannot reconstruct objects off screen.
- On the bank and mould rim, free lava stores impact direction and spread
  in the slots used for rigid offsets during pickup. The renderer intersects
  the view ray with flattened, irregular drops in world space. Local melt
  density blends nearby deposits and slows their cooling. The Particles
  view still shows the individual solver samples.
- [volume.js](./volume.js) advects smoke, steam and diffuse light through a 48 × 20 × 40
  volume. Depth limits scattering. Bloom uses six compute reductions.

### Data transfers

- Particle data, pressure and reconstructed surfaces stay on the GPU.
  A step uploads 320 bytes of controls plus 48 bytes per rigid object and
  16 per active ice source (1,472 bytes at capacity). Batches align the
  start of each subsequent step to the device's uniform offset alignment.
  The live renderer samples 320 bytes plus 28 bytes per rigid object at most
  once every six steps. It skips new reads while one is pending. The
  director also requests a sample at rendered checkpoints. The report
  includes `fluid.nodes`, `projectionGroups`, `peakNodes`, `faults`, `rejectedDrops`, `mergedDrops`,
  `balance`, `recirculated`, `exchange`, `cracks` and `water` under `FXLAB.lava.getState().fluid`.
  In live mode the water triangle count in `getPerfStats()` uses the latest
  asynchronous sample, identified by `waterSampleTick`. The director awaits
  that sample at rendered checkpoints.

## WebGL2 simulation

- [bath.js](./bath.js) covers 4.8 × 4 m with 97 × 81 samples. The pool uses a damped
  height field and semi-Lagrangian temperature and tracer transport. Land
  stores mobile and frozen thickness separately. Hot pours can remelt a thin
  deposit. Wall height limits lateral flow into or out of the mould.
- [particles.js](./particles.js) combines contact and cohesion constraints with the sparse
  local 3D quadratic spline grid in [transfer.js](./transfer.js). The default blends affine
  particle transfer with a temperature-dependent FLIP velocity update. The
  comparison mode uses an isotropic weakly compressible MLS-MPM stress.
  Both share the same boundaries, heat exchange and release rule. These are
  reduced local models. The bulk lake remains a height field.
- [model.js](./model.js) advances the CPU simulation at fixed 1/60 s intervals. Each
  ladle holds 124 × 0.18 L, with a shared pool of 520 particles. The ledger
  counts the carried volume, deposits and exchanges with the reservoir.
  Decorative spray, gas and user-created terrain are outside that ledger.
  The visible change in reservoir level is capped at 44 mm.

### Water and cooling

- [water.js](./water.js) emits measured parcels from the lip of the tilted jug. The
  landing point depends on velocity, gravity, tool motion and the receiving
  surface. A tool change stops the pour. Water already in flight keeps falling.
  The jet and splash droplets are ballistic, with simplified vessel and solid
  contacts. The glass and spare ladle each use a single mixed heat value.
- [film.js](./film.js) transports shallow water down the current terrain, deposit and
  lake heights with shared, bounded face fluxes. Surface heat limits boiling.
  The core cools by conduction. The cold skin damps waves, breaks on impact
  and can be lifted with tongs. The rock darkens even after water drains.
  A 5 cm grid cannot resolve sub-cell rivulets or overturning waves.
  `FXLAB.lava.getState().water` reports volumes in cubic metres. The residual
  compares jug supply plus ice melt with flight, vessels, surface retention,
  evaporation and boundary drainage. Boiling intensity is normalized.
- Deposit cooling uses an accelerated two-temperature model with contact
  conduction, convective and radiative losses, latent heat and skin insulation.
  Temperatures are relative. Thermal stress affects contraction. Mould extraction
  stores the measured footprint, then bins heights into 10 cm columns. Multiple
  resting casts use a lower-detail proxy. Fracture uses discrete chunks.

### Drawing the jet and lake

- [foundry.js](./foundry.js) fits a quadratic meniscus to the held parcels. Falling jets
  use variable-radius spline spans, split at stretched links. Separate beads
  survive pinch-off. The medium is approximated to favour interaction.
- WebGL2 shares the interaction model, materials and depth-based reflections.
  It groups lake, boundary and mould vertices together and compares packed
  words with the last upload. Distant changes can use a second span to skip
  at least 4 KiB of unchanged shore. Instance buffers only upload their
  changed range. Smoke uses billboards. The WebGPU volume and upload budget
  apply only to WebGPU.

The retired [height-field codec](./field.js) remains available for regression
comparisons. Neither current renderer loads it.

## Sound

[The audio engine](./audio.js) combines synthesized events with three
ElevenLabs samples from the [forge](../volcano/sfx/) for hammer, quench and
surge. Camera-relative panning, terrain occlusion, a short shared impulse
response and a limit of 22 simultaneous events keep these on the lesson bus.
Sample loading begins when audio unlocks. Synthesis remains available if a
file is missing.

On WebGPU, the impact, fracture and boiling counters position the accents.
Filtered noise follows the location, intensity and pressure of boiling.
Inlet ambience follows the recirculation control.

## Inspect a pour

Open the browser console with the lab running. Run the snippet again after
each action to compare the ladle, mould and jug.

```js
{
  const lab = window.FXLAB.lava;
  const { mould, water, fluid, casts } = lab.getState();
  console.log(lab.getRendererInfo());
  console.table({
    inMouldL: mould.volume * 1000,
    solidL: mould.solid * 1000,
    peakHeat: mould.peak,
    ready: mould.ready,
    evaporatedL: water.evaporated * 1000,
    casts,
    grainsInLadle: fluid?.held,
    grainsLifted: fluid?.lifted
  });
  console.log(lab.getPerfStats());
}
```

The volumes above are in cubic metres before conversion. On WebGPU, multiply
`fluid.held` by 36 to get millilitres in the ladle. The shared `load` field
uses a 0–124 scale on both renderers. The order of GPU atomic operations
can change individual trajectories between runs.

## Run locally and check the lab

From the repository root, run `python3 -m http.server 8080 --directory docs`
and open [localhost:8080/lava/](http://localhost:8080/lava/).
Use HTTPS when serving WebGPU remotely.

Run the [model tests](../../../tools/lava.test.mjs) and compare the two
[local particle transfer methods](../../../tools/lava-experiments.mjs)
with Node 22+.

```sh
node --test --test-concurrency=1 tools/lava.test.mjs
node tools/lava-experiments.mjs
```

The [browser checks](../../../tools/lava-check.mjs) launch one headless
Chrome with a temporary profile and loopback server. Set `CHROME_BIN` if
needed. The script saves JPEGs under the supplied directory.

```sh
OUT="$(mktemp -d)"
node tools/lava-check.mjs "$OUT" auto
node tools/lava-check.mjs "$OUT" webgpu
node tools/lava-check.mjs "$OUT" webgl2
node tools/lava-check.mjs "$OUT" fallback
```

The last mode hides WebGPU before initialization. The suite exercises
mouse and touch input, casting, layer changes, language, catalog navigation
and audio sample playback. It checks water and lava inventories, the hot
interior, the depth of cooled particles and the material lifted from the
mould. It also covers ice melt, the finite jug, sustained pours, vessel
transfer, dipping, recirculation, carving and pressure feedback.

### Interpreting the counters

These are limits enforced at instrumented checkpoints. Catch-up frames
can contain several simulation steps. The test reads the full particle
buffer and indirect arguments **outside** the measured frame to confirm
which drops survived and which grains moved with the casting.

| Checkpoint | Enforced limits |
| --- | --- |
| WebGPU, one simulation step | Up to 24 draws, 40 compute dispatches and 8,192 bytes uploaded. One submission, no CPU texture uploads and at most one counter read of up to 936 bytes. |
| WebGPU, pour, water and bank spill | Up to 2,048 bytes uploaded. Explicit buffer clears stay within 131,072 four-byte slots plus 1,024 bytes. |
| WebGPU, active water | Two indirect draws. The sampled water tick must match the simulation tick. |
| WebGL2, pour and water | Less than 32 KiB of buffer uploads per checkpoint. |
