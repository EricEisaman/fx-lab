<div align="center">

# HD-2D Miniature Diorama

**Watch flat nearest-neighbor pixel boxes turn into a tiny living HD-2D dungeon diorama in 8 WebGL2 passes: cutaway 24° telephoto lens, pixel normal maps, 12 flickering HDR torches, low-res 3D vs 2D sprites, foreground mist, and 1904 Scheimpflug Tilt-Shift DoF.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/hd2d/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/hd2d/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7711884660711738657) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/hd2d/">
  <img src="../../thumbs/hd2d.jpg" alt="HD-2D Miniature Diorama — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch steps · `S` for live before/after split-screen.*

</div>

---

Interactive WebGL2 deconstruction of how flat, cheap-looking pixel-art 3D geometry transforms into a miniature **HD-2D dungeon diorama** in 8 live passes.

## The 8 Passes

1. **Raw Pixel 3D (Pass 1):** Nearest-neighbor pixel-art cubes under a wide 50° camera with full roof rafters and flat neutral lighting.
2. **Cutaway Walls & Telephoto Lens (Pass 2):** Slices off the ceiling into crisp dark cutaway caps and tightens the camera to a 24° diorama lens, compressing depth like a tabletop board.
3. **Pixel-Art Normal Maps (Pass 3):** Pairs every `64×64` `gl.NEAREST` brick, flagstone, oak door, and barrel texture with a procedural tangent-space normal map so grazing light catches individual stone bevels.
4. **Warm Torches vs Cool Blue Ambient (Pass 4):** Directional PCF shadow map + 12 flickering HDR point lights (center wall torches, upper gallery windows & cyan shrine, foreground braziers & teal lantern) against deep twilight-blue shadow fill.
5. **Low-Res 3D Fighters & Sparks (Pass 5):** Animated low-res 3D knight with glowing enchanted rune blade facing a skeleton sentinel with floating pixel HP bar, grounded shadows, and rising golden embers (toggleable to *Octopath Traveler*-style 2D camera-facing pixel sprites).
6. **RGBA16F HDR Bloom & Drifting Foreground Mist (Pass 6):** Multi-pass separable Gaussian bloom around emissive torches, windows, and cyan runes, plus a drifting foreground mist veil floating in front of the lens.
7. **1904 Scheimpflug Tilt-Shift DoF (Pass 7):** 24-tap Golden-Angle Vogel spiral bokeh along a tilted focal plane inspired by Theodor Scheimpflug's 1904 aerial-camera patent, the 1973 Canon TS 35 mm tilt-shift lens, 2000s miniature-faking photography (Barbieri, Laforet), *SimCity* (2013), and *Octopath Traveler*'s HD-2D look (2018). Lit top windows, the upper-right cyan orb, and foreground braziers melt into circular HDR bokeh while the center duel stays razor-sharp.
8. **Full HD-2D Miniature Diorama (Pass 8):** ACES filmic tone mapping, warm/cool split grading, and subtle lens vignette at 60 FPS. Click anywhere to move the tilted focal strip and trigger a golden spell burst.

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
- [`fighters-mesh.js`](./fighters-mesh.js) — Animated 3D diorama character meshes.
- [`scene.js`](./scene.js) — Procedural 3D scene geometry and layout.
- [`textures.js`](./textures.js) — Procedural pixel-art sprites, normal maps, and tile atlases.
