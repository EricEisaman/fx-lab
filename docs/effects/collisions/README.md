<div align="center">

# Evolution of Collision Detection & Tunneling

**36 years of collision detection & tunneling on WebGPU Compute (+ WebGL2 fallback): 1988 GJK & discrete gaps, 1993 Doom directional bug (no abs()!), 1995 Sweep-and-Prune, 1996 Quake BSP & OBBTree SAT, 2007 GPU spatial hash (4,096 bodies), 2011–13 Speculative & TOI, 2018 CCD & 2024 spinning-rod edge case.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/collisions/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/collisions/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/collisions/">
  <img src="../../thumbs/collisions.jpg" alt="Evolution of Collision Detection & Tunneling — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen · Auto WebGPU with WebGL2 fallback.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

> **WebGPU + WebGL2:** Uses WebGPU compute shaders automatically when available, with a full WebGL2 fallback (`?renderer=webgl2`).

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1988** | [**Discrete Tick Checks & GJK Distance (Gilbert–Johnson–Keerthi, 1988)**](https://ericeisaman.github.io/fx-lab/collisions/?step=1) | GJK (1988) solved convex distance cleanly—years before SAT entered games—but testing overlap only once per discrete physics tick lets fast bullets teleport straight across thin walls! Watch the ghost tick spheres straddle the wall. |
| 2 | **1993** | [**Doom Directional Tunneling Bug (p_mobj.c · Mancubus Fireball Clipping, 1993)**](https://ericeisaman.github.io/fx-lab/collisions/?step=2) | In linuxdoom-1.10/p_mobj.c (P_XYMovement), Doom checked `if (xmove > MAXMOVE/2 \|\| ymove > MAXMOVE/2)` WITHOUT abs()! Fireballs flying East (+X) split into two half-steps (amber midpoint ghost) and hit the wall—while identical fireballs flying West (−X) skip subdivision and clip straight through! |
| 3 | **1995** | [**Sweep-and-Prune Axis Broadphase (I-COLLIDE, 1995)**](https://ericeisaman.github.io/fx-lab/collisions/?step=3) | Testing every pair costs O(N²). I-COLLIDE (1995) projected bounding boxes onto sorted 1D X & Z floor rails—handling 1,000+ bodies under 50 ms by running narrowphase ONLY on amber pairs whose brackets overlap on every axis. |
| 4 | **1996** | [**Quake Inflated BSP Hull & OBBTree SAT (id Software · Gottschalk, 1996)**](https://ericeisaman.github.io/fx-lab/collisions/?step=4) | 1996 brought two milestones: Quake's world.c traced continuous segments against a BSP world pre-inflated by player/projectile radius (cyan Minkowski hull—zero wall clipping!), while Gottschalk's OBBTree brought the Separating Axis Theorem (SAT) into 3D games. |
| 5 | **2007** | [**GPU Uniform Spatial Hash Broadphase (GPU Gems 3 Ch. 32, 2007)**](https://ericeisaman.github.io/fx-lab/collisions/?step=5) | GPU Gems 3 (2007) moved broadphase onto parallel GPU threads—roughly 26× faster than CPU! Here a WGSL compute shader updates 4,096 bouncing bodies (512 on WebGL2) and atomically lights up active 16×8×16 spatial hash cells live. |
| 6 | **2011–13** | [**Speculative Contacts & Conservative TOI (Erin Catto GDC '13 · Diablo 3)**](https://ericeisaman.github.io/fx-lab/collisions/?step=6) | At GDC 2013 Erin Catto showed how Diablo 3 stopped fast ragdolls falling through the world: speculative contacts project a glowing cyan contact plane one tick BEFORE arrival, while Conservative Advancement locks onto exact Time-of-Impact t*. |
| 7 | **2017–18** | [**Mainstream Engine Continuous Dynamic CCD (PhysX 3.4 · Unity 2018.3)**](https://ericeisaman.github.io/fx-lab/collisions/?step=7) | By 2017–18, Continuous Dynamic & Continuous Speculative CCD became a 1-dropdown toggle in PhysX 3.4 & Unity 2018.3. Compare Left (Discrete: bullets leak crimson through the razor-thin steel wall) vs Right (Swept CCD: 0% tunneling across 4,096 bullets!). |
| 8 | **2019–24** | [**Modern Solvers & The Spinning Rod Edge Case (Chaos · Jolt · Box2D 3.0)**](https://ericeisaman.github.io/fx-lab/collisions/?step=8) | Modern Chaos, Jolt (Horizon Forbidden West) & Box2D 3.0 achieve 0% linear tunneling across 4,096 WebGPU bullets—yet Chaos & Jolt both document one classic remaining limit: a fast-spinning long rod can still sweep past a thin pin! Toggle Angular Substep to catch it. |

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
