<div align="center">

# Citadel Choir — 10,000-Voice Occult Stadium & 3D Cathedral Lab

**Interactive Web Audio + WebGL2 sound-design & real-time 3D cinematography sandbox demonstrating how a single frail voice transforms into a 10,000-throat amphitheater wall inside a 70 m obsidian cathedral — complete with live Verlet cloth physics, analytical 2-bone IK, 6,000 GPU-instanced cultists, live microphone stadium repeat, and a 5-act Soul-Harvest & Ascension Finale.**

[**Launch Live Citadel Choir ↗**](https://ericeisaman.github.io/fx-lab/citadel/) · [Throne View ↗](https://ericeisaman.github.io/fx-lab/citadel/?cam=throne) · [Stadium Overlook ↗](https://ericeisaman.github.io/fx-lab/citadel/?cam=overlook) · [A|B Solo 1 Voice ↗](https://ericeisaman.github.io/fx-lab/citadel/?solo=1) · [All FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/citadel/">
  <img src="../../og-citadel.png" alt="Citadel Choir — Hooded Sorcerer at the Obsidian Throne Facing 6,000 Instanced Cultists in a 70m Storm Cathedral" width="760">
</a>

*Click stage or `Space` to advance through all 5 rituals · `WASD` / Arrows / Drag to orbit · `Q`/`E` / Scroll to zoom · `1–4` cameras · `L` lightning · `F` Soul-Harvest Finale · `R` reset.*

</div>

---

Interactive audio-visual lab exploring the acoustics, spatial staging, and real-time GPU rendering behind colossal cinematic crowd rituals: compare **1 raw voice (`A|B Solo`)** against a **10,000-cultist stadium wall** answering from across a misty 70 m subterranean cathedral, or speak into your own microphone (**Speak as Sorcerer**) and hear the entire stadium repeat your words back in unison.

## Call → Response Liturgical Rituals & 5-Act Finale

Clicking the stage or pressing `Space` advances sequentially through five distinct Latin decrees — each with its own **Director camera choreography**, **sorcerer blocking & hand gesture**, and **Call → Response** stadium answer (non-interrupting queue so rapid clicks line up seamlessly without cutting off ongoing speech or roars):

| # | Decree (Sorcerer Call) | Stadium Response | Acoustic & Visual Signature |
| :-: | :--- | :--- | :--- |
| 1 | **Umbra Aeterna** | *In Nocte Regnamus* | Regal low-dolly call; syllable-gated 10,000-voice stadium chant rolling outward across 3 tiers |
| 2 | **Sanguis Noctis** | *Primal Stadium War Roar* | Warrior stance & outward arm fling; untamed rugby-Haka war roar with multi-tier crescendo |
| 3 | **Ex Tenebris Ignis** | *Ardeat Abyssus* | Worm's-eye camera tilt upward; sorcerer raises right hand to summon a distant cathedral storm strike |
| 4 | **Veni Dominus** | *Ave Dominus* | Imperial left-to-right crane sweep & surveying hand salute; dead-center over-the-shoulder legion answer |
| 5 | **Mors Invicta** | *Gloria Mortis* | Intimate push-in & solemn bow; ascending spiral crane over the stadium |

Completing all five seals (or pressing **`F`** / clicking **`✦ Finale`**) triggers the **5-Act Soul-Harvest & Cosmic Ascension Finale**:

1. **Act I — The Descent:** The sorcerer marches down all four stepped obsidian altar risers to the cliff precipice chanting all five seals continuously while his trailing Verlet cloak cascades down each stone step and the crowd swells from hushed awe into rising shouts.
2. **Act II — The Soul Harvest:** Planted at the abyssal cliff edge, he pulls **48 glowing cyan-violet soul streams** and **210 rising spirit wisps** across the chasm straight out of the amphitheater. As the stadium hits peak ecstatic frenzy, a tier-by-tier harvest wave strips all **6,000 instanced cultists** into luminous light — their **empty dark robes collapse flat onto the stone tiers** as the crowd roar thins and vanishes.
3. **Act III — Cosmic Discharge:** Armed with all absorbed energy, he throws both arms skyward and blasts a braided triple-core Force-Lightning pillar 65 m straight through the parted cathedral dome into the starry cosmos, erupting into 6 ascending shockwave torus rings and a 12-river ceiling spiderweb.
4. **Act IV — Vaporization & Falling Robes:** At peak discharge the sorcerer vaporizes in a blinding flash and sudden vacuum implosion — all Verlet cloth pins release simultaneously so his **empty pointed hood, cloak, sleeves, and pleated skirt physically crumple and drop onto the cold obsidian ledge**.
5. **Act V — Empty Cathedral Silence:** Zero sorcerer, zero voices, zero cultist murmurs — only empty collapsed robes across the stone hall and cold hollow cathedral wind until you press **`R`** or click **`↺ Restore Ritual`**.

## 6-Layer Real-Time Stadium Crowd Synthesis (`crowd-audio.js`)

Toggle any of the 6 layers live inside the **🎛 Dissector** drawer (with dual live Sorcerer & Stadium oscilloscopes) or flip **`A|B`** to compare 1 dry voice against 10,000 throats:

1. **Sorcerer Call (`sorcPanner` HRTF)** — 3D spatialized voice with dynamic distance air-absorption lowpass (`6800 → 1450 Hz`), 68 ms stone slapback, and camera-distance wet/dry cathedral reverb balance.
2. **Syllable-Gated Stadium Wall + 40-Cluster Unison Choir** — Real stadium crowd recordings dynamically shaped by an extracted 64-bin syllable RMS envelope (`buildSyllableGateCurve`) with a `-6.2 dB @ 1.85 kHz` spectral vocal pocket so the 40 time-locked granular choir clusters (`-12 st` sub-octave, `-7 st` dark fifth, baritone/tenor core, `+3..+7 st` upper shout choir) cut cleanly through the 10,000-voice wall with intelligible Latin words.
3. **3-Tier Wave Propagation** — Near Pit → Mid Balconies → Far Cathedral Rim staggered across 6 real 3D HRTF stadium spatial sectors with progressive distance lowpass filtering (`3750 → 2350 → 1450 Hz`) and organic pre-chant breath swell.
4. **4-Band Vocal Roar & Whisper Bed** — Envelope-followed chest/vowel/sibilance formant noise glue + post-chant arena roar tail.
5. **Seismic Stone Rumble** — Envelope-driven `51.9 Hz` (`G#1`) + `77.8 Hz` (`D#2`) open-fifth balcony vibration.
6. **6.4 s Obsidian Cavern Convolution IR + 4-Tap Cross-Stadium Slapback** — Procedurally synthesized stereo cathedral impulse response (`synthObsidianStadiumIr`) fed by 4 alternating L/R stone-wall slapback taps (`155 / 235 / 365 / 520 ms`), running through a dynamic master compressor & brickwall limiter.
- **Live Microphone Repeat (`🎙 Speak as Sorcerer`):** Captures up to 6 seconds locally in the browser, builds a fresh time-locked granular pitch-shifted choir bank on the fly, and plays your own voice back as the Sorcerer answered by 10,000 shouting cultists (audio never leaves your device).

## Real-Time WebGL2, Blender 5.2 & Verlet Cloth Pipeline

- **Sculpted 3D Assets (`tools/build-citadel-meshes.py` → `citadel-meshes.js`):** Generated offline in Blender 5.2 LTS and exported as compact typed vertex buffers — enclosed 70 m vaulted gothic cathedral dome with parted starry oculus, glossy volcanic black obsidian monolith blades, 4-stepped obsidian altar dais with flush beveled inlay ring, articulated sorcerer body/boots/hands + real CC0 human head with anatomical lower-jaw blendshape morph target driven live by speech audio RMS.
- **Real-Time World-Space Verlet Cloth (`cloth-sim.js`):** 2-substep/frame aerodynamic cloth simulation (normal-projected wind drag + radial vocal/lightning shockwaves) for the pointed hood, long trailing cloak, twin hanging wizard sleeves, and floor-length pleated skirt — complete with live 2-bone IK arm capsules, 3-sphere skull/face shield, stair-aware 4-riser floor colliders so the cloak cascades down every step, and full pin-release collapse when the sorcerer vaporizes.
- **Analytical 2-Bone IK + Planted-Foot Stepper (`renderer.js`):** Critically damped second-order spring-damper spine/head/wrist rig paired with a world-locked alternating boot stepper (`getDaisFloorY(z)`) that lifts boots cleanly over each stone stair riser without floor skating.
- **Lighting, Volumetrics & Post-Processing:** `1024×1024` hardware PCF depth shadow map casting real hood-on-face and moving Verlet cloak shadows, 6,000 single-draw-call GPU-instanced cultists with wave-front arm raises and soul-harvest collapse, half-resolution depth-aware 3D raymarched volumetric chasm fog, pinpoint 3-tier world-locked starry sky, camera-facing anti-aliased fractal lightning, and ACES filmic bloom + anamorphic streak + chromatic surge post-pass.

## Controls

| Input | Action |
| :--- | :--- |
| **Click stage** / **`Space`** | Advance sequentially to the next ritual decree (or restore ritual after Aftermath) |
| **Drag** / **`W A S D`** / **Arrow keys** | Orbit and tilt camera smoothly inside the 70 m cathedral |
| **Scroll wheel** / **`Q` `E`** / **`-` `+`** | Zoom camera in and out |
| **`1` `2` `3` `4` `5`** | Switch camera presets (`Director`, `Throne`, `Stadium`, `Cathedral`, **`Free Fly`** 6-DOF drone with live 3D HRTF audio from any spot in the cathedral) |
| **`Shift` (in Free Fly)** | Boost flight speed across the 70 m cavern |
| **`L`** | Strike a 66 m cathedral lightning bolt with 3D spatialized thunder |
| **`F`** | Trigger the 5-Act Soul-Harvest & Cosmic Ascension Finale immediately |
| **`R`** | Reset camera (or restore the Sorcerer & 10,000 Cultists after Aftermath silence) |

## Files

- [`index.js`](./index.js) — HUD controller, sequential spell progression & non-interrupting queue, live dual oscilloscopes, keyboard/pointer flight controls, and EN/PL localization
- [`renderer.js`](./renderer.js) — WebGL2 engine, PBR obsidian/wool shaders, hardware PCF shadow pass, 6,000 instanced cultists with harvest collapse, 2-bone IK & stair stepper, 5-act Director camera, volumetric chasm fog, and Force-Lightning / Soul-River FX
- [`cloth-sim.js`](./cloth-sim.js) — Real-time world-space Verlet cloth engine (hood, trailing cloak, twin wizard sleeves, pleated skirt) with stair-aware colliders and vaporization collapse
- [`crowd-audio.js`](./crowd-audio.js) — 6-layer Web Audio stadium synthesizer, 3D HRTF spatializer, granular time-locked choir builder, syllable-gated crowd wall, live microphone recorder, and 5-act Finale audio choreographer
- [`citadel-meshes.js`](./citadel-meshes.js) — Compact binary-packed 3D meshes exported from Blender 5.2 LTS
- [`../../../tools/build-citadel-meshes.py`](../../../tools/build-citadel-meshes.py) — Reproducible Blender 5.2 LTS Python mesh builder

## Licensing Note

- All source code in `docs/effects/citadel/` and the Blender builder script in `tools/build-citadel-meshes.py` are **MIT licensed** (see root [`LICENSE`](../../../LICENSE)).
- The pre-rendered voice and stadium SFX stems in `docs/audio-pack-eleven/citadel/` are **All rights reserved** and are **not** covered by the repository's MIT license — see [`docs/audio-pack-eleven/LICENSE`](../../audio-pack-eleven/LICENSE).
