# Living Volcano · Forge in the Lava Lake

[Open the forge](https://ericeisaman.github.io/fx-lab/volcano/) · [Po polsku](https://ericeisaman.github.io/fx-lab/volcano/?lang=pl) · [WebGL2](https://ericeisaman.github.io/fx-lab/volcano/?renderer=webgl2) · [All FX Lab effects](../../../README.md#effect-gallery)

[![Lava sheets breaking around the basalt forge](../../thumbs/volcano.jpg)](https://ericeisaman.github.io/fx-lab/volcano/)

Press **H** and follow a hammer blow from the anvil to the lake. Dust lifts off
the basalt, the wave splits around the shore, and drops from the crest stick
to the rock and cool. Eight layers show how the scene builds up from scrolling
textures to a simulated lake, a moving smith and spatial sound.

Want to **pour lava into a mould**? Open the [Molten Lava Playground](https://ericeisaman.github.io/fx-lab/lava/) or [read its simulation guide](../lava/README.md).

[Layers](#try-the-eight-layers) · [Renderers](#renderers) · [Inspect a frame](#inspect-a-frame) · [Local checks](#run-locally-and-check-the-scene)

## Watch the 47-second loop

The forge opens on **The Forging**, layer 8. Leave the camera alone for one
loop to follow the directed shots. Turn on sound with **M** or the speaker
button. Dragging takes over the camera. **R** resets the scene and restores
the automatic camera.

| Time | Act | Watch for |
| --- | --- | --- |
| 0–6 s | The Sleeping Lake | Look past the island to see the distant ridges through the hot air. |
| 6–14 s | The Command | Track a moving patch of crust as the camera passes over the lake. |
| 14–24 s | The Offering | The lake drops. At 16.4 s the camera follows a roof drip to its splash, then cuts to the anvil. |
| 24–38 s | The Forging | Six strikes deform the workpiece. Watch the glove recoil, scale fly off and thin deposits darken. |
| 38–47 s | The Eruption | The camera pulls back through the breaking wave and returns to the opening view. |

The [event schedule](./index.js), [camera track](./cinematography.js)
and [strike timings](./smith.js) use the same clock. The six contacts occur at 26.00, 28.96, 30.85, 33.38,
35.67 and 37.58 seconds. **Space** pauses or resumes the action.

## Try the eight layers

Use **←** and **→** to select a layer. **S** toggles the divider. Drag it to
compare the previous layer on the left with the selected layer on the right.
Changing layers resets the wave field and spray. To compare one moving
crest, stay on the same layer and move the divider.

| Layer | Experiment |
| --- | --- |
| [1 · 1996 Scroll](https://ericeisaman.github.io/fx-lab/volcano/?step=1) | Follow the straight slide of two noise textures through an orange palette. |
| [2 · 2010 Flow Map](https://ericeisaman.github.io/fx-lab/volcano/?step=2&split=1) | Press **T** to see flow around the island. Two phases crossfade to limit stretching. |
| [3 · Heat + Crust](https://ericeisaman.github.io/fx-lab/volcano/?step=3&split=1) | Click the lake. A heat pulse opens bright cracks in the dark crust. |
| [4 · Lava Lights](https://ericeisaman.github.io/fx-lab/volcano/?step=4&split=1) | Compare the underside of the basalt and look for the ring left by a bursting bubble. |
| [5 · Living Lake](https://ericeisaman.github.io/fx-lab/volcano/?step=5&split=1) | Drag to look along the surface. Watch distant silhouettes through smoke, heat haze and bloom. |
| [6 · Wave Sim](https://ericeisaman.github.io/fx-lab/volcano/?step=6&split=1) | Click near the bank to compare an analytic pulse with a wave travelling over uneven depth. Press **L** to change the lake level. |
| [7 · Falls + Geysers](https://ericeisaman.github.io/fx-lab/volcano/?step=7) | Use **F** to close or reopen the ceiling seeps. Press **G** to trigger geysers. |
| [8 · The Forging](https://ericeisaman.github.io/fx-lab/volcano/?step=8) | Drag to frame the anvil, zoom with the wheel and press **H** for an extra swing. |

## How a strike reaches the lake

1. [The smith](./smith.js) brings the hammer down. The collision drives sparks,
   the workpiece, dust, the sound of the blow and the impulse at the forge.
2. [The shore profile](./impact-wave.js) carries the pulse across the basalt.
   When the front reaches the bank it pushes the first 3.3 m of liquid
   outward. The local slope and shoreline normal steer the discharge.
3. [The lake solver](./gpu/lake.wgsl) propagates the crest through channels
   and over submerged ridges. Compression and shear open gaps between plates.
4. [The contact system](./contact.js) follows sheets up the bank and tests
   airborne drops against rock and iron. A deposit can run downhill, hang
   from a lip or cool in place. The same contact records feed nearby lights,
   the smith's heat response and [positional audio](./audio.js).

One world unit represents one metre. The anvil face sits 7.12 m above the
nominal lake. The active field spans 136 m. The outer wall is about 112 m
from the centre. The surface blends into an analytic swell from 52 to 65 m,
so distant water can extend under the wall without enlarging the simulation.

<details>
<summary>Terrain, distant sheets and the eruption</summary>

Eighteen broken basalt ridges in two bands at 41–53 m and 72–85 m frame
the furnace gullies. The near mesh has 140 radial subdivisions out to 66 m.
Twelve coarser rings extend to 138 m. The island, reefs and buttresses define
the basin floor. The vault and pendant shelf are excluded from bathymetry.

Each [distant sheet](./curtain.js) uses eight adjoining quads and two beads
from the spray pool. The base lags behind the rising lip. Openings grow
around narrow strands and the beads inherit the lip velocity. All ten
instances share the spray draw. The [eruption](./eruption.js) adds 24 thick
cores and eight branches in the ceiling draw. Each closing neck releases
four ballistic parcels.

</details>

## Renderers

The lab tries [WebGPU](https://ericeisaman.github.io/fx-lab/volcano/?renderer=webgpu)
first. It falls back to [WebGL2](https://ericeisaman.github.io/fx-lab/volcano/?renderer=webgl2)
if the API, adapter or device is unavailable, initialization fails or the
device is lost. The renderer buttons reload the scene, preserving the lesson,
split and language. This restarts the simulation and camera. Each half of a
split uses the active renderer.

Both paths share the forge mesh, animation, clock, contact events and Web
Audio. The [WebGPU renderer](./webgpu.js) uses its own canvas. A direct
WebGPU visit can run without allocating a WebGL context.

### WebGPU pipeline

| Stage | State and work |
| --- | --- |
| [Lake](./gpu/lake.wgsl) | Two pairs of 512 × 512 RGBA16F fields hold surface displacement, face discharges, heat, advected crust, fracture and compression. On exposed stone, the crust channels hold solidified mass, mobile film and thermal energy. The update uses a fixed 1/60 s step and a symplectic face flux update. |
| [Secondary splashes](./gpu/spray.wgsl) | Up to 16,384 parcels exchange momentum with a local 48 × 32 × 48 grid. The gather blends PIC velocities with FLIP increments. Returning parcels deposit energy or displace the surface on the next step. A density penalty approximates pressure. |
| [Forge and tongues](./gpu/constraints.wgsl) | XPBD distance constraints operate on nine apron strips and active sheets, each with 25 nodes. Stretched sheets sample the surface near the root. The CPU still uses the 96 × 96 proxy for primary launch timing, the ordered contact queue, sound and heat reflexes. GPU secondary splashes do not send individual events to the CPU. |
| [Gas transport](./gpu/gas.wgsl) and [scattering](./gpu/air.wgsl) | A 64 × 32 × 64 volume transports horizontal wind, buoyancy and density. A 32 × 16 × 32 light grid gathers occluded sources and binned particle emission. Twenty depth-limited samples per half-resolution ray feed fog and heat distortion. Rays beyond 65 m of view depth use four additional samples for distant haze. Both gas and indirect lighting use approximations. |
| [Drawing](./webgpu.js) | A compute pass compacts surviving parcels, authored trajectories and embers into one indirect draw. Each 44-byte launch record shares one word between a material code and a 21-bit visual seed. The depth map, mesh passes, contact geometry and all postprocessing stay on the GPU. |

### WebGL2 lake and atmosphere

The [WebGL2 shaders](./shaders.js) update a 384 × 384 grid in one pass.
Height and heat use RGBA16F, displacement and fracture use RGBA16F, and the
two face discharges use RG16F. The two sets of attachments occupy 5,898,240
bytes. A 96 × 96 CPU approximation supplies incoming flow and collision
heights for contact events. The browser uploads sparse events and bounded
geometry records without reading the full simulation back.

| Effect | Implementation |
| --- | --- |
| Waves | Local vents exchange material with neighbouring cells. Pressure and drag depend on both adjacent temperatures. Two circulation fields shear the crust, and remelting relaxes the deformation. A 128 × 17 RG8 map stores the shore and slope at each lake level. |
| Runoff | Airborne clots follow ballistic arcs. Swept contacts leave a footprint and a moving front. On dry cells the crust attachment holds frozen glass, mobile thickness and heat. Stamps arrive in batches of twelve. The coating outlives the close-up geometry. RGBA8 fallback keeps the bounded geometry. |
| Metal | Each deposit tracks a hotter core and a cooling skin. Thin runout freezes first. A break in the skin exposes the core. Fresh drops mix heat according to their incoming mass. |
| Rock and shadow | Two 1024² maps from [Dark Rock 02 by Amal Kumar, Poly Haven (CC0)](https://polyhaven.com/a/dark_rock_02) pack colour, occlusion, normal slopes, displacement and roughness at the two-metre scan scale. A 512² depth map shadows the smith, iron and broken ledge. |
| Air | Twenty samples per half-resolution pixel integrate the atmosphere. Rays past 78 m take four more. A hammer blow lifts ash into a terrain-following wake. Hot columns distort the background and the composite rejects closer surfaces. |
| Local lights | Up to four hot deposits light rock, metal and smoke. A shared visibility test samples the terrain, anvil and twelve capsules attached to the skeleton. A 512-byte uniform block carries the pose, deposits, tongue, falling melt and jets. |
| Smoke and spray | Directional smoke atlases are generated once. HDR targets accumulate particle colour weighted by optical depth. RGBA8 uses direct alpha blending. The renderer skips blocks of expired particles. |

## Smith, anvil and sound

**Pose and contact.** [Two-bone IK](./smith.js) places the hands and feet.
A shoulder-relative elbow target and wrist clearance keep the bend plane
stable through the swing. The smith shifts weight before the torso follows.
The tongs turn a 24 mm blank between blows. Each hit reduces its thickness
and spreads the tip. The underside stays at 7.122 m at impact. The table
flexes by up to 1.1 mm, leaving a travelling pattern in the ash.

**Heat response.** [Balance springs](./smith-balance.js) drive guarding,
recoil and a bracing step. Swept drops and deposits distinguish a near miss
from a touch. The glove darkens on contact. The eyes narrow, the jaw follows
the breath and the apron trails the motion. Light from the workpiece reaches
the gloves and face and moves across the iron.

**Falling melt.** [Roof outlets](./ceiling.js) keep a short neck after
separation. Each batch divides into up to three clots by volume. When slots
run out, the parent retains the remaining mass. A landing triggers a sound
at the contact point. Larger impacts raise a crown of spray. WebGPU adds
heat along active sections before the next gas transport step.

**Audio.** The [sound engine](./audio.js) decodes five ElevenLabs SFX v3 clips
in [sfx/](./sfx/) once per audio context. They supply the hammer, quench,
breath, boot scuff and surge. Web Audio synthesizes the cavern bed and
fallback voices. The camera acts as the listener. Direction sets stereo pan,
while distance and terrain affect gain and filtering.

- [Bubbles](./bubbles.js) share a seed and rupture phase with their visible
  rings. The two strongest cooling deposits emit filtered hiss.
- The mouth emitter follows the jaw. Breath and hammer share a stereo
  convolution return after distance and obstruction filtering.
- [Wall reflections](./acoustics.js) follow the listener. The hammer returns
  at 43 and 87 ms, with a synthesized tail at 1314 and 1556 Hz.

<details>
<summary>Rebuild the smith and anvil in Blender</summary>

The [Blender generator](../../../tools/build-forge.py) uses Blender Studio
CC0 Human Base Meshes for the face and eyes. It writes the runtime
`forge-mesh.bin` in the repository. The optional argument after `--` also
saves an editable Blender file. Run from the repository root.

```sh
blender -b -t 1 --factory-startup --python-exit-code 1 --python tools/build-forge.py -- /path/to/forge.blend
```

The [mesh loader](./forge-mesh.js) unpacks paired weights for the shoulders,
elbows, cuffs and garments. Dual-quaternion skinning uses 15 bones and
480 bytes of pose data per pass. The second weight fits in the 36-byte
runtime vertex. The tools and workpiece follow rigid grips.

</details>

## Inspect a frame

Run this in the browser console with the forge open. Pause on layer 8 to
inspect a particular strike.

```js
const forge = window.FXLAB.volcano;
console.log(forge.getRendererInfo(), forge.getForgeTime());
console.table(forge.getContactStats());
console.log(forge.getSmithState(), forge.getAudioState());
console.log(forge.getPerfStats());
```

- `forge.setForgeTime(28.96)` restores the second strike and its contact
  history. Seeking rebuilds recent GPU motion over a bounded six-second
  window. Replay from the start for a full simulation history.
- Toggle `forge.setHeatHaze(false)` and `forge.setHeatHaze(true)` to isolate
  heat refraction.
- On WebGPU, inspect `drawCalls`, `computeDispatches`, `bufferUploadBytes`
  and `submissions` together with `simulationSteps`. The triangle count
  `trianglesExcludingIndirect` omits the indirect instances.
  `simulationFieldWriteBytes` counts only lake, crust and gas outputs.
  Driver overhead and other GPU traffic are outside that estimate.
- On WebGL2, draw totals include simulation work since the last render.
  The report also includes triangles, dynamic uploads, depth copies and
  volume samples. Both paths expose `distantSampleUpperBound`.

## Run locally and check the scene

From the repository root, run `python3 -m http.server 8080 --directory docs`
and open [localhost:8080/volcano/](http://localhost:8080/volcano/).
Use HTTPS when serving WebGPU remotely.

The [capture tool](../../../tools/volcano-capture.mjs) uses Node 22+ and one
headless Chrome with a disposable profile. Set `CHROME_BIN` if needed.
Choose a writable output directory. Each command below has its own output.

```sh
node --test tools/volcano-contact.test.mjs
OUT="$(mktemp -d)"
node tools/volcano-capture.mjs "$OUT/gl" --checks-only
node tools/volcano-capture.mjs "$OUT/gpu" --webgpu --checks-only
```

The CLI defaults to WebGL2. The [WebGPU checks](../../../tools/volcano-webgpu.mjs)
exercise the renderer switch, fallback, layers, split, resize, pulse and
reset, then follow all 2,820 ticks. The harness independently counts API
calls. It checks for at most 13 draws, 125,000 uploaded bytes and
`4 × simulation steps + 3` compute dispatches per sampled render, with no
texture writes or GPU readbacks during measurement. Separate probes inspect
the fields, deposits, spray, cloth and smoke after selected frames.

| Capture option | Output |
| --- | --- |
| No flags | Four WebGL2 views and a metrics report. Set `VOLCANO_REV` to capture a committed baseline. |
| `--webgpu --loop --sound` | 1,410 JPEGs at 1280 × 720, a WebGPU report and a separate 47-second stereo `forge.wav` from offline Web Audio replay. Use a fresh directory with room for the image sequence. |
| `--loop` | WebGL2 loop and checks for manual input, heat view, seeking, crust transport and RGBA8 fallback. |
| `--motion` | [Sequential WebGL2 recordings](../../../tools/volcano-motion.mjs) of the director track and six fixed views with per-frame counters. Requires FFmpeg and ffprobe. |
