<div align="center">

# Evolution of Dithering & 1-Bit Stippling

**53 years of faking smooth light with tiny bit depths on a spinning ringed gas giant: 1-bit threshold, 1973 Bayer matrix, live CPU Floyd–Steinberg & 1984 Mac Atkinson error diffusion, Mega Drive screen-door stipple + CRT blend, PS1 15-bit RGB555 hardware dither, Ulichney blue noise, Obra Dinn sphere-lock & 2026 surface-anchored 3D stippling.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/dithering/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/dithering/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7712619170826865953) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/dithering/">
  <img src="../../thumbs/dithering.jpg" alt="Evolution of Dithering & 1-Bit Stippling — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

Interactive WebGL2 tour of 53 years of dithering — from 1-bit bi-level display hacks to modern surface-anchored 3D blue-noise stippling — rendered on a live analytical raytraced **ringed gas giant**, swirling Great Storm vortex, backlit eclipsing moon, and diagonal Milky Way dust band.

## The 8 Eras

1. **1-Bit Hard Threshold (Pre-1973):** Pure `step(0.46, luma)` quantization on 1-bit displays (Xerox Alto / PLATO era). Every cloud band, smooth terminator gradient, and ring collapses into stark solid shapes.
2. **Ordered Bayer Matrix (Bryce Bayer, 1973):** Recursive `8×8` (toggleable `4×4`) threshold matrix (*IEEE ICC 1973*) disperses dots across every gray level so halftones reappear from two colors — revealing Bayer's unmistakable crosshatch plaid in the 4× loupe.
3. **Floyd–Steinberg Error Diffusion (1976):** Live real-time CPU error diffusion (`7/16`, `3/16`, `5/16`, `1/16`, toggleable serpentine scan) eliminates the regular grid, yet visibly boils and crawls whenever the planet or camera moves. Press **Space** to freeze and see it snap razor-sharp!
4. **Macintosh Atkinson Dithering (Bill Atkinson, Apple 1984):** Live CPU 6-neighbor `1/8` kernel (`6/8` diffused, 25% discarded) created for the 1-bit `512×342` Macintosh CRT. Dropping 25% of error clips faint space noise to pure ink-black and boosts crisp comic-book contrast.
5. **Screen-Door Stipple Alpha & Limited Color (Mega Drive / VGA, 1988–94):** 9-bit `RGB333` palette dithering plus zero-alpha screen-door checkerboard transparency for the planetary rings (just like *Sonic* Mega Drive waterfalls). Toggle **CRT Composite** (or drag Split) to watch analog horizontal phosphor bleed melt the checkerboard into translucent silk.
6. **15-Bit RGB555 Hardware Dithering (PlayStation 1, 1994):** Quantizing smooth lighting to 5 bits per channel triggers concentric contour banding across the planet's terminator; the PS1 GPU's exact `4×4` signed pre-truncation hardware dither matrix erases the bands.
7. **Blue Noise & Obra Dinn Sphere-Lock (Ulichney 1993 · Lucas Pope 2018):** Deterministic `64×64` Void-and-Cluster blue noise (`O(1)` GPU lookup, zero plaid, zero boiling) projected onto world ray directions so orbiting the camera keeps 1-bit dots nailed to 3D space instead of swimming across monitor glass.
8. **3D Surface-Anchored Stippling (2024–26):** Pure `64×64` Void-and-Cluster blue noise anchored directly to the spinning planet's co-rotating equal-area cube coordinates, ring plane, and moon at exact analytical `1:1` virtual-pixel pitch so dot grain stays razor-clean and locked at any zoom level.

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
- [`bluenoise.js`](./bluenoise.js) — Deterministic 64×64 Void-and-Cluster blue-noise threshold texture.
