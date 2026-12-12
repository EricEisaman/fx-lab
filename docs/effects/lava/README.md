# Molten Lava Playground

Serve `docs/` over localhost or HTTPS and open **/lava/**. The lab starts on
layer 8 with a loaded ladle. Add `?lang=pl` for Polish. This effect has its own
scene and simulation. The audio engine reuses three existing sounds from the forge.

## Try a casting

1. Tap inside the rectangular mould on the right. A tap starts a pour. For a
   shorter pour, hold longer than a tenth of a simulation second. Hold time
   sets the dose even while the ladle is travelling. Use **More → Tilt** for fine control.
2. Select **Water**. Tap for a splash, then hold over one end and sweep
   along the casting. Compare the ends in **Thermal**. Use **More → Flow**
   to change the rate. A low setting produces separate drops. WebGPU starts
   with 10.284 L in the jug. Release to refill it or turn on **Continuous
   water** in **More**. The meter shows the remaining volume and casting
   progress. WebGL2 keeps a continuous supply and shows the dose or progress.
3. Select **Mould**. Once cool, tap to eject to the right or drag the casting
   onto the bank. **Tongs** can move it again.
4. Select **Ladle**. Tap the pool to refill an empty bowl or reheat solidified
   contents. Wait before pouring and compare how fast the jet drains.

Drag **Rod** through hot and cold patches. Use **Stone** for impacts, **Tongs**
to pick up a stone or a quenched patch and **Bellows** to push the current,
sparks and steam. **Orbit** switches dragging back to camera control. Wheel
or pinch zooms. **Slow** advances at quarter speed. The common FX Lab controls
include **S** for the layer divider, **T** for thermal imaging, **Space** for
pause and **R** to reset the entire bath. Sound follows the site speaker toggle.

## Workshop

Open **More** on the tool rack. On narrow screens the toolbox icon is at the far right.

- Use **Spare ladle** or **Glass** to place a second vessel. Select **Ladle**
  again, aim inside the vessel and pour. Tap it with an empty ladle to transfer
  its molten contents back. Move the vessel to a hot patch to reheat it.
  Try water before or after lava. A cold vessel holds water. Hot contents
  boil it and overflow falls outside the rim.
- On WebGPU, select **Glass** or **Spare ladle**, then reopen **More**.
  Choose **Dip** and hold in the lake. Release to raise the vessel. Choose
  **Pour** and hold over the mould or the other vessel. Change **Direction**
  and **Tilt** to redirect the stream. Release to return to the last position.
  **Auto** restores placement and metered pouring. The main ladle also has
  manual dip and pour modes. Watch the volume at the top of the screen.
- Try **Ice** and **Wood** on a bright area. Ice cools its surroundings.
  Melting ice releases water. Aim the jug at burning wood to douse it.
  A hot surface can reignite it after it dries.
- Use **Build up** to raise a dam, or create a shelf on the lake. **Carve**
  lowers the ground. Pour into the channel and watch the film cool on the bank.
  On WebGPU, aim the **Lava inlet** with **Inlet angle**, raise a dam where
  the jet lands, then open a gap. Toggle the inlet to stop recirculation.
- **Stamp** impresses the site's mascot in a filled mould.
  Use **Core** to compare the hot interior and the cold skin. On WebGPU a
  casting needs more than 0.8 L, 97.5% solid volume and peak heat below 0.5.
  **Fracture** breaks a cooled casting or opens a patch of crust.
- Select **Tongs**, then adjust **Grip** in **More**. A weak grip slips
  when moving quickly. High pressure can crush a picked-up crust fragment.
- **Macro** locks a close view on the current tool target. Toggle it again
  to return. **Glove** shows a jointed grip on handled tools.
- An automatic pour needs one quick tap at full tilt. A partial tilt also
  limits a quick tap. Cancel a latched gesture by changing tools.

## Eight views of one running state

The divider compares adjacent visualizations of the same instant, camera and
tool. Changing a view preserves the cast and the contents of the ladle. A
layer isolates a rendering feature while the underlying solvers keep running.

| Layer | What to look for |
| --- | --- |
| Particles | Water and lava particles in depth on WebGPU, surface samples and ladle parcels on WebGL2 |
| Waves | Height contours, reflection from the bank and the wake behind the rod |
| Viscosity | Advection of surface tracers and the liquid jet |
| Heat transfer | Relative heat moving with the current and cooling under the water jet |
| Crust | Mobile film, darkening deposits and the cold surface skin |
| Emission | A blackbody-inspired colour ramp and bloom |
| Steam | Steam, sparks, hot-air refraction and smoke |
| Playground | Full lighting from the bowl, falling melt, casting and bank deposits |

## WebGPU 3D simulation (V5)

The default backend runs the lake, casting, water, spills and contents of
the ladle in one particle simulation. Use **More → Macro** over a tool, then
toggle **Core** or **Thermal** to inspect the cut at z = 0.02 m. A quenched
crust can still have liquid underneath it.

- `solver.js` starts with eight layers in the pool and 620 grains in the
  ladle. All 37,364 lava grains carry 36 mL each. Scooping, pouring, casting
  and picking up a crust change the ownership of those same grains. Their
  total volume is 1,345.104 L including the initial 22.32 L in the ladle.
  The inlet recirculates up to six hot grains per step from a submerged
  intake. The adjustable vane changes the outlet velocity. The pump moves
  grains directly to the inlet. Only the exposed jet is simulated.
- `flip.js` scatters affine velocities onto a sparse hashed grid every 1/60 s.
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
- `vessels.js` estimates head from 32 slices of a tilted jug, a damped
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
  `rigid.js` uses quaternion orientation, sampled liquid levels, approximate
  displaced volume and fluid impulses including torque. The CPU integrates
  tools and rigid motion. The primary ladle has an assisted intake and an
  optional metered lip. The simulation has finite spatial resolution and
  approximate surface tension, pressure and phase changes. It does not
  predict physical boiling rates, fracture stresses or thermal equilibrium.
- `liquid-render.js` builds depth from velocity-stretched particle splats,
  applies separable bilateral filtering and reconstructs normals. A second
  surface pass refracts the opaque scene. A depth-clipped additive pass
  estimates water thickness for absorption. Both water draws use the same
  compact list of surviving drops and an indirect count from the GPU. Each
  splat uses a four-vertex triangle strip. The extra three render targets
  are allocated on the first wet frame at each size. Refraction uses screen-space
  samples and cannot reconstruct objects off screen.
  On the bank and mould rim, free lava stores impact direction and spread
  in the slots used for rigid offsets during pickup. The renderer intersects
  the view ray with flattened, irregular drops in world space. Local melt
  density blends nearby deposits and slows their cooling. The Particles
  view still shows the individual solver samples.
  `volume.js` advects smoke, steam and diffuse light through a 48 × 20 × 40
  volume. Depth limits scattering. Bloom uses six compute reductions.
- Particle data, pressure and reconstructed surfaces stay on the GPU.
  A step uploads 320 bytes of controls plus 48 bytes per rigid object and
  16 per active ice source (1,472 bytes at capacity). Batches align the
  start of each subsequent step to the device's uniform offset alignment.
  The ordinary animation loop
  asynchronously samples 320 bytes plus 28 bytes per rigid object at most
  once every six steps. It skips new reads while one is pending. The
  director also requests a sample at rendered checkpoints. The report
  includes `fluid.nodes`, `projectionGroups`, `peakNodes`, `faults`, `rejectedDrops`, `mergedDrops`,
  `balance`, `recirculated`, `exchange`, `cracks` and `water` under `FXLAB.lava.getState().fluid`.
  In live mode the water triangle count in `getPerfStats()` uses the latest
  asynchronous sample, identified by `waterSampleTick`. The director awaits
  that sample at rendered checkpoints.
  Volumes are in cubic metres. The UI load retains the original scale
  of 0–124. Atomic order can change individual droplet paths.

## WebGL2 compatibility simulation (V3)

- `bath.js` covers 4.8 × 4 m with 97 × 81 samples. The pool uses a damped
  height field and semi-Lagrangian temperature and tracer transport. Land
  stores mobile and frozen thickness separately. Hot pours can remelt a thin
  deposit. Wall height limits lateral flow into or out of the mould.
- `particles.js` combines contact and cohesion constraints with the sparse
  local 3D quadratic spline grid in `transfer.js`. The default blends affine
  particle transfer with a temperature-dependent FLIP velocity update. The
  comparison mode uses an isotropic weakly compressible MLS-MPM stress.
  Both share the same boundaries, heat exchange and release rule. These are
  reduced local models. The bulk lake remains a height field.
- `model.js` advances the CPU simulation at fixed 1/60 s intervals. Each
  ladle holds 124 × 0.18 L, with a shared pool of 520 particles. The ledger
  counts the carried volume, deposits and exchanges with the reservoir.
  Decorative spray, gas and user-created terrain are outside that ledger.
  The visible change in reservoir level is capped at 44 mm.
- `water.js` emits measured parcels from the lip of the tilted jug. The
  landing point depends on velocity, gravity, tool motion and the receiving
  surface. A tool change stops the pour. Water already in flight keeps falling.
  The jet and splash droplets are ballistic, with simplified vessel and solid
  contacts. The glass and spare ladle each use a single mixed heat value.
- `film.js` transports shallow water down the current terrain, deposit and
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
- `foundry.js` fits a quadratic meniscus to the held parcels. Falling jets
  use variable-radius spline spans, split at stretched links. Separate beads
  survive pinch-off. The medium is approximated to favour interaction.
- `field.js` is the retired WebGPU height-field codec, preserved for
  regression comparisons. Neither current renderer loads it.
- WebGL2 shares the interaction model, materials and depth-based reflections.
  It groups lake, boundary and mould vertices together and compares packed
  words with the last upload. Distant changes can use a second span to skip
  at least 4 KiB of unchanged shore. Instance buffers only upload their
  changed range. Smoke uses billboards. The WebGPU volume and upload budget
  apply only to WebGPU.
  Force a renderer with the buttons or `?renderer=webgl2` and
  `?renderer=webgpu`. A manual switch reloads the scene. The app falls
  back to WebGL2 if WebGPU is unavailable or the device is lost.

## Shared audio

`audio.js` combines synthesized events with the existing ElevenLabs
  hammer, quench and surge files in `../volcano/sfx/`. Camera-space
  panners, terrain occlusion, a shared short impulse response and a limit
  of 22 simultaneous events keep these on the lesson bus. Sample loading
  starts on audio unlock. Synthesis remains available if a clip is missing.
  On WebGPU the impact, fracture and boiling counters position the accents.
  A filtered noise layer follows the boiling location, intensity and pressure.
  The inlet ambience follows the recirculation control.

## Checks

From the repository root with Node 22+ and Chrome, run each check separately.
The Chrome script uses a temporary browser profile and a loopback server and
writes JPEG checkpoints in the supplied directory. Set `CHROME_BIN` if needed.

```sh
node --test --test-concurrency=1 tools/lava.test.mjs tools/volcano-contact.test.mjs
node tools/lava-experiments.mjs
node tools/lava-check.mjs /path/to/checkpoints auto
node tools/lava-check.mjs /path/to/checkpoints webgpu
node tools/lava-check.mjs /path/to/checkpoints webgl2
node tools/lava-check.mjs /path/to/checkpoints fallback
```

The last mode hides the WebGPU API before page initialization. The tests
compare instrumented GPU calls with the renderer counters, exercise mouse and
touch input and check casting, layer changes, language and catalog navigation.
Audio checks verify decoding and sample triggering. The instrumented WebGPU
checkpoints enforce at most 24 draws, 40 dispatches, 8192 uploaded bytes,
one submission, no CPU texture uploads and at most one counter read of
936 bytes on a rendered one-step checkpoint. Catch-up frames can contain
more steps. The test separately reads the raw GPU particles outside these
frames to check the inventory, the hot interior and lifted material. It
also exercises ice melt, the finite jug, a sustained pour on the bank,
glass transfer, dipping, recirculation, carving and pressure feedback.
The test reads indirect arguments outside the measured frame and matches
the draw list against all surviving water slots. The single-step pour,
water and spill checkpoints enforce a 2 KiB WebGPU upload limit and check
the explicit GPU buffer clears. The WebGL2 pour and water checkpoints stay
below 32 KiB. These limits measure API traffic.
The depth distribution of cold grains and water guards against a jet
punching through the pool and cooling the bottom first.
The experiment script compares the two V3 local solvers.
In a running lab, inspect
`FXLAB.lava.getState()`, `getRendererInfo()` and `getPerfStats()` on that API.
