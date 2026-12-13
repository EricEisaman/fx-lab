# Texture Studio (FX Lab #42)

Seamless tileable procedural PBR material generator in WebGL2 — inspired by **Substance 3D Designer**, **Werkkzeug**, and **Filter Forge**.

**Live demo:** <https://ericeisaman.github.io/fx-lab/texgraph/>

## What's inside
- **100% seamlessly tileable generators**: periodic FBM Noise, periodic Voronoi (`Cells` / `Cracks` / `Cell ID`), staggered Brick/Stone Tiles, Hex Armor Grid, Stripes/Wood Rings/Checker, Micro Grit, Domain Warp UV, Levels, Threshold, Gradient Map, and multi-mode Blend.
- **Real-time PBR Normal Baker**: automatically bakes seamless tangent-space Sobel Normal Maps from your `Height` channel and renders a lit 3D PBR Sphere / Rounded Cube + 2D 2×2 tile checker (or side-by-side via Split `S`).
- **One-click PBR PNG export**: export seamless `Albedo`, `Normal`, `Height`, and `Roughness` maps straight from GPU framebuffers.
- **6 curated presets**: Weathered Cobblestone, Sci-Fi Hex Armor, Volcanic Basalt, Painted Rust Metal, Carved Wood Planks, and Alien Bio-Scales.
