<div align="center">

# Evolution of Neon Lights

**From 2002 point lights & glow sprites to HDR bloom, LTC rectangular area lights, textured area lights, and shadowed volumetric fog in a wet Vice City alley. GTA VI pipeline is a public estimate (Ben Houston, Digital Foundry); Rockstar hasn't published it.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/neon/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/neon/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7713502669821840679) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/neon/">
  <img src="../../thumbs/neon.jpg" alt="Evolution of Neon Lights — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

Interactive 5-step WebGL2 breakdown of how neon signs light a rain-slicked night alley — from 2002 point lights with billboard glow sprites to textured LTC area lights and shadowed volumetric fog.

> **Note:** The GTA VI pipeline steps are a public estimate (Ben Houston, Digital Foundry); Rockstar hasn't published its rendering pipeline.

## Steps

1. **Point Light + Glow Sprite (`~2002`)** — A single point light creates a circular reflection blob in the wet puddle, while a camera-facing additive glow sprite bleeds straight through foreground occluders.
2. **HDR Bloom (`~2005–2008`)** — Unbounded RGBA16F radiance passes through a bright-pass prefilter and separable Gaussian blur. The glow is now physically driven by luminance, but the puddle reflection is still a round point blob.
3. **Area Light — LTC (`~2016`)** — Linearly Transformed Cosines (Heitz et al., 2016) evaluate the whole rectangular sign as a light source, stretching the wet asphalt reflection into a soft bar shaped like the sign.
4. **Textured Area Light (`GTA VI*`)** — A live mipmapped texture of the `VICE` neon sign modulates the LTC area light per letter. Each letter paints the stucco wall and rain puddle in its own color, and when the flickering `E` drops out, its reflection vanishes too.
5. **Shadowed Volumetrics (`GTA VI*`)** — Froxel-sliced volumetric fog raymarches the textured neon light with shadow rays against the overhead gutter, cables, and louver bars, slicing the Vice City alley into colored light shafts.

## Files

- [`index.js`](./index.js) — WebGL2 RGBA16F + bloom controller, dynamic mipmapped neon sign texture, and per-step sliders
- [`shaders.js`](./shaders.js) — Alley SDF, Heitz 2016 LTC polygon integration, mip-filtered textured area light, and froxel-sliced shadowed volumetric fog
