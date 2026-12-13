<div align="center">

# Evolution of Skin & Subsurface Scattering

**46 years of real-time skin rendering in RGBA16F WebGL2: 1975 Phong plastic, 2001 Jensen BSSRDF, 2004 Wrapped Diffuse, 2007 GPU Gems 3, 2009 Jimenez SSSS, 2011 Penner LUT, 2013–15 Digital Ira & Burley, and 2021 MetaHuman-era skin.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/skin/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/skin/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/skin/">
  <img src="../../thumbs/skin.jpg" alt="Evolution of Skin & Subsurface Scattering — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1975–77** | [**Phong (1975) / Blinn–Phong (1977) Plastic**](https://ericeisaman.github.io/fx-lab/skin/?step=1) | Classic surface shading stops light cold at 90°—leaving a harsh gray shadow terminator, waxy single specular, and a completely opaque ear that looks like lifeless clay or plastic. |
| 2 | **2001** | [**Dipole BSSRDF (Henrik Wann Jensen et al., SIGGRAPH 2001)**](https://ericeisaman.github.io/fx-lab/skin/?step=2) | Jensen's landmark SIGGRAPH 2001 paper modeled subsurface light transport analytically: red wavelengths scatter deep through blood-rich skin into shadows and make thin backlit ears glow ruby crimson! |
| 3 | **2004** | [**Wrapped Diffuse / Half-Lambert (Green GPU Gems · Half-Life 2, 2004)**](https://ericeisaman.github.io/fx-lab/skin/?step=3) | Early GPUs couldn't afford BSSRDF, so Simon Green (GPU Gems Ch. 16) and Valve wrapped N·L past 90°—cheaply softening harsh shadow edges, yet leaving skin chalky with zero crimson ear translucency. |
| 4 | **2007** | [**Texture-Space Diffusion (d'Eon & Luebke, GPU Gems 3, 2007)**](https://ericeisaman.github.io/fx-lab/skin/?step=4) | NVIDIA's famous Human Head demo (GPU Gems 3 Ch. 14) blurred irradiance in UV space with a 6-Gaussian RGB profile—wide red blood scatter vs tight blue—bringing film-grade skin to real-time GPUs. |
| 5 | **2009** | [**Screen-Space Subsurface Scattering (Jorge Jimenez et al., 2009)**](https://ericeisaman.github.io/fx-lab/skin/?step=5) | Jimenez et al. (2009) moved diffusion out of expensive per-character UV maps straight into a screen-space post-process guided by depth—scaling effortlessly to crowds of characters. |
| 6 | **2011** | [**Pre-Integrated Skin Shading (Eric Penner, SIGGRAPH 2011)**](https://ericeisaman.github.io/fx-lab/skin/?step=6) | Zero blur passes! Eric Penner pre-integrated scattering across sphere curvature (1/R) and N·L into a tiny 2D LUT—producing an instant crimson hemoglobin band along nose, lip, and cheek curves. |
| 7 | **2013–15** | [**Digital Ira ('13) · Separable SSS (Jimenez '15) · Burley Profile ('15)**](https://ericeisaman.github.io/fx-lab/skin/?step=7) | Two blazing-fast 1D H+V screen-space passes (Jimenez 2015) + Pixar's energy-conserving Burley diffusion (2015) + Dual-Lobe GGX specular (oily sebum sheen + micro-pores, as in Activision's Digital Ira GDC 2013)! |
| 8 | **2021+** | [**MetaHuman-Era Skin & Random-Walk SSS (2021, WebGL2 volumetric fit)**](https://ericeisaman.github.io/fx-lab/skin/?step=8) | Modern digital humans (Epic MetaHuman 2021 context) pair volumetric Random-Walk SSS (zero screen-space edge leaks through thin ears/nostrils) with micro-pore dual-lobe GGX specular & golden peach-fuzz sheen! Click to move light. |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
