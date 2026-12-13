# Post-FX Compositor (FX Lab #41)

Multi-pass WebGL2 framebuffer compositing node graph — inspired by **Blender Compositor**, **Nuke**, and **DaVinci Resolve Fusion**.

**Live demo:** <https://ericeisaman.github.io/fx-lab/compositor/>

## What's inside
- **3 animated 3D source scenes**: Neon Cyber Alley, Desert Outpost, and Orbital Reactor.
- **17 real GPU FBO filter nodes**: Bright Pass, Gaussian/Radial Blur, Bloom, Sobel Outline, Cel Quantize, Pixelate, Bayer 4×4 Dither, Halftone Dots, Kuwahara Oil Paint, Chromatic Aberration, CRT & Scanlines, VHS Glitch, Vignette & Grain, Color Grade, Duotone, and dual-input Blend/Mix (`Mix`, `Add`, `Screen`, `Multiply`, `Overlay`, `Difference`).
- **True branching & merging**: split a live 3D render into parallel FBO branches and recombine them via `Blend`, with live thumbnails straight from each node's FBO.
- **6 curated presets**: Cyberpunk Overdrive, Comic-Book Ink, 1994 CRT Arcade, VHS Glitch Tape, Oil Painting, and Noir Manga.
