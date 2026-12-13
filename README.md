<div align="center">

# FX Lab

**47 interactive WebGL2, WebGPU, Visual Node Graph & Web Audio sandboxes in plain ES modules — zero dependencies, zero build step.**

[**Launch Live Sandbox ↗**](https://ericeisaman.github.io/fx-lab/) · [Sigma Scholars Studio](https://ericeisaman.github.io/fx-lab) · [YouTube](https://www.youtube.com/@gamedev_pl) · [Game Design Codex](https://github.com/ericeisaman/gdc) · [Lumen Lab](https://github.com/ericeisaman/silnik3d-od-zera/tree/main/docs/lumen-lab)

![Stars](https://img.shields.io/github/stars/ericeisaman/fx-lab?style=flat-square)
![License](https://img.shields.io/github/license/ericeisaman/fx-lab?style=flat-square)
![Effects](https://img.shields.io/badge/effects-47%20live-00e4ac?style=flat-square)
![Stack](https://img.shields.io/badge/WebGL2_%2F_WebGPU-vanilla_JS-f59e0b?style=flat-square)

<br>

<a href="https://ericeisaman.github.io/fx-lab/">
  <img src="./media/hero.gif" alt="FX Lab live WebGL2 mosaic: HD-2D Miniature Diorama, 3D Navier-Stokes Fire, Shallow-Water Splash PDE, and Isometric Pixel-Wave" width="800">
</a>

*Every effect runs live in your browser: orbit the camera, scrub through 5–28 eras or styles, drag a real-time before/after split divider, and poke the physics.*

</div>

---

## Featured: 28 Game Art Styles in one 3D scene

Switch the exact same live 3D twilight clearing across **28 rendering styles** — from Cook–Torrance GGX PBR and real 3D voxels to PS1 affine wobble, Game Boy DMG-01 LCD, 1-Bit *Obra Dinn* dithering, watercolor, stained glass, and 1980 wireframe — or drag the A|B divider to compare any two side by side.

<p align="center">
  <a href="https://ericeisaman.github.io/fx-lab/styles/?split=1">
    <img src="./media/styles-preview.gif" alt="Live A|B split-screen comparison across Stylized PBR, Voxel 3D, 1-Bit Obra Dinn, Watercolor, Game Boy DMG-01, Stained Glass, Wireframe, and Synthwave" width="760">
  </a>
</p>

<p align="center">
  <a href="https://ericeisaman.github.io/fx-lab/styles/"><b>Open 28 Art Styles Switcher ↗</b></a> · <a href="./docs/effects/styles/"><b>Code &amp; all 28 styles guide</b></a>
</p>

---

## Live before/after split-screen

Hit `S` or drag the amber divider in any scene to compare eras side by side in real time — from 1985 palette-cycling tricks straight through 2026 live GPU fluid & ray-tracing solvers.

<p align="center">
  <a href="https://ericeisaman.github.io/fx-lab/fire/?split=1">
    <img src="./media/split-wipe.gif" alt="Live split-screen wipe comparing 1985 CLUT palette fire against a 2026 3D Navier-Stokes fluid solver" width="760">
  </a>
</p>

---

## Effect gallery

Click any thumbnail to jump straight into that sandbox, or open **Code & notes** for a plain-English breakdown of every step and shader file.

### Fluids, Volumetrics & Nature (11)

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/fire/"><img src="./docs/thumbs/fire.jpg" width="260" alt="Evolution of Fire"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/fire/">Evolution of Fire</a></b> · 8 eras<br>
      <sub>1985 CLUT &amp; PSX Doom fire up to a live 3D Navier–Stokes fluid solver.</sub><br>
      <sub><a href="./docs/effects/fire/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/KbYwPNdl8Hs">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7711149996392877344">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/water/"><img src="./docs/thumbs/water.jpg" width="260" alt="Evolution of Water"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/water/">Evolution of Water</a></b> · 8 eras<br>
      <sub>Beer–Lambert depth, Gerstner waves, RGB caustics, and a live 128² splash PDE.</sub><br>
      <sub><a href="./docs/effects/water/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/x3HO4xdl5Zs">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7710763639422209313">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/clouds/"><img src="./docs/thumbs/clouds.jpg" width="260" alt="Evolution of Clouds & Sky"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/clouds/">Clouds &amp; Sky</a></b> · 8 eras<br>
      <sub>Sprite skies to Rayleigh/Mie atmosphere, 64³ Perlin–Worley raymarching &amp; god-rays.</sub><br>
      <sub><a href="./docs/effects/clouds/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/ms-mbMSgG9A">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7710384145435790625">TikTok ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/grass/"><img src="./docs/thumbs/grass.jpg" width="260" alt="Evolution of Grass & Foliage"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/grass/">Grass &amp; Foliage</a></b> · 8 eras<br>
      <sub>X-cards &amp; shell grass to 28,000 instanced blades with interactive trampling trails.</sub><br>
      <sub><a href="./docs/effects/grass/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/DnuMky0yNu0">Short ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/fog/"><img src="./docs/thumbs/fog.jpg" width="260" alt="Evolution of Fog & Volumetrics"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/fog/">Fog &amp; Volumetrics</a></b> · 8 eras<br>
      <sub>Silent Hill depth fog to radial god-rays, temporal froxels &amp; stained-glass sunbeams.</sub><br>
      <sub><a href="./docs/effects/fog/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/AAbbC9G6l3U">Short ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/terrain/"><img src="./docs/thumbs/terrain.jpg" width="260" alt="Evolution of Terrain & LOD"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/terrain/">Terrain &amp; LOD</a></b> · 8 eras<br>
      <sub>Comanche Voxel Space &amp; GeoMipMapping cracks up to CDLOD and Nanite-style meshlets.</sub><br>
      <sub><a href="./docs/effects/terrain/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/metaballs/"><img src="./docs/thumbs/metaballs.jpg" width="260" alt="Evolution of Metaballs & Implicit Surfaces"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/metaballs/">Metaballs &amp; Implicit Surfaces</a></b> · 8 eras<br>
      <sub>1982 Blinn Gaussians, Wyvill finite-radius kernels &amp; 6-tet polygonization to 90s 2D LUT blobs, analytic −∇F, Quilez SDF <code>smin</code>, 2D Gooey &amp; GPU lava.</sub><br>
      <sub><a href="./docs/effects/metaballs/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7715765387010346279">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/lightning/"><img src="./docs/thumbs/lightning.jpg" width="260" alt="Evolution of Force Lightning"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/lightning/">Evolution of Force Lightning</a></b> · 5 eras<br>
      <sub>Jagged re-rolled line, midpoint-displacement quads, forked HDR bolts, noise-driven arcs &amp; shadowed volumetric fog.</sub><br>
      <sub><a href="./docs/effects/lightning/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/lava/"><img src="./docs/thumbs/lava.jpg" width="260" alt="Pouring molten lava into an iron mould"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/lava/">Molten Lava Playground</a></b> · 8 layers<br>
      <sub>Pour a ladle of lava, quench it with water and lift out the casting. Follow the particles and heat through the mould.</sub><br>
      <sub><a href="./docs/effects/lava/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/volcano/"><img src="./docs/thumbs/volcano.jpg" width="260" alt="Lava breaking around the basalt forge"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/volcano/">Living Volcano</a></b> · 8 layers<br>
      <sub>Strike the anvil and follow the wave across the lake. Explore breaking lava sheets, glowing deposits and smoke.</sub><br>
      <sub><a href="./docs/effects/volcano/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/ocean/"><img src="./docs/thumbs/ocean.jpg" width="260" alt="A red navigation buoy riding a breaking wave at sunset"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/ocean/">Evolution of Ocean</a></b> · 8 steps<br>
      <sub>Build a sea in eight WebGL2 steps or dive through a 3D breaking wave beside a moored buoy.</sub><br>
      <sub><a href="https://ericeisaman.github.io/fx-lab/ocean/breaker/?view=film&amp;weather=sunset">WebGPU cinema</a> · <a href="https://ericeisaman.github.io/fx-lab/ocean/breaker/?mode=lab&amp;view=slice">Wave section</a></sub><br>
      <sub><a href="./docs/effects/ocean/">Code &amp; notes</a></sub>
    </td>
  </tr>
</table>

### Lighting, Shadows & Materials (10)

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/shadows/"><img src="./docs/thumbs/shadows.jpg" width="260" alt="Evolution of Shadows"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/shadows/">Evolution of Shadows</a></b> · 8 eras<br>
      <sub>Blob discs, Doom 3 stencil volumes, 88² shadow maps, PCSS &amp; stained-glass GI.</sub><br>
      <sub><a href="./docs/effects/shadows/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/AaOwo3sHVRk">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7710043977747107105">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/gi/"><img src="./docs/thumbs/gi.jpg" width="260" alt="Evolution of Global Illumination"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/gi/">Global Illumination</a></b> · WebGPU<br>
      <sub>Quake lightmaps &amp; probe leaks to Voxel Cone Tracing, DDGI &amp; Radiance Cascades.</sub><br>
      <sub><a href="./docs/effects/gi/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/pathtracing/"><img src="./docs/thumbs/pathtracing.jpg" width="260" alt="Evolution of Path Tracing"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/pathtracing/">Path Tracing</a></b> · 8 eras<br>
      <sub>Blinn–Phong &amp; Whitted rays to Monte Carlo MIS, ReSTIR &amp; SVGF denoising.</sub><br>
      <sub><a href="./docs/effects/pathtracing/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/lKV2oTqJ0RU">Short ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/reflections/"><img src="./docs/thumbs/reflections.jpg" width="260" alt="Evolution of Reflections"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/reflections/">Reflections</a></b> · 8 eras<br>
      <sub>Portal mirrors, cubemaps, SSR holes, split-sum IBL &amp; multi-bounce glossy RT.</sub><br>
      <sub><a href="./docs/effects/reflections/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/iRFyw8zfq6U">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7715190995838700833">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/glass/"><img src="./docs/thumbs/glass.jpg" width="260" alt="Evolution of Glass & Caustics"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/glass/">Glass &amp; Caustics</a></b> · 8 eras<br>
      <sub>Flat alpha to Snell refraction, dispersion &amp; 98K spectral caustic photons.</sub><br>
      <sub><a href="./docs/effects/glass/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/T2alevyW7Bo">Short ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/materials/"><img src="./docs/thumbs/materials.jpg" width="260" alt="Material Sandbox"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/materials/">Material Sandbox</a></b> · 6 PBR shaders<br>
      <sub>5 live sliders, draggable softbox &amp; split vs 2005 Phong: clay, brushed steel, flake paint, velvet, titanium.</sub><br>
      <sub><a href="./docs/effects/materials/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/skin/"><img src="./docs/thumbs/skin.jpg" width="260" alt="Evolution of Skin & SSS"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/skin/">Skin &amp; Subsurface Scattering</a></b> · 8 eras<br>
      <sub>Plastic Phong to Dipole BSSRDF, Separable SSS, Burley diffusion &amp; backlit ears.</sub><br>
      <sub><a href="./docs/effects/skin/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/tonemapping/"><img src="./docs/thumbs/tonemapping.jpg" width="260" alt="Evolution of Tone Mapping & HDR"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/tonemapping/">Tone Mapping &amp; HDR</a></b> · 8 eras<br>
      <sub>True RGBA16F neon alley with live EV drag: LDR clip, Reinhard, ACES, AgX &amp; PBR Neutral.</sub><br>
      <sub><a href="./docs/effects/tonemapping/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/surface/"><img src="./docs/thumbs/surface.jpg" width="260" alt="Evolution of Surface Detail"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/surface/">Surface Detail</a></b> · 8 eras<br>
      <sub>Bump, normal &amp; Parallax Occlusion Mapping vs true DX11 displacement &amp; meshlets.</sub><br>
      <sub><a href="./docs/effects/surface/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/H2Bv5oweAuY">Short ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/neon/"><img src="./docs/thumbs/neon.jpg" width="260" alt="Evolution of Neon Lights"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/neon/">Evolution of Neon Lights</a></b> · 5 eras<br>
      <sub>~2002 point light &amp; glow sprite to HDR bloom, LTC area lights, textured lights &amp; shadowed fog.</sub><br>
      <sub><a href="./docs/effects/neon/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7713502669821840679">TikTok ↗</a></sub>
    </td>
    <td colspan="2" align="center" valign="middle">
      <sub><b>Tip:</b> Click inside any lighting scene to drag the sun, aim a softbox, or sweep exposure — and hit <code>S</code> to compare two eras side by side.</sub>
    </td>
  </tr>
</table>

### Stylization, Pixel Art & Non-Photorealistic (12)

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/styles/"><img src="./docs/thumbs/styles.jpg" width="260" alt="28 Game Art Styles Switcher"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/styles/">28 Game Art Styles</a></b> · 28 styles<br>
      <sub>One 3D forest clearing across 28 game art styles with A|B split, 4 cameras &amp; CRT/Ink/12 fps toggles.</sub><br>
      <sub><a href="./docs/effects/styles/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7715412272302017831">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/hd2d/"><img src="./docs/thumbs/hd2d.jpg" width="260" alt="HD-2D Miniature Diorama"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/hd2d/">HD-2D Miniature Diorama</a></b> · 8 steps<br>
      <sub>Pixel normal maps, 12 HDR point lights, bloom &amp; tilt-shift Scheimpflug bokeh.</sub><br>
      <sub><a href="./docs/effects/hd2d/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7711884660711738657">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/splats/"><img src="./docs/thumbs/splats.jpg" width="260" alt="Pixel-Art Gaussian Splats"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/splats/">Pixel-Art Gaussian Splats</a></b> · 5 steps<br>
      <sub>3D Gaussian surfels snapped to a pixel grid with 24-color palette voting &amp; 1 px ink.</sub><br>
      <sub><a href="./docs/effects/splats/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/_XPeSD0esb8">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7709665353000881441">TikTok ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/pixelwave/"><img src="./docs/thumbs/pixelwave.jpg" width="260" alt="Isometric Pixel-Wave Toy"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/pixelwave/">Isometric Pixel-Wave Toy</a></b> · 5 steps<br>
      <sub>2D noise turned into 2:1 isometric voxel waves, click ripples &amp; vinyl sticker outline.</sub><br>
      <sub><a href="./docs/effects/pixelwave/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/ascii/"><img src="./docs/thumbs/ascii.jpg" width="260" alt="3D World-Space ASCII & CRT"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/ascii/">3D World-Space ASCII</a></b> · 8 steps<br>
      <sub>42,000+ instanced 3D glyph billboards that stay razor-sharp even at 7.4× zoom.</sub><br>
      <sub><a href="./docs/effects/ascii/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7711525290803072288">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/pixel3d/"><img src="./docs/thumbs/pixel3d.jpg" width="260" alt="Evolution of 3D Pixel Art"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/pixel3d/">3D Pixel Art</a></b> · 8 eras<br>
      <sub>Voxel Space, DKC sprites, Obra Dinn 1-bit &amp; texel-snapped cameras with a 4× loupe.</sub><br>
      <sub><a href="./docs/effects/pixel3d/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/dithering/"><img src="./docs/thumbs/dithering.jpg" width="260" alt="Evolution of Dithering"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/dithering/">Dithering &amp; 1-Bit Stippling</a></b> · 8 eras<br>
      <sub>Bayer matrices, Floyd–Steinberg, Atkinson, PS1 RGB555 &amp; surface-locked blue noise.</sub><br>
      <sub><a href="./docs/effects/dithering/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7712619170826865953">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/toon/"><img src="./docs/thumbs/toon.jpg" width="260" alt="Evolution of Toon & NPR Shading"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/toon/">Toon &amp; NPR Shading</a></b> · 8 eras<br>
      <sub>Inverted-hull cel, Gooch, Guilty Gear Xrd, Spider-Verse halftones &amp; Kuwahara oil paint.</sub><br>
      <sub><a href="./docs/effects/toon/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/VUr3auxm0PE">Short ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/portals/"><img src="./docs/thumbs/portals.jpg" width="260" alt="Evolution of Portals & Impossible Spaces"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/portals/">Portals &amp; Impossible Spaces</a></b> · 8 eras<br>
      <sub>Build-engine sectors, recursive Portal corridors, non-Euclidean rooms &amp; Viewfinder 3D stamps.</sub><br>
      <sub><a href="./docs/effects/portals/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7714438263750036769">TikTok ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/textures/"><img src="./docs/thumbs/textures.jpg" width="260" alt="Evolution of Texture Mapping"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/textures/">Texture Mapping</a></b> · 8 eras<br>
      <sub>PS1 affine warping, Voodoo bilinear, S3TC 4×4 blocks, 16× AF &amp; MegaTexture streaming.</sub><br>
      <sub><a href="./docs/effects/textures/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7713879529625849121">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/borderlands/"><img src="./docs/thumbs/borderlands.jpg" width="260" alt="Borderlands Graphic-Novel Wasteland"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/borderlands/">Borderlands Wasteland</a></b> · 4 steps<br>
      <sub>Flat cel, red Inverted Hull, 3×3 Sobel edges &amp; triplanar ink hatching on a desert outpost.</sub><br>
      <sub><a href="./docs/effects/borderlands/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7715941675767516449">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/rotoscope/"><img src="./docs/thumbs/rotoscope.jpg" width="260" alt="Rotoscoping & Long-Exposure Motion Study (1989)"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/rotoscope/">Rotoscoping &amp; Long Exposure</a></b> · 5 steps<br>
      <sub>3 stiff frames vs 70 traced frames: long exposure, video peel, running jump &amp; playable 5-room 1989 dungeon.</sub><br>
      <sub><a href="./docs/effects/rotoscope/">Code &amp; notes</a></sub>
    </td>
  </tr>
</table>

### Physics, Animation, Post-FX, Audio & Node Editors (14)

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/cloth/"><img src="./docs/thumbs/cloth.jpg" width="260" alt="Evolution of Cloth"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/cloth/">Evolution of Cloth</a></b> · 8 eras<br>
      <sub>2-frame pixel banners to Verlet springs, velvet sheen, XPBD wrapping &amp; live tearing.</sub><br>
      <sub><a href="./docs/effects/cloth/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/R_xwfoOKS3I">Short ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/fur/"><img src="./docs/thumbs/fur.jpg" width="260" alt="Evolution of Fur"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/fur/">Evolution of Fur</a></b> · 8 eras<br>
      <sub>Shell texturing, Marschner scattering, 30K 3D strands &amp; click-to-pet wind dynamics.</sub><br>
      <sub><a href="./docs/effects/fur/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/PtXzuqlUVnY">Short ↗</a> · <a href="https://www.tiktok.com/@plgamedev/video/7712240016486960417">TikTok ↗</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/destruction/"><img src="./docs/thumbs/destruction.jpg" width="260" alt="Evolution of Destruction & Fracturing"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/destruction/">Destruction &amp; Fracturing</a></b> · WebGPU<br>
      <sub>Blast one watchtower across 8 eras: gib swaps, Geo-Mod, Voronoi &amp; Teardown voxels.</sub><br>
      <sub><a href="./docs/effects/destruction/">Code &amp; notes</a> · <a href="https://www.tiktok.com/@plgamedev/video/7714042487010053415">TikTok ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/collisions/"><img src="./docs/thumbs/collisions.jpg" width="260" alt="Evolution of Collision Detection & Tunneling"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/collisions/">Collisions &amp; Tunneling</a></b> · WebGPU<br>
      <sub>Doom's directional clipping bug, BSP hulls, speculative contacts &amp; 4,096-bullet Swept CCD.</sub><br>
      <sub><a href="./docs/effects/collisions/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/animation/"><img src="./docs/thumbs/animation.jpg" width="260" alt="Evolution of Character Animation"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/animation/">Character Animation</a></b> · 8 eras<br>
      <sub>Rotoscoped sprites, LBS candy-wrapper twist, Foot IK, Dual Quaternions &amp; Motion Matching.</sub><br>
      <sub><a href="./docs/effects/animation/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/aa/"><img src="./docs/thumbs/aa.jpg" width="260" alt="Evolution of Anti-Aliasing & Temporal Upscaling"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/aa/">Anti-Aliasing &amp; Upscaling</a></b> · 8 eras<br>
      <sub>SSAA, MSAA, FXAA, SMAA, TAA ghosting, YCoCg clamping &amp; FSR2/TSR with a 4× loupe.</sub><br>
      <sub><a href="./docs/effects/aa/">Code &amp; notes</a> · <a href="https://www.youtube.com/shorts/hnnVMtLBR6E">Short ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/motionblur/"><img src="./docs/thumbs/motionblur.jpg" width="260" alt="Evolution of Motion Blur"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/motionblur/">Motion Blur</a></b> · 8 eras<br>
      <sub>Frame trails to McGuire TileMax/NeighborMax, Soft-Z depth &amp; live velocity buffer view.</sub><br>
      <sub><a href="./docs/effects/motionblur/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/dof/"><img src="./docs/thumbs/dof.jpg" width="260" alt="Evolution of Depth of Field & Bokeh"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/dof/">Depth of Field &amp; Bokeh</a></b> · 8 eras<br>
      <sub>MGS2 halo bleed to hexagonal apertures, cat's-eye vignetting &amp; 2× anamorphic bokeh.</sub><br>
      <sub><a href="./docs/effects/dof/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/sfxgen/"><img src="./docs/thumbs/sfxgen.jpg" width="260" alt="SFX Generator: Retro Synth vs 3-Layer Sound Design"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/sfxgen/">SFX Lab: Retro vs Layers</a></b> · Web Audio<br>
      <sub>12 game SFX categories comparing 8-bit synthesis against 3-layer sound design &amp; 6 live 3D room IR worlds.</sub><br>
      <sub><a href="./docs/effects/sfxgen/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/shadergraph/"><img src="./docs/thumbs/shadergraph.jpg" width="260" alt="Shader Graph 3D: Visual GLSL Studio"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/shadergraph/">Shader Graph 3D</a></b> · 6 presets<br>
      <sub>Blender/Unreal-style visual GLSL node editor: 21 live nodes with GPU thumbnails, PBR lighting &amp; real vertex displacement.</sub><br>
      <sub><a href="./docs/effects/shadergraph/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/compositor/"><img src="./docs/thumbs/compositor.jpg" width="260" alt="Post-FX Compositor: Multi-Pass FBO Node Graph"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/compositor/">Post-FX Compositor</a></b> · 6 presets<br>
      <sub>Nuke/Fusion-style multi-pass WebGL2 FBO graph: branch live 3D scenes through Bloom, Sobel, Cel, Bayer Dither, Kuwahara, VHS &amp; CRT.</sub><br>
      <sub><a href="./docs/effects/compositor/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/texgraph/"><img src="./docs/thumbs/texgraph.jpg" width="260" alt="Texture Studio: Seamless Procedural PBR Node Graph"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/texgraph/">Texture Studio (PBR)</a></b> · 6 presets<br>
      <sub>Substance/Werkkzeug-style seamless procedural texture graph: periodic FBM, Voronoi, Bricks, Hex, Normal baker &amp; PBR PNG export.</sub><br>
      <sub><a href="./docs/effects/texgraph/">Code &amp; notes</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/music/"><img src="./docs/thumbs/music.jpg" width="260" alt="Music Lab: 80s Synthwave & Live AI Mixer (WebMCP)"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/music/">Music Lab: 80s Synthwave</a></b> · Web Audio + WebMCP<br>
      <sub>5-track 100 BPM nostalgic 80s synthwave with MIT multi-samples, gated reverb drums, 8-bit A|B split &amp; live AI remixing.</sub><br>
      <sub><a href="./docs/effects/music/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="https://ericeisaman.github.io/fx-lab/citadel/"><img src="./docs/thumbs/citadel.jpg" width="260" alt="Citadel Choir in an underground cathedral"></a><br>
      <b><a href="https://ericeisaman.github.io/fx-lab/citadel/">Citadel Choir</a></b> · Web Audio + WebGL2<br>
      <sub>Hear a solo voice grow into a stadium choir and explore the cathedral from different camera angles.</sub><br>
      <sub><a href="./docs/effects/citadel/">Code &amp; notes</a></sub>
    </td>
    <td align="center" width="33%" valign="middle">
      <sub><b>Visual Node Graph Suite:</b> Shared zero-dependency graph studio (<code>docs/src/node-graph/</code>) with live GPU node thumbnails, Undo/Redo, Auto-Layout, GLSL code viewer, PBR PNG export, and URL sharing.</sub>
    </td>
  </tr>
</table>

---

## Controls

| Input | Action |
| --- | --- |
| **Drag** / **Scroll** | Orbit camera / zoom (`R` or double-click resets) |
| **`←` / `→`** | Step backward / forward across eras, passes, or styles |
| **`S`** or drag divider | Toggle & slide live before/after split comparison |
| **`E`** / **`1`–`9`** | Open effects catalog / jump directly to an effect |
| **Click scene** | Interact (ripples, aim sun, fire shell, move focus, pet fur…) |
| **`Space`** · **`M`** · **`B`** | Pause/resume · Web Audio SFX · background music |

---

## Running locally

No `npm install`, no bundler — just serve `docs/`:

```sh
python3 -m http.server 8080 --directory docs
```

Then open <http://localhost:8080/>.

For Ocean, open the [WebGL2 lessons](http://localhost:8080/ocean/) or the [WebGPU camera flight](http://localhost:8080/ocean/breaker/?view=film&weather=sunset). Press **M** for sound, **V** to change the view and **Space** to pause. The [Ocean notes](./docs/effects/ocean/README.md) cover the solver, controls, tests and GPU profiler.

<details>
<summary><b>Project layout</b> (all 47 self-contained effect modules)</summary>

```text
docs/
├── index.html          # Root shell (clean routes: /styles/, /fire/, /water/, …, /rotoscope/)
├── src/                # App shell, bilingual catalog, WebGL2 utilities, Web Audio engine
├── thumbs/             # Per-effect preview thumbnails
└── effects/<id>/       # Self-contained shader + simulation + renderer + README.md
```

WebGPU compute demos (`gi`, `destruction`, `collisions`, `volcano`, `lava`) ship both WGSL compute pipelines and automatic WebGL2 fallbacks (`?renderer=webgl2`).

Ocean keeps the WebGPU simulation in `docs/effects/ocean/flip/` with its own player at `/ocean/breaker/`. Browsers without a WebGPU adapter return to the WebGL2 lesson.

</details>

---

## More interactive labs from [Sigma Scholars Studio](https://ericeisaman.github.io/fx-lab)

- **[Game Design Codex (GDC)](https://github.com/ericeisaman/gdc)** — 47 playable 3D mini-games exposing hidden game-design tricks (Coyote Time, Hitstop, Soft-Body Punch, GGPO Rollback, GOAP, AI Director…)
- **[Lumen Lab](https://github.com/ericeisaman/silnik3d-od-zera/tree/main/docs/lumen-lab)** — 40 years of light and shadow in one single WebGL2 scene
- **[Neon Canal (Demko)](https://github.com/ericeisaman/silnik3d-od-zera/tree/main/demko)** — 3D C++ / WebAssembly / Metal neon racer
- **[Silnik 3D w C++ od zera](https://github.com/ericeisaman/silnik3d-od-zera)** — building a 3D C++ & OpenGL engine from an empty folder

## License

Code and procedural assets are licensed under MIT — see [LICENSE](./LICENSE).

**Exception:** Audio files under [`docs/audio-pack-eleven/`](./docs/audio-pack-eleven/LICENSE) are **not** covered by the MIT license. They are All Rights Reserved, bundled solely for playback inside the interactive web app, and may not be reused or redistributed. Public impulse responses under [`docs/audio-pack/`](./docs/audio-pack/LICENSE-SAMPLES.md) carry their own per-file license notices.
