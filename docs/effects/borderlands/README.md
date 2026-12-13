<div align="center">

# Borderlands Graphic-Novel Wasteland

**Four-step live WebGL2 breakdown of graphic-novel wasteland rendering on an original 3D desert outpost, crimson raider buggy, spinning 3-blade scrap wind turbine, steel lattice power pylons, overhead sagging cables, and canyon mesas.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/borderlands/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/borderlands/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7715941675767516449) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/borderlands/">
  <img src="../../thumbs/borderlands.jpg" alt="Borderlands Graphic-Novel Wasteland — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Click the sky to move the harsh desert sun · Scroll to zoom · `←` / `→` to switch steps · `S` for live split-screen.*

</div>

---

Every shader stage runs live on the same procedural 3D wasteland diorama so you can drag the split bar across the buggy, armored outpost, wind turbine, and foreground sandstone boulders:

1. **Flat Cel Shading vs Smooth 3D:** Breaks continuous Blinn-Phong gradients into crisp flat bands of light and shadow. Turn on Split (`S`) to compare smooth 3D lighting on the left with posterized cel planes on the right.
2. **Back-Face Inverted Hull Outline:** Renders the hero meshes a second time inflated along welded smooth normals with front faces culled (`gl.cullFace(gl.FRONT)`), so only the enlarged inside-out shell peeks around silhouettes. Toggle **Show Hull** to expose that back-face copy in bright red.
3. **Variable-Weight 3×3 Sobel Edge Filter:** Scans the MRT depth, world normal, and material ID buffers in screen space—picking up internal panel seams, roll-cage bars, pylon trusses, and rock facets while thinning gracefully into the sulfurous desert haze.
4. **Full Graphic-Novel Look (Sobel + Surface Ink):** Combines depth-attenuated Sobel ink with object-space triplanar hand-inked hatching, welded armor seams & rivets, and Voronoi sandstone rock fracture cracks so zero strokes swim during camera motion. As *Borderlands 3* art director Scott Kester noted ([Cook & Becker](https://www.cookandbecker.com/en/article/224/borderlands-3-art-director-scott-kester-on-communicating-an-attitude.html)), only the outer outline was procedural in the games while the surface inkwork and wear were hand-painted onto textures.

## Files

- [`scene.js`](./scene.js) — Procedural 3D wasteland outpost diorama with outward CCW winding and per-prop welded smooth extrusion normals (`aHullNorm`) for gap-free Inverted Hull rendering.
- [`shaders.js`](./shaders.js) — 5 GLSL ES 3.00 passes (`SKY_FS` with giant cratered moon, `SHADOW`, `SCENE` MRT + triplanar hatching/Voronoi rock cracks, `HULL`, and variable-weight `FINAL_FS` Sobel + dust motes).
- [`index.js`](./index.js) — 2048×2048 shadow map, MRT G-buffer, back-face Inverted Hull controller, and interactive desert sun aiming.
