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
   to change the rate. A low setting produces separate drops. At full flow
   a quick tap dispenses about 0.18 L, a sustained pour reaches 2.25 L/s.
   The jug has a continuous supply. The indicator shows the last dose or
   the solid percentage when there is a casting.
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
- Try **Ice** and **Wood** on a bright area. Ice cools its surroundings.
  Melting ice releases water. Aim the jug at burning wood to douse it.
  A hot surface can reignite it after it dries.
- Use **Build up** to raise a dam, or create a shelf on the lake. **Carve**
  lowers the ground. Pour into the channel and watch the film cool on the bank.
- **Stamp** impresses the site's mascot in a warm deposit or a filled mould.
  Use **Core** to compare local core heat with the surface in
  the two halves of the mould. A casting needs at least 97.5% solid volume,
  under 20 mL of hot mobile material and a peak core value below 0.5.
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
| Particles | Surface grid samples and the actual moving parcels in the bowl or in flight |
| Waves | Height contours, reflection from the bank and the wake behind the rod |
| Viscosity | Advection of surface tracers and the liquid jet |
| Heat transfer | Relative heat moving with the current and cooling under the water jet |
| Crust | Mobile film, darkening deposits and the cold surface skin |
| Emission | A blackbody-inspired colour ramp and bloom |
| Steam | Steam, sparks, hot-air refraction and smoke |
| Playground | Full lighting from the bowl, falling melt, casting and bank deposits |

## Model and rendering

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
- `field.js` uploads 504 anchors plus rolling queues of changed shore cells
  and packed moisture, boiling, internal heat and stress.
  WebGPU reconstructs displacement, normals and packed flow on the GPU. It
  advances a 48 × 20 × 40 volume for smoke, steam and diffuse illumination.
  Depth limits scattering and screen-space reflection rays. Tool shadows use
  soft occluder proxies. Bloom comes from six compute reductions.
- WebGL2 shares the interaction model, materials and depth-based reflections.
  It uploads the full packed surface and uses local smoke volumes on
  billboards. The WebGPU volume and upload budget apply only to WebGPU.
  Force a renderer with the buttons or `?renderer=webgl2` and
  `?renderer=webgpu`. A manual switch reloads the scene. The app falls
  back to WebGL2 if WebGPU is unavailable or the device is lost.
- `audio.js` combines synthesized events with the existing ElevenLabs
  hammer, quench and surge files in `../volcano/sfx/`. Camera-space
  panners, terrain occlusion, a shared short impulse response and a limit
  of 22 simultaneous events keep these on the lesson bus. Sample loading
  starts on audio unlock. Synthesis remains available if a clip is missing.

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
one submission, no texture writes and no readbacks per sampled frame. The
experiment script compares full and partial pours under both local solvers.
In a running lab, inspect
`FXLAB.lava.getState()`, `getRendererInfo()` and `getPerfStats()` on that API.
