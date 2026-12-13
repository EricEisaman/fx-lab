<div align="center">

# Rotoscoping & Long-Exposure Motion Study (1989)

**Why 8–11 traced frames feel human while 3 stiff frames feel robotic — live chronophotography, 1:1 video-to-pixel peel, an onion-skin light table, a sticky-split broad jump, and a complete playable 5-room 1989 2.5D VGA dungeon powered by 70 animation frames.**

[**Play 5-Room Dungeon ↗**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=5) · [Launch Motion Study ↗](https://ericeisaman.github.io/fx-lab/rotoscope/) · [Split-Screen Compare ↗](https://ericeisaman.github.io/fx-lab/rotoscope/?split=1) · [All 38 FX Lab effects](../../../README.md) · [Sigma Scholars Studio](https://ericeisaman.github.io/fx-lab)

<br>

<a href="https://ericeisaman.github.io/fx-lab/rotoscope/?step=5">
  <img src="./preview-dungeon.png" alt="Playable 1989 2.5D VGA dungeon — overhead sword parry clash against the Crimson Palace Guard" width="760">
</a>

*`←` / `→` run & 180° skid-turn · `Space` jump / slash · `↑` climb / parry · `S` live 3-frame vs 70-frame split · `R` restart.*

</div>

---

> **Original reconstruction:** Zero game assets, sprites, box art, or VHS frames from *Prince of Persia* are used anywhere in this module. All 70 frames are freshly built ASCII pixel grids (`48×56` and `76×56`, `46 px` standing height) running on a zero-dependency Canvas 2D / WebGL2 renderer.

---

## All 5 interactive steps

Click any step to open it directly in the browser, or press `S` inside the sandbox to drag the live comparison divider.

| # | Tag | Step | What to look for |
|---:|---|---|---|
| 1 | **1989** | [**Long Exposure Split**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=1&split=1) | Same camera and scroll speed on both sides. Left: 3 stiff frames leave a ruler-flat mechanical comb with zero head bob. Right: 8 traced sprint frames trace a forward-leaning stride arc and natural vertical head-bob wave. |
| 2 | **TRACE** | [**Live Video → Pixels → Peel**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=2) | Plays the 8 moving reference frames live, locks the 1:1 pixel contour and 46 px linen sprite straight onto the runner's body, then peels the background plate away to leave pure pixel art. |
| 3 | **8 FRAMES** | [**Onion Skin & Run Loop**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=3) | Animator's light table fanning all 8 sprint poses left-to-right with vertical bob preserved, then snapping into a full-speed live sprint loop with warm long-exposure motion trails. |
| 4 | **11 FRAMES** | [**Running Jump (Sticky Split)**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=4) | The split divider rides pinned directly to the jumper across the chasm: left shows a 1-frame linear jump, right shows the 11-frame broad-jump parabola and deep barefoot crouch landing. Drag horizontally to shift the divider relative to the runner. |
| 5 | **PLAY** | [**Playable 1989 2.5D Dungeon**](https://ericeisaman.github.io/fx-lab/rotoscope/?step=5) | Complete 5-room oblique DOS VGA dungeon powered by all 70 frames — sprint, skid-turn 180°, jump spike chasms, catch ledges by your fingertips, climb 32 px stone terraces, drink the ruby elixir, pass steel chomper jaws, and duel the Crimson Palace Guard. Toggle `Split (S)` live mid-gameplay to compare against 3 stiff frames! |

<div align="center">
  <a href="https://ericeisaman.github.io/fx-lab/rotoscope/?step=1&split=1">
    <img src="../../thumbs/rotoscope.jpg" alt="Long-exposure chronophotography comparing 3 stiff frames against 8 traced sprint frames" width="640">
  </a><br>
  <sub>Step 1: Long-exposure chronophotography — 3 stiff frames (flat comb) vs 8 traced frames (head-bob wave &amp; forward drive).</sub>
</div>

---

## The 5-room 1989 2.5D dungeon (Step 5)

Built as a compact, repeatable ~20-second skill run with optional **Watch Demo** autopilot (takes over live and yields the instant you press any movement/action key):

| Room | Layout & Mechanics |
|---:|---|
| **1. Cell Corridor** | Barred dungeon window, flickering wall torches, and the first steel spike chasm (`[252..328]`). |
| **2. Raised Terrace** | Solid `32 px` raised stone block climbable from both sides, timed floor spikes, and **Pressure Plate #1** raising **Portcullis #1**. |
| **3. Crumbling Bridge** | 3 loose floor tiles that rattle and drop after you step on them, Chasm #2, and the **Ruby Elixir** (`+1` life triangle with full kneeling pickup & gulp animation). |
| **4. Guard Chamber** | Clanging steel **Chomper** jaws, a live **Sword Duel vs the Crimson Palace Guard** (en-garde footwork, thrust lunges, overhead parry stun & counter-slash, and full collapse), **Pressure Plate #2** (12 s exit gate timer), and Chasm #3. |
| **5. Exit Terrace** | Final `32 px` stone climb, the Grand Exit Portcullis, and the sunlit pointed Persian staircase (`DUNGEON ESCAPED!`). |

---

## All 70 animation frames

Every action shares the exact same `46 px` standing proportions, luminous cream linen (`#ffffdb`), 1 px trailing fold shadow (`#dbbaa2`), terracotta waist sash (`#b27161`), bare arms/feet (`#df826d`), and golden hair crown (`#ba9200`).

<div align="center">
  <a href="./sprite-atlas.png">
    <img src="./sprite-atlas.png" alt="Full 70-frame pixel sprite sheet for FX Lab #38 plus 4 stiff comparison sprites" width="760">
  </a>
</div>

| Set | Frames | Grid | Role in the sandbox |
|---|---:|---|---|
| `RUN_SPRITES` | 8 | `48×56` | Full sprint loop (Steps 1–5), locked 1:1 to `RUN_VIDEO_STRIP_URI` in Step 2. |
| `JUMP_SPRITES` | 11 | `48×56` | Running broad jump from takeoff gather through mid-air stride to landing crouch (Steps 4–5). |
| `IDLE_SPRITE` | 1 | `48×56` | Poised ready stance on flat stone. |
| `RISE_SPRITES` | 5 | `48×56` | Smooth crouch-to-sprint launch connecting `JUMP[10]` / `CLIMB[10]` directly into `RUN[0]`. |
| `TURN_SPRITES` | 7 | `48×56` | Interruptible 180° barefoot skid brake and 3/4 pivot. |
| `CLIMB_SPRITES` | 11 | `48×56` | Continuous ledge reach, outside-wall hang, mid pull-up, straight-arm press, and top perch (`ledgeOffX` / `ledgeOffY` locked to the stone corner). |
| `SWORD_GUARD_SPRITES` | 4 | `76×56` | Draw sword → classic *En-Garde* breathing stance (`anchorX = 24`). |
| `SWORD_ATTACK_SPRITES` | 5 | `76×56` | Wind-up → full fencing lunge → recovery. |
| `SWORD_PARRY_SPRITES` | 3 | `76×56` | High overhead steel block deflecting downward strikes. |
| `DEATH_SPRITES` | 8 | `76×56` | Continuous backward collapse onto stone (`anchorX = 38`), shared by both Prince and Guard. |
| `DRINK_SPRITES` | 7 | `48×56` | Kneeling pickup → head-back ruby flask gulp → restored stance. |
| `STIFF_*` *(compare)* | 4 | `48×56` | 3 stiff run frames + 1 stiff jump frame rendered on the left side whenever `Split (S)` is active. |

---

## Under the hood

- **Zero-slide stride calibration:** `RUN_SPEED = 116 px/s` is matched directly to `RUN_CYCLE_SEC = 0.7234 s` (`0.68 / 0.94`) with per-frame phase weights (`[0.95, 1.05, 1.00, 1.05, ...]`), keeping bare soles anchored to the stone deck with zero moonwalking.
- **2.5D Oblique DOS VGA projection:** The dungeon renders onto a crisp `320×180` logical pixel buffer (`12 px` oblique floor depth, cool-slate VGA brick palette, integer-scaled `4×` on `1440×900` with `imageSmoothingEnabled = false`).
- **Single-rig palette remapping:** The Prince (`HERO_PAL`) and Crimson Palace Guard (`GUARD_PAL` — crimson tunic `#a62943`, deep fold `#6b152a`, gold sash `#eab834`, white turban `#f4efe4`) are rasterized from the exact same ASCII sprite grids.
- **Ledge-locked climbing with 0 px wall penetration:** Each frame of `CLIMB_SPRITES` carries explicit `(ledgeOffX, ledgeOffY)` offsets relative to the stone corner so gripping hands stay pinned to the lip, legs remain strictly outside the masonry wall on frames `#0–#6`, mid-air fingertip catches start cleanly at frame `#2`, and frame `#10` hands off into `RISE[0]` with zero vertical or horizontal snap.
- **Responsive controls & Web Audio foley:** Velocity-driven physics with `0.13 s` coyote time, `0.16 s` jump/slash/parry input buffering, interruptible skid turns, and synthesized retro Web Audio SFX (barefoot stone steps, steel clashes, chomper snap, portcullis winch, ruby elixir chime).

---

## Controls

- **Move / Skid-Turn:** `←` / `→` or `A` / `D`
- **Jump / Ledge-Climb / Slash:** `Space` (jumps in corridors, climbs when facing a terrace, slashes in sword duels)
- **Climb / High Parry:** `↑` or `W` (also raises overhead sword guard in duels)
- **Live Before/After Split:** `S` or click `Split` (compares 3 stiff frames vs 70 traced frames live mid-game)
- **Autopilot Demo / Restart:** click `Watch Demo` to watch a full 5-room run · press `R` to restart
- **Mobile / Touch:** responsive multitouch buttons (`◀` `▶` `JUMP` / `PARRY` `SLASH` `↻`)

---

## Historical context & references

- **Rotoscoping (1915):** Max Fleischer filed the rotoscope patent in 1915 (*Prince of Persia* did not invent rotoscoping; it brought frame-by-frame live-action silhouette tracing to 8-bit personal-computer games).
- **Apple II frame counts (1989):** In 1985 Jordan Mechner filmed his brother David running and jumping on VHS and traced the frames onto the Apple II. In the released Apple II source code ([`github.com/jmechner/Prince-of-Persia-Apple-II`](https://github.com/jmechner/Prince-of-Persia-Apple-II)), the run loop is **8 frames**, the running jump is **11 frames**, and the standing jump is **18 frames**.

---

## Files in this folder

- [`sprites.js`](./sprites.js) — Self-contained ASCII pixel grids for all 70 animation frames (plus 4 stiff comparison sprites), measured jump arc metadata (`headX`, `headY`, `srcCx`, `liftPx`), climb ledge offsets, and embedded reference strips for Step 2.
- [`dungeon.js`](./dungeon.js) — Complete 5-room 1989 2.5D oblique VGA dungeon engine: physics, collision, ledge grab/climb, crumbling tiles, traps, Palace Guard fencing AI, palette-remapped renderer, HUD, touch UI, autopilot demo, and procedural Web Audio foley.
- [`renderer.js`](./renderer.js) — Canvas 2D chronophotography, live 1:1 video-to-pixel peel, onion-skin light table, and sticky-split broad jump renderer for Steps 1–4.
- [`index.js`](./index.js) — Zero-dependency WebGL2 nearest-neighbor texture blit wrapper routing Steps 1–4 (`renderer.js`) and Step 5 (`dungeon.js`) inside FX Lab's shell.
- [`preview-dungeon.png`](./preview-dungeon.png) · [`sprite-atlas.png`](./sprite-atlas.png) — Compact indexed PNG previews embedded above.
