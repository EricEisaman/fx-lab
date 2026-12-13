<div align="center">

# 28 Game Art Styles Switcher

**One live 3D twilight forest clearing rendered in real-time WebGL2 across 28 iconic game art styles — switch instantly, drag an A|B split divider, swap cameras, or layer CRT, Ink & 12 fps stop-motion.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/styles/) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7715412272302017831) · [All 36 FX Lab effects](../../../README.md) · [Sigma Scholars Studio](https://ericeisaman.github.io/fx-lab)

<br>

<a href="https://ericeisaman.github.io/fx-lab/styles/?split=1">
  <img src="../../../media/styles-preview.gif" alt="Live A|B split-screen comparison across Stylized PBR, Voxel 3D, 1-Bit Obra Dinn, Watercolor, Game Boy DMG-01, Stained Glass, Wireframe, and Synthwave" width="760">
</a>

*Same clearing, same knight walking across the stone bridge, same campfire — 28 completely different rendering pipelines running live in your browser.*

</div>

---

## Try these live A|B split comparisons

Every comparison below opens directly in split-screen mode — drag the amber handle or press `S` to toggle:

- [**Voxel 3D vs Game Boy DMG-01 (Isometric)**](https://ericeisaman.github.io/fx-lab/styles/?step=14&left=voxel&split=1&cam=iso) — face-culled 3D cubes next to a 144p 4-shade LCD screen
- [**1-Bit Obra Dinn vs Watercolor Wash**](https://ericeisaman.github.io/fx-lab/styles/?step=20&left=1-bit-dithered&split=1) — recursive 8×8 Bayer 2-color stippling next to Kuwahara wet paper pigment
- [**PS1 / PSX (1994) vs Stylized PBR**](https://ericeisaman.github.io/fx-lab/styles/?step=1&left=ps1-psx&split=1) — GTE vertex jitter & affine UV warping next to Cook–Torrance GGX lighting
- [**Silhouette Noir vs Stained Glass**](https://ericeisaman.github.io/fx-lab/styles/?step=23&left=silhouette&split=1) — depth-stratified *Limbo* mist next to glowing Voronoi lead-came glass
- [**Wireframe (1980) vs Synthwave Neon**](https://ericeisaman.github.io/fx-lab/styles/?step=28&left=wireframe&split=1) — green phosphor vector triangles next to an Outrun laser grid

---

## All 28 styles at a glance

Click any style name to jump straight into it in the browser. Inside the sandbox, all 28 sit on an interactive **Cartoon – Realistic – Abstract triangle** (inspired by [@XorDev](https://x.com/XorDev)'s game art style triangle).

### Modern 3D & Toon
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 1 | [**Stylized PBR**](https://ericeisaman.github.io/fx-lab/styles/?step=1) | Cook–Torrance GGX specular + warm twilight rim | *Zelda: BotW*, *Overwatch* |
| 2 | [**Atmospheric 3D**](https://ericeisaman.github.io/fx-lab/styles/?step=2) | Layered exponential height fog & sunset aerial perspective | *Firewatch*, *Journey* |
| 3 | [**Cel-Shaded**](https://ericeisaman.github.io/fx-lab/styles/?step=3) | Hard 3-band toon light ramp + crisp Sobel ink | *Wind Waker*, *Jet Set Radio* |
| 4 | [**Anime 3D**](https://ericeisaman.github.io/fx-lab/styles/?step=4) | Chromatic violet shadows, crisp rim light & pastel grade | *Genshin Impact*, *Guilty Gear* |

### Retro 3D Consoles
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 5 | [**PS1 / PSX (1994)**](https://ericeisaman.github.io/fx-lab/styles/?step=5) | 180p buffer, GTE vertex snap, affine UV warp & RGB555 Bayer | *Silent Hill*, *Metal Gear Solid* |
| 6 | [**Nintendo 64 (1996)**](https://ericeisaman.github.io/fx-lab/styles/?step=6) | 240p bilinear blur, Gouraud shading & heavy distance fog | *Ocarina of Time*, *Super Mario 64* |
| 7 | [**PS2 Era (2000–2005)**](https://ericeisaman.github.io/fx-lab/styles/?step=7) | 448i scanlines, warm sepia grade & dreamy golden overbloom | *Shadow of the Colossus*, *Ico* |

### Geometry & Low-Poly
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 8 | [**Low-Poly Faceted**](https://ericeisaman.github.io/fx-lab/styles/?step=8) | Screen-space `dFdx × dFdy` flat triangle normals | *Monument Valley*, *Tunic* |
| 9 | [**Voxel 3D**](https://ericeisaman.github.io/fx-lab/styles/?step=9) | Swaps the entire clearing to a real face-culled 3D cube mesh | *Minecraft*, *Cube World*, *Teardown* |
| 10 | [**Painterly 3D**](https://ericeisaman.github.io/fx-lab/styles/?step=10) | 4-sector Kuwahara oil brushstrokes smoothing forms into canvas | *Dishonored*, *Arcane* |

### Retro Pixel, Handheld & Diorama
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 11 | [**HD Pixel Art**](https://ericeisaman.github.io/fx-lab/styles/?step=11) | 236p nearest pixels + modern linear HDR bloom | *Dead Cells*, *Hyper Light Drifter* |
| 12 | [**16-Bit Era**](https://ericeisaman.github.io/fx-lab/styles/?step=12) | 180p pixels, true 15-bit RGB555 (32 levels/ch) & 4×4 Bayer | *Chrono Trigger*, *A Link to the Past* |
| 13 | [**8-Bit NES (1985)**](https://ericeisaman.github.io/fx-lab/styles/?step=13) | 144p pixels quantized to an authentic 24-color 2C02 PPU palette | *Zelda II*, *Castlevania* |
| 14 | [**Game Boy DMG-01**](https://ericeisaman.github.io/fx-lab/styles/?step=14) | 144p, 4 olive greens, 4×4 Bayer dithering & physical LCD grid | *Link's Awakening*, *Pokémon Red* |
| 15 | [**1-Bit Dithered**](https://ericeisaman.github.io/fx-lab/styles/?step=15) | Recursive 8×8 Bayer ordered dithering + 1 px ink in 2 colors | *Return of the Obra Dinn*, *World of Horror* |
| 16 | [**HD-2D Diorama**](https://ericeisaman.github.io/fx-lab/styles/?step=16) | 270p crisp pixel art combined with tilt-shift depth of field | *Octopath Traveler*, *Live A Live* |
| 17 | [**Pixel 3D**](https://ericeisaman.github.io/fx-lab/styles/?step=17) | 216p nearest-neighbor 3D with crisp 1 px depth outlines | *A Short Hike*, *Signalis* |
| 18 | [**Tilt-Shift Diorama**](https://ericeisaman.github.io/fx-lab/styles/?step=18) | Scheimpflug miniature focus plane & bokeh blur | *Link's Awakening (Switch)*, *Tiny Glade* |

### Illustrated & Hand-Crafted
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 19 | [**Comic Book**](https://ericeisaman.github.io/fx-lab/styles/?step=19) | Rotated Ben-Day halftone dots, posterized fills & heavy ink | *Spider-Verse*, *Borderlands*, *XIII* |
| 20 | [**Watercolor Wash**](https://ericeisaman.github.io/fx-lab/styles/?step=20) | Kuwahara pigment pooling, darkened wet edges & paper grain | *Gris*, *Okami*, *Dordogne* |
| 21 | [**Ink & Cross-Hatching**](https://ericeisaman.github.io/fx-lab/styles/?step=21) | 4 brightness-driven pen hatch layers over warm parchment | *Valkyria Chronicles*, *MadWorld* |
| 22 | [**Woodcut Engraving**](https://ericeisaman.github.io/fx-lab/styles/?step=22) | Surface-normal-aligned linocut grooves carved in black & cream | *Pentiment*, *Mundaun* |
| 23 | [**Stained Glass**](https://ericeisaman.github.io/fx-lab/styles/?step=23) | Voronoi crystal mosaic cells framed by dark lead cames | Cathedral glass, *Glass Masquerade* |
| 24 | [**Silhouette Noir**](https://ericeisaman.github.io/fx-lab/styles/?step=24) | Depth-stratified atmospheric fog turning shapes into crisp silhouettes | *Limbo*, *Inside* |
| 25 | [**Claymation (12 fps)**](https://ericeisaman.github.io/fx-lab/styles/?step=25) | Procedural thumbprint bump, wrapped subsurface clay & 12 fps stop-motion | *The Neverhood*, *Harold Halibut* |

### Experimental & Vector
| # | Style | Key visual trick | Inspired by |
|---:|---|---|---|
| 26 | [**ASCII Terminal**](https://ericeisaman.github.io/fx-lab/styles/?step=26) | Crisp `8×12` nearest-neighbor pixel bitmap glyph atlas on phosphor | *Dwarf Fortress*, *Stone Story RPG* |
| 27 | [**Wireframe (1980)**](https://ericeisaman.github.io/fx-lab/styles/?step=27) | Barycentric anti-aliased phosphor edges over void black | *Battlezone*, *Elite*, *Rez* |
| 28 | [**Synthwave Neon**](https://ericeisaman.github.io/fx-lab/styles/?step=28) | 3D world-space neon laser grid, magenta/cyan rims & sunset sky | *Far Cry 3: Blood Dragon*, *Tron* |

---

## Controls & URL sharing

- **Triangle switcher:** click any dot on the Art-Style Triangle (or use `←` / `→` keys) to switch styles live.
- **A|B Split-Screen (`S`):** pin any second style to the left side (`Pick A`), swap sides (`A↔B`), and drag the amber divider.
- **4 Camera Projections:** `3rd Person` (`orbit`), orthographic `Isometric` (`iso`), `First-Person` (`fps`), and `Side View` (`side`).
- **5 Independent Post-Process Layers:** toggle `CRT`, `Grain`, universal `Ink` outlines, `Bloom`, and `12 fps` stop-motion on top of any style.
- **Share exact views:** `Copy link` encodes `step`, `left`, `split`, `pos`, `cam`, `post`, and `lang` into the URL.

---

## Files in this folder

- [`scene.js`](./scene.js) — Procedural 3D twilight clearing (watchtower, stone arch bridge, stream, campfire, pines/oaks, and figure-8 patrolling knight) plus a face-culled 3D cubic voxel mesh built from the exact same shared layout.
- [`shaders.js`](./shaders.js) — Multi-pass GLSL ES 3.00 pipeline: style-aware sky pass, 2-attachment linear HDR MRT G-buffer (Cook–Torrance GGX, PS1 GTE snap + affine UV, flat Low-Poly, Clay SSS, Wireframe, Synthwave), 18 post-processors, quarter-res linear HDR bloom, and A|B split composite.
- [`presets.js`](./presets.js) — Metadata, fixed retro resolutions (`144p`/`180p`/`240p`/`448i`), triangle coordinates, and camera presets for all 28 styles.
- [`index.js`](./index.js) — WebGL2 engine controller with dual smooth/voxel dynamic VBO caches (zero GPU uploads when paused in split-screen), URL deep-linking, and keyboard-accessible triangle dock.
