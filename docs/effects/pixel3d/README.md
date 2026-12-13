<div align="center">

# Evolution of 3D Pixel Art

**31 years of turning 3D into crisp pixel art (noting the 1997–2017 gap): Comanche Voxel Space, DKC sprites, Blood voxels, Dead Cells, HD-2D, Obra Dinn 1-bit lock, A Short Hike & t3ssel8r texel-snapping.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/pixel3d/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/pixel3d/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/pixel3d/">
  <img src="../../thumbs/pixel3d.jpg" alt="Evolution of 3D Pixel Art — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1992** | [**Voxel Space Heightmap Columns (Comanche, 1992)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=1) | NovaLogic's Comanche (1992) bypassed polygon meshes altogether, marching screen columns across a heightmap & color map ('Voxel Space') to draw organic rolling terrain in chunky pixel columns on a 486 CPU. |
| 2 | **1994** | [**Pre-Rendered 3D → 2D Sprites (Donkey Kong Country, 1994)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=2) | Donkey Kong Country (1994) rendered glossy 3D models on SGI workstations down into quantized 2D SNES sprites at discrete rotation angles—here the diorama snaps in 45° turntable steps with 16-bit Bayer dithering! |
| 3 | **1997** | [**True 3D Voxel Props (Blood / Build Engine, 1997)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=3) | Ken Silverman's Build engine in Blood (1997) replaced flat pickups & tombstones with rotatable 3D cubic voxels—ray-marched here via live DDA across a discrete 3D voxel grid. (Then came a 20-year gap before the 2018 indie revival!) |
| 4 | **2018** | [**3D-to-Pixel-Art Baking (Dead Cells, 2018)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=4) | Motion Twin animated Dead Cells (2018) in 3D, then rasterized low-res without anti-aliasing using quantized cel-shaded normal lighting and crisp 1-px silhouettes—giving fluid animation with genuine pixel crispness. |
| 5 | **2018** | [**HD-2D Diorama (Octopath Traveler, July 2018)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=5) | Octopath Traveler (July 13, 2018) flipped the formula: crisp 2D pixel-art adventurer sprites stand inside a sunlit 3D Unreal Engine miniature diorama bathed in warm bloom and tilt-shift depth of field! |
| 6 | **2018** | [**1-Bit World-Locked Dither (Return of the Obra Dinn, 2018)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=6) | Lucas Pope's Return of the Obra Dinn (2018) projected its 1-bit monochrome Bayer dither onto a world-anchored sphere (devlog #32) so dots never swim like TV static when orbiting. Toggle Lock Dither to see the difference! |
| 7 | **2019** | [**Naive Low-Res 3D Downscale (A Short Hike, 2019)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=7) | A Short Hike (2019) rendered cozy 3D directly into a tiny nearest-neighbor FBO with pastel distance fog—charming, yet look inside the 4× loupe: roof edges, windmill blades & shadows crawl and shimmer wildly in motion! |
| 8 | **2021–23** | [**Texel-Snapped Sub-Pixel Camera (t3ssel8r, 2021–2023)**](https://ericeisaman.github.io/fx-lab/pixel3d/?step=8) | Popularized by t3ssel8r (2021–23): lock an orthographic camera and shadows strictly to integer world texels, then compensate the sub-pixel offset in the final upscale plus depth/normal 1-px outlines—zero pixel crawl in 60 fps! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
