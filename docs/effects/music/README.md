<div align="center">

# Music Lab — Web Audio DAW & Live AI Mixer (WebMCP)

**Full-viewport Web Audio DAW in plain ES modules — zero dependencies, zero 3D bloat — starting on *Midnight Recall* (100 BPM D-minor 80s synthwave, 8-bar 19.2 s seamless loop), with 5 editable tracks, live drum & bass step sequencers, scale-locked piano roll, chord editor, MIT `FluidR3_GM` multi-samples, 80s analog FX rack, playable 2-octave keyboard, and live AI remixing via WebMCP, the built-in Mascot, or Claude in Chrome.**

[**Launch Live DAW ↗**](https://ericeisaman.github.io/fx-lab/music/) · [8-Bit Chip Mode ↗](https://ericeisaman.github.io/fx-lab/music/?step=M1&mode=retro) · [Cozy Meadow (Piano & Harp) ↗](https://ericeisaman.github.io/fx-lab/music/?step=M3) · [All 39 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/music/">
  <img src="../../og-music.png" alt="Music Lab — Full-Viewport Web Audio DAW with 5-Track 8-Bar Arrangement Timeline, Drum Sequencer, 80s FX Rack, and WebMCP AI Tools" width="760">
</a>

*`Space` to Play/Pause · `F` for an 80s Simmons tom & gated-snare fill · Click any track or bar to edit drums, bass, chords, arpeggio, or melody live · Play the 2-octave Synth Keyboard with `A W S E D F T G Y H U J K`.*

</div>

---

## Default Track: *Midnight Recall* (100 BPM · D Minor · 19.2 s Loop)

Built from spectral analysis (`100.00 BPM`, 8 bars = `19.20 s` in D natural minor: **`Dm7 → Dm7 → C → C → Gm7 → Gm7 → Am7 → Am7`**):

- **5 Full DAW Tracks (`Drums`, `Bass`, `Pads`, `Arp`, `Lead`):** Per-track Mute (`M`), Solo (`S`), Volume slider, live GPU VU meter, stereo pan, filter cutoff, reverb/delay sends, and inline MIT `FluidR3_GM` instrument sample pickers (`Warm Analog Pad`, `80s Electric Piano`, `Analog Synth Bass`, `80s Sawtooth Lead`, `Grand Piano`, `Orchestral Harp`).
- **80s Analog Studio FX Rack (`engine.js`):**
  - **Sidechain Pump:** Four-on-the-floor kick smoothly ducks the `Bass` and `Pads` buses (`12–16 ms` attack, `160–240 ms` release) for authentic synthwave pulse.
  - **True 80s Gated Reverb Bus:** Custom 255 ms stereo impulse (`185 ms` dense hall body + sharp 35 ms exponential gate slam) fed by snare and Simmons toms.
  - **Juno-106 Stereo Chorus:** Dual quadrature LFO-modulated delay lines (`12 ms` L / `17 ms` R at `0.42–0.49 Hz`) on pads & lead.
  - **Tempo-Synced Dotted-8th Ping-Pong Tape Delay:** Auto-locks to `(60 / BPM) × 0.75` (`450 ms` at `100 BPM`) with warm `2.6 kHz` lowpass feedback.
  - **Stereo Hall IR Convolver** (6 selectable acoustic spaces), **4× Oversampled `tanh` Tape Warmth**, **Glue Compressor (`-14 dB`)**, and **Brickwall Safety Limiter (`-2.0 dB`)**.
- **80s Analog vs 8-Bit Chip Switch:** Flip live between **80s Analog + Multi-Samples** and an authentic **8-Bit Chip Synth** (square/triangle/noise) under the exact same 128-step lookahead scheduler without dropping a beat.

## Interactive DAW Editors (Lower Workspace)

1. **Context-Aware Track Editor (adapts to the selected track):**
   - **Drums:** 4×16 tactile step sequencer (`Kick`, `Snare (Gated)`, `Hi-Hat`, `Simmons Tom`) + `Minimal` / `Classic 80s` / `Driving Outrun` groove presets.
   - **Bass:** 16-step bass pattern sequencer (click to cycle `Rest → Root → +5th → +Octave`).
   - **Pads:** 8-bar chord progression editor + 6 quick harmonic moods (`Midnight Recall`, `Nostalgic 80s`, `Dreamier`, `Darker Outrun`, `Uplifting`, `Dorian`).
   - **Arp:** Arpeggio pattern designer (`Midnight 8th`, `Slow 8th`, `Dreamy Wave`, `16th Outrun`, `Sparse`, `Off`).
   - **Lead:** Interactive scale-locked Piano Roll across all 8 bars (click cells to add/remove notes in key).
2. **80s FX Rack & Channel Strip:** Hardware-style modules for `Gated Reverb`, `Juno Chorus`, `Swing`, `Ping-Pong Delay`, `Hall Reverb` + `IR Space`, `Tape Warmth`, `Master Filter`, `Tempo`, and selected-track `Pan / Filter / Reverb Send`.
3. **Playable 2-Octave Synth Keyboard (`C4–C6`):** Audition any track's MIT sampled instrument live via mouse or computer keyboard (`A W S E D F T G Y H U J K`).

## 5 Built-In 8-Bar Presets

| Step | Preset | Tempo & Key | Highlights |
| --- | --- | --- | --- |
| `M1` | **Midnight Recall** | `100 BPM` · D Minor | `Dm7 → C → Gm7 → Am7`, four-on-the-floor kick, sidechained bass, gated snare, Juno pads, slow 8th arp |
| `M2` | **Midnight Drive** | `108 BPM` · F Minor | Driving 16th outrun arpeggio, heavy gated snare, soaring sawtooth lead |
| `M3` | **Cozy Meadow** | `92 BPM` · G Pentatonic | Sampled Grand Piano, Orchestral Harp arpeggio, warm string pad, gentle groove |
| `M4` | **Cathedral Dream** | `84 BPM` · D Dorian | Lush wide Dorian pads, cathedral IR reverb, sparse echoing harp |
| `M5` | **Alpine Horizon** | `104 BPM` · E Minor | Grand Piano chords, warm synth bass, canyon echo, uplifting lead |

## 3-Way Live AI Composing & Mixing (WebMCP · Mascot · Claude in Chrome)

Music Lab exposes **18 live AI producer, arranger & sound-designer tools** from a single canonical JSON Schema definition (`tools.js`):

1. **WebMCP (`document.modelContext` / `navigator.modelContext`):** Registered via `exposeWebMcp` (`docs/vendor/genaicode-browser.js`) when Music Lab is active and cleanly unregistered on leave.
2. **In-Browser FX Lab Mascot (`docs/src/assistant.js`):** Dynamically loads all 18 `music_*` tools plus composition prompt chips (*"Jump to Part B chorus"*, *"Write a new verse & melody"*, *"Compose a darker 112 BPM track"*, *"Make a 2-bar pad intro"*).
3. **Claude in Chrome / DOM / `window.FXLAB.music`:** Clean `data-music-*` and `aria-label` controls plus `window.FXLAB.music.callTool(name, args)`. Touched tracks and the top-right `WebMCP` badge flash electric cyan live when an agent composes or remixes.

| Tool | What it does | Example arguments |
| --- | --- | --- |
| `music_get_mix` | Read full live DAW state (BPM, 8/16 bars, chords, patterns, readable melody notes, clips, 5 tracks, 80s FX) | `{}` |
| `music_transport` | Play, pause, stop, toggle, `seekBar` (0..15), or switch `analog` / `retro` mode | `{ "action": "play", "seekBar": 8 }` |
| `music_set_track` | Mix `drums`, `bass`, `pads`, `arp`, `lead` (volume, mute, solo, pan, cutoffHz, reverb, delay, instrument) | `{ "track": "lead", "instrument": "lead_saw" }` |
| `music_set_fx` | Dial tempo (`65–160 BPM`), `swing`, `gatedReverb`, `chorus`, `tapeWarmth`, `delayMix`, `reverbMix`, `masterCutoffHz`, `irId` | `{ "bpm": 96, "gatedReverb": 0.9, "chorus": 0.85 }` |
| `music_remix_pattern` | Remix `mood`, custom `chords` (up to 16 bars), 16-step `drums`, `bassSteps`, `arpStyle`/`arpPattern`, `drumIntensity`, or `transposeSemitones` | `{ "mood": "darker", "arpStyle": "driving16" }` |
| `music_compose_song` | **Compose a brand-new 4–16 bar song from scratch** (BPM, chords, drums, bass, arp, readable melody notes like `"D5"`, clip arrangement, instruments & FX) | `{ "bpm": 112, "bars": 8, "chords": ["Em9","Cmaj7","G6","D6"], "leadPhrase": [{"bar":0,"step":0,"note":"B4","dur":4}], "autoplay": true }` |
| `music_extend_section` | **Extend the song with a new named section** (`Part C`, `Bridge`, `Solo`, `Outro` — up to **64 bars** total!) with its own chords, 6-row drums, bass, arp, melody, custom notes & entry transition | `{ "name": "Bridge", "chords": ["Gm7","C","Fmaj7","Bbmaj7"], "drumIntensity": "minimal", "transition": "riser" }` |
| `music_set_section_pattern` | Give any section (`A`, `B`, `Bridge`, ...) its own 6-row drum beat (with velocity `x`/`o`/`O`), bassline, arp, or chords | `{ "section": "B", "drumIntensity": "driving", "arpStyle": "driving16" }` |
| `music_set_automation` | Add, replace, or clear smooth parameter sweeps (`master.cutoffHz`, `master.volume`, `pads.cutoffHz`, `lead.pan`, `fx.reverbMix`, `fx.lofi`) | `{ "mode": "add", "target": "master.cutoffHz", "startBar": 6, "endBar": 8, "from": 450, "to": 14500, "curve": "smooth" }` |
| `music_set_transition` | Place studio transitions at any bar (`riser`, `impact`, `downlifter`, `snare_roll`, `reverse_crash`, `tape_stop`) | `{ "mode": "add", "bar": 8, "type": "riser", "durationBars": 2 }` |
| `music_project` | Undo/redo, `duplicateSection`, `copyBar`, `saveSlot` / `loadSlot` / `listSlots`, `exportJson` / `importJson` | `{ "action": "duplicateSection", "section": "B" }` |
| `music_set_melody` | Write, append, replace (full song or single bar), or clear the melody on `lead` or any custom track (`track_1`) using readable note names (`"A4"`, `"D5"`, `"Bb4"`) | `{ "mode": "replace", "track": "lead", "bar": 8, "notes": [{"bar":8,"step":0,"note":"F5","dur":6}] }` |
| `music_set_arrangement` | Enable or mute timeline clips per bar on any base or custom track (intros, breakdowns, drops) | `{ "track": "drums", "bars": [0, 1], "enabled": false }` |
| `music_add_track` | **Add a new editable melodic track** (up to 4 extra tracks, 9 total) with its own WebAudio strip, MIT instrument & Piano Roll | `{ "name": "Piano", "instrument": "piano", "notes": [{"bar":0,"step":0,"note":"D5","dur":4}] }` |
| `music_remove_track` | Remove a custom track by its id (`track_1`) | `{ "track": "track_1" }` |
| `music_new_song` | Start a clean, blank 4–16 bar starter song from scratch | `{ "bars": 8, "bpm": 100 }` |
| `music_load_preset` | Switch to any of the 5 built-in presets (`synthwave80s`, `midnight_drive`, `cozy_meadow`, `cathedral_dream`, `alpine_horizon`) | `{ "preset": "cozy_meadow", "autoplay": true }` |
| `music_trigger_fill` | Queue an immediate 80s LinnDrum tom & gated-snare drum fill | `{ "steps": 4 }` |

## Files

- [`index.js`](./index.js) — Full-viewport DAW UI: transport LCD, live oscilloscope/spectrum, 5-track 8-bar arrangement canvas, drum/bass/chord/arp/piano-roll editors, 80s FX rack, 2-octave keyboard, and URL settings sync
- [`engine.js`](./engine.js) — Lookahead 128-step Web Audio scheduler, `FluidR3_GM` multi-sample sampler, kick-triggered sidechain pump, 80s analog DSP rack, and 8-bit chip mode
- [`tools.js`](./tools.js) — 18 JSON-Schema AI producer, arranger & sound-designer tools registered with WebMCP (`exposeWebMcp`), FX Lab Mascot, and `window.FXLAB.music`
- [`presets.js`](./presets.js) — Chord parser, scales, *Midnight Recall* transcription + 4 presets, chord moods, and arpeggio patterns
- [`../../audio-pack/instruments/`](../../audio-pack/instruments/) — 299 normalized MIT OGG sample anchors across **64 `FluidR3_GM` instruments** (lazy-loaded on demand across 7 categories: Guitars & Plucked, Bass, Sax/Brass/Winds, Keys & Mallets, 80s Synths & Pads, Orchestra & Choir, World & Folk)
- [`../../audio-pack/drums/`](../../audio-pack/drums/) — **6 switchable Drum Kits**: **LinnDrum LM-2** (PD), **Roland TR-808** (Analog), **Roland TR-909** (House), **Roland TR-505** (PD), **Roland CR-78** (PD), and **Pearl Master Studio Acoustic** (CC-BY 3.0)

## Licensing & Scope Note

- All code in `docs/effects/music/` is **MIT licensed** (see root [`LICENSE`](../../../LICENSE)).
- All 299 multi-sample anchors in `docs/audio-pack/instruments/` are sourced from **FluidR3_GM** by Frank Wen (MIT License) via `gleitz/midi-js-soundfonts`, and the sampled drum kits in `docs/audio-pack/drums/` are **Public Domain** (**LinnDrum LM-2**, **Roland TR-505**, **Roland CR-78**) and **CC-BY 3.0** (**Pearl Master Studio** by enoe) via `oramics/sampled` — see [`docs/audio-pack/LICENSE-SAMPLES.md`](../../audio-pack/LICENSE-SAMPLES.md).
- Like SFX Lab, Music Lab is an interactive web studio with shareable settings URLs — **no WAV/audio download export is provided**.
