<div align="center">

# Evolution of Metaballs & Implicit Surfaces

**From Jim Blinn's 1982 molecular electron-density maps, Nishimura's 1985 metaballs, and Wyvill's 1986 soft objects to 1987 polygonization, 1995–97 demoscene 2D LUT blobs, analytic −∇F gradients, Inigo Quilez's SDF smooth min, Bebber's 2D Gooey trick, and 2026 GPU refractive lava.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/metaballs/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/metaballs/?split=1) · [TikTok ↗](https://www.tiktok.com/@plgamedev/video/7715765387010346279) · [All 36 FX Lab effects](../../../README.md)

<br>

<a href="https://ericeisaman.github.io/fx-lab/metaballs/">
  <img src="../../thumbs/metaballs.jpg" alt="Evolution of Metaballs & Implicit Surfaces — live WebGL2 preview" width="760">
</a>

*Click or drag inside the glass chamber to pull & swirl glowing bridges · Drag outside to orbit · Scroll to zoom · `←` / `→` to scrub 1982 → 2026 · `S` for live A|B split-screen.*

</div>

---

Metaballs did not start as a game effect — they began in 1982 as a scientific tool for drawing smooth molecular electron-density maps. Every step in this sandbox follows a real hardware constraint: infinite Gaussians → finite-radius kernels → polygonized triangle meshes → period 2D lookup tables → exact field-gradient normals → Signed Distance Field `smin` and modern GPU liquids.

## Eight stages (1982 → 2026)

Click any step to jump straight to that stage in the live sandbox:

