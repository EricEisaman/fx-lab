<div align="center">

# Evolution of Motion Blur

**34 years of real-time motion blur in RGBA16F WebGL2: 1990 accumulation & 2001 PS2 frame trails, 2007 Camera-Only nausea smear, 2007 per-object silhouette clipping, 2012 TileMax/NeighborMax, 2014 Soft-Z depth weighting, curved rotor arc blur & 2024 multi-sample reconstruction.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/motionblur/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/motionblur/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/motionblur/">
  <img src="../../thumbs/motionblur.jpg" alt="Evolution of Motion Blur — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1990–01** | [**Accumulation Buffer & Frame Blending (1990 · GTA III PS2, 2001)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=1) | From Haeberli & Akeley's 1990 accumulation buffer to PS2 games like GTA III (2001): with no velocity buffer, blending previous frames on top of the current one creates choppy double-vision trails behind fast motion. |
| 2 | **2007** | [**Camera-Only Depth Reprojection (GPU Gems 3 Ch. 27, 2007)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=2) | This is why players hate Motion Blur: reprojecting only camera pan smears the entire background & floor into nausea-inducing soup while the spinning propeller stays strangely sharp! |
| 3 | **2007** | [**Per-Object Velocity Buffer (Crysis · Tiago Sousa, 2007)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=3) | Crysis wrote exact per-object 2D velocity vectors into a G-buffer—keeping static walls razor-sharp while blurring only fast objects. Look closely at the drone's outline: blur still clips hard at the silhouette edge! |
| 4 | **2012** | [**TileMax & 3×3 NeighborMax Dilation (McGuire et al., I3D 2012)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=4) | Morgan McGuire's 2-pass TileMax + NeighborMax dilates dominant velocities into neighboring tiles so fast motion smoothly extends outside silhouettes—yet without depth tests it can bleed onto the sharp foreground pillar! |
| 5 | **2014** | [**Soft-Z Depth Reconstruction + Jitter (Guertin & McGuire, HPG 2014)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=5) | Adding soft foreground/background Z-depth classification and interleaved gradient jitter stops speeding background objects from smearing over the static foreground pillar while keeping streaks silky smooth. |
| 6 | **2016+** | [**Curved Rotational Arc Blur (Modern Engines)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=6) | Linear tangent vectors smear fast-spinning propellers into ugly straight spikes. Sampling along curved circular arcs turns the 3 spinning blades into a true translucent spinning rotor disc! |
| 7 | **2019** | [**180° Cinema Shutter & Framerate Compensation (UE4/UE5)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=7) | Toggle 24 FPS Strobe to see when Motion Blur actually helps: low framerates strobe and stutter without shutter exposure, whereas a physical 180° shutter keeps fast motion readable and fluid. |
| 8 | **2024** | [**16-Tap Soft-Z + Rotational Arc + Velocity Inspector (2024)**](https://ericeisaman.github.io/fx-lab/motionblur/?step=8) | Modern per-object reconstruction combines TileMax/NeighborMax, Soft-Z foreground protection, curved rotor arcs, and ACES HDR tone mapping. Click the viewport for a speed burst or toggle Velocity RGB! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
