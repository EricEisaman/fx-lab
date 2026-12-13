<div align="center">

# Evolution of Destruction & Fracturing

**25 years of game destruction on WebGPU Compute (+ WebGL2 fallback): 1998 Half-Life gib swap, 2001 Geo-Mod CSG carving, 2003 Havok debris, 2008 pre-cut walls & DMM bending, 2009 Guerrilla stress collapse, live Voronoi fracture, 165K Teardown voxels & 8,192 GPU debris.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/destruction/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/destruction/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7714042487010053415) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/destruction/">
  <img src="../../thumbs/destruction.jpg" alt="Evolution of Destruction & Fracturing — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen · Auto WebGPU with WebGL2 fallback.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

> **WebGPU + WebGL2:** Uses WebGPU compute shaders automatically when available, with a full WebGL2 fallback (`?renderer=webgl2`).

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1998** | [**Pre-Baked Gib Swap (Half-Life func_breakable, 1998)**](https://ericeisaman.github.io/fx-lab/destruction/?step=1) | In 1998 games, a damaged wall panel simply vanished in one frame—leaving a flat rectangular cutout—and spawned identical scripted box gibs on fixed arcs every single time. |
| 2 | **2001** | [**CSG Boolean Carving (Red Faction Geo-Mod, 2001)**](https://ericeisaman.github.io/fx-lab/destruction/?step=2) | Geo-Mod subtracted an explosion volume directly from solid geometry via real-time CSG (not Voronoi!). But with zero structural gravity, blasting out the bottom pillars leaves the entire upper tower magically floating in mid-air! |
| 3 | **2003** | [**Rigid-Body Physics Debris (Max Payne 2 · Havok, 2003)**](https://ericeisaman.github.io/fx-lab/destruction/?step=3) | Hardware-accelerated rigid-body solvers like Havok let shattered bricks, timber, and glass spin, bounce off stone floors, lose energy to friction, and form real physical rubble piles. |
| 4 | **2008** | [**Pre-Cut Shells vs Material Bending (Bad Company · Force Unleashed DMM, 2008)**](https://ericeisaman.github.io/fx-lab/destruction/?step=4) | 2008 split down two parallel roads: Battlefield: Bad Company blew pre-cut wall panels off an indestructible concrete skeleton, while The Force Unleashed (DMM) simulated real material bending—watch the steel doorway girders plastically bow inward! |
| 5 | **2009** | [**Structural Stress Collapse (Red Faction: Guerrilla '09 · Bad Company 2 '10)**](https://ericeisaman.github.io/fx-lab/destruction/?step=5) | Geo-Mod 2.0 added a live structural load-bearing graph. Hit Remove Pillar: on the left (2001 Geo-Mod) the top floor hangs in thin air; on the right (2009 Guerrilla) red stress surges across the slab until the entire tower tilts and collapses! |
| 6 | **2013–19** | [**Real-Time Voronoi Fracture (Müller '13 · R6 Siege '15 · UE 4.23 Chaos '19)**](https://ericeisaman.github.io/fx-lab/destruction/?step=6) | Instead of uniform cubes, dynamic Voronoi tessellation clusters fracture seeds tightly around the exact impact point—shattering every hit into unique jagged polygonal shards with exposed raw concrete cores. |
| 7 | **2020–22** | [**Dense 3D Voxel Destruction & Island Detachment (Teardown, 2020–22)**](https://ericeisaman.github.io/fx-lab/destruction/?step=7) | Exact 3D DDA raymarching over a 48×72×48 GPU voxel volume (165,888 voxels on WebGPU; 49,152 on WebGL2) with real-time voxel sun shadows, per-voxel AO, soot charring, and 3D flood-fill BFS detaching severed voxel islands! |
| 8 | **2023** | [**Compound Structural Collapse & 8,192 GPU Debris (The Finals, 2023)**](https://ericeisaman.github.io/fx-lab/destruction/?step=8) | Modern server-scale destruction fuses structural stress collapse, Voronoi shards, protruding bent rebar, dust plumes, and a WGSL compute shader simulating 8,192 physical GPU debris chunks live (scaling gracefully to 1,024 in WebGL2 fallback). |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`webgpu.js`](./webgpu.js) — WebGPU compute + render pipeline orchestrator.
- [`webgl2.js`](./webgl2.js) — Automatic WebGL2 fallback renderer (`?renderer=webgl2`).
- [`wgsl.js`](./wgsl.js) — WGSL compute and render shaders for the WebGPU backend.
- [`shared.js`](./shared.js) — Shared scene geometry, presets, and simulation parameters used by both WebGPU and WebGL2 paths.
