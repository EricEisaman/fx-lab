<div align="center">

# Evolution of Character Animation

**31 years of game animation: 1989 rotoscoping, polygon puppets, Quake MDL vertex morphing, multi-bone LBS candy-wrapper collapse, Dual Quaternion Skinning, Foot IK on stairs, Active Ragdoll, and Motion Matching.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/animation/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/animation/?split=1) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/animation/">
  <img src="../../thumbs/animation.jpg" alt="Evolution of Character Animation — live WebGL2 preview" width="760">
</a>

*Drag to orbit · Scroll to zoom · `←` / `→` to switch eras · `S` for live before/after split-screen.*

</div>

---

## All 8 eras

Click any era to open it directly in the browser, or press `S` inside the sandbox to compare two stages side by side.

| # | Era | Technique | What changes |
|---:|---|---|---|
| 1 | **1989** | [**Rotoscoped 2D Sprites (Prince of Persia, 1989)**](https://ericeisaman.github.io/fx-lab/animation/?step=1) | Jordan Mechner filmed his brother running on VHS and traced every frame onto crisp 2D pixel sprites—fluid human timing locked to 12 fps & one camera angle. Watch real footage traced live into pixels (video: Arellano et al., PLOS ONE 2015, CC BY 4.0). |
| 2 | **1992–93** | [**Rigid Polygon Puppet (Alone in the Dark '92 · Virtua Fighter '93)**](https://ericeisaman.github.io/fx-lab/animation/?step=2) | Alone in the Dark (1992) and Virtua Fighter (1993) built characters from separate rigid flat-shaded polygon limbs driven by joint angles—true 3D from any angle, with visible seams and gaps at every joint. |
| 3 | **1996–97** | [**Per-Vertex Keyframe Morphing (Quake MDL '96 · Quake II MD2 '97)**](https://ericeisaman.github.io/fx-lab/animation/?step=3) | Quake (1996) stored per-frame vertex positions at 10 Hz; Quake II (MD2, 1997) and source ports linearly interpolated straight between keyframes—cutting across rotation arcs so swinging limbs visibly shrink! |
| 4 | **2000–04** | [**Multi-Bone LBS & Candy-Wrapper Collapse (DX7–8 · Half-Life 2)**](https://ericeisaman.github.io/fx-lab/animation/?step=4) | Half-Life (1998) brought rigid 1-bone skeletal models to FPS; multi-bone Linear Blend Skinning (Magnenat-Thalmann '88, popularized by DX7–8 & Half-Life 2) smoothed joints, yet twisting a forearm 180° collapses the mesh like a candy wrapper! |
| 5 | **2007** | [**Dual Quaternion Skinning (Ladislav Kavan et al., I3D 2007)**](https://ericeisaman.github.io/fx-lab/animation/?step=5) | Kavan et al. (I3D 2007) replaced linear matrix blending with unit dual quaternions—rigidly interpolating rotations & translations so a 180° twisted forearm keeps 100% of its volume! Drag the divider across the striped arm. |
| 6 | **2006–09** | [**Blend Trees & Real-Time Foot IK (Gears of War '06 · GDC '09)**](https://ericeisaman.github.io/fx-lab/animation/?step=6) | UE3 blend trees (Gears of War, 2006) mixed walks/runs smoothly, while analytical Foot IK (GDC 2009 / FABRIK 2011) locks boots directly onto uneven stone stairs instead of floating or clipping through steps! |
| 7 | **2008** | [**Ragdoll → Active Physics (Trespasser '98 · Hitman '00 · GTA IV '08)**](https://ericeisaman.github.io/fx-lab/animation/?step=7) | Classic ragdolls (Trespasser 1998, Hitman 2000) collapse limp onto stairs. NaturalMotion Euphoria in GTA IV (2008) added active muscle PD-controllers—watch the character fling arms out and step back to catch balance! Click to push. |
| 8 | **2016–20** | [**Motion Matching & Neural Locomotion (For Honor '16 · PFNN '17 · LMM '20)**](https://ericeisaman.github.io/fx-lab/animation/?step=8) | Motion Matching (Clavet, GDC 2016), Inertialization (Bollo, GDC 2017), and neural models (PFNN 2017, Learned Motion Matching 2020) match live trajectories continuously with Foot IK & banking turns. Click the arena or use WASD! |

## Controls

- **Drag / Scroll:** orbit camera & zoom (`R` or double-click resets)
- **`←` / `→`:** step through all 8 eras
- **`S` or drag divider:** live before/after split-screen comparison
- **`Space` · `M` · `B`:** pause/resume · SFX · ambient audio

## Files in this folder

- [`index.js`](./index.js) — Main WebGL2/WebGPU controller, render loop, camera & interactive controls.
- [`shaders.js`](./shaders.js) — GLSL ES 3.00 vertex, fragment, lighting, and post-processing shaders.
- [`rig.js`](./rig.js) — Skeletal rig loader, Dual Quaternion skinning, Foot IK, and Motion Matching.
- [`roto-atlas.png`](./roto-atlas.png) — Rotoscoped 2D sprite sheet used for the classic 1989 era.
- [`xbot-rig.bin`](./xbot-rig.bin) — Packed binary vertex/skinning buffers for the 3D rig.
- [`xbot-rig.json`](./xbot-rig.json) — Skeletal hierarchy and animation clip metadata.
