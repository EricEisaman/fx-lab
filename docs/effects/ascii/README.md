<div align="center">

# 3D World-Space ASCII & CRT

**At wide distance, 42,000+ 100% camera-facing 3D billboard glyphs (zero UV textures) optically blend into a dark gothic painting so your imagination fills in the rest—zoom in 7.4× and raw upright keyboard characters emerge with zero swim. Compare 2D filters vs true 3D World-Space ASCII at 60 FPS.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/ascii/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/ascii/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7711525290803072288) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/ascii/">
  <img src="../../thumbs/ascii.jpg" alt="3D World-Space ASCII & CRT — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch steps · `S` for live before/after split-screen.*

</div>

---

## All 8 steps

Click any step to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Step | Technique | What changes |
|---:|---|---|---|
| 1 | **Pass 1** | [**Isometric Gothic Courtyard & Blender-Sculpted Priest**](https://ericeisaman.github.io/fx-lab/ascii/?step=1) | Start with stark high-contrast 3D geometry: an animated gothic bishop/priest sculpted in Blender (tall ivory-and-gold mitre, white Roman collar, crimson stole, scripture book & brass cross lantern) striding across a dark cathedral courtyard. Toggle Split to see Normals & Depth. |
| 2 | **Pass 2** | [**2D Screen-Space Luminance ASCII (The Swimming Trap)**](https://ericeisaman.github.io/fx-lab/ascii/?step=2) | What most people guess first (three.js AsciiEffect style): stamp a fixed 2D screen grid of ' .:-=+*#%@' over the final frame. Orbit or zoom—the glyphs crawl across the monitor glass and crush fine character detail into mush. |
| 3 | **Pass 3** | [**2D Screen-Space Sobel Directional Edges (/ \ | _)**](https://ericeisaman.github.io/fx-lab/ascii/?step=3) | Adding 3×3 Sobel depth & normal edge voting swaps contour cells for \|, —, / and \ strokes. Contours get sharper—yet every object still shares ONE fixed monitor cell size and swims whenever the camera moves. |
| 4 | **Pass 4** | [**100% Camera-Facing 3D World Billboards (Zero UV Textures!)**](https://ericeisaman.github.io/fx-lab/ascii/?step=4) | The breakthrough: zero 2D screen grids AND zero UV-mapped wall textures! Every single courtyard < > + ; ~ tile, cathedral [ ] I T H stone, glowing amber window and lavender fence bar is an upright camera-facing 3D billboard locked in world space. |
| 5 | **Pass 5** | [**Multi-Scale 3D Instanced Billboard Character Cloud**](https://ericeisaman.github.io/fx-lab/ascii/?step=5) | Now each object gets its OWN scale & alphabet! An opaque pitch-black Blender Z-core writes depth occlusion, while 5,000 blue-noise surface-sampled S Z z N H # billboards walk in 1:1 lockstep across his mitre, pleated cassock, stepping boots & brass cross lantern. |
| 6 | **Pass 6** | [**3D Chiaroscuro Lighting + Floating Tree & 12K Grass Cloud**](https://ericeisaman.github.io/fx-lab/ascii/?step=6) | 3D lighting turns typography into sculpture: bright bone-white S Z N # on the moonlit side drops to sparse dim : ; on the dark back, joined by 2,600 floating mint-sage tree glyphs (v w o & *) and 12,500 wild meadow strokes (' , ;). |
| 7 | **Pass 7** | [**Wide Isometric Cathedral, Spectral Dash & Ember FX**](https://ericeisaman.github.io/fx-lab/ascii/?step=7) | Zoom out to the full gothic cathedral: because every glyph lives in 3D space, courtyard tiles, glowing lancet windows, lavender iron railings and 5 spectral ASCII dash afterimages scale cleanly with perspective! Click to Dash. |
| 8 | **Pass 8** | [**Dark-Room Analog CRT Halation vs 2D Screen-Space Filter**](https://ericeisaman.github.io/fx-lab/ascii/?step=8) | Finish with subtle dark-room phosphor bloom, soft RGB halation and ultra-fine analog grain over deep obsidian black. Drag the divider to compare a classic 2D Screen-Space ASCII filter (left) vs True 3D World-Space ASCII (right)! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 stages
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
- [`atlas.js`](./atlas.js) — Procedural texture / glyph bitmap atlas generator.
- [`priest-mesh.js`](./priest-mesh.js) — High-detail 3D sculpture mesh for world-space ASCII sampling.
- [`scene3d.js`](./scene3d.js) — Procedural 3D scene setup and camera/lighting rig.