| Step | Era | Technique | What changes & verified sources | Live |
|---:|---|---|---|---|
| 1 | **1982** | **Blinn's Blobby Objects** | Jim Blinn (JPL, [*A Generalization of Algebraic Surface Drawing*](https://dl.acm.org/doi/10.1145/357306.357310), ACM TOG 1(3)) modeled molecular electron-density maps — physically $\exp(-a \cdot r)$, implemented as $\sum b_i \exp(-a_i r_i^2)$ to avoid `sqrt`, ray-cast iteratively per pixel where the sum crosses threshold $T$. Drag **Split** to reveal the continuous scalar density slice. | [Step 1 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=1) |
| 2 | **1985–86** | **Metaballs (Nishimura '85) & Soft Objects (Wyvill '86)** | Independently of Blinn, Nishimura, Omura et al. (Osaka, Trans. IECE Japan J68-D(4), 1985) coined *"metaballs"* using a piecewise-quadratic finite-radius curve (as reported by Heckbert 1992). In 1986, the Wyvill brothers & McPheeters published [*Data Structure for Soft Objects*](https://www.cs.uvic.ca/~blob/publications/datastructures.pdf), pairing the finite-radius cubic polynomial $(1 - r^2/R^2)^3$ (implemented in this shader, zero outside $R$) with a cube-grid polygonizer. Toggle **Influence Shells** to inspect each cutoff sphere. | [Step 2 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=2) |
| 3 | **1987** | **Isosurface Polygonization (Marching Tetrahedra)** | Following Wyvill's 1986 cube-grid extractor, Lorensen & Cline's **Marching Cubes** (SIGGRAPH '87, originally built for CT & MRI medical volumes) popularized turning implicit 3D scalar fields into rasterizable triangles. This live `22×28×22` CPU extractor uses watertight **marching tetrahedra** (Kuhn 6-tetrahedra cube decomposition) to avoid ambiguous-face holes, shaded with flat face normals. Toggle **Voxel Grid** to watch lattice cells flip live. | [Step 3 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=3) |
| 4 | **1995–97** | **Demoscene Realtime Blobs (2D LUT Trick)** | Mid-90s PC intros such as Xtacy's [*Stuff*](https://www.pouet.net/prod.php?which=1023) (The Party 1995) and Fudge's 64k winner [*gene*](https://www.pouet.net/prod.php?which=911) (The Gathering 1997) showcased realtime merging blobs (their exact internal algorithms aren't documented). This stage demonstrates a classic period trick: accumulating a `112×128` 2D radial lookup table on CPU into a chrome env-map or quantized **Plasma Palette** bands. | [Step 4 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=4) |
| 5 | **−∇F** | **Analytic Field Gradients on a Coarse Mesh** | Exact surface normals from the analytical field gradient $-\nabla F / \|\nabla F\|$ go all the way back to **Blinn (1982)** and **Wyvill (1986)**. Here we keep the **exact same coarse `22×28×22` mesh** from step 3 — zero extra triangles — and swap flat face normals for $-\nabla F$. Drag **Split** or toggle **Wireframe** to see exact normals disguise a blocky mesh as liquid chrome. | [Step 5 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=5) |
| 6 | **2013** | **SDF Raymarching & Smooth Min** | A **cousin** rather than scalar-field summation: Inigo Quilez devised quadratic polynomial smooth minimum (`smin`) in 2011–12 and shared it on Shadertoy in 2013 ([article](https://iquilezles.org/articles/smin/)) on Signed Distance Fields. Arbitrary non-sphere shapes — a chamfered cube, open torus, and capsule — melt together with color-blended fillets and smooth **CSG Carve** subtraction. Split compares hard `min(a, b)` vs `smin(a, b, k)`. | [Step 6 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=6) |
| 7 | **2015** | **2D Screen-Space Gooey Filter** | No 3D scalar field at all: Lucas Bebber's [*The Gooey Effect*](https://css-tricks.com/gooey-effect/) (CSS-Tricks 2015) draws plain independent 2D circles, blurs them with a separable Gaussian pass, then crushes alpha through a sharp threshold ramp (`feColorMatrix` / `smoothstep`) so overlapping halos snap into liquid necks inside the glass vessel. Split exposes the raw Gaussian blur on the left. | [Step 7 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=7) |
| 8 | **2026** | **Interactive GPU Refractive Lava & Mercury** | Modern GPU implicit liquids — alongside screen-space particle fluid rendering (van der Laan, Green & Sainz, I3D 2009) — combine buoyant thermal convection, velocity-stretched motion, borosilicate glass Fresnel, Beer–Lambert internal thickness glow, and HDR bloom. Toggle **Liquid Mercury** for high-IOR reflective metal, or drag **Split** to compare 1982 Blinn Gaussians directly against 2026 lava. | [Step 8 ↗](https://ericeisaman.github.io/fx-lab/metaballs/?step=8) |

## Interactive controls

- **Click inside the glass chamber:** inject a convective swirl pulse that kicks droplets upward and stretches fresh bridges.
- **Click & drag inside the glass chamber:** magnetically pull droplets across the vessel to stretch and pinch glowing liquid necks in real time.
- **Drag outside the glass chamber / scroll:** orbit and zoom around the brass-and-glass laboratory vessel (`Reset` / `R` resets camera, blobs, and toggles).
- **`S` or drag the amber divider:** toggle live A|B split-screen — each stage has its own educational before/after comparison (raw density slice, cutoff shells, flat vs analytic normals, hard `min` vs `smin`, raw blur vs threshold, 1982 vs 2026).
- **Per-stage toggle button:** `Density Slices` · `Influence Shells` · `Voxel Grid` · `Plasma Palette` · `Wireframe` · `CSG Carve` · `Wide Blur` · `Liquid Mercury`.

## Files

- [`simulation.js`](./simulation.js) — 10-blob thermal convection & drag-attractor physics, watertight `22×28×22` Kuhn 6-tetrahedra marching-tetrahedra extractor (emitting both flat face normals and exact analytic $-\nabla F / \|\nabla F\|$ per vertex), and `112×128` CPU 2D lookup-table field accumulator.
- [`shaders.js`](./shaders.js) — Multi-pass GLSL ES 3.00 pipeline (`STUDIO_FS` brass vessel & 16-bit depth → `MC_VS`/`MC_FS` rasterized isosurface mesh → `GOOEY_SHAPES_FS` independent 2D circles → `METABALL_FS` unified 8-stage raycaster, SDF raymarcher, glass Fresnel & A|B split composite → `BLUR_FS` separable Gaussian blur for both Stage 7 Gooey and HDR bloom → `FINAL_FS` ACES tone mapping).
- [`index.js`](./index.js) — WebGL2 render-target orchestration with FBO completeness / RGBA8 fallback, 30 Hz throttled dynamic mesh VBO upload, interactive ray-to-chamber drag/click handling, `onReset()` + `dispose()`, and per-stage action toggles.
