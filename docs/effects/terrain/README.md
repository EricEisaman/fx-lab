<div align="center">

# Evolution of Terrain & Level of Detail

**32 years of open-world terrain LOD live in WebGL2: 1992 Comanche Voxel Space, 1996–97 ROAM bintree, 2000 GeoMipMapping cracks, 2002 Chunked Skirts, 2004 Clipmaps, 2009–10 CDLOD & H.A.W.X 2 tessellation, 2012 BF3 virtual textures, and 2021–24 Nanite clusters.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/terrain/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/terrain/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/terrain/">
  <img src="../../thumbs/terrain.jpg" alt="Evolution of Terrain & Level of Detail — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1992** | [**Voxel Space Heightmap Columns (Comanche, 1992)**](https://ericeisaman.github.io/fx-lab/terrain/?step=1) | NovaLogic's Comanche (1992) rendered sweeping mountain valleys on a 486 CPU with zero triangles—drawing vertical heightmap column strips front-to-back. |
| 2 | **1996–97** | [**Continuous LOD & ROAM (Lindstrom '96 · Duchaineau '97)**](https://ericeisaman.github.io/fx-lab/terrain/?step=2) | Lindstrom (SIGGRAPH 1996) and ROAM (Duchaineau 1997) recursively split a binary triangle tree on the CPU—packing tiny triangles along jagged peaks while keeping flat valleys coarse. Watch the mesh breathe live! |
| 3 | **2000** | [**GeoMipMapping: Pop-In & T-Junction Cracks (de Boer, 2000)**](https://ericeisaman.github.io/fx-lab/terrain/?step=3) | Willem de Boer (2000) grouped terrain into GPU-friendly quadtree tiles—much faster than ROAM, yet without stitching, mismatched neighbors rip open bright sky-colored T-junction cracks and pop abruptly! |
| 4 | **2002** | [**Chunked LOD with Skirts (Thatcher Ulrich, SIGGRAPH 2002)**](https://ericeisaman.github.io/fx-lab/terrain/?step=4) | Thatcher Ulrich (2002) sealed T-junction cracks without complex edge re-indexing by dropping vertical geometry skirts around every chunk border. Toggle Highlight Skirts to see the magenta curtains sealing the holes! |
| 5 | **2004–05** | [**Geometry Clipmaps (Losasso & Hoppe, SIGGRAPH '04 / GPU Gems 2)**](https://ericeisaman.github.io/fx-lab/terrain/?step=5) | Inspired by texture mipmaps, Losasso & Hoppe nested regular concentric grid rings centered on the viewer and morphed their borders on the GPU—color-coded rings glide smoothly across massive landscapes! |
| 6 | **2009–10** | [**CDLOD Geomorphing (Strugar '09) & DX11 Tessellation (H.A.W.X 2, '10)**](https://ericeisaman.github.io/fx-lab/terrain/?step=6) | Filip Strugar's CDLOD (2009) continuously morphs odd vertices to parent edges (zero pop-in, zero cracks!), while H.A.W.X 2 (2010) pioneered DX11 terrain tessellation + rock displacement (emulated via adaptive patches in WebGL2). |
| 7 | **2011–12** | [**Virtual Terrain Texturing (Battlefield 3 · Frostbite 2, GDC 2012)**](https://ericeisaman.github.io/fx-lab/terrain/?step=7) | Battlefield 3 (Oct 2011 · GDC 2012) paired seamless terrain LOD with streamed virtual terrain textures—blending alpine rock strata, scree, moss, snow drifts & micro-normals across kilometers without shader cost explosion! |
| 8 | **2021–24** | [**Virtualized Cluster LOD (UE5 '21 → Nanite Landscape UE 5.3+, emulated)**](https://ericeisaman.github.io/fx-lab/terrain/?step=8) | UE5 Nanite (Early Access 2021, experimental Landscape in UE 5.3+) swaps individual triangle meshlet clusters per pixel-error (emulated here in WebGL2). Hit Freeze Frustum & drag sideways to see the dense LOD cone! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
- [`alpine-height.png`](./alpine-height.png) — 16-bit alpine elevation heightmap texture.
- [`lod.js`](./lod.js) — Heightfield terrain quadtree, GeoMipMapping, CDLOD, and meshlet LOD builder.
