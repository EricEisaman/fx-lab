<div align="center">

# SFX Lab — 8-Bit Chip vs 3-Layer Acoustic Foley

**Interactive Web Audio + WebGL2 sound-design sandbox comparing classic 8-bit synthesis against 3-layer acoustic Foley (Attack / Body / Tail), live 3D room acoustics across 6 real-time FX Lab worlds, and a magnetic waveform dissector with 1,728 hybrid recipes.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/sfxgen/) · [8-Bit vs 3-Layer Split Compare ↗](https://ericeisaman.github.io/fx-lab/sfxgen/?step=S3&ir=synth_city&mode=layers&split=1&pos=0.5) · [Alpine Echo Demo ↗](https://ericeisaman.github.io/fx-lab/sfxgen/?step=S9&ir=synth_canyon&mode=layers) · [All 38 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/sfxgen/">
  <img src="../../og-sfxgen.png" alt="SFX Lab — 8-Bit Bayer CRT vs Real-Time 3D Neon Alley with 3D Acoustic Wavefront" width="760">
</a>

*Tap for combo pitch ramp · Hold to charge · Swipe to slash · Drag in 2D space for stereo pan & depth · `S` for live A|B split-screen · `Space` to fire.*

</div>

---

Interactive sound-design lab demonstrating why modern game sound effects feel physical instead of robotic: compare a single-voice **8-Bit Chip Synth** side by side with a **3-Layer Acoustic Stack** processed through a real-time Web Audio FX rack and convolved inside **6 live 3D acoustic spaces**.

## Two Sound Engines (`A|B Split`)

1. **8-Bit Chip (`?mode=retro`)** — Pure Web Audio procedural synthesis (`synth.js`): classic waveform oscillator (`square`, `sawtooth`, `triangle`, `sine`, or LFSR-style noise), pitch slide, 4×-oversampled lo-fi grit waveshaper, slapback echo, and tremor. Instant and nostalgic, but flat and repetitive.
2. **3-Layer Foley (`?mode=layers`)** — Overlapping **Attack (transient)**, **Body**, and **Tail** layers triggered with subtle per-play pitch wander (`±cents`) and volume wander (`±dB`) so consecutive hits never sound identical, routed through a fixed Web Audio mastering chain (`audio-utils.js`):
   - **DC-blocking highpass** (`32 Hz`) + peak safety gain
   - **3-band EQ** — Low shelf (`160 Hz`), Mid peaking (`1200 Hz`), High shelf (`4800 Hz`)
   - **Soft-clip saturation** — `WaveShaperNode` with `4×` oversampled smooth `tanh` warmth
   - **Glue compressor** — `DynamicsCompressorNode` (`threshold: -16 dB`, `knee: 18 dB`)
   - **Stereo convolution reverb** — `5200 Hz` pre-lowpass into a `ConvolverNode` loaded with one of 6 procedural stereo impulse responses
   - **Safety limiter** — `DynamicsCompressorNode` (`threshold: -2.0 dB`, `knee: 6.0 dB`) into the shared FX Lab lesson bus

## 12 Sound Categories & Magnetic Sound Dissector

Switch between 12 game-audio archetypes on the bottom bar (`Pickup`, `Jump`, `Laser`, `Explosion`, `Hit`, `Power-up`, `UI Blip`, `Whoosh`, `Thunder`, `Footstep`, `Portal`, `Chest`) — switching sounds keeps your chosen acoustic space locked.

- **Magnetic Timeline (`0–340 ms`):** Drag the **Attack**, **Body**, and **Tail** waveform capsules along the timeline to hear how micro-timing shapes impact, or click **Explode View / Glue Hit** to separate the 3 ingredients in time (`0 / +115 / +245 ms`) and snap them back into a single punchy hit (`0 / +14 / +48 ms`).
- **Solo / Mute & Live Playhead:** Click a capsule to solo-audition that layer, toggle its colored dot to mute it, or drop any local audio file onto a lane to audition your own recording locally in the browser (never uploaded).
- **1,728-Combo Crossbreeder (`12 × 12 × 12`):** Swap the source of Attack, Body, and Tail independently (`‹ ›`) or hit **Crossbreed** to invent hybrid recipes (e.g., *Laser Arc + Explosion Core + Portal Ether*).

## 6 Live 3D Acoustic Worlds & Scene-Space Wave Propagation

Rather than static backdrops or flat 2D screen circles, `renderer3d.js` lazily hosts **6 real-time WebGL2 engines from across FX Lab** (pre-warmed smoothly in the background for instant silent switching) and traces acoustic wavefronts and **3D image-source echoes** directly against each scene's real 3D geometry:

| Space | Acoustic IR (`docs/audio-pack/ir/`) | Hosted Real-Time 3D World | Visual 3D Wavefront & Echo Model |
| --- | --- | --- | --- |
| **Studio** | `synth_small_room.wav` (`0.42 s`, `RT60 ≈ 0.36 s`) | [Global Illumination](../gi/) (`gi/webgl2.js`) | Fast spherical wave + tight left/right wall reflections inside the Cornell studio |
| **Hall** | `synth_hall.wav` (`1.85 s`, `RT60 ≈ 1.25 s`) | [Fog & Volumetrics](../fog/) (`fog/index.js`) | Wave sweeps down the gothic nave, pillars & altar, reflecting back from the rose-window wall |
| **Cave** | `synth_cave.wav` (`2.75 s`, `RT60 ≈ 1.85 s`) | [Reflections](../reflections/) (`reflections/index.js`) | Multi-bounce reflections across the wet floor, archway & flanking walls (open sky stays clean) |
| **Glade** | `synth_open_field.wav` (`0.52 s`) | [Grass](../grass/) (`grass/index.js`) | Open-air acoustics: single clean 3D ring over `hillHeight(x, z)` and the runestone, zero fake wall echoes |
| **Canyon** | `synth_canyon.wav` (`2.45 s`) | [Volumetric Clouds](../clouds/) (`clouds/index.js`) | Wave climbs the 3D `mountainHeight(x, z)` alpine ridges; delayed echoes bounce back off left/right slopes & pass |
| **City** | `synth_city.wav` (`1.65 s`) | [Neon Lights](../neon/) (`neon/index.js`) | Urban slapback along the wet asphalt, stepping over curbs and reflecting off the `VICE` alley walls |

In **8-Bit Chip** mode and the left half of **A|B Split**, the live 3D scene runs through a real-time **8-bit Bayer-dithered CRT** post-pass (`224 px` horizontal quantization, gold/indigo palette, scanlines, and stepped square pulse).

## Stage Gestures, Loudness & URL Sharing

- **Direct Stage Gestures:** Tap rapidly for a musical combo pitch ramp; press and hold to charge a rising tension hum and release an overcharged blast; swipe across the stage to scale brightness by gesture velocity; drag L/R and Up/Down to sculpt live stereo pan and distance attenuation (double-click to recenter).
- **Loudness Targets:** Individual one-shot layers peak between **`-5.6` and `-2.6 dBFS`** (all `<= -1.0 dBFS`) and all 6 stereo IRs are normalized to **`-2.0 dBFS`** so summing 3 layers into the FX rack stays headroom-safe without harsh clipping. Longer decays aim around **`-16 LUFS`** integrated where measurable (`[H]` studio convention for interactive web playback; short transients stay peak-normalized so impact is not squashed).
- **Shareable Settings URL (No Audio Export):** Every parameter syncs to the query string (e.g. `?step=S3&mode=layers&split=1&ir=synth_city&rv=0.42&at=thunder&bd=explosion&tl=portal`). This lab is an interactive sound-design toy, not an asset generator — **no WAV download or isolated audio export is provided**.
- **Short Tour (`?short=1`):** Runs a 15-second vertical cheap-vs-good showcase tour after the initial tap.

## Files

- [`index.js`](./index.js) — Interactive stage gesture controller, Magnetic Sound Dissector UI, live waveform oscilloscope, URL state sync, and `?short=1` tour
- [`renderer3d.js`](./renderer3d.js) — Lazy host & staggered background pre-warmer for the 6 FX Lab WebGL2 worlds, exact 3D scene ray-intersection for acoustic wavefronts & image-source echoes, and 8-bit Bayer CRT split shader
- [`layers.js`](./layers.js) — 3-slot (`transient` / `body` / `tail`) Web Audio sample scheduler, per-play pitch/volume wander, spatial pan/distance filtering, local file drag-and-drop loader, and charge hum synthesizer
- [`synth.js`](./synth.js) — Pure Web Audio 8-bit retro sound synthesizer (oscillator, pitch slide, LFSR noise, bitcrush grit, slapback echo, tremor)
- [`params.js`](./params.js) — 12 category presets, 6 acoustic space definitions, 1,728-combo crossbreeder, slider metadata (EN/PL), and URL serializer
- [`stage.js`](./stage.js) — 2D canvas oscilloscope ribbon, charge aura, gesture slash trail, and combo badge helpers
- [`../../src/audio-utils.js`](../../src/audio-utils.js) — Shared zero-dependency Web Audio FX rack (3-band EQ, 4× tanh saturator, compressor, stereo convolver reverb, safety limiter)

## Licensing Note

- All source code in `docs/effects/sfxgen/` and the 6 procedurally synthesized stereo impulse responses in `docs/audio-pack/ir/` are **MIT licensed** (see root [`LICENSE`](../../../LICENSE) and [`docs/audio-pack/LICENSE-SAMPLES.md`](../../audio-pack/LICENSE-SAMPLES.md)).
- The built-in audio assets in `docs/audio-pack-eleven/` are **All rights reserved** and are **not** covered by the repository's MIT license — see [`docs/audio-pack-eleven/LICENSE`](../../audio-pack-eleven/LICENSE).
