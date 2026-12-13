<div align="center">

# Evolution of Depth of Field & Bokeh

**Depth of Field & Bokeh from Potmesil (1981) to 2024 in RGBA16F HDR WebGL2: pinhole camera, 2001 Gaussian halo bleed, 2004 depth-aware gather, 2007 Crysis layered near/far field, 2011 6-blade hexagonal bokeh, 2018 UE 4.20 Diaphragm DoF, cat's-eye vignetting & anamorphic LoCA.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/dof/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/dof/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/dof/">
  <img src="../../thumbs/dof.jpg" alt="Evolution of Depth of Field & Bokeh — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **Pre-2001** | [**Pinhole Camera — Infinite Sharpness (vs Potmesil 1981 Lens)**](https://ericeisaman.github.io/fx-lab/dof/?step=1) | While Potmesil & Chakravarty modeled thin-lens DoF offline in 1981, real-time 1990s 3D games used a zero-aperture pinhole camera where near crystals, the hero lens, and distant city lights were all equally razor-sharp. |
| 2 | **2001** | [**Naive Gaussian Z-Blur (Metal Gear Solid 2, 2001)**](https://ericeisaman.github.io/fx-lab/dof/?step=2) | Early post-process DoF blurred an 8-bit LDR buffer without depth rejection: background colors leak ugly glowing halos straight over the sharp hero silhouette, and bright lights dissolve into muddy smudges! |
| 3 | **2004** | [**Depth-Aware CoC Gather (GPU Gems 1 · Scheuermann, 2004)**](https://ericeisaman.github.io/fx-lab/dof/?step=3) | Rejecting far samples behind a sharp foreground pixel stops background color bleeding onto the hero lens—yet the out-of-focus amber crystal in front still has a harsh, razor-cut silhouette! |
| 4 | **2007** | [**Layered Near / Far Field Separation (Crysis · GPU Gems 3, 2007)**](https://ericeisaman.github.io/fx-lab/dof/?step=4) | Separating and dilating the Near-Field CoC buffer lets the blurry foreground crystal softly expand OVER the sharp hero behind it—while keeping the sharp focus plane completely clean! |
| 5 | **2011** | [**HDR Polygonal 6-Blade Aperture Bokeh (Battlefield 3 · DICE, 2011)**](https://ericeisaman.github.io/fx-lab/dof/?step=5) | Gathering in linear RGBA16F HDR before tone mapping lets pinpoint city lights bloom into crisp, luminous 6-sided hexagons shaped by a real 6-blade camera diaphragm! |
| 6 | **2018** | [**Thin-Lens Vogel Disk & Spherical Rim (UE 4.20 Diaphragm DoF, 2018)**](https://ericeisaman.github.io/fx-lab/dof/?step=6) | Golden-angle Vogel spiral sampling (Abadie, GDC 2018 · UE 4.20) with physical thin-lens CoC and spherical-aberration bright outer rings produces creamy, noise-free cinema bokeh disks. |
| 7 | **2018** | [**Cat's-Eye Optical Mechanical Vignetting (Cinema Lenses, 2018)**](https://ericeisaman.github.io/fx-lab/dof/?step=7) | Real wide-open lenses clip off-axis light rays with the metal lens barrel—so center bokeh stays round while bokeh near the corners swirls into iconic cat's-eye crescents! |
| 8 | **2024** | [**2× Anamorphic Oval Bokeh + Chromatic Fringe & Click-to-Focus (2024)**](https://ericeisaman.github.io/fx-lab/dof/?step=8) | 2× anamorphic cinema lenses stretch bokeh into tall vertical ovals with subtle longitudinal chromatic aberration (magenta foreground fringe, cyan background fringe). Click ANY object to pull rack focus live! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
