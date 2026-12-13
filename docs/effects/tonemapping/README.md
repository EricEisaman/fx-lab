<div align="center">

# Evolution of Tone Mapping

**22 years of HDR tone mapping in real RGBA16F WebGL2: LDR clamping, Reinhard, Far Cry / HL2 bloom, Uncharted 2, ACES, GT Uchimura, AgX & Khronos PBR Neutral.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/tonemapping/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/tonemapping/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/tonemapping/">
  <img src="../../thumbs/tonemapping.jpg" alt="Evolution of Tone Mapping — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **<2002** | [**Raw LDR Clamp (Pre-2002)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=1) | Before floating-point HDR pipelines, every channel clipped flat at 1.0 (Hable): blazing skies blow out to dead white while intense neon primaries twist into ugly yellow, cyan & magenta ('Notorious 6'). Compare vs AgX in Split! |
| 2 | **2002** | [**Photographic Tone Reproduction (Reinhard, 2002)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=2) | Erik Reinhard (SIGGRAPH 2002) mapped unbounded luminance into [0, 1] via x / (1 + x). Highlights stop clipping, but uniform compression washes midtone contrast out into a flat, muddy gray image. |
| 3 | **2004–05** | [**Early HDR Bloom & Eye Adaptation (Far Cry 1.3 · HL2: Lost Coast)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=3) | Far Cry patch 1.3 (2004) and Half-Life 2: Lost Coast (2005) brought real-time HDR rendering to PCs with heavy bloom halos and tunnel-exit eye adaptation—press Tunnel Flash to watch exposure adapt live! |
| 4 | **2010** | [**Filmic S-Curve (Hable / Uncharted 2 · Hejl, GDC 2010)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=4) | John Hable (Uncharted 2) and Hejl & Burgess-Dawson (GDC 2010) shaped filmic S-curves with a crisp dark toe and soft highlight shoulder—giving games deep cinema contrast instead of muddy Reinhard gray. Toggle Hejl vs Hable! |
| 5 | **2014–17** | [**ACES Filmic (Narkowicz 2016 · Unreal Engine 4.15 2017)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=5) | Krzysztof Narkowicz published his fast ACES fit in Jan 2016 and Unreal Engine 4.15 made ACES default in 2017. High cinema contrast—but watch the pure Blue neon twist purple and pure Red twist ugly orange-yellow! |
| 6 | **2016–17** | [**HDR Display Curves (Lottes AMD 2016 · GT Uchimura 2017)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=6) | Timothy Lottes (AMD, GDC 2016) and Hajime Uchimura (Gran Turismo Sport, 2017) built artist-tunable curves with a true linear midtone section and clean highlight shoulder for modern HDR displays. Toggle Lottes vs GT! |
| 7 | **2023** | [**AgX Highlight Desaturation (Troy Sobotka · Blender 4.0, 2023)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=7) | Following Blender Filmic (2.79, 2017), AgX (Blender 4.0, Nov 2023; exact analytical inset/outset matrix + 6th-order sigmoid here) gently rotates & desaturates extreme neons toward clean incandescent white—killing ACES hue skew! |
| 8 | **2024** | [**Khronos PBR Neutral (2024) & Tony McMapface (Bevy, 2023)**](https://ericeisaman.github.io/fx-lab/tonemapping/?step=8) | Released May 2024 (glTF / three.js r162), Khronos PBR Neutral preserves exact 1:1 base material albedo—inspect the 5 matte PBR color spheres in front! Toggle vs Tomasz Stachowiak's Tony McMapface (Bevy 0.11 default, July 2023). |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
