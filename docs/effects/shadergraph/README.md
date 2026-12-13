# Shader Graph 3D (FX Lab #40)

Interactive visual node-based 3D PBR & vertex displacement shader editor in WebGL2 — inspired by **Blender Shader Nodes**, **Unreal Material Editor**, and **Unity Shader Graph**.

**Live demo:** <https://ericeisaman.github.io/fx-lab/shadergraph/>

## What's inside
- **21 live GLSL nodes** across 6 categories (*Inputs*, *Noise & Pattern*, *Vector / UV*, *Math*, *Color*, *PBR Surface Output*) with automatic type casting (`float`, `vec2`, `vec3`, `color`).
- **Real-time GLSL compiler**: compiles the node graph directly into both a Vertex Shader (live 3D displacement!) and Cook-Torrance GGX PBR Fragment Shader.
- **Live per-node GPU thumbnails**: renders animated 64×48 previews inside every node in a single offscreen pass.
- **6 curated presets**: Sci-Fi Hologram, Molten Magma, Energy Forcefield, Iridescent Oil Slick, Animated Ocean Wave, Comic Cel Rim.
- **Pro workflow**: pan/zoom, searchable `+ Node` palette, Undo/Redo (`Ctrl+Z`), Auto-Layout, Fit, `GLSL` code export, `PNG` snapshot, and `?g=...` shareable URL / JSON import-export.
