// FX Lab #39: Music Lab — Full-Viewport Web Audio DAW Studio (ZERO 3D scenes).
// - Authentic dark studio DAW: Transport LCD + Live Oscilloscope/Spectrum + 5-Track 8-Bar Arrangement Timeline
//   + Interactive Step Sequencer / Bass Grid / Chord Editor / Scale-Locked Piano Roll + 80s Analog FX Rack
//   + Playable 2-Octave MIT Sample Keyboard.
// - Default track: 80s Synthwave, 100 BPM, 8 bars (~19.2 s loop), warm analog pads, gated reverb drums, slow arp.
// - 3-Way AI Live Mixing: WebMCP (exposeWebMcp), FX Lab Mascot, and Claude in Chrome / DOM / window.FXLAB.music.
// Zero external dependencies. Zero audio export (settings-only share URL).

import { MUSIC_PRESETS, TRACK_META, INSTRUMENTS, DRUM_KITS, CHORD_MOODS, ARP_STYLES } from "./presets.js?v=26";
import { createMusicEngine, midiToName } from "./engine.js?v=28";
import { createMusicTools } from "./tools.js?v=28";
import { startStudioExport, pickVideoMimeType } from "./exporter.js?v=26";
import { createVariantQuizController } from "./variants.js?v=27";
import { clamp } from "../../src/gl-utils.js";

const IR_OPTIONS = [
  { id: "synth_city",       label: "Neon Alley" },
  { id: "synth_hall",       label: "Cathedral Hall" },
  { id: "synth_small_room", label: "Tight Studio" },
  { id: "synth_cave",       label: "Deep Cave" },
  { id: "synth_canyon",     label: "Alpine Canyon" },
  { id: "synth_open_field", label: "Open Air" },
];

const CHORD_PALETTE = [
  "Dm7", "C", "Gm7", "Am7",
  "Am9", "Fmaj7", "Cmaj7", "G6", "Dm9", "Em7", "E7sus4",
  "Fm9", "Dbmaj7", "Abmaj7", "Eb6", "Bbm9", "C7sus4",
  "Cmaj9", "Fmaj9", "D6", "Bm7", "Dsus4", "Bbmaj7", "A7sus4",
];

const MOOD_LABELS = {
  midnight:  ["Midnight Recall", "Midnight Recall"],
  nostalgic: ["Nostalgic 80s",   "Nostalgia 80s"],
  dreamier:  ["Dreamier",        "Senny"],
  darker:    ["Darker Outrun",   "Mroczny"],
  uplifting: ["Uplifting",       "Jasny"],
  dorian:    ["Dorian",          "Dorycki"],
  trance:    ["Euphoric Trance", "Trance"],
  techno:    ["Dark Techno",     "Techno"],
};

const ARP_LABELS = {
  midnight8: ["Midnight 8th",  "Midnight 8-mki"],
  slow8:     ["Slow 8th",      "Wolne 8-mki"],
  dreamy:    ["Dreamy Wave",   "Senna fala"],
  driving16: ["16th Outrun",   "16-tki Outrun"],
  trance16:  ["Trance 16th",   "Trance 16-tki"],
  rolling16: ["Rolling 16th",  "Rolling 16-tki"],
  sparse:    ["Sparse",        "Rzadkie"],
  off:       ["Off",           "Wył."],
};

const DRUM_ROWS = [
  { key: "kick",   label: "Kick",          color: "#fb7185" },
  { key: "snare",  label: "Snare (Gated)", color: "#f43f5e" },
  { key: "clap",   label: "Clap",          color: "#e879f9" },
  { key: "hat",    label: "Hi-Hat",        color: "#fda4af" },
  { key: "crash",  label: "Crash",         color: "#38bdf8" },
  { key: "tom",    label: "Tom",           color: "#fb923c" },
  { key: "ride",   label: "Ride",          color: "#22d3ee" },
  { key: "shaker", label: "Shaker",        color: "#a3e635" },
];

const TRANS_BADGE = {
  riser: "↗",
  impact: "★",
  downlifter: "↘",
  snare_roll: "≡",
  reverse_crash: "«",
  tape_stop: "⏹",
};

const KEYMAP_NOTES = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72,
  o: 73, l: 74, p: 75, ";": 76,
};

const CSS_ID = "fx-music-daw-style";
const DAW_CSS = `
body.is-music-lab:not(.is-music-card-open) #card,
body.is-music-lab #splitUi { display:none!important; }
body.is-music-lab.is-music-card-open .stage { z-index:28!important; }
body.is-music-lab.is-music-card-open #card {
  position:fixed!important; left:14px!important; bottom:62px!important; z-index:28!important;
  margin:0!important; max-width:min(440px, calc(100vw - 28px))!important;
  animation:dawCardIn .22s ease-out;
}
body.is-music-lab.is-music-card-open #card .row { display:none!important; }
@keyframes dawCardIn{ from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
body.is-music-lab #c { pointer-events:none!important; }
@media (min-width: 900px){
  body.is-music-lab .ask{ bottom:8px!important; right:16px!important; }
  body.is-music-lab .ask-open{ padding:7px 14px 7px 10px!important; font-size:13.5px!important; }
}

.daw-root{
  position:fixed;
  top:56px; left:12px; right:12px; bottom:56px;
  z-index:8;
  display:flex; flex-direction:column; gap:8px;
  font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  color:#e2e8f0;
  pointer-events:auto;
  user-select:none;
}
.daw-root[hidden]{display:none!important}
.daw-root button{
  box-shadow:none!important;
  min-height:0!important;
  transform:none!important;
  font-family:inherit;
}

/* 1. Top Studio Transport Bar */
.daw-top{
  flex:none;
  display:flex; align-items:center; gap:4px; flex-wrap:nowrap;
  background:#111624;
  border:1px solid #242d42;
  border-radius:12px;
  padding:5px 7px;
  box-shadow:0 8px 24px rgba(0,0,0,.35);
  overflow-x:auto; scrollbar-width:none;
}
.daw-top::-webkit-scrollbar{display:none}
.daw-top > *{flex:none; white-space:nowrap}
.daw-top > .daw-spacer{flex:1 1 auto}
.daw-btn-play{
  appearance:none; border:0; border-radius:8px; padding:6px 10px;
  background:linear-gradient(135deg,#38bdf8,#6366f1); color:#040814;
  font:800 11.5px/1 inherit; cursor:pointer; display:inline-flex; align-items:center; gap:5px;
}
.daw-btn-play:hover{filter:brightness(1.08)}
.daw-btn-play.is-playing{background:linear-gradient(135deg,#34d399,#22d3ee)}
.daw-btn-sec{
  appearance:none; border:1px solid #2c3650; background:#181f33; color:#cbd5e1;
  border-radius:7px; padding:5px 7px; font:600 10.5px/1 inherit; cursor:pointer;
  text-decoration:none; display:inline-flex; align-items:center; gap:4px;
}
.daw-btn-sec:hover{background:#222c46; border-color:#475569; color:#fff; text-decoration:none}
.daw-btn-src{color:#5eead4; border-color:#1e4d4b}
.daw-btn-src:hover{background:#12343b; border-color:#2dd4bf; color:#ccfbf1}
.daw-btn-sec[aria-pressed="true"]{background:#1e3a5f; border-color:#38bdf8; color:#fff}
.daw-btn-sec:disabled{opacity:.38; cursor:default}
.daw-btn-rec{color:#fb7185; border-color:#5b2333}
.daw-btn-rec[aria-pressed="true"]{background:#be123c; border-color:#fb7185; color:#fff; box-shadow:0 0 10px rgba(244,63,94,.55)!important}
.daw-btn-loop[aria-pressed="true"]{background:#4c1d95; border-color:#c084fc; color:#f3e8ff}
.daw-modal-backdrop{
  position:fixed; inset:0; z-index:40; background:rgba(4,7,14,.72);
  display:flex; align-items:center; justify-content:center; padding:16px;
}
.daw-modal-backdrop[hidden]{display:none!important}
.daw-modal{
  width:min(540px, 95vw); max-height:82vh; overflow:auto;
  background:#111624; border:1px solid #2e3a57; border-radius:14px; padding:14px 16px;
  color:#e2e8f0; display:flex; flex-direction:column; gap:10px;
  box-shadow:0 20px 50px rgba(0,0,0,.6);
}
.daw-modal h3{margin:0; font:800 14px/1.2 inherit; display:flex; align-items:center; justify-content:space-between}
.daw-modal textarea{
  width:100%; height:110px; background:#080b13; color:#cbd5e1; border:1px solid #242e47;
  border-radius:8px; padding:8px; font:600 11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace; resize:vertical;
}
.daw-modal input[type="text"]{
  flex:1; background:#080b13; color:#f8fafc; border:1px solid #2c3650; border-radius:7px; padding:6px 9px; font:600 12px/1 inherit;
}
.daw-slot-row{
  display:flex; align-items:center; gap:6px; padding:6px 8px; border-radius:7px;
  background:#0c111e; border:1px solid #222b40; font-size:11.5px;
}
.daw-slot-row b{flex:1; color:#f1f5f9}
.daw-slot-row span{font:600 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#64748b}

.daw-lcd{
  display:flex; align-items:center; gap:6px;
  background:#080b13; border:1px solid #222b40; border-radius:8px;
  padding:5px 9px;
  font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#7dd3fc; white-space:nowrap;
}
.daw-lcd b{color:#f8fafc}
.daw-lcd .daw-chord-lcd{color:#c084fc}

.daw-bpm{
  display:inline-flex; align-items:center; gap:4px;
  background:#0b101d; border:1px solid #242e47; border-radius:8px;
  padding:3px 6px; font:700 11.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
}
.daw-bpm button{
  width:20px; height:20px; padding:0; border:0; border-radius:5px;
  background:#1b2338; color:#e2e8f0; cursor:pointer; font:700 12px/1 inherit;
}
.daw-bpm button:hover{background:#38bdf8; color:#040814}

.daw-scope{
  width:56px; height:26px; border-radius:7px;
  background:#080b13; border:1px solid #222b40; display:block; flex:none;
}

.daw-title-wrap{
  display:inline-flex; align-items:center; gap:5px;
  background:#0b101d; border:1px solid #26324d; border-radius:8px;
  padding:3px 8px; height:27px; transition:border-color .16s, box-shadow .16s, width .16s;
  cursor:text;
}
.daw-title-wrap:hover{border-color:#3b4d74}
.daw-title-wrap:focus-within{border-color:#38bdf8; box-shadow:0 0 0 2px rgba(56,189,248,.18)}
.daw-title-ico{font:700 11px/1 inherit; color:#38bdf8; opacity:.85; flex:none}
.daw-title-in{
  width:116px; min-width:84px; max-width:176px;
  border:0; outline:0; background:transparent; color:#f8fafc;
  font:700 11.5px/1.1 inherit; padding:0; text-overflow:ellipsis;
  transition:width .16s;
}
.daw-title-in:focus{width:168px}
.daw-title-in::placeholder{color:#64748b; font-weight:600}

.daw-btn-new{
  background:linear-gradient(135deg, rgba(16,185,129,.18), rgba(56,189,248,.16));
  border-color:rgba(52,211,153,.45); color:#6ee7b7; font-weight:700;
}
.daw-btn-new:hover{
  background:linear-gradient(135deg, rgba(16,185,129,.3), rgba(56,189,248,.26));
  border-color:#34d399; color:#fff;
}
.daw-btn-exp{
  background:rgba(139,92,246,.14); border-color:rgba(167,139,250,.45); color:#ddd6fe; font-weight:700;
}
.daw-btn-exp:hover{background:rgba(139,92,246,.28); border-color:#c084fc; color:#fff}
.daw-exp-cards{display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:7px}
@media (max-width:560px){ .daw-exp-cards{grid-template-columns:1fr} }
.daw-exp-card{
  display:flex; flex-direction:column; gap:4px; text-align:left; min-width:0; overflow:hidden;
  padding:10px; border-radius:10px; background:#0d1323; border:1px solid #25324f;
  color:#cbd5e1; cursor:pointer; transition:all .14s; white-space:normal;
}
.daw-exp-card:hover{background:#151e34; border-color:#64748b; color:#fff}
.daw-exp-card[aria-pressed="true"]{
  background:linear-gradient(145deg, rgba(56,189,248,.18), rgba(168,85,247,.16));
  border-color:#38bdf8; color:#fff; box-shadow:0 0 0 1px rgba(56,189,248,.25);
}
.daw-exp-card b{font:800 13px/1.15 inherit; color:#f8fafc; white-space:normal}
.daw-exp-card span{font:600 10.5px/1.3 inherit; color:#94a3b8; white-space:normal; word-break:break-word}
.daw-exp-bar{width:100%; height:8px; border-radius:99px; background:#090d18; overflow:hidden; border:1px solid #202b44}
.daw-exp-bar-fill{width:0%; height:100%; background:linear-gradient(90deg,#38bdf8,#a855f7); transition:width .15s}

.daw-seg{
  display:inline-flex; padding:2px; border-radius:8px;
  background:#0a0e19; border:1px solid #242e47;
}
.daw-seg button{
  border:0; background:transparent; color:#94a3b8;
  padding:4px 7px; border-radius:6px; font:700 10.5px/1 inherit; cursor:pointer;
}
.daw-seg button[aria-pressed="true"]{background:#38bdf8; color:#050814}
.daw-seg button.is-add{color:#7dd3fc; border-left:1px solid #242e47; border-radius:0 6px 6px 0; padding:5px 7px}
.daw-seg button.is-add:hover:not(:disabled){background:#132a44; color:#fff}
.daw-seg button.is-add:disabled{opacity:.4; cursor:default}
.daw-seg button.is-trim{color:#94a3b8; padding:5px 6px}
.daw-seg button.is-trim:hover{background:#3b1522; color:#fda4af}

.daw-spacer{flex:1}

.daw-mcp{
  display:inline-flex; align-items:center; gap:6px;
  padding:5px 10px; border-radius:999px;
  background:#0e1b30; border:1px solid #38bdf866;
  font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#bae6fd;
  cursor:pointer; transition:border-color .2s,color .2s,box-shadow .2s,background .2s;
}
.daw-mcp:hover{background:#162947; border-color:#38bdf8; color:#fff}
.daw-mcp .dot{width:7px; height:7px; border-radius:50%; background:#38bdf8}
.daw-mcp.is-live .dot{background:#34d399; box-shadow:0 0 8px #34d399}
.daw-mcp.is-flash{border-color:#38bdf8; color:#fff; box-shadow:0 0 14px rgba(56,189,248,.45)}

/* Sleek dismissible AI Agent Co-Producer Hint Bar */
.daw-ai-banner{
  flex:none;
  display:flex; align-items:center; gap:8px;
  padding:5px 10px; border-radius:10px;
  background:linear-gradient(90deg, rgba(14,32,58,.92), rgba(32,20,58,.88));
  border:1px solid rgba(56,189,248,.32);
  font-size:11.5px; line-height:1.25; color:#cbd5e1;
}
.daw-ai-banner[hidden]{display:none!important}
.daw-ai-banner strong{color:#7dd3fc; font-weight:700}
.daw-ai-banner .daw-ai-msg{flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.daw-ai-banner .daw-ai-x{
  border:0; background:transparent; color:#64748b; cursor:pointer; font:700 13px/1 inherit; padding:2px 5px; border-radius:4px;
}
.daw-ai-banner .daw-ai-x:hover{color:#fff; background:rgba(255,255,255,.08)}

/* Progressive-disclosure Studio Tools Popover */
.daw-menu-pop{
  position:fixed; top:102px; right:16px; z-index:35;
  width:236px; padding:6px; border-radius:11px;
  background:#111726; border:1px solid #2e3b59;
  box-shadow:0 16px 40px rgba(0,0,0,.55);
  display:flex; flex-direction:column; gap:3px;
}
.daw-menu-pop[hidden]{display:none!important}
.daw-menu-item{
  display:flex; align-items:center; justify-content:space-between; gap:8px;
  width:100%; padding:7px 9px; border-radius:7px; border:0;
  background:transparent; color:#cbd5e1; font:600 11.5px/1.1 inherit;
  cursor:pointer; text-align:left; text-decoration:none;
}
.daw-menu-item:hover:not(:disabled){background:#1c2740; color:#fff}
.daw-menu-item:disabled{opacity:.38; cursor:default}
.daw-menu-item[aria-pressed="true"]{background:#1e3a5f; color:#7dd3fc}
.daw-menu-item.is-rec[aria-pressed="true"]{background:#7f1d1d; color:#fecdd3}
.daw-menu-sep{height:1px; background:#232d45; margin:3px 4px}
.daw-menu-kbd{font:600 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#64748b}

.daw-prompt-card{
  background:#0b101d; border:1px solid #242f4a; border-radius:9px; padding:8px 10px;
  display:flex; flex-direction:column; gap:5px;
}
.daw-prompt-card .daw-pr-head{display:flex; align-items:center; justify-content:space-between; font-size:11px; font-weight:700; color:#7dd3fc}
.daw-prompt-card p{margin:0; font-size:11.5px; line-height:1.4; color:#cbd5e1; user-select:text}

/* 1b. Interactive Full-Song Minimap & Follow Playhead Bar */
.daw-minimap-bar{
  flex:none;
  display:flex; align-items:center; gap:8px;
  padding:4px 8px; border-radius:10px;
  background:#0d1322; border:1px solid #222c44;
  height:40px; box-sizing:border-box;
}
.daw-mm-ctrls{display:flex; align-items:center; gap:5px; flex:none}
.daw-mm-btn{
  appearance:none; border:1px solid #2b3856; background:#141d32; color:#94a3b8;
  border-radius:7px; padding:5px 8px; font:700 10.5px/1 inherit; cursor:pointer;
  display:inline-flex; align-items:center; gap:4px; white-space:nowrap;
}
.daw-mm-btn:hover{background:#1c2946; color:#fff; border-color:#475569}
.daw-mm-btn[aria-pressed="true"]{background:#12304d; border-color:#38bdf8; color:#bae6fd}
.daw-mm-btn.is-quiz{border-color:#a855f766; color:#e9d5ff; background:#1c1433}
.daw-mm-btn.is-quiz:hover{background:#2d1c52; border-color:#c084fc; color:#fff}
.daw-mm-wrap{
  position:relative; flex:1; min-width:0; height:30px;
  border-radius:7px; overflow:hidden;
  background:#070b14; border:1px solid #1e2840;
  cursor:pointer; touch-action:none;
}
.daw-mm-canvas{width:100%; height:100%; display:block}

/* 2. Multi-Track Arrangement Timeline (smooth horizontal + vertical scroll for up to 17 tracks & 128 bars!) */
.daw-arrange{
  flex:1 1 0; min-height:175px;
  display:flex; flex-direction:column;
  background:#0f1421;
  border:1px solid #232c42;
  border-radius:12px;
  overflow:auto;
  position:relative;
  scrollbar-width:thin;
  scrollbar-color:#334155 #0a0f1c;
}
.daw-arrange::-webkit-scrollbar{width:9px; height:9px}
.daw-arrange::-webkit-scrollbar-track{background:#0a0f1c; border-radius:6px}
.daw-arrange::-webkit-scrollbar-thumb{background:#2a3854; border-radius:6px; border:2px solid #0a0f1c}
.daw-arrange::-webkit-scrollbar-thumb:hover{background:#38bdf8}
.daw-arrange::-webkit-scrollbar-corner{background:#0a0f1c}
.daw-arrange-inner{
  display:flex; flex-direction:column;
  min-width:100%;
  width:max(100%, calc(268px + var(--daw-bars, 8) * 68px));
  min-height:100%;
}
.daw-ruler-row{
  flex:none;
  position:sticky; top:0; z-index:6;
  display:grid; grid-template-columns:268px minmax(0,1fr);
  background:#131929;
  border-bottom:1px solid #232c42;
  height:30px;
}
.daw-ruler-left{
  position:sticky; left:0; z-index:8;
  background:#131929;
  display:flex; align-items:center; justify-content:space-between; gap:5px;
  padding:0 7px 0 9px; border-right:1px solid #232c42;
  font:700 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#64748b; text-transform:uppercase; letter-spacing:.04em;
}
.daw-add-track{
  appearance:none; border:1px solid #38bdf8; background:#0f2842; color:#7dd3fc;
  border-radius:6px; padding:4px 8px; font:800 10px/1 inherit; letter-spacing:.02em;
  text-transform:none; cursor:pointer; flex:none;
}
.daw-add-track:hover:not(:disabled){background:#38bdf8; color:#040814}
.daw-add-track:disabled{opacity:.42; cursor:default; border-color:#334155; color:#64748b; background:#141a2a}
.daw-ruler-bars{
  position:relative; display:grid; grid-template-columns:repeat(var(--daw-bars, 8), minmax(0,1fr));
}
.daw-bar-hdr{
  display:flex; align-items:center; justify-content:space-between;
  padding:0 4px; border-right:1px solid #1e2639;
  font:700 9.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#94a3b8; cursor:pointer; background:transparent; border-top:0; border-bottom:0; border-left:0;
  overflow:hidden; white-space:nowrap;
}
.daw-bar-hdr.is-sec-b{border-left:2px solid #a855f7!important}
.daw-bar-hdr:hover{background:#1b2338; color:#fff}
.daw-bar-hdr.is-sel{background:#192844; color:#7dd3fc}
.daw-bar-hdr.is-now{background:#1c3657; color:#fff; box-shadow:inset 0 -2px 0 #38bdf8!important}
.daw-bar-num{color:#475569; font-size:9px}
.daw-bar-ch{overflow:hidden; text-overflow:ellipsis}

.daw-lanes-wrap{
  position:relative; flex:1 0 auto; min-height:0;
  display:grid; grid-template-rows:repeat(5, minmax(56px,1fr));
}
.daw-track-row{
  display:grid; grid-template-columns:268px minmax(0,1fr);
  border-bottom:1px solid #1b2234;
  min-height:54px;
}
.daw-track-row:last-child{border-bottom:0}
.daw-track-row.is-selected .daw-thdr{background:#172036}
.daw-track-row.is-muted{opacity:.48}
.daw-track-row.is-ai .daw-thdr{box-shadow:inset 0 0 0 1px #38bdf8; background:#142842}

.daw-thdr{
  position:sticky; left:0; z-index:5;
  display:flex; flex-direction:column; justify-content:center; gap:3px;
  padding:4px 10px 4px 11px;
  border-right:1px solid #232c42;
  border-left:3px solid var(--tr-col, #38bdf8);
  background:#121726;
  cursor:pointer;
}
.daw-thdr-top{
  display:flex; align-items:center; gap:6px; min-width:0;
}
.daw-tname{font:700 12px/1 inherit; color:#f1f5f9; min-width:44px}
.daw-tsel-btn{
  flex:1; min-width:0; height:22px;
  display:inline-flex; align-items:center; gap:5px;
  background:#0a0f1c; color:#dbeafe; border:1px solid #25314d;
  border-radius:6px; padding:0 6px; font:600 10.5px/1 inherit;
  cursor:pointer; text-align:left; transition:border-color .14s, background .14s, color .14s;
}
.daw-tsel-btn:hover{background:#131c33; border-color:#38bdf888; color:#fff}
.daw-tsel-dot{width:6px; height:6px; border-radius:50%; background:var(--inst-col, #38bdf8); flex:none}
.daw-tsel-lbl{flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.daw-tsel-chev{font-size:9px; color:#64748b; flex:none}

/* Stylish DAW Sound / Instrument Browser Modal */
.daw-inst-modal{
  width:min(700px, 95vw); max-height:80vh; overflow:hidden;
  background:linear-gradient(180deg, #121829, #0c111e);
  border:1px solid #2f3e60; border-radius:15px; padding:14px 16px;
  color:#e2e8f0; display:flex; flex-direction:column; gap:10px;
  box-shadow:0 26px 68px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.05);
}
.daw-inst-head{display:flex; align-items:center; justify-content:space-between; gap:10px}
.daw-inst-title{display:flex; align-items:center; gap:8px; font:800 14px/1.2 inherit; color:#f8fafc}
.daw-inst-trpill{
  padding:2px 8px; border-radius:999px; font:700 10.5px/1.2 inherit;
  background:rgba(56,189,248,.14); border:1px solid var(--tr-col, #38bdf8); color:#f8fafc;
}
.daw-inst-search-row{
  display:flex; align-items:center; gap:7px;
  background:#070b14; border:1px solid #283553; border-radius:9px; padding:6px 10px;
}
.daw-inst-search-row:focus-within{border-color:#38bdf8; box-shadow:0 0 0 2px rgba(56,189,248,.16)}
.daw-inst-search-row input{
  flex:1; border:0; outline:0; background:transparent; color:#f8fafc;
  font:600 12.5px/1.2 inherit;
}
.daw-inst-search-row input::placeholder{color:#64748b}
.daw-inst-cats{
  display:flex; align-items:center; gap:5px; flex-wrap:wrap;
}
.daw-inst-cat{
  display:inline-flex; align-items:center; gap:5px;
  border:1px solid #26324d; background:#12192b; color:#94a3b8;
  border-radius:999px; padding:4px 9px; font:700 10.5px/1 inherit; cursor:pointer;
  transition:all .12s;
}
.daw-inst-cat:hover{border-color:#475569; color:#f1f5f9; background:#19223a}
.daw-inst-cat[aria-pressed="true"]{
  background:rgba(56,189,248,.16); border-color:var(--cat-col, #38bdf8); color:#fff;
  box-shadow:0 0 12px rgba(56,189,248,.18);
}
.daw-inst-cat .cdot{width:6px; height:6px; border-radius:50%; background:var(--cat-col, #38bdf8)}
.daw-inst-grid{
  display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px;
  overflow-y:auto; max-height:356px; padding-right:3px;
}
@media (max-width: 600px){ .daw-inst-grid{grid-template-columns:1fr} }
.daw-inst-card{
  display:flex; align-items:center; gap:8px; width:100%;
  padding:8px 9px; border-radius:9px; text-align:left;
  background:#111828; border:1px solid #202b44; color:#cbd5e1;
  cursor:pointer; transition:border-color .12s, background .12s, transform .1s;
}
.daw-inst-card:hover{background:#182238; border-color:#38bdf888; color:#fff}
.daw-inst-card.is-active{
  background:linear-gradient(135deg, rgba(56,189,248,.18), rgba(99,102,241,.16));
  border-color:#38bdf8; color:#fff;
  box-shadow:0 0 0 1px rgba(56,189,248,.25);
}
.daw-inst-card .ic-dot{
  width:7px; height:24px; border-radius:4px; background:var(--ic-col, #38bdf8); opacity:.78; flex:none;
}
.daw-inst-card .ic-info{flex:1; min-width:0; display:flex; flex-direction:column; gap:2px}
.daw-inst-card .ic-name{font:700 12px/1.15 inherit; color:#f1f5f9; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.daw-inst-card .ic-grp{font:600 9.5px/1 inherit; color:#64748b}
.daw-inst-aud{
  width:26px; height:26px; border-radius:7px; flex:none;
  border:1px solid #2c3a59; background:#0b101d; color:#7dd3fc;
  display:inline-flex; align-items:center; justify-content:center;
  font:700 12px/1 inherit; cursor:pointer;
}
.daw-inst-aud:hover{background:#38bdf8; border-color:#38bdf8; color:#040814}
.daw-inst-aud.is-ring{background:#34d399; border-color:#34d399; color:#040814}
.daw-inst-chk{font:800 11px/1 inherit; color:#34d399; flex:none}
.daw-new-modal{width:min(430px, 94vw)}
.daw-new-row{display:flex; flex-direction:column; gap:5px}
.daw-new-row label{font:700 11px/1 inherit; color:#94a3b8; text-transform:uppercase; letter-spacing:.04em}
.daw-new-inline{display:flex; align-items:center; gap:8px}
.daw-new-bpm{
  width:82px; background:#080b13; color:#f8fafc; border:1px solid #2c3650;
  border-radius:7px; padding:6px 8px; font:700 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
}
.daw-tstatic{
  flex:1; font:600 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#64748b;
}
.daw-ms{
  width:19px; height:18px; padding:0; border-radius:4px;
  border:1px solid #2e3854; background:#192136; color:#94a3b8;
  font:800 9.5px/1 inherit; cursor:pointer;
}
.daw-ms:hover{color:#fff; border-color:#64748b}
.daw-ms.is-m[aria-pressed="true"]{background:#e11d48; border-color:#fb7185; color:#fff}
.daw-ms.is-s[aria-pressed="true"]{background:#f59e0b; border-color:#fbbf24; color:#090d18}
.daw-ms.is-del{width:18px; color:#94a3b8; border-color:#2b3550}
.daw-ms.is-del:hover{background:#7f1d1d; border-color:#f87171; color:#fff}

.daw-thdr-bot{
  display:flex; align-items:center; gap:6px;
}
.daw-vol{
  flex:1; height:12px; margin:0; accent-color:var(--tr-col, #38bdf8); cursor:pointer;
}
.daw-vu-bg{
  width:52px; height:5px; border-radius:99px; background:#090d18; overflow:hidden; flex:none;
}
.daw-vu-fill{
  width:100%; height:100%; transform-origin:0 50%; transform:scaleX(0);
  background:var(--tr-col, #38bdf8); will-change:transform;
}

.daw-lane{
  position:relative; cursor:pointer; overflow:hidden;
  background:#0d1220;
}
.daw-track-row.is-selected .daw-lane{background-color:rgba(56,189,248,.05)}
.daw-lane-canvas{position:absolute; inset:0; width:100%; height:100%; display:block; pointer-events:none}
.daw-clip-overlay{
  position:absolute; inset:0;
  display:grid; grid-template-columns:repeat(var(--daw-bars, 8), minmax(0,1fr));
  pointer-events:none;
}
.daw-clip-slot{
  position:relative; pointer-events:auto;
  border-right:1px solid rgba(35,44,66,.55);
  transition:background .12s;
}
.daw-clip-slot.is-sec-b{border-left:2px solid rgba(168,85,247,.7)}
.daw-clip-slot:hover{background:rgba(255,255,255,.04)}
.daw-clip-slot.is-sel{box-shadow:inset 0 0 0 1px rgba(56,189,248,.55)}
.daw-clip-slot.is-off{
  background:repeating-linear-gradient(
    -45deg,
    rgba(10,14,25,.76) 0,
    rgba(10,14,25,.76) 5px,
    rgba(24,31,48,.76) 5px,
    rgba(24,31,48,.76) 10px
  );
}
.daw-clip-tog{
  position:absolute; top:2px; right:3px;
  width:15px; height:15px; padding:0; border-radius:4px;
  border:1px solid rgba(148,163,184,.28);
  background:rgba(11,15,26,.78); color:#94a3b8;
  font:800 9px/1 inherit; cursor:pointer;
  display:flex; align-items:center; justify-content:center;
  opacity:.72; transition:opacity .12s,background .12s,color .12s;
}
.daw-clip-slot:hover .daw-clip-tog,.daw-clip-slot.is-off .daw-clip-tog{opacity:1}
.daw-clip-tog[aria-pressed="true"]{color:var(--tr-col, #38bdf8); border-color:rgba(255,255,255,.22)}
.daw-clip-tog[aria-pressed="false"]{background:#1e1624; color:#fb7185; border-color:#fb718566}

/* Continuous vertical playhead over the right timeline area */
.daw-playhead{
  position:absolute; top:0; bottom:0; left:268px; width:2px;
  background:#38bdf8; box-shadow:0 0 10px rgba(56,189,248,.9);
  pointer-events:none; z-index:4; will-change:transform; opacity:.28;
}

/* 3. Bottom Interactive Editor + 80s FX Rack + Keyboard (Collapsible!) */
.daw-bottom{
  flex:none; height:228px;
  display:flex; flex-direction:column;
  background:#111624;
  border:1px solid #242d42;
  border-radius:12px;
  overflow:hidden;
  transition:height .16s ease;
}
.daw-bottom.is-collapsed{height:38px}
.daw-bottom.is-collapsed .daw-panel{display:none!important}
.daw-tabs{
  flex:none; display:flex; align-items:center; gap:6px;
  padding:6px 10px; background:#141b2c; border-bottom:1px solid #232c42;
}
.daw-tab{
  border:1px solid transparent; background:transparent; color:#94a3b8;
  border-radius:7px; padding:5px 10px; font:700 11.5px/1 inherit; cursor:pointer;
}
.daw-tab:hover{color:#fff; background:#1c253c}
.daw-tab[aria-selected="true"]{background:#1e2942; border-color:#38bdf8; color:#fff}
.daw-tab-ctx{
  margin-left:8px; font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#64748b;
}

.daw-panel{
  flex:1 1 0; min-height:0; padding:8px 12px;
  overflow:auto;
}
.daw-panel[hidden]{display:none}

/* Drum Step Sequencer */
.daw-drum-bar{
  display:flex; align-items:center; gap:6px; margin-bottom:6px; font-size:11px; color:#94a3b8;
}
.daw-chip{
  border:1px solid #2b3550; background:#171f33; color:#cbd5e1;
  border-radius:6px; padding:4px 8px; font:600 10.5px/1 inherit; cursor:pointer;
}
.daw-chip:hover{border-color:#38bdf8; color:#fff}
.daw-chip[aria-pressed="true"]{background:#1e3a5f; border-color:#38bdf8; color:#fff}

.daw-drum-grid{display:flex; flex-direction:column; gap:3px}
.daw-drum-row{
  display:grid; grid-template-columns:104px repeat(16, minmax(0,1fr)); gap:4px; align-items:center;
}
.daw-drum-lbl{font:700 10.5px/1 inherit; color:#cbd5e1; white-space:nowrap}
.daw-step-pad{
  height:21px; border-radius:4px; border:1px solid #252f49;
  background:#151c2e; cursor:pointer; padding:0;
  transition:background .08s,border-color .08s;
}
.daw-step-pad.is-beat{background:#1a2338}
.daw-step-pad.is-on{
  background:var(--pad-col, #fb7185); border-color:#fff3;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.35)!important;
}
.daw-step-pad.is-ghost{
  background:color-mix(in srgb, var(--pad-col, #fb7185) 45%, #151c2e); border-color:var(--pad-col, #fb7185);
}
.daw-step-pad.is-open{
  background:var(--pad-col, #fda4af); border-color:#fff; box-shadow:inset 0 0 0 2px #0f1421!important;
}
.daw-step-pad.is-roll{
  background:linear-gradient(135deg, var(--pad-col, #fb7185), #38bdf8);
  border-color:#7dd3fc; color:#040814; font:800 9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
}
.daw-step-pad.is-cur{outline:2px solid #38bdf8; outline-offset:-1px}

/* Bass Step Sequencer */
.daw-bass-grid{
  display:grid; grid-template-columns:repeat(16, minmax(0,1fr)); gap:5px; margin-top:6px;
}
.daw-bass-cell{
  height:68px; border-radius:7px; border:1px solid #26314c; background:#141b2d;
  color:#64748b; font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;
}
.daw-bass-cell.is-on{background:#3b1f10; border-color:#f97316; color:#fdba74}
.daw-bass-cell.is-cur{outline:2px solid #38bdf8}

/* Piano Roll (Lead) */
.daw-pr-top{display:flex; align-items:center; gap:5px; margin-bottom:6px; flex-wrap:wrap}
.daw-pr-grid{display:flex; flex-direction:column; gap:2px}
.daw-pr-row{
  display:grid; grid-template-columns:46px repeat(16, minmax(0,1fr)); gap:2px; align-items:center;
}
.daw-pr-note{
  font:700 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#94a3b8;
  text-align:right; padding-right:5px;
}
.daw-pr-cell{
  height:16px; border-radius:3px; border:1px solid #1e263b; background:#131929;
  cursor:pointer; padding:0;
}
.daw-pr-cell.is-beat{background:#172034}
.daw-pr-cell.is-on{background:var(--pr-col, #34d399); border-color:rgba(255,255,255,.45)}
.daw-pr-cell.is-cur{box-shadow:inset 0 0 0 1px #38bdf8!important}

/* Chord / Pads Editor */
.daw-chord-grid{
  display:grid; grid-template-columns:repeat(8, minmax(0,1fr)); gap:6px; margin-top:8px;
}
.daw-chord-card{
  background:#151c2e; border:1px solid #27324e; border-radius:8px; padding:7px 6px;
  display:flex; flex-direction:column; gap:5px;
}
.daw-chord-card span{font:700 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#64748b}
.daw-chord-card select{
  background:#0a0e19; color:#e9d5ff; border:1px solid #3b2f5c;
  border-radius:6px; padding:4px; font:700 11.5px/1.1 ui-monospace,SFMono-Regular,Menlo,monospace;
}

/* FX Rack (3 clean core cards by default, 4th Advanced card on demand) */
.daw-fx-grid{
  display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:8px;
}
.daw-fx-grid.is-adv{grid-template-columns:repeat(4, minmax(0,1fr))}
.daw-fx-mod{
  background:#0c111e; border:1px solid #242e47; border-radius:9px; padding:8px 10px;
  display:flex; flex-direction:column; gap:6px;
}
.daw-fx-mod h4{
  margin:0; font:700 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#7dd3fc; text-transform:uppercase; letter-spacing:.06em;
}
.daw-sl{
  display:grid; grid-template-columns:86px 1fr 38px; align-items:center; gap:5px; font-size:11px;
}
.daw-sl label{color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.daw-sl input{width:100%; accent-color:#38bdf8; margin:0}
.daw-sl span{font:600 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace; color:#94a3b8; text-align:right}
.daw-fx-mod select{
  background:#141c2f; color:#e2e8f0; border:1px solid #2e3a57;
  border-radius:6px; padding:4px 6px; font:600 11px/1.2 inherit;
}

/* Playable 2-Octave Keyboard */
.daw-kbd-wrap{
  display:flex; flex-direction:column; gap:6px; height:100%;
}
.daw-kbd-info{font:600 11px/1.2 inherit; color:#94a3b8; display:flex; align-items:center; gap:10px}
.daw-kbd{
  position:relative; flex:1; min-height:118px; display:flex; gap:2px;
  background:#090d17; padding:4px; border-radius:9px; border:1px solid #232d45;
}
.daw-key-w{
  flex:1; position:relative; border-radius:0 0 6px 6px;
  background:linear-gradient(#f8fafc,#e2e8f0); color:#475569;
  border:1px solid #94a3b8; cursor:pointer;
  display:flex; flex-direction:column; align-items:center; justify-content:flex-end; padding-bottom:6px;
  font:700 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
}
.daw-key-w:hover{background:#e0f2fe}
.daw-key-w.is-hit{background:linear-gradient(#38bdf8,#0ea5e9); color:#fff}
.daw-key-b{
  position:absolute; top:4px; height:58%; width:3.6%; z-index:2;
  border-radius:0 0 5px 5px; background:linear-gradient(#1e293b,#090d16);
  border:1px solid #020617; color:#94a3b8; cursor:pointer;
  display:flex; align-items:flex-end; justify-content:center; padding-bottom:4px;
  font:700 8.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
}
.daw-key-b:hover{background:#334155}
.daw-key-b.is-hit{background:#a855f7; color:#fff}

/* Keep DAW cleanly above footer & Mascot pill on desktop */
@media (min-width: 900px){
  .daw-root{bottom:64px}
}
@media (max-width: 960px){
  .daw-arrange-inner{width:max(100%, calc(196px + var(--daw-bars, 8) * 60px))}
  .daw-ruler-row,.daw-track-row{grid-template-columns:196px minmax(0,1fr)}
  .daw-playhead{left:196px}
  .daw-fx-grid{grid-template-columns:repeat(2, minmax(0,1fr))}
  .daw-scope{display:none}
}
@media (max-width: 720px){
  .daw-root{top:52px; left:6px; right:6px; bottom:50px; gap:5px}
  .daw-top{padding:5px 7px; gap:5px}
  .daw-lcd,.daw-mcp,.daw-link-grp{display:none}
  .daw-arrange-inner{width:max(100%, calc(148px + var(--daw-bars, 8) * 52px))}
  .daw-ruler-row,.daw-track-row{grid-template-columns:148px minmax(0,1fr)}
  .daw-playhead{left:148px}
  .daw-thdr{padding:3px 6px}
  .daw-vu-bg{display:none}
  .daw-bottom{height:208px}
  .daw-drum-row{grid-template-columns:68px repeat(16, minmax(0,1fr)); gap:2px}
  .daw-drum-lbl{font-size:9.5px}
  .daw-step-pad{height:24px}
  .daw-chord-grid{grid-template-columns:repeat(4, minmax(0,1fr))}
  .daw-fx-grid{grid-template-columns:1fr}
}
`;

export async function createMusicEffect(gl, opts = {}) {
  const hostAudio = opts?.audio || null;
  if (!document.getElementById(CSS_ID)) {
    const st = document.createElement("style");
    st.id = CSS_ID;
    st.textContent = DAW_CSS;
    document.head.appendChild(st);
  }

  let visible = false;
  let presetIdx = 0;
  let selectedTrack = "drums";
  let selectedBar = 0;
  let prNoteDur = 4;
  let prOctOffset = 0;
  let copiedBar = null; // { trackId, bar }
  let activeTab = "editor"; // "editor" | "fx" | "keyboard"
  let editorCollapsed = false;
  let showExtraDrums = false;
  let showAdvancedFx = false;
  let aiHintDismissed = (() => { try { return localStorage.getItem("fxlab_music_ai_hint_off") === "1"; } catch { return false; } })();
  let aiFlashTimer = null;
  let mcpFlashText = "";
  let cachedTimelineW = 600;
  let lastRenderedBar = -1;
  let lastRenderedStep16 = -1;
  let userScrollLockUntil = 0;
  let followPlayhead = true;
  let infoCardOpen = false;
  let infoCardTimer = 0;
  let ignoreCardToggle = false;

  const getLang = () => (document.documentElement.lang === "pl" ? "pl" : "en");

  // Build Full-Viewport DAW Shell
  const root = document.createElement("div");
  root.className = "daw-root";
  root.hidden = true;
  root.innerHTML = `
    <div class="daw-top" role="toolbar" aria-label="Music Lab Studio Transport">
      <button type="button" class="daw-btn-play" id="dawPlay" data-music-play="true">▶ Play</button>
      <button type="button" class="daw-btn-sec" id="dawStop" data-music-stop="true" title="Stop & Rewind">■</button>
      <div class="daw-bpm" aria-label="Tempo BPM">
        <button type="button" id="dawBpmDn" aria-label="Decrease BPM">−</button>
        <span id="dawBpmVal">100 BPM</span>
        <button type="button" id="dawBpmUp" aria-label="Increase BPM">+</button>
      </div>
      <div class="daw-lcd" id="dawLcd">BAR <b>01.1</b> · <span class="daw-chord-lcd">Dm7</span> · 38.4s</div>
      <canvas class="daw-scope" id="dawScope" width="308" height="60" aria-label="Live master oscilloscope and spectrum"></canvas>
      <div class="daw-seg" id="dawSecSeg" role="group" aria-label="Song sections (A, B, C, D... up to 64 bars)"></div>
      <button type="button" class="daw-btn-sec daw-btn-loop" id="dawLoopSec" aria-pressed="false" title="Loop only the active section">Loop</button>
      <div class="daw-seg" role="group" aria-label="Sound engine">
        <button type="button" data-music-mode="analog" aria-pressed="true">Analog</button>
        <button type="button" data-music-mode="retro" aria-pressed="false">8-Bit</button>
      </div>
      <div class="daw-spacer"></div>
      <label class="daw-title-wrap" id="dawTitleWrap" title="Click to rename song">
        <span class="daw-title-ico" aria-hidden="true">♪</span>
        <input type="text" class="daw-title-in" id="dawTitleInput" value="Midnight Recall" maxlength="48" placeholder="Untitled Song" aria-label="Song title">
      </label>
      <button type="button" class="daw-btn-sec daw-btn-new" id="dawNewTop" data-music-new="true" title="Start a new blank song">+ New</button>
      <button type="button" class="daw-btn-sec daw-btn-exp" id="dawExportTop" data-music-export="true" title="Download song as MP3, MP4 video, or WAV">⬇ Export</button>
      <button type="button" class="daw-btn-sec" id="dawMenuBtn" aria-expanded="false" aria-controls="dawMenuPop" title="Record, Undo/Redo, Reset, Save/Load & More">Tools ▾</button>
      <button type="button" class="daw-mcp" id="dawMcp" title="AI Co-Producer Guide & WebMCP tools">
        <span class="dot"></span>
        <span id="dawMcpTxt">✦ AI Agent · 24 tools</span>
      </button>
    </div>

    <div class="daw-ai-banner" id="dawAiBanner">
      <span class="daw-ai-msg" id="dawAiBannerTxt"></span>
      <button type="button" class="daw-chip" id="dawAiExamples" style="border-color:#38bdf866;color:#7dd3fc">Prompt ideas</button>
      <button type="button" class="daw-ai-x" id="dawAiDismiss" aria-label="Dismiss tip" title="Dismiss">×</button>
    </div>

    <div class="daw-menu-pop" id="dawMenuPop" hidden role="menu" aria-label="Studio Tools">
      <button type="button" class="daw-menu-item is-rec" id="dawRec" aria-pressed="false"><span>● Live Keyboard Record</span><span class="daw-menu-kbd">REC</span></button>
      <button type="button" class="daw-menu-item" id="dawMetro" aria-pressed="false"><span>♩ Metronome Click</span><span class="daw-menu-kbd">BPM</span></button>
      <button type="button" class="daw-menu-item" id="dawFill" data-music-fill="true"><span>Trigger 80s Drum Fill</span><span class="daw-menu-kbd">F</span></button>
      <div class="daw-menu-sep"></div>
      <button type="button" class="daw-menu-item" id="dawUndo" disabled><span>↶ Undo</span><span class="daw-menu-kbd">⌘Z</span></button>
      <button type="button" class="daw-menu-item" id="dawRedo" disabled><span>↷ Redo</span><span class="daw-menu-kbd">⇧⌘Z</span></button>
      <div class="daw-menu-sep"></div>
      <button type="button" class="daw-menu-item" id="dawNew" data-music-new="true"><span>+ New Blank Song</span><span class="daw-menu-kbd">8B</span></button>
      <button type="button" class="daw-menu-item" id="dawExportMenu"><span>⬇ Export MP3 / MP4 / WAV</span><span class="daw-menu-kbd">DL</span></button>
      <button type="button" class="daw-menu-item" id="dawReset" data-music-reset="true"><span>↺ Reset Active Preset</span><span class="daw-menu-kbd"></span></button>
      <button type="button" class="daw-menu-item" id="dawSaveBtn" data-music-save="true"><span>Save / Load Project (JSON)</span><span class="daw-menu-kbd"></span></button>
      <div class="daw-menu-sep"></div>
      <button type="button" class="daw-menu-item" id="dawCopyLink"><span>Copy Share Link</span><span class="daw-menu-kbd">URL</span></button>
      <a class="daw-menu-item" href="https://github.com/ericeisaman/fx-lab/tree/main/docs/effects/music" target="_blank" rel="noopener"><span>Source Code on GitHub</span><span class="daw-menu-kbd">↗</span></a>
    </div>

    <div class="daw-minimap-bar" id="dawMinimapBar" role="region" aria-label="Song Minimap and Playhead Follow">
      <div class="daw-mm-ctrls">
        <button type="button" class="daw-mm-btn" id="dawFollowBtn" aria-pressed="true" title="Auto-scroll timeline horizontally to follow playback">⇄ Follow</button>
        <button type="button" class="daw-mm-btn is-quiz" id="dawQuizBtn" title="Swipe & rate live musical variants (A/B/C quiz)">✦ Quiz</button>
      </div>
      <div class="daw-mm-wrap" id="dawMinimapWrap" title="Click to jump to bar · Drag to scroll song">
        <canvas class="daw-mm-canvas" id="dawMinimap"></canvas>
      </div>
    </div>

    <div class="daw-arrange" id="dawArrange" role="region" aria-label="Multi-Track Arrangement Timeline">
      <div class="daw-arrange-inner" id="dawArrangeInner">
        <div class="daw-ruler-row">
          <div class="daw-ruler-left">
            <span id="dawTrackCount">5 TRK · 16B</span>
            <span id="dawSampleBadge" title="69 Studio, Club & MIT Instruments + 8 Drum Kits">69 INST</span>
            <button type="button" class="daw-add-track" id="dawAddTrack" data-music-add-track="true" title="Add a new melodic track (up to 9 tracks)">+ Track</button>
          </div>
          <div class="daw-ruler-bars" id="dawRuler"></div>
        </div>
        <div class="daw-lanes-wrap" id="dawLanes">
          <div class="daw-playhead" id="dawPlayhead"></div>
        </div>
      </div>
    </div>

    <div class="daw-bottom" id="dawBottom" role="region" aria-label="Track Editor and 80s Analog FX Rack">
      <div class="daw-tabs" role="tablist">
        <button type="button" class="daw-tab" data-daw-tab="editor" aria-selected="true" id="dawTabEditor">Step Sequencer</button>
        <button type="button" class="daw-tab" data-daw-tab="fx" aria-selected="false" id="dawTabFx">FX Rack &amp; Channel</button>
        <button type="button" class="daw-tab" data-daw-tab="keyboard" aria-selected="false" id="dawTabKbd">Synth Keyboard</button>
        <span class="daw-tab-ctx" id="dawTabCtx">Editing: Drums</span>
        <span style="margin-left:auto;display:inline-flex;align-items:center;gap:5px">
          <button type="button" class="daw-btn-sec" id="dawInfoBtn" aria-pressed="false" title="Toggle Info & Links">ℹ Info</button>
          <a class="daw-btn-sec daw-btn-src" id="dawSourceLink" href="https://github.com/ericeisaman/fx-lab/tree/main/docs/effects/music" target="_blank" rel="noopener" title="Source code on GitHub">&lt;/&gt; Source</a>
          <button type="button" class="daw-chip" id="dawToggleBottom" title="Collapse or expand editor panel">▾ Hide</button>
        </span>
      </div>
      <div class="daw-panel" id="dawPanelEditor"></div>
      <div class="daw-panel" id="dawPanelFx" hidden></div>
      <div class="daw-panel" id="dawPanelKbd" hidden></div>
    </div>

    <div class="daw-modal-backdrop" id="dawInstModal" hidden>
      <div class="daw-inst-modal" role="dialog" aria-modal="true" aria-label="Sound & Instrument Browser">
        <div class="daw-inst-head">
          <div class="daw-inst-title">
            <span id="dawInstModalTitle">Choose Instrument</span>
            <span class="daw-inst-trpill" id="dawInstTrackPill">Lead</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span id="dawInstCount" style="font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#64748b">64 MIT Samples</span>
            <button type="button" class="daw-btn-sec" id="dawInstClose">✕</button>
          </div>
        </div>
        <div class="daw-inst-search-row" id="dawInstSearchRow">
          <span style="color:#64748b;font-size:12px" aria-hidden="true">⌕</span>
          <input type="text" id="dawInstSearch" placeholder="Search 69 instruments (supersaw, 303, reese, guitar, sax, bass…)" autocomplete="off">
          <button type="button" class="daw-chip" id="dawInstSearchClear" hidden>✕</button>
        </div>
        <div class="daw-inst-cats" id="dawInstCats"></div>
        <div class="daw-inst-grid" id="dawInstGrid"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#64748b;border-top:1px solid #1e283e;padding-top:7px">
          <span id="dawInstHint">Click any sound to load it · Click ♪ to preview before switching</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>

    <div class="daw-modal-backdrop" id="dawNewModal" hidden>
      <div class="daw-modal daw-new-modal" role="dialog" aria-modal="true" aria-label="Create New Blank Song">
        <h3>
          <span id="dawNewModalTitle">✦ New Blank Song</span>
          <button type="button" class="daw-btn-sec" id="dawNewClose">✕</button>
        </h3>
        <div class="daw-new-row">
          <label for="dawNewTitle" id="dawNewTitleLbl">Song Title</label>
          <input type="text" id="dawNewTitle" maxlength="48" placeholder="e.g. Sunset Acoustic, Neon Highway…">
        </div>
        <div class="daw-new-row">
          <label id="dawNewLenLbl">Length &amp; Tempo</label>
          <div class="daw-new-inline">
            <div class="daw-seg" id="dawNewBarsSeg" role="group" aria-label="Initial bars">
              <button type="button" data-new-bars="8" aria-pressed="true">8B</button>
              <button type="button" data-new-bars="16" aria-pressed="false">16B</button>
              <button type="button" data-new-bars="24" aria-pressed="false">24B</button>
              <button type="button" data-new-bars="32" aria-pressed="false">32B</button>
            </div>
            <input type="number" class="daw-new-bpm" id="dawNewBpm" min="65" max="200" step="1" value="100" aria-label="BPM">
            <span style="font-size:11px;color:#94a3b8">BPM</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:7px;border-top:1px solid #222b40;padding-top:10px;margin-top:2px">
          <button type="button" class="daw-btn-sec" id="dawNewCancel">Cancel</button>
          <button type="button" class="daw-btn-play" id="dawNewCreate">Create Blank Song</button>
        </div>
      </div>
    </div>

    <div class="daw-modal-backdrop" id="dawExportModal" hidden>
      <div class="daw-modal" role="dialog" aria-modal="true" aria-label="Export MP3, MP4 Video or WAV">
        <h3>
          <span id="dawExpModalTitle">⬇ Export Song (MP3 / MP4 / WAV)</span>
          <button type="button" class="daw-btn-sec" id="dawExpClose">✕</button>
        </h3>
        <p id="dawExpSub" style="margin:0;font-size:11.5px;line-height:1.4;color:#94a3b8"></p>
        <div class="daw-exp-cards" id="dawExpFmtCards">
          <button type="button" class="daw-exp-card" data-exp-fmt="mp3" aria-pressed="true">
            <b>MP3 Audio</b>
            <span>192 kbps Stereo · universal audio file</span>
          </button>
          <button type="button" class="daw-exp-card" data-exp-fmt="mp4" aria-pressed="false">
            <b id="dawExpVidTitle">MP4 Video</b>
            <span id="dawExpVidSub">1280×720 HD visualizer + stereo audio</span>
          </button>
          <button type="button" class="daw-exp-card" data-exp-fmt="wav" aria-pressed="false">
            <b>WAV Lossless</b>
            <span>16-bit uncompressed studio PCM</span>
          </button>
        </div>
        <div class="daw-new-inline" style="justify-content:space-between">
          <div style="display:flex;align-items:center;gap:8px">
            <span id="dawExpLoopsLbl" style="font:700 11px/1 inherit;color:#94a3b8;text-transform:uppercase">Duration</span>
            <div class="daw-seg" id="dawExpLoopsSeg" role="group" aria-label="Loop count">
              <button type="button" data-exp-loops="1" aria-pressed="true">1× Full Song</button>
              <button type="button" data-exp-loops="2" aria-pressed="false">2× Loops</button>
            </div>
          </div>
          <span id="dawExpEst" style="font:700 11.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#7dd3fc">38.4s</span>
        </div>
        <div id="dawExpProgWrap" hidden style="display:flex;flex-direction:column;gap:5px">
          <div class="daw-exp-bar"><div class="daw-exp-bar-fill" id="dawExpBarFill"></div></div>
          <div id="dawExpStatus" style="font:600 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;color:#cbd5e1"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:7px;border-top:1px solid #222b40;padding-top:10px">
          <button type="button" class="daw-btn-sec" id="dawExpCancel">Close</button>
          <button type="button" class="daw-btn-play" id="dawExpStart">⬇ Record &amp; Download</button>
        </div>
      </div>
    </div>

    <div class="daw-modal-backdrop" id="dawAiModal" hidden>
      <div class="daw-modal" role="dialog" aria-modal="true" aria-label="AI Agent Co-Producer Guide">
        <h3>
          <span id="dawAiModalTitle">✦ Best Used With an AI Agent (19 Live Tools)</span>
          <button type="button" class="daw-btn-sec" id="dawAiClose">✕</button>
        </h3>
        <p id="dawAiModalSub" style="margin:0;font-size:12px;line-height:1.45;color:#94a3b8"></p>
        <div id="dawAiPromptList" style="display:flex;flex-direction:column;gap:7px"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#64748b;border-top:1px solid #222b40;padding-top:8px">
          <span>64 MIT instruments · 6 drum kits · up to 64 bars · WebMCP &amp; window.FXLAB.music</span>
          <button type="button" class="daw-btn-sec" id="dawAiOpenMascot">Ask Mascot ↗</button>
        </div>
      </div>
    </div>

    <div class="daw-modal-backdrop" id="dawSaveModal" hidden>
      <div class="daw-modal" role="dialog" aria-modal="true" aria-label="Save & Load Music Project">
        <h3>
          <span id="dawSaveTitle">Projects &amp; Autosave (JSON)</span>
          <button type="button" class="daw-btn-sec" id="dawSaveClose">✕</button>
        </h3>
        <div style="display:flex;gap:6px">
          <input type="text" id="dawSlotName" placeholder="Project name (e.g. Neon Synthwave 32B)">
          <button type="button" class="daw-btn-play" id="dawSlotSave">Save Slot</button>
          <button type="button" class="daw-btn-sec" id="dawRestoreAuto" hidden>Restore Autosave</button>
        </div>
        <div id="dawSlotsList" style="display:flex;flex-direction:column;gap:5px"></div>
        <div style="border-top:1px solid #222b40;padding-top:8px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#94a3b8">
            <span>Project JSON (settings &amp; notes — zero audio files)</span>
            <span style="display:inline-flex;gap:5px">
              <button type="button" class="daw-chip" id="dawJsonCopy">Copy JSON</button>
              <button type="button" class="daw-chip" id="dawJsonImport">Import JSON</button>
            </span>
          </div>
          <textarea id="dawJsonBox" spellcheck="false"></textarea>
        </div>
      </div>
    </div>
  `;
  const hostMain = document.querySelector("main");
  if (hostMain) hostMain.insertBefore(root, hostMain.firstChild);
  else document.body.appendChild(root);

  const $play = root.querySelector("#dawPlay");
  const $stop = root.querySelector("#dawStop");
  const $titleInput = root.querySelector("#dawTitleInput");
  const $newTopBtn = root.querySelector("#dawNewTop");
  const $exportTopBtn = root.querySelector("#dawExportTop");
  const $exportMenuBtn = root.querySelector("#dawExportMenu");
  const $exportModal = root.querySelector("#dawExportModal");
  const $expFmtCards = [...root.querySelectorAll("[data-exp-fmt]")];
  const $expLoopsBtns = [...root.querySelectorAll("[data-exp-loops]")];
  const $expEst = root.querySelector("#dawExpEst");
  const $expProgWrap = root.querySelector("#dawExpProgWrap");
  const $expBarFill = root.querySelector("#dawExpBarFill");
  const $expStatus = root.querySelector("#dawExpStatus");
  const $expStart = root.querySelector("#dawExpStart");
  const $expCancel = root.querySelector("#dawExpCancel");
  const $newModal = root.querySelector("#dawNewModal");
  const $newTitle = root.querySelector("#dawNewTitle");
  const $newBpm = root.querySelector("#dawNewBpm");
  const $newBarsSeg = root.querySelector("#dawNewBarsSeg");
  const $newCreate = root.querySelector("#dawNewCreate");
  const $instModal = root.querySelector("#dawInstModal");
  const $instModalTitle = root.querySelector("#dawInstModalTitle");
  const $instTrackPill = root.querySelector("#dawInstTrackPill");
  const $instCount = root.querySelector("#dawInstCount");
  const $instSearchRow = root.querySelector("#dawInstSearchRow");
  const $instSearch = root.querySelector("#dawInstSearch");
  const $instSearchClear = root.querySelector("#dawInstSearchClear");
  const $instCats = root.querySelector("#dawInstCats");
  const $instGrid = root.querySelector("#dawInstGrid");
  const $instHint = root.querySelector("#dawInstHint");
  const $menuBtn = root.querySelector("#dawMenuBtn");
  const $menuPop = root.querySelector("#dawMenuPop");
  const $infoBtn = root.querySelector("#dawInfoBtn");
  const $sourceLink = root.querySelector("#dawSourceLink");
  const $aiBanner = root.querySelector("#dawAiBanner");
  const $aiBannerTxt = root.querySelector("#dawAiBannerTxt");
  const $aiExamplesBtn = root.querySelector("#dawAiExamples");
  const $aiModal = root.querySelector("#dawAiModal");
  const $aiModalTitle = root.querySelector("#dawAiModalTitle");
  const $aiModalSub = root.querySelector("#dawAiModalSub");
  const $aiPromptList = root.querySelector("#dawAiPromptList");
  const $bottom = root.querySelector("#dawBottom");
  const $toggleBottom = root.querySelector("#dawToggleBottom");
  const $recBtn = root.querySelector("#dawRec");
  const $metroBtn = root.querySelector("#dawMetro");
  const $loopSecBtn = root.querySelector("#dawLoopSec");
  const $undoBtn = root.querySelector("#dawUndo");
  const $redoBtn = root.querySelector("#dawRedo");
  const $saveBtn = root.querySelector("#dawSaveBtn");
  const $saveModal = root.querySelector("#dawSaveModal");
  const $slotsList = root.querySelector("#dawSlotsList");
  const $slotName = root.querySelector("#dawSlotName");
  const $restoreAuto = root.querySelector("#dawRestoreAuto");
  const $jsonBox = root.querySelector("#dawJsonBox");
  const $bpmVal = root.querySelector("#dawBpmVal");
  const $lcd = root.querySelector("#dawLcd");
  const $scope = root.querySelector("#dawScope");
  const scopeCtx = $scope.getContext("2d");
  const $mcp = root.querySelector("#dawMcp");
  const $mcpTxt = root.querySelector("#dawMcpTxt");
  const $sampleBadge = root.querySelector("#dawSampleBadge");
  const $trackCount = root.querySelector("#dawTrackCount");
  const $addTrackBtn = root.querySelector("#dawAddTrack");
  const $newSongBtn = root.querySelector("#dawNew");
  const $secSeg = root.querySelector("#dawSecSeg");
  const $arrange = root.querySelector("#dawArrange");
  const $minimapWrap = root.querySelector("#dawMinimapWrap");
  const $minimap = root.querySelector("#dawMinimap");
  const $followBtn = root.querySelector("#dawFollowBtn");
  const $quizBtn = root.querySelector("#dawQuizBtn");
  const $ruler = root.querySelector("#dawRuler");
  let $barHdrs = [];
  let renderedBarCount = 0;
  let renderedSecSig = "";
  let renderedSecPillSig = "";
  const $lanesWrap = root.querySelector("#dawLanes");
  const $playhead = root.querySelector("#dawPlayhead");
  const $modeBtns = [...root.querySelectorAll("[data-music-mode]")];
  const $tabBtns = [...root.querySelectorAll("[data-daw-tab]")];
  const $tabEditorLbl = root.querySelector("#dawTabEditor");
  const $tabCtx = root.querySelector("#dawTabCtx");
  const $panelEditor = root.querySelector("#dawPanelEditor");
  const $panelFx = root.querySelector("#dawPanelFx");
  const $panelKbd = root.querySelector("#dawPanelKbd");

  // Dynamic track rows (5 built-in tracks + up to 4 user/AI custom tracks)
  const rowEls = {};
  function getAllTrackMetas(snap) {
    return [
      ...TRACK_META.map((m) => ({ ...m, isCustom: false })),
      ...(snap?.customTracks || []).map((ct) => ({
        id: ct.id,
        en: ct.name,
        pl: ct.name,
        color: ct.color,
        isCustom: true,
      })),
    ];
  }

  // Instrument lookup + group accent palette for the stylish Sound Browser
  const INST_BY_ID = new Map(INSTRUMENTS.map((i) => [i.id, i]));
  const DRUM_BY_ID = new Map(DRUM_KITS.map((k) => [k.id, k]));
  const GROUP_COLORS = {
    "Guitars & Plucked":  "#f59e0b",
    "Bass":               "#fb923c",
    "Sax, Brass & Winds": "#eab308",
    "Keys & Mallets":     "#60a5fa",
    "80s Synths & Pads":  "#c084fc",
    "Orchestra & Choir":  "#f472b6",
    "World & Folk":       "#34d399",
    "Club & Rave":        "#22d3ee",
    "Drums":              "#f43f5e",
  };
  const INST_GROUPS = (() => {
    const out = [];
    const seen = new Map();
    for (const inst of INSTRUMENTS) {
      const g = inst.group || "Instruments";
      if (!seen.has(g)) {
        const entry = { name: g, color: GROUP_COLORS[g] || "#38bdf8", count: 0 };
        seen.set(g, entry);
        out.push(entry);
      }
      seen.get(g).count++;
    }
    return out;
  })();

  let instPickerTrack = null;
  let instPickerCat = "all";
  let instPickerQuery = "";
  let newSongBars = 8;
  let exportFormat = "mp3";
  let exportLoops = 1;
  let activeExportJob = null;

  function formatInstDisplay(trackId, instId) {
    if (trackId === "drums") {
      const k = DRUM_BY_ID.get(instId) || DRUM_KITS[0];
      return { label: k?.label || instId, color: GROUP_COLORS.Drums };
    }
    const inst = INST_BY_ID.get(instId) || engine.listCustomSamples().find((s) => s.id === instId);
    return {
      label: inst?.label || instId,
      color: GROUP_COLORS[inst?.group] || "#a78bfa",
    };
  }

  function renderInstBrowser() {
    if (!instPickerTrack) return;
    const pl = getLang() === "pl";
    const snap = engine.getSnapshot();
    const isDrums = instPickerTrack === "drums";
    const curInst = snap.tracks[instPickerTrack]?.instrument || (isDrums ? "linndrum" : "epiano");
    const meta = getAllTrackMetas(snap).find((m) => m.id === instPickerTrack);
    $instModalTitle.textContent = isDrums
      ? (pl ? "Wybierz zestaw perkusyjny" : "Choose Drum Kit")
      : (pl ? "Wybierz instrument" : "Choose Instrument");
    $instTrackPill.textContent = meta ? (pl ? meta.pl : meta.en) : instPickerTrack;
    $instTrackPill.style.setProperty("--tr-col", meta?.color || "#38bdf8");
    $instHint.textContent = pl
      ? "Kliknij brzmienie, aby je załadować · Kliknij ♪, aby odsłuchać bez zamykania"
      : "Click any sound to load it · Click ♪ to preview before switching";

    if (isDrums) {
      $instSearchRow.hidden = true;
      $instCats.hidden = true;
      $instCount.textContent = pl ? `${DRUM_KITS.length} zestawów` : `${DRUM_KITS.length} Drum Kits`;
      $instGrid.innerHTML = DRUM_KITS.map((k) => {
        const active = k.id === curInst;
        const kind = k.kind === "sampled" ? "Sampled" : "Analog / Synth";
        return `
          <div class="daw-inst-card${active ? " is-active" : ""}" role="button" tabindex="0" data-pick-inst="${k.id}" style="--ic-col:#f43f5e">
            <span class="ic-dot"></span>
            <span class="ic-info">
              <span class="ic-name">${k.label}</span>
              <span class="ic-grp">${kind}</span>
            </span>
            ${active ? `<span class="daw-inst-chk">✓</span>` : ""}
            <button type="button" class="daw-inst-aud" data-aud-inst="${k.id}" title="Preview sound" aria-label="Preview ${k.label}">♪</button>
          </div>
        `;
      }).join("");
    } else {
      $instSearchRow.hidden = false;
      $instCats.hidden = false;
      $instSearchClear.hidden = !instPickerQuery;
      const q = instPickerQuery.trim().toLowerCase();
      const customList = engine.listCustomSamples();
      const allInsts = [...customList, ...INSTRUMENTS];
      const filtered = allInsts.filter((i) => {
        if (instPickerCat !== "all" && (i.group || "Instruments") !== instPickerCat) return false;
        if (q) {
          const hay = `${i.label} ${i.id} ${i.group || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      $instCount.textContent = q || instPickerCat !== "all"
        ? `${filtered.length} / ${INSTRUMENTS.length}`
        : `${INSTRUMENTS.length} MIT Samples`;

      $instCats.innerHTML = [
        `<button type="button" class="daw-inst-cat" data-inst-cat="all" aria-pressed="${instPickerCat === "all"}" style="--cat-col:#38bdf8"><span class="cdot"></span>${pl ? "Wszystkie" : "All"} (${INSTRUMENTS.length})</button>`,
        ...INST_GROUPS.map((g) => `
          <button type="button" class="daw-inst-cat" data-inst-cat="${g.name}" aria-pressed="${instPickerCat === g.name}" style="--cat-col:${g.color}">
            <span class="cdot"></span>${g.name} (${g.count})
          </button>
        `),
      ].join("");
      $instCats.querySelectorAll("[data-inst-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          instPickerCat = btn.dataset.instCat;
          renderInstBrowser();
        });
      });

      $instGrid.innerHTML = filtered.length
        ? filtered.map((i) => {
            const active = i.id === curInst;
            const col = GROUP_COLORS[i.group] || "#38bdf8";
            return `
              <div class="daw-inst-card${active ? " is-active" : ""}" role="button" tabindex="0" data-pick-inst="${i.id}" style="--ic-col:${col}">
                <span class="ic-dot"></span>
                <span class="ic-info">
                  <span class="ic-name">${i.label}</span>
                  <span class="ic-grp">${i.group || "Instrument"}</span>
                </span>
                ${active ? `<span class="daw-inst-chk">✓</span>` : ""}
                <button type="button" class="daw-inst-aud" data-aud-inst="${i.id}" title="Preview sound" aria-label="Preview ${i.label}">♪</button>
              </div>
            `;
          }).join("")
        : `<div style="grid-column:1/-1;padding:24px;text-align:center;color:#64748b;font-size:12px">${pl ? "Brak pasujących instrumentów." : "No matching instruments."}</div>`;
    }

    $instGrid.querySelectorAll("[data-aud-inst]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const id = btn.dataset.audInst;
        btn.classList.add("is-ring");
        setTimeout(() => btn.classList.remove("is-ring"), 320);
        engine.auditionInstrument(id, instPickerTrack);
      });
    });
    $instGrid.querySelectorAll("[data-pick-inst]").forEach((card) => {
      const pick = () => {
        const id = card.dataset.pickInst;
        const trId = instPickerTrack;
        engine.setTrack(trId, { instrument: id });
        if (!engine.isPlaying) engine.auditionTrack(trId);
        syncAppUrl();
        closeInstBrowser();
      };
      card.addEventListener("click", pick);
      card.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); }
      });
    });
  }

  function openInstBrowser(trackId) {
    instPickerTrack = trackId;
    instPickerQuery = "";
    $instSearch.value = "";
    if (trackId === "drums") {
      instPickerCat = "all";
    } else {
      const curId = engine.state.tracks[trackId]?.instrument;
      const curInst = INST_BY_ID.get(curId);
      instPickerCat = curInst?.group && INST_GROUPS.some((g) => g.name === curInst.group) ? "all" : "all";
    }
    $instModal.hidden = false;
    renderInstBrowser();
    const activeEl = $instGrid.querySelector(".is-active");
    if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
    if (trackId !== "drums") setTimeout(() => $instSearch.focus(), 10);
  }

  function closeInstBrowser() {
    $instModal.hidden = true;
    instPickerTrack = null;
  }

  function buildTrackRow(meta) {
    const row = document.createElement("div");
    row.className = "daw-track-row";
    row.style.setProperty("--tr-col", meta.color);
    row.dataset.musicTrack = meta.id;

    const instHtml = `<button type="button" class="daw-tsel-btn" data-music-instrument="${meta.id}" aria-haspopup="dialog" aria-label="${meta.id === "drums" ? "Drum Kit" : `${meta.en} instrument`}"><span class="daw-tsel-dot"></span><span class="daw-tsel-lbl">…</span><span class="daw-tsel-chev">▾</span></button>`;
    const delHtml = meta.isCustom
      ? `<button type="button" class="daw-ms is-del" data-music-remove="${meta.id}" aria-label="Remove ${meta.en}" title="Remove track">×</button>`
      : "";

    row.innerHTML = `
      <div class="daw-thdr">
        <div class="daw-thdr-top">
          <span class="daw-tname">${meta.en}</span>
          ${instHtml}
          <button type="button" class="daw-ms is-m" data-music-mute="${meta.id}" aria-pressed="false" aria-label="Mute ${meta.en}" title="Mute">M</button>
          <button type="button" class="daw-ms is-s" data-music-solo="${meta.id}" aria-pressed="false" aria-label="Solo ${meta.en}" title="Solo">S</button>
          ${delHtml}
        </div>
        <div class="daw-thdr-bot">
          <input type="range" class="daw-vol" min="0" max="1.2" step="0.02" value="0.8" data-music-vol="${meta.id}" aria-label="${meta.en} volume">
          <div class="daw-vu-bg"><div class="daw-vu-fill"></div></div>
        </div>
      </div>
      <div class="daw-lane">
        <canvas class="daw-lane-canvas"></canvas>
        <div class="daw-clip-overlay"></div>
      </div>
    `;
    $lanesWrap.appendChild(row);

    const rec = {
      id: meta.id,
      isCustom: !!meta.isCustom,
      row,
      hdr: row.querySelector(".daw-thdr"),
      name: row.querySelector(".daw-tname"),
      instBtn: row.querySelector(".daw-tsel-btn"),
      instDot: row.querySelector(".daw-tsel-dot"),
      instLbl: row.querySelector(".daw-tsel-lbl"),
      muteBtn: row.querySelector(".is-m"),
      soloBtn: row.querySelector(".is-s"),
      delBtn: row.querySelector(".is-del"),
      vol: row.querySelector(".daw-vol"),
      vu: row.querySelector(".daw-vu-fill"),
      lane: row.querySelector(".daw-lane"),
      canvas: row.querySelector(".daw-lane-canvas"),
      clipOverlay: row.querySelector(".daw-clip-overlay"),
      clipSlots: [],
      clipTogs: [],
      clipBarsBuilt: 0,
      clipSplitBuilt: -1,
      aiTimer: null,
    };

    rec.hdr.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest(".is-del")) return;
      if (selectedTrack !== meta.id) {
        selectedTrack = meta.id;
        syncAllUi();
      }
    });
    rec.instBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openInstBrowser(meta.id);
    });
    rec.muteBtn.addEventListener("click", () => {
      engine.setTrack(meta.id, { mute: !engine.state.tracks[meta.id]?.mute });
      syncAppUrl();
    });
    rec.soloBtn.addEventListener("click", () => {
      engine.setTrack(meta.id, { solo: !engine.state.tracks[meta.id]?.solo });
      syncAppUrl();
    });
    rec.delBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      engine.removeTrack(meta.id);
      if (selectedTrack === meta.id) selectedTrack = "lead";
      syncAllUi();
      syncAppUrl();
    });
    rec.vol.addEventListener("input", () => {
      engine.setTrack(meta.id, { volume: parseFloat(rec.vol.value) });
    });
    rec.vol.addEventListener("change", () => syncAppUrl());

    rowEls[meta.id] = rec;
    return rec;
  }

  for (const meta of TRACK_META) buildTrackRow({ ...meta, isCustom: false });

  // Create WebAudio Engine
  const engine = createMusicEngine({
    onStateChange: () => {
      syncAllUi();
    },
  });

  function flashTrackAi(trackId) {
    const r = rowEls[trackId];
    if (!r) return;
    r.row.classList.add("is-ai");
    clearTimeout(r.aiTimer);
    r.aiTimer = setTimeout(() => r.row.classList.remove("is-ai"), 1200);
  }

  function flashMcpBadge(text) {
    mcpFlashText = text;
    $mcp.classList.add("is-flash");
    $mcpTxt.textContent = text;
    clearTimeout(aiFlashTimer);
    aiFlashTimer = setTimeout(() => {
      mcpFlashText = "";
      $mcp.classList.remove("is-flash");
      updateMcpPill();
    }, 2400);
  }

  const variantQuiz = createVariantQuizController({
    root,
    engine,
    onComplete: (res) => {
      syncAllUi();
      syncAppUrl();
      if (res.status === "completed" && res.winnerTitle) {
        flashMcpBadge(`✓ ${res.winnerTitle}`);
      }
    },
  });

  const toolsCtrl = createMusicTools({
    engine,
    variantQuiz,
    onPresetSelect: (idx) => {
      presetIdx = idx;
      engine.loadPreset(idx, { keepTransport: true });
      if (window.FXLAB?.setStep) window.FXLAB.setStep(idx);
      syncAllUi();
    },
    onVisualAction: ({ tool, args, summary, flashTracks }) => {
      flashMcpBadge(`AI · ${summary}`);
      if (Array.isArray(flashTracks)) {
        for (const trId of flashTracks) flashTrackAi(trId);
      } else if (args?.track) {
        flashTrackAi(args.track);
      }
      if (tool === "music_add_track" && flashTracks?.[0]) {
        selectedTrack = flashTracks[0];
        activeTab = "editor";
        for (const x of $tabBtns) x.setAttribute("aria-selected", String(x.dataset.dawTab === "editor"));
        $panelEditor.hidden = false;
        $panelFx.hidden = true;
        $panelKbd.hidden = true;
      } else if (tool === "music_new_song") {
        selectedTrack = "drums";
        selectedBar = 0;
      } else if (tool === "music_extend_section" || tool === "music_set_melody") {
        selectedTrack = args?.track || "lead";
        if (tool === "music_extend_section") {
          const secs = engine.getSnapshot().sections || [];
          const lastSec = secs[secs.length - 1];
          if (lastSec) selectedBar = lastSec.startBar;
        }
      }
      syncAllUi();
      if (tool === "music_extend_section") {
        $barHdrs[selectedBar]?.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" });
      }
      syncAppUrl();
    },
  });

  function syncAppUrl() {
    if (visible && window.FXLAB?.syncUrl) window.FXLAB.syncUrl();
  }

  function updateMcpPill() {
    if (mcpFlashText) return;
    const st = toolsCtrl.publicApi.getWebMcpStatus();
    $mcp.classList.toggle("is-live", st.registered);
    $mcpTxt.textContent = st.registered
      ? `✦ WebMCP · ${st.toolCount} tools`
      : `✦ AI Agent · ${st.toolCount} tools`;
  }

  function renderSectionPills(snap) {
    const secs = snap.sections || [{ name: "A", startBar: 0, bars: snap.bars || 8 }];
    const sig = secs.map((s) => `${s.name}:${s.startBar}:${s.bars}`).join("|") + `|${snap.bars}`;
    const curBar0 = Math.max(0, (snap.currentBar || 1) - 1);
    const activeSecIdx = Math.max(0, secs.findIndex((s) => curBar0 >= s.startBar && curBar0 < s.startBar + s.bars));

    if (renderedSecPillSig !== sig) {
      renderedSecPillSig = sig;
      const compact = secs.length > 2;
      const pl = getLang() === "pl";
      const pillsHtml = secs.map((s, idx) => {
        const lbl = compact ? s.name : (idx === 1 && s.name === "B" ? "Part B ★" : `Part ${s.name}`);
        return `<button type="button" data-sec-idx="${idx}" data-sec-bar="${s.startBar}" aria-pressed="${idx === activeSecIdx}" title="Jump to ${s.name} (Bars ${s.startBar + 1}–${s.startBar + s.bars})">${lbl}</button>`;
      }).join("");
      const trimHtml = secs.length > 1
        ? `<button type="button" class="is-trim" id="dawTrimPart" title="${pl ? "Usuń ostatnią sekcję" : "Remove last section"}">−</button>`
        : "";
      const canAdd = (snap.bars || 8) < (snap.maxBars || 64);
      const addHtml = `<button type="button" class="is-add" id="dawAddPart" data-music-add-part="true" ${canAdd ? "" : "disabled"} title="${pl ? "Dodaj kolejną sekcję (+8 taktów, do 64 taktów)" : "Add another section (+8 bars, up to 64 bars)"}">+ Part</button>`;
      $secSeg.innerHTML = pillsHtml + trimHtml + addHtml;

      $secSeg.querySelectorAll("[data-sec-bar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sb = parseInt(btn.dataset.secBar, 10);
          selectedBar = sb;
          engine.seekBar(sb);
          if (!engine.isPlaying) {
            hostAudio?.setLessonMode?.(true);
            engine.start();
          }
          syncAllUi();
          $barHdrs[sb]?.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" });
        });
      });
      $secSeg.querySelector("#dawAddPart")?.addEventListener("click", () => {
        try {
          const prevBars = engine.state.bars;
          engine.addSection({ bars: 8, copyLast: true });
          selectedBar = prevBars;
          syncAllUi();
          requestAnimationFrame(() => {
            refreshMetrics();
            $barHdrs[prevBars]?.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" });
          });
          syncAppUrl();
        } catch {}
      });
      $secSeg.querySelector("#dawTrimPart")?.addEventListener("click", () => {
        engine.removeLastSection();
        if (selectedBar >= engine.state.bars) selectedBar = Math.max(0, engine.state.bars - 1);
        syncAllUi();
        requestAnimationFrame(() => refreshMetrics());
        syncAppUrl();
      });
    } else {
      $secSeg.querySelectorAll("[data-sec-idx]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(parseInt(btn.dataset.secIdx, 10) === activeSecIdx));
      });
    }
  }

  // Rebuild bar ruler, dynamic track rows & clip slots whenever bar count, sections or custom tracks change
  function ensureTimelineBars(allMetas, bars, sections = []) {
    const secStarts = new Set(sections.slice(1).map((s) => s.startBar));
    const secSig = [...secStarts].join(",");

    // 1. Add missing custom track rows & remove deleted custom rows
    const validIds = new Set(allMetas.map((m) => m.id));
    for (const id of Object.keys(rowEls)) {
      if (!validIds.has(id)) {
        rowEls[id].row.remove();
        delete rowEls[id];
      }
    }
    for (const meta of allMetas) {
      if (!rowEls[meta.id]) buildTrackRow(meta);
    }
    $lanesWrap.style.gridTemplateRows = allMetas.length > 5
      ? `repeat(${allMetas.length}, 58px)`
      : `repeat(${allMetas.length}, minmax(56px, 1fr))`;

    // 2. Rebuild top bar ruler if bar count or section boundaries changed
    if (renderedBarCount !== bars || renderedSecSig !== secSig) {
      renderedBarCount = bars;
      renderedSecSig = secSig;
      root.style.setProperty("--daw-bars", String(bars));

      const secLabelAt = new Map(sections.map((s) => [s.startBar, s.name]));
      $ruler.innerHTML = Array.from({ length: bars }, (_, i) => {
        const tag = secLabelAt.has(i) && sections.length > 1 ? `<b style="color:#c084fc;margin-right:2px">${secLabelAt.get(i)}</b>` : "";
        return `<button type="button" class="daw-bar-hdr ${secStarts.has(i) ? "is-sec-b" : ""}" data-bar="${i}" title="Jump to Bar ${i + 1}"><span class="daw-bar-num">${tag}${i + 1}</span><span class="daw-bar-ch">—</span></button>`;
      }).join("");
      $barHdrs = [...$ruler.querySelectorAll(".daw-bar-hdr")];
      $barHdrs.forEach((b) => {
        b.addEventListener("click", () => {
          const idx = parseInt(b.dataset.bar, 10);
          selectedBar = idx;
          engine.seekBar(idx);
          syncAllUi();
        });
      });
    }

    // 3. Ensure every row has clip slots matching current bars & section boundaries
    for (const meta of allMetas) {
      const r = rowEls[meta.id];
      if (!r || (r.clipBarsBuilt === bars && r.clipSecSig === secSig)) continue;
      r.clipBarsBuilt = bars;
      r.clipSecSig = secSig;
      r.clipOverlay.innerHTML = Array.from({ length: bars }, (_, b) => `
        <div class="daw-clip-slot ${secStarts.has(b) ? "is-sec-b" : ""}" data-clip-track="${meta.id}" data-clip-bar="${b}" title="Click to edit ${meta.en} Bar ${b + 1} · Double-click or button to toggle clip">
          <button type="button" class="daw-clip-tog" data-clip-toggle="${meta.id}:${b}" aria-pressed="true" aria-label="Toggle ${meta.en} bar ${b + 1} clip" title="Enable / Mute Bar ${b + 1} clip">●</button>
        </div>
      `).join("");
      r.clipSlots = [...r.clipOverlay.querySelectorAll(".daw-clip-slot")];
      r.clipTogs = [...r.clipOverlay.querySelectorAll(".daw-clip-tog")];

      r.clipSlots.forEach((slot, b) => {
        slot.addEventListener("click", (ev) => {
          if (ev.target.closest(".daw-clip-tog")) return;
          selectedTrack = meta.id;
          selectedBar = b;
          if (activeTab !== "editor") {
            activeTab = "editor";
            for (const x of $tabBtns) x.setAttribute("aria-selected", String(x.dataset.dawTab === "editor"));
            $panelEditor.hidden = false;
            $panelFx.hidden = true;
            $panelKbd.hidden = true;
          }
          syncAllUi();
        });
        slot.addEventListener("dblclick", (ev) => {
          if (ev.target.closest(".daw-clip-tog")) return;
          engine.toggleClip(meta.id, b);
        });
      });
      r.clipTogs.forEach((tg, b) => {
        tg.addEventListener("click", (ev) => {
          ev.stopPropagation();
          engine.toggleClip(meta.id, b);
        });
      });
    }
  }

  // --- Render Arrangement Track Clips (Crisp Vector MIDI / Drum Blocks for 4..64 bars!) ---
  function drawAllTrackLanes() {
    const snap = engine.getSnapshot();
    const bars = snap.bars || 8;
    const secs = snap.sections || [{ name: "A", startBar: 0, bars }];
    const secEnds = new Set(secs.slice(1).map((s) => s.startBar - 1));
    const allMetas = getAllTrackMetas(snap);

    const firstLane = rowEls.drums?.lane;
    if (firstLane && firstLane.offsetWidth > 10) cachedTimelineW = firstLane.offsetWidth;

    for (const meta of allMetas) {
      const r = rowEls[meta.id];
      if (!r) continue;
      const w = r.lane.offsetWidth || r.lane.getBoundingClientRect().width;
      const h = r.lane.offsetHeight || r.lane.getBoundingClientRect().height;
      if (w < 10 || h < 6) continue;
      const dpr = w > 2400 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (r.canvas.width !== cw || r.canvas.height !== ch) {
        r.canvas.width = cw;
        r.canvas.height = ch;
      }
      const c = r.canvas.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      const barW = w / bars;
      const stepW = barW / 16;

      // Subtle alternating tint for odd sections (B, D, F, H)
      secs.forEach((sec, idx) => {
        if (idx % 2 === 1) {
          c.fillStyle = "rgba(168,85,247,0.055)";
          c.fillRect(sec.startBar * barW, 0, sec.bars * barW, h);
        }
      });

      // Subtle selected-bar tint
      c.fillStyle = "rgba(56,189,248,0.07)";
      c.fillRect(selectedBar * barW, 0, barW, h);

      if (meta.id === "drums") {
        for (let b = 0; b < bars; b++) {
          const dPat = engine.getPatternsForBar(b).drums;
          const hasHits = /[xXoO]/.test((dPat.kick || "") + (dPat.snare || "") + (dPat.clap || "") + (dPat.hat || "") + (dPat.crash || "") + (dPat.tom || ""));
          const rows = [
            { pat: dPat.crash, y: 0.12, col: "#38bdf8", hh: 3 },
            { pat: dPat.hat,   y: 0.24, col: "rgba(253,164,175,0.7)", hh: 3 },
            { pat: dPat.clap,  y: 0.38, col: "#e879f9", hh: 3 },
            { pat: dPat.snare, y: 0.52, col: "#f43f5e", hh: 5 },
            { pat: dPat.tom,   y: 0.68, col: "#fb923c", hh: 4 },
            { pat: dPat.kick,  y: 0.82, col: "#fb7185", hh: 5 },
          ];
          for (const dr of rows) {
            for (let s = 0; s < 16; s++) {
              const ch = dr.pat?.[s];
              if (ch === "x" || ch === "X" || ch === "O" || ch === "o" || ch === "r" || ch === "R") {
                c.globalAlpha = ch === "o" ? 0.48 : 1.0;
                c.fillStyle = (ch === "r" || ch === "R") ? "#38bdf8" : dr.col;
                c.fillRect(b * barW + s * stepW + 0.5, h * dr.y - dr.hh * 0.5, Math.max(1.8, stepW - 1), dr.hh);
              }
            }
          }
          c.globalAlpha = 1.0;
          if (hasHits && (b === bars - 1 || secEnds.has(b))) {
            c.fillStyle = "rgba(251,146,60,0.88)";
            for (let s = 12; s < 16; s++) {
              c.fillRect(b * barW + s * stepW + 0.5, h * (0.28 + (s - 12) * 0.14), Math.max(2, stepW - 1), 4);
            }
          }
        }
      } else if (meta.id === "bass") {
        c.fillStyle = "rgba(249,115,22,0.82)";
        for (let b = 0; b < bars; b++) {
          const bSteps = engine.getPatternsForBar(b).bassSteps;
          for (let s = 0; s < 16; s++) {
            const off = bSteps?.[s];
            if (typeof off === "number" && off >= 0) {
              const normY = 0.74 - clamp(off / 14, 0, 1) * 0.44;
              c.fillRect(b * barW + s * stepW + 0.5, h * normY, Math.max(2, stepW * 1.2), 5);
            }
          }
        }
      } else if (meta.id === "pads") {
        for (let b = 0; b < bars; b++) {
          if (snap.clips?.pads?.[b] === false) continue;
          const x = b * barW + 2;
          const bw = barW - 4;
          c.fillStyle = (snap.sectionSplitBar && b >= snap.sectionSplitBar) ? "rgba(192,132,252,0.28)" : "rgba(168,85,247,0.22)";
          c.fillRect(x, 4, bw, h - 8);
          c.strokeStyle = "rgba(192,132,252,0.6)";
          c.lineWidth = 1;
          c.strokeRect(x + 0.5, 4.5, bw - 1, h - 9);
          c.fillStyle = "rgba(216,180,254,0.52)";
          for (let v = 0; v < 4; v++) {
            c.fillRect(x + 3, 8 + v * ((h - 18) / 3), bw - 6, 2);
          }
          c.fillStyle = "#f3e8ff";
          c.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
          c.fillText(snap.chords[b] || "", x + 4, h - 7);
        }
      } else if (meta.id === "arp") {
        c.fillStyle = "rgba(56,189,248,0.85)";
        for (let b = 0; b < bars; b++) {
          const bp = engine.getPatternsForBar(b);
          const div = bp.arpDiv || 2;
          const pat = bp.arpPattern || [0, 2, 1, 2, 0, 2, 3, 2];
          for (let s = 0; s < 16; s += div) {
            const deg = pat[Math.floor(s / div) % pat.length];
            if (deg >= 0) {
              const ny = 0.78 - (deg / 5) * 0.56;
              c.fillRect(b * barW + s * stepW + 0.5, h * ny, Math.max(2, stepW * div * 0.65), 4);
            }
          }
        }
      } else if (meta.id === "lead") {
        c.fillStyle = "#34d399";
        for (const n of snap.leadPhrase || []) {
          if (n.bar >= bars) continue;
          const ny = 0.84 - clamp((n.midi - 56) / 26, 0, 1) * 0.68;
          const nw = Math.max(3, stepW * (n.dur || 4) - 1.5);
          c.fillRect(n.bar * barW + n.step * stepW + 0.5, h * ny, nw, 4.5);
        }
      } else if (meta.isCustom) {
        const ct = (snap.customTracks || []).find((x) => x.id === meta.id);
        c.fillStyle = meta.color || "#fbbf24";
        for (const n of ct?.notes || []) {
          if (n.bar >= bars) continue;
          const ny = 0.84 - clamp((n.midi - 56) / 26, 0, 1) * 0.68;
          const nw = Math.max(3, stepW * (n.dur || 4) - 1.5);
          c.fillRect(n.bar * barW + n.step * stepW + 0.5, h * ny, nw, 4.5);
        }
      }

      // Draw subtle glowing automation curves on the matching track (or master curve on Drums/Pads!)
      for (const a of snap.automations || []) {
        const match = a.target.startsWith(`${meta.id}.`) || (meta.id === "pads" && a.target.startsWith("master."));
        if (!match) continue;
        const x1 = a.startBar * barW;
        const x2 = a.endBar * barW;
        const lo = Math.min(a.from, a.to);
        const hi = Math.max(a.from, a.to) || 1;
        const yFor = (v) => h - 5 - clamp((v - lo) / Math.max(1e-4, hi - lo), 0, 1) * (h - 10);
        c.strokeStyle = "rgba(56,189,248,0.75)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x1, yFor(a.from));
        c.lineTo(x2, yFor(a.to));
        c.stroke();
      }
    }
    drawSongMinimap();
  }

  function drawSongMinimap(playFracOverride = null) {
    if (!$minimap || !$minimapWrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = $minimapWrap.clientWidth || 320;
    const h = $minimapWrap.clientHeight || 30;
    if (w < 16 || h < 8) return;
    const pw = Math.floor(w * dpr);
    const ph = Math.floor(h * dpr);
    if ($minimap.width !== pw || $minimap.height !== ph) {
      $minimap.width = pw;
      $minimap.height = ph;
    }
    const c = $minimap.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#070b14";
    c.fillRect(0, 0, w, h);

    const snap = engine.getSnapshot();
    const bars = Math.max(1, snap.bars || 8);
    const barW = w / bars;
    const secs = snap.sections || [{ name: "A", startBar: 0, bars }];

    secs.forEach((sec, idx) => {
      const sx = sec.startBar * barW;
      const sw = sec.bars * barW;
      c.fillStyle = idx % 2 === 0 ? "rgba(30,41,59,0.28)" : "rgba(88,28,135,0.22)";
      c.fillRect(sx, 0, sw, h);
      if (idx > 0) {
        c.fillStyle = "rgba(168,85,247,0.65)";
        c.fillRect(sx, 0, 1, h);
      }
      if (sw >= 22) {
        c.fillStyle = "#94a3b8";
        c.font = "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        const lbl = typeof sec.bpm === "number" ? `${sec.name}·${Math.round(sec.bpm)}` : sec.name;
        c.fillText(lbl, sx + 3, 8.5);
      }
    });

    const allMetas = getAllTrackMetas(snap);
    const laneTop = 10;
    const laneAreaH = Math.max(8, h - laneTop - 2);
    const rowH = Math.max(1.5, laneAreaH / Math.max(1, allMetas.length));
    allMetas.forEach((meta, idx) => {
      const tr = snap.tracks[meta.id];
      if (!tr || tr.mute) return;
      const y = laneTop + idx * rowH;
      c.fillStyle = meta.color || "#38bdf8";
      c.globalAlpha = 0.72;
      const clips = snap.clips?.[meta.id];
      for (let b = 0; b < bars; b++) {
        if (clips && clips[b] === false) continue;
        c.fillRect(b * barW + 0.4, y, Math.max(1, barW - 0.8), Math.max(1.2, rowH - 0.8));
      }
    });
    c.globalAlpha = 1;

    for (const tr of snap.transitions || []) {
      const tx = clamp((tr.bar ?? 0) * barW, 1, w - 2);
      c.fillStyle = "#fbbf24";
      c.fillRect(tx, 0, 1.5, h);
    }

    const totalTimelineW = Math.max(1, cachedTimelineW || ($arrange.scrollWidth - 268));
    const visTimelineW = Math.max(40, $arrange.clientWidth - 268);
    if (totalTimelineW > visTimelineW + 4) {
      const vx = clamp(($arrange.scrollLeft / totalTimelineW) * w, 0, w);
      const vw = clamp((visTimelineW / totalTimelineW) * w, 12, w - vx);
      c.fillStyle = "rgba(56,189,248,0.13)";
      c.fillRect(vx, 0.5, vw, h - 1);
      c.strokeStyle = "rgba(125,211,252,0.85)";
      c.lineWidth = 1.25;
      c.strokeRect(vx + 0.6, 0.6, Math.max(4, vw - 1.2), h - 1.2);
    }

    const spb = snap.stepsPerBar || 16;
    const frac = playFracOverride !== null
      ? playFracOverride
      : ((Math.max(0, (snap.currentBar || 1) - 1) * spb + Math.max(0, (snap.currentStep || 1) - 1)) / Math.max(1, bars * spb));
    const px = clamp(frac * w, 0, w - 1);
    c.fillStyle = engine.isPlaying ? "#38bdf8" : "rgba(148,163,184,0.65)";
    c.fillRect(px, 0, 2, h);
  }

  // --- Lower Panel 1: Dynamic Track Editor (Drums / Bass / Pads / Arp / Lead / Custom Tracks) ---
  function renderEditorPanel() {
    const snap = engine.getSnapshot();
    const pl = getLang() === "pl";
    const allMetas = getAllTrackMetas(snap);
    const meta = allMetas.find((t) => t.id === selectedTrack) || allMetas[0];
    const tName = pl ? meta.pl : meta.en;

    const tabNames = {
      drums: pl ? "Automat Perkusyjny (16 kroków)" : "Drum Step Sequencer",
      bass:  pl ? "Sekwencer Basowy (16 kroków)" : "Bass Step Sequencer",
      pads:  pl ? `Edytor Akordów (${snap.bars} taktów)` : `${snap.bars}-Bar Chord Editor`,
      arp:   pl ? "Wzór Arpeggio" : "Arpeggio Designer",
      lead:  pl ? "Piano Roll Melodii" : "Lead Piano Roll",
    };
    $tabEditorLbl.textContent = meta.isCustom
      ? `Piano Roll · ${tName}`
      : (tabNames[selectedTrack] || "Editor");
    $tabCtx.textContent = `${pl ? "Aktywna ścieżka" : "Active Track"}: ${tName} · ${pl ? "Takt" : "Bar"} ${selectedBar + 1}`;

    if (selectedTrack === "drums") {
      const barPats = engine.getPatternsForBar(selectedBar);
      const sec = barPats.section;
      const multiSec = (snap.sections?.length || 1) > 1;
      const dPat = barPats.drums;
      const hasExtraHits = /[xXoOrR]/.test((dPat.clap || "") + (dPat.crash || ""));
      const expanded = showExtraDrums || hasExtraHits;
      const visibleRows = expanded ? DRUM_ROWS : DRUM_ROWS.filter((r) => r.key !== "clap" && r.key !== "crash");
      $panelEditor.innerHTML = `
        <div class="daw-drum-bar">
          <span style="color:#c084fc;font-weight:700">${multiSec ? `Part ${sec.name}` : "Global"}</span>
          <button type="button" class="daw-chip" data-drum-preset="minimal">Minimal</button>
          <button type="button" class="daw-chip" data-drum-preset="standard">80s</button>
          <button type="button" class="daw-chip" data-drum-preset="driving">Driving</button>
          <button type="button" class="daw-chip" data-club-groove="techno" style="border-color:#22d3ee55;color:#67e8f9">Techno 909</button>
          <button type="button" class="daw-chip" data-club-groove="jungle" style="border-color:#c084fc66;color:#e9d5ff">Jungle 172</button>
          <button type="button" class="daw-chip" data-drum-clear="1">${pl ? "Wyczyść" : "Clear"}</button>
          <button type="button" class="daw-chip" data-drum-extra="1" aria-pressed="${expanded}">${expanded ? (pl ? "Ukryj Clap/Crash" : "Hide Clap/Crash") : "+ Clap & Crash"}</button>
          ${multiSec && sec.drums ? `<button type="button" class="daw-chip" data-sec-reset="1" style="margin-left:auto">${pl ? "Wspólny wzór" : "Use Global"}</button>` : ""}
        </div>
        <div class="daw-drum-grid">
          ${visibleRows.map((dr) => `
            <div class="daw-drum-row">
              <span class="daw-drum-lbl" style="color:${dr.color}">${dr.label}</span>
              ${Array.from({ length: 16 }, (_, i) => {
                const ch = dPat[dr.key]?.[i] || ".";
                const isStrong = ch === "x" || ch === "X";
                const isOpen = ch === "O";
                const isGhost = ch === "o";
                const isRoll = ch === "r" || ch === "R";
                const on = isStrong || isOpen || isGhost || isRoll;
                const cls = isRoll ? "is-roll" : isOpen ? "is-open" : isStrong ? "is-on" : isGhost ? "is-ghost" : "";
                const isBeat = i % 4 === 0;
                return `<button type="button" class="daw-step-pad ${isBeat ? "is-beat" : ""} ${cls}" style="--pad-col:${dr.color};height:${expanded ? 20 : 27}px" data-drum-row="${dr.key}" data-step="${i}" aria-label="${dr.label} step ${i + 1}" aria-pressed="${on}">${isRoll ? "2×" : ""}</button>`;
              }).join("")}
            </div>
          `).join("")}
        </div>
      `;
      $panelEditor.querySelector("[data-drum-extra]")?.addEventListener("click", () => {
        showExtraDrums = !expanded;
        renderEditorPanel();
      });
      $panelEditor.querySelectorAll("[data-club-groove]").forEach((b) => {
        b.addEventListener("click", () => {
          const g = b.dataset.clubGroove;
          if (g === "techno") {
            const drums = {
              kick:  "x...x...x...x...",
              snare: "....x.......x...",
              clap:  "....x.......x...",
              hat:   "..O...O...O...O.",
              crash: "................",
              tom:   "...........o..o.",
            };
            engine.setTrack("drums", { instrument: "techno_rumble" });
            if (multiSec) engine.setSectionPattern(sec.name, { drums });
            else engine.remixPattern({ drums });
          } else if (g === "jungle") {
            const drums = {
              kick:  "x..o......x.....",
              snare: "....x..o.o..x..R",
              clap:  "................",
              hat:   "x.x.x.x.x.x.x.xr",
              crash: "x...............",
              tom:   "................",
            };
            engine.setTrack("drums", { instrument: "jungle_break" });
            if (multiSec) engine.setSectionPattern(sec.name, { drums });
            else engine.remixPattern({ drums });
          }
          syncAppUrl();
        });
      });
      $panelEditor.querySelectorAll("[data-drum-preset]").forEach((b) => {
        b.addEventListener("click", () => {
          if (multiSec) engine.setSectionPattern(sec.name, { drumIntensity: b.dataset.drumPreset });
          else engine.remixPattern({ drumIntensity: b.dataset.drumPreset });
          syncAppUrl();
        });
      });
      $panelEditor.querySelector("[data-drum-clear]")?.addEventListener("click", () => {
        const empty = { kick: "................", snare: "................", clap: "................", hat: "................", crash: "................", tom: "................" };
        if (multiSec) engine.setSectionPattern(sec.name, { drums: empty });
        else engine.remixPattern({ drums: empty });
      });
      $panelEditor.querySelector("[data-sec-reset]")?.addEventListener("click", () => {
        engine.setSectionPattern(sec.name, { resetToGlobal: true });
      });
      $panelEditor.querySelectorAll("[data-drum-row]").forEach((b) => {
        b.addEventListener("click", () => {
          engine.toggleDrumStep(b.dataset.drumRow, parseInt(b.dataset.step, 10), multiSec ? selectedBar : null, true);
        });
      });
      return;
    }

    if (selectedTrack === "bass") {
      const barPats = engine.getPatternsForBar(selectedBar);
      const sec = barPats.section;
      const multiSec = (snap.sections?.length || 1) > 1;
      const bSteps = barPats.bassSteps || [];
      const labelFor = (v) => (v < 0 ? "—" : v === 0 ? "Root" : v === 7 ? "+5th" : v === 12 ? "+Oct" : `+${v}`);
      $panelEditor.innerHTML = `
        <div class="daw-drum-bar">
          <span style="color:#c084fc;font-weight:700">${multiSec ? `Part ${sec.name}` : "Global"}</span>
          <span>${pl ? "Klikaj kroki: Cisza → Pryma → Kwinta → Oktawa" : "Click steps to cycle: Rest → Root → +5th → +Octave"}</span>
          ${multiSec && sec.bassSteps ? `<button type="button" class="daw-chip" data-sec-reset="1" style="margin-left:auto">${pl ? "Wspólny wzór" : "Use Global"}</button>` : ""}
        </div>
        <div class="daw-bass-grid">
          ${Array.from({ length: 16 }, (_, i) => {
            const v = bSteps[i] ?? -1;
            const on = v >= 0;
            return `<button type="button" class="daw-bass-cell ${on ? "is-on" : ""}" data-bass-step="${i}" aria-pressed="${on}">
              <span style="font-size:9px;opacity:.6">${i + 1}</span>
              <b>${labelFor(v)}</b>
            </button>`;
          }).join("")}
        </div>
      `;
      $panelEditor.querySelector("[data-sec-reset]")?.addEventListener("click", () => {
        engine.setSectionPattern(sec.name, { resetToGlobal: true });
      });
      $panelEditor.querySelectorAll("[data-bass-step]").forEach((b) => {
        b.addEventListener("click", () => {
          engine.setBassStep(parseInt(b.dataset.bassStep, 10), undefined, multiSec ? selectedBar : null);
        });
      });
      return;
    }

    if (selectedTrack === "pads") {
      const curStr = snap.chords.join("|");
      $panelEditor.innerHTML = `
        <div class="daw-drum-bar">
          <span>${pl ? "Szybki nastrój harmonii:" : "Quick Chord Mood:"}</span>
          ${Object.keys(CHORD_MOODS).map((m) => {
            const active = CHORD_MOODS[m].join("|") === curStr;
            return `<button type="button" class="daw-chip" data-mood="${m}" aria-pressed="${active}">${pl ? (MOOD_LABELS[m]?.[1] || m) : (MOOD_LABELS[m]?.[0] || m)}</button>`;
          }).join("")}
        </div>
        <div class="daw-chord-grid">
          ${snap.chords.map((ch, idx) => `
            <div class="daw-chord-card">
              <div style="display:flex;align-items:center;justify-content:space-between">
                <span>${pl ? "TAKT" : "BAR"} ${idx + 1}</span>
                <button type="button" class="daw-chip" style="padding:2px 5px;font-size:9.5px" data-aud-chord="${idx}" title="Preview chord">▶</button>
              </div>
              <select data-bar-chord="${idx}" aria-label="Bar ${idx + 1} chord">
                ${(CHORD_PALETTE.includes(ch) ? CHORD_PALETTE : [ch, ...CHORD_PALETTE])
                  .map((opt) => `<option value="${opt}" ${opt === ch ? "selected" : ""}>${opt}</option>`)
                  .join("")}
              </select>
            </div>
          `).join("")}
        </div>
      `;
      $panelEditor.querySelectorAll("[data-mood]").forEach((b) => {
        b.addEventListener("click", () => {
          engine.remixPattern({ mood: b.dataset.mood });
          syncAppUrl();
        });
      });
      $panelEditor.querySelectorAll("[data-aud-chord]").forEach((b) => {
        b.addEventListener("click", () => {
          engine.auditionChord(parseInt(b.dataset.audChord, 10));
        });
      });
      $panelEditor.querySelectorAll("[data-bar-chord]").forEach((sel) => {
        sel.addEventListener("change", () => {
          engine.setBarChord(parseInt(sel.dataset.barChord, 10), sel.value);
          syncAppUrl();
        });
      });
      return;
    }

    if (selectedTrack === "arp") {
      const barPats = engine.getPatternsForBar(selectedBar);
      const sec = barPats.section;
      const multiSec = (snap.sections?.length || 1) > 1;
      const pat = barPats.arpPattern || [0, 1, 2, 1, 0, 2, 3, 1];
      const div = barPats.arpDiv || 2;
      const style = barPats.arpStyle || snap.arpStyle;
      const degNames = ["1st", "3rd", "5th", "7th", "9th"];
      $panelEditor.innerHTML = `
        <div class="daw-drum-bar">
          <span style="color:#c084fc;font-weight:700">${multiSec ? `Part ${sec.name}` : "Global"}</span>
          ${Object.keys(ARP_STYLES).map((id) => `
            <button type="button" class="daw-chip" data-arp-id="${id}" aria-pressed="${style === id}">${pl ? (ARP_LABELS[id]?.[1] || id) : (ARP_LABELS[id]?.[0] || id)}</button>
          `).join("")}
          ${multiSec && sec.arpPattern ? `<button type="button" class="daw-chip" data-sec-reset="1" style="margin-left:auto">${pl ? "Wspólny wzór" : "Use Global"}</button>` : ""}
        </div>
        <div class="daw-bass-grid" style="grid-template-columns:repeat(${pat.length}, minmax(0,1fr))">
          ${pat.map((deg, idx) => {
            const on = deg >= 0;
            const degLbl = on ? degNames[deg % 5] : "—";
            return `<button type="button" class="daw-bass-cell ${on ? "is-on" : ""}" style="${on ? "background:#0c2b42;border-color:#38bdf8;color:#7dd3fc" : ""}" data-arp-edit-step="${idx}" data-arp-step="${idx * div}" aria-pressed="${on}">
              <span style="font-size:9px;opacity:.6">${idx + 1}</span>
              <b>${degLbl}</b>
            </button>`;
          }).join("")}
        </div>
      `;
      $panelEditor.querySelectorAll("[data-arp-id]").forEach((b) => {
        b.addEventListener("click", () => {
          if (multiSec) engine.setSectionPattern(sec.name, { arpStyle: b.dataset.arpId });
          else engine.remixPattern({ arpStyle: b.dataset.arpId });
          syncAppUrl();
        });
      });
      $panelEditor.querySelector("[data-sec-reset]")?.addEventListener("click", () => {
        engine.setSectionPattern(sec.name, { resetToGlobal: true });
      });
      $panelEditor.querySelectorAll("[data-arp-edit-step]").forEach((b) => {
        b.addEventListener("click", () => {
          engine.setArpStep(parseInt(b.dataset.arpEditStep, 10), undefined, multiSec ? selectedBar : null);
        });
      });
      return;
    }

    // Lead or Custom Track Polyphonic Piano Roll (with Note Duration, Octave Shift, Copy/Paste Bar!)
    const isCustom = !!meta.isCustom;
    const customObj = isCustom ? (snap.customTracks || []).find((x) => x.id === selectedTrack) : null;
    const sourceNotes = isCustom ? (customObj?.notes || []) : (snap.leadPhrase || []);
    const rootMidi = (snap.scaleRoot || 57) + 12 + prOctOffset * 12;
    const scaleRows = (snap.scaleIntervals || [0, 2, 3, 5, 7, 8, 10, 12]).slice(0, 8).map((iv) => rootMidi + iv).reverse();
    const barNotes = new Set(
      sourceNotes.filter((n) => n.bar === selectedBar).map((n) => `${n.step}:${n.midi}`)
    );

    const totalBars = snap.bars || 8;
    const secs = snap.sections || [{ name: "A", startBar: 0, bars: totalBars }];
    const activeSec = secs.find((s) => selectedBar >= s.startBar && selectedBar < s.startBar + s.bars) || secs[0];
    const barRangeStart = totalBars > 16 ? activeSec.startBar : 0;
    const barRangeEnd = totalBars > 16 ? Math.min(totalBars, activeSec.startBar + activeSec.bars) : totalBars;
    const secTabsHtml = totalBars > 16
      ? secs.map((s) => `<button type="button" class="daw-chip" style="border-color:#7c3aed66" data-pr-sec="${s.startBar}" aria-pressed="${s === activeSec}">Part ${s.name}</button>`).join("") + `<span style="opacity:.35">|</span>`
      : "";
    const durOpts = [[1, "1/16"], [2, "1/8"], [4, "1/4"], [8, "1/2"], [16, "1B"]];

    $panelEditor.innerHTML = `
      <div class="daw-pr-top">
        ${secTabsHtml}
        ${Array.from({ length: barRangeEnd - barRangeStart }, (_, i) => {
          const b = barRangeStart + i;
          return `<button type="button" class="daw-chip" data-pr-bar="${b}" aria-pressed="${b === selectedBar}">${b + 1}:${snap.chords[b]}</button>`;
        }).join("")}
        <span style="margin-left:auto;display:inline-flex;align-items:center;gap:4px">
          <button type="button" class="daw-chip" data-pr-oct="-1" title="Octave down">Oct−</button>
          <button type="button" class="daw-chip" data-pr-oct="1" title="Octave up">Oct+</button>
          ${durOpts.map(([d, l]) => `<button type="button" class="daw-chip" data-pr-dur="${d}" aria-pressed="${prNoteDur === d}" title="Note length">${l}</button>`).join("")}
          <button type="button" class="daw-chip" data-pr-copy="1" title="Copy bar notes">Copy</button>
          <button type="button" class="daw-chip" data-pr-paste="1" ${copiedBar ? "" : "disabled"} title="Paste copied bar here">Paste</button>
          <button type="button" class="daw-chip" data-pr-clear="1">${pl ? "Wyczyść" : "Clear"}</button>
        </span>
      </div>
      <div class="daw-pr-grid" style="--pr-col:${meta.color || "#34d399"}">
        ${scaleRows.map((m) => `
          <div class="daw-pr-row">
            <span class="daw-pr-note">${midiToName(m)}</span>
            ${Array.from({ length: 16 }, (_, s) => {
              const on = barNotes.has(`${s}:${m}`);
              return `<button type="button" class="daw-pr-cell ${s % 4 === 0 ? "is-beat" : ""} ${on ? "is-on" : ""}" data-pr-step="${s}" data-pr-midi="${m}" aria-pressed="${on}" aria-label="${midiToName(m)} step ${s + 1}"></button>`;
            }).join("")}
          </div>
        `).join("")}
      </div>
    `;
    $panelEditor.querySelectorAll("[data-pr-sec]").forEach((b) => {
      b.addEventListener("click", () => {
        selectedBar = parseInt(b.dataset.prSec, 10);
        syncAllUi();
        $barHdrs[selectedBar]?.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" });
      });
    });
    $panelEditor.querySelectorAll("[data-pr-bar]").forEach((b) => {
      b.addEventListener("click", () => {
        selectedBar = parseInt(b.dataset.prBar, 10);
        syncAllUi();
      });
    });
    $panelEditor.querySelectorAll("[data-pr-oct]").forEach((b) => {
      b.addEventListener("click", () => {
        prOctOffset = clamp(prOctOffset + parseInt(b.dataset.prOct, 10), -1, 1);
        renderEditorPanel();
      });
    });
    $panelEditor.querySelectorAll("[data-pr-dur]").forEach((b) => {
      b.addEventListener("click", () => {
        prNoteDur = parseInt(b.dataset.prDur, 10);
        renderEditorPanel();
      });
    });
    $panelEditor.querySelector("[data-pr-copy]")?.addEventListener("click", () => {
      copiedBar = { trackId: selectedTrack, bar: selectedBar };
      renderEditorPanel();
    });
    $panelEditor.querySelector("[data-pr-paste]")?.addEventListener("click", () => {
      if (copiedBar) engine.copyBar(selectedTrack, copiedBar.bar, selectedBar);
    });
    $panelEditor.querySelectorAll("[data-pr-step]").forEach((b) => {
      b.addEventListener("click", () => {
        if (isCustom) {
          engine.toggleCustomNote(selectedTrack, selectedBar, parseInt(b.dataset.prStep, 10), parseInt(b.dataset.prMidi, 10), prNoteDur);
        } else {
          engine.toggleLeadNote(selectedBar, parseInt(b.dataset.prStep, 10), parseInt(b.dataset.prMidi, 10), prNoteDur);
        }
      });
    });
    $panelEditor.querySelector("[data-pr-clear]")?.addEventListener("click", () => {
      if (isCustom) engine.clearCustomBar(selectedTrack, selectedBar);
      else engine.clearLeadBar(selectedBar);
    });
  }

  // --- Lower Panel 2: Clean Progressive-Disclosure FX Rack (3 core cards + Advanced Filters & Transitions toggle) ---
  function renderFxPanel() {
    const snap = engine.getSnapshot();
    const pl = getLang() === "pl";
    const allMetas = getAllTrackMetas(snap);
    const tr = snap.tracks[selectedTrack] || snap.tracks.pads;
    const meta = allMetas.find((t) => t.id === selectedTrack) || allMetas[0];
    const hasTrOrAuto = (snap.transitions?.length || 0) + (snap.automations?.length || 0) > 0;
    const hasModActive = (tr.tranceGate || 0) > 0.01 || (tr.lfoRate && tr.lfoRate !== "off");
    const advOpen = showAdvancedFx || hasTrOrAuto || hasModActive;

    $panelFx.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-size:11px;color:#94a3b8">
        <span>${pl ? "Mikser efektów i kanału:" : "Master FX & active channel:"} <b style="color:${meta.color}">${pl ? meta.pl : meta.en}</b></span>
        <button type="button" class="daw-chip" id="dawToggleAdvFx" aria-pressed="${advOpen}">${advOpen ? (pl ? "Ukryj zaawansowane" : "Hide Advanced") : (pl ? "Filtry, Przejścia i Automatyzacja ▸" : "Advanced Filters & Transitions ▸")}</button>
      </div>
      <div class="daw-fx-grid ${advOpen ? "is-adv" : ""}">
        <div class="daw-fx-mod">
          <h4>${pl ? "Przestrzeń i Pogłos" : "Space & Reverb"}</h4>
          <div class="daw-sl">
            <label for="fx-gate">Gated Rev</label>
            <input id="fx-gate" type="range" min="0" max="1" step="0.01" value="${snap.fx.gatedReverb}" data-music-fx="gatedReverb">
            <span>${Math.round(snap.fx.gatedReverb * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="fx-chorus">Juno Chorus</label>
            <input id="fx-chorus" type="range" min="0" max="1" step="0.01" value="${snap.fx.chorus}" data-music-fx="chorus">
            <span>${Math.round(snap.fx.chorus * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="fx-rev">Hall Reverb</label>
            <input id="fx-rev" type="range" min="0" max="1" step="0.01" value="${snap.fx.reverbMix}" data-music-fx="reverbMix">
            <span>${Math.round(snap.fx.reverbMix * 100)}%</span>
          </div>
          <select id="fx-ir" aria-label="Reverb space IR">
            ${IR_OPTIONS.map((ir) => `<option value="${ir.id}" ${ir.id === snap.irId ? "selected" : ""}>IR: ${ir.label}</option>`).join("")}
          </select>
        </div>

        <div class="daw-fx-mod">
          <h4>${pl ? "Delay, Taśma i Lo-Fi" : "Delay, Tape & Lo-Fi"}</h4>
          <div class="daw-sl">
            <label for="fx-delay">Delay Mix</label>
            <input id="fx-delay" type="range" min="0" max="1" step="0.01" value="${snap.fx.delayMix}" data-music-fx="delayMix">
            <span>${Math.round(snap.fx.delayMix * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="fx-lofi">Lo-Fi Tape</label>
            <input id="fx-lofi" type="range" min="0" max="1" step="0.01" value="${snap.fx.lofi ?? 0}" data-music-fx="lofi">
            <span>${Math.round((snap.fx.lofi ?? 0) * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="fx-cut">Master LPF</label>
            <input id="fx-cut" type="range" min="240" max="18000" step="50" value="${snap.fx.masterCutoffHz}" data-music-fx="masterCutoffHz">
            <span>${(snap.fx.masterCutoffHz / 1000).toFixed(1)}k</span>
          </div>
          <div style="display:flex;gap:5px;align-items:center">
            <span style="font-size:10.5px;color:#94a3b8">Sync:</span>
            <select id="fx-delaydiv" style="flex:1" aria-label="Delay division">
              ${["1/8", "3/16", "1/4", "1/2"].map((d) => `<option value="${d}" ${(snap.fx.delayDiv || "3/16") === d ? "selected" : ""}>${d}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="daw-fx-mod" style="border-color:${meta.color}66">
          <h4 style="color:${meta.color};display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>${pl ? "Kanał i Przester" : "Channel & Pedalboard"}: ${pl ? meta.pl : meta.en}</span>
            <span style="display:inline-flex;align-items:center;gap:4px">
              <button type="button" class="daw-chip" id="ch-cab" data-music-cab-sim="true" aria-pressed="${tr.cabSim === false ? "false" : (tr.cabSim === true || ["crunch", "overdrive", "fuzz", "metal"].includes(tr.driveType) || (tr.driveType === "auto" && (tr.instrument === "guitar_dist" || tr.instrument === "guitar_overdrive"))) ? "true" : "false"}" style="padding:2px 6px;font-size:9.5px" title="4x12 Guitar Speaker Cabinet Simulation">Cab 4×12</button>
              ${advOpen ? `<select id="ch-ftype" style="padding:1px 4px;font-size:10px" aria-label="Filter type">${[["lowpass","LPF"],["highpass","HPF"],["bandpass","BPF"],["notch","Notch"]].map(([v, l]) => `<option value="${v}" ${(tr.filterType || "lowpass") === v ? "selected" : ""}>${l}</option>`).join("")}</select>` : ""}
            </span>
          </h4>
          <div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:2px" role="group" aria-label="Distortion Pedal Type">
            ${[
              ["auto", "Auto"],
              ["clean", "Clean"],
              ["crunch", "Crunch"],
              ["overdrive", "OD"],
              ["fuzz", "Fuzz"],
              ["metal", "Metal"],
              ["bitcrush", "Crush"],
            ].map(([id, lbl]) => `<button type="button" class="daw-chip" data-music-drive-type="${id}" aria-pressed="${(tr.driveType || "auto") === id}" style="padding:2px 6px;font-size:10px">${lbl}</button>`).join("")}
          </div>
          <div class="daw-sl">
            <label for="ch-drive">Drive</label>
            <input id="ch-drive" type="range" min="0" max="1" step="0.02" value="${tr.drive ?? 0}">
            <span>${Math.round((tr.drive ?? 0) * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="ch-cut">Filter Hz</label>
            <input id="ch-cut" type="range" min="160" max="16000" step="40" value="${tr.cutoffHz}">
            <span>${tr.cutoffHz >= 1000 ? `${(tr.cutoffHz / 1000).toFixed(1)}k` : Math.round(tr.cutoffHz)}</span>
          </div>
          ${advOpen ? `
          <div class="daw-sl">
            <label for="ch-q">Resonance</label>
            <input id="ch-q" type="range" min="0.5" max="10" step="0.1" value="${tr.filterQ ?? 0.65}">
            <span>${(tr.filterQ ?? 0.65).toFixed(1)}</span>
          </div>` : `
          <div class="daw-sl">
            <label for="ch-pan">Stereo Pan</label>
            <input id="ch-pan" type="range" min="-1" max="1" step="0.02" value="${tr.pan}">
            <span>${tr.pan === 0 ? "C" : (tr.pan < 0 ? `L${Math.round(-tr.pan * 100)}` : `R${Math.round(tr.pan * 100)}`)}</span>
          </div>`}
        </div>

        ${advOpen ? `
        <div class="daw-fx-mod">
          <h4>${pl ? "Gate, LFO i Przejścia (Takt " : "Gate, LFO & Transitions (Bar "}${selectedBar + 1})</h4>
          <div class="daw-sl">
            <label for="ch-gate">Trance Gate</label>
            <input id="ch-gate" type="range" min="0" max="1" step="0.02" value="${tr.tranceGate ?? 0}">
            <span>${Math.round((tr.tranceGate ?? 0) * 100)}%</span>
          </div>
          <div class="daw-sl">
            <label for="ch-lfo-depth">Filter LFO</label>
            <select id="ch-lfo-rate" style="padding:1px 4px;font-size:10px;width:54px;flex:none" aria-label="Filter LFO rate">
              ${["off", "1/2", "1/4", "1/8", "1/16"].map((r) => `<option value="${r}" ${(tr.lfoRate || "off") === r ? "selected" : ""}>${r === "off" ? "Off" : r}</option>`).join("")}
            </select>
            <input id="ch-lfo-depth" type="range" min="0" max="1" step="0.02" value="${tr.lfoDepth ?? 0}">
            <span>${Math.round((tr.lfoDepth ?? 0) * 100)}%</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px">
            <button type="button" class="daw-chip" data-add-tr="riser">+ Riser</button>
            <button type="button" class="daw-chip" data-add-tr="impact">+ Impact</button>
            <button type="button" class="daw-chip" data-add-tr="snare_roll">+ Roll</button>
            <button type="button" class="daw-chip" data-add-tr="tape_stop">+ Stop</button>
            <button type="button" class="daw-chip" data-add-sweep="1">+ Sweep</button>
            ${hasTrOrAuto ? `<button type="button" class="daw-chip" data-clear-tr="1" style="color:#fda4af">Clear</button>` : ""}
          </div>
        </div>` : ""}
      </div>
    `;

    $panelFx.querySelector("#dawToggleAdvFx")?.addEventListener("click", () => {
      showAdvancedFx = !advOpen;
      renderFxPanel();
    });
    $panelFx.querySelectorAll("[data-music-fx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const k = inp.dataset.musicFx;
        const v = parseFloat(inp.value);
        engine.setFx({ [k]: v });
        const sp = inp.nextElementSibling;
        if (sp) sp.textContent = k === "bpm" ? `${Math.round(v)}` : k === "masterCutoffHz" ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v * 100)}%`;
      });
      inp.addEventListener("change", () => syncAppUrl());
    });
    $panelFx.querySelector("#fx-delaydiv")?.addEventListener("change", (ev) => engine.setFx({ delayDiv: ev.target.value }));
    $panelFx.querySelector("#fx-ir")?.addEventListener("change", (ev) => engine.setWorldIr(ev.target.value));
    $panelFx.querySelector("#ch-ftype")?.addEventListener("change", (ev) => engine.setTrack(selectedTrack, { filterType: ev.target.value }));
    $panelFx.querySelectorAll("[data-music-drive-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dt = btn.dataset.musicDriveType;
        const curTr = engine.state.tracks[selectedTrack];
        const patch = { driveType: dt };
        if (dt !== "auto" && dt !== "clean" && (curTr?.drive || 0) < 0.25) patch.drive = dt === "metal" ? 0.85 : dt === "fuzz" ? 0.75 : 0.55;
        engine.setTrack(selectedTrack, patch);
        syncAppUrl();
      });
    });
    $panelFx.querySelector("#ch-cab")?.addEventListener("click", (ev) => {
      const pressed = ev.currentTarget.getAttribute("aria-pressed") === "true";
      engine.setTrack(selectedTrack, { cabSim: !pressed });
      syncAppUrl();
    });
    $panelFx.querySelector("#ch-pan")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { pan: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-cut")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { cutoffHz: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-q")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { filterQ: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-drive")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { drive: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-gate")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { tranceGate: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-lfo-rate")?.addEventListener("change", (ev) => engine.setTrack(selectedTrack, { lfoRate: ev.target.value }));
    $panelFx.querySelector("#ch-lfo-depth")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { lfoDepth: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-chorus")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { chorus: parseFloat(ev.target.value) }));
    $panelFx.querySelector("#ch-rev")?.addEventListener("input", (ev) => engine.setTrack(selectedTrack, { reverb: parseFloat(ev.target.value) }));
    $panelFx.querySelectorAll("[data-add-tr]").forEach((btn) => {
      btn.addEventListener("click", () => engine.setTransition({ mode: "add", bar: selectedBar, type: btn.dataset.addTr }));
    });
    $panelFx.querySelector("[data-add-sweep]")?.addEventListener("click", () => {
      engine.setAutomation({ mode: "add", target: "master.cutoffHz", startBar: Math.max(0, selectedBar - 2), endBar: Math.min(snap.bars, selectedBar + 2), from: 450, to: 14500, curve: "smooth" });
    });
    $panelFx.querySelector("[data-clear-tr]")?.addEventListener("click", () => {
      engine.setTransition({ mode: "clear" });
      engine.setAutomation({ mode: "clear" });
    });
  }

  // --- Lower Panel 3: Playable 2-Octave Synth Keyboard (C4..C6) ---
  function renderKeyboardPanel() {
    const snap = engine.getSnapshot();
    const pl = getLang() === "pl";
    const allMetas = getAllTrackMetas(snap);
    const meta = allMetas.find((t) => t.id === selectedTrack) || allMetas[4];
    const playTrack = selectedTrack === "drums" ? "lead" : selectedTrack;
    const playName = selectedTrack === "drums" ? "LEAD" : (meta.en || playTrack).toUpperCase();
    const whiteMidis = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
    const blackSpecs = [
      { midi: 61, leftPct: 4.9 }, { midi: 63, leftPct: 11.6 },
      { midi: 66, leftPct: 24.9 }, { midi: 68, leftPct: 31.6 }, { midi: 70, leftPct: 38.3 },
      { midi: 73, leftPct: 51.6 }, { midi: 75, leftPct: 58.3 },
      { midi: 78, leftPct: 71.6 }, { midi: 80, leftPct: 78.3 }, { midi: 82, leftPct: 85.0 },
    ];
    const keyHints = { 60: "A", 61: "W", 62: "S", 63: "E", 64: "D", 65: "F", 66: "T", 67: "G", 68: "Y", 69: "H", 70: "U", 71: "J", 72: "K" };

    $panelKbd.innerHTML = `
      <div class="daw-kbd-wrap">
        <div class="daw-kbd-info">
          <span>${pl ? "Grasz na instrumencie ścieżki" : "Playing instrument on track"}: <b style="color:${meta.color}">${playName}</b></span>
          <span style="opacity:.7">${pl ? "Klawiatura komputera: A W S E D F T G Y H U J K" : "Computer keyboard: A W S E D F T G Y H U J K"}</span>
        </div>
        <div class="daw-kbd">
          ${whiteMidis.map((m) => `
            <button type="button" class="daw-key-w" data-kbd-midi="${m}">
              ${keyHints[m] ? `<span style="font-size:9px;opacity:.55;margin-bottom:2px">${keyHints[m]}</span>` : ""}
              <span>${midiToName(m)}</span>
            </button>
          `).join("")}
          ${blackSpecs.map((b) => `
            <button type="button" class="daw-key-b" style="left:${b.leftPct}%" data-kbd-midi="${b.midi}">${keyHints[b.midi] || ""}</button>
          `).join("")}
        </div>
      </div>
    `;
    $panelKbd.querySelectorAll("[data-kbd-midi]").forEach((btn) => {
      const fire = () => {
        const m = parseInt(btn.dataset.kbdMidi, 10);
        engine.recordLiveNote(m, playTrack, prNoteDur);
        btn.classList.add("is-hit");
        setTimeout(() => btn.classList.remove("is-hit"), 180);
      };
      btn.addEventListener("pointerdown", fire);
    });
  }

  function syncAllUi() {
    const snap = engine.getSnapshot();
    const pl = getLang() === "pl";
    const bars = snap.bars || 8;
    const allMetas = getAllTrackMetas(snap);
    if (!allMetas.some((m) => m.id === selectedTrack)) selectedTrack = "drums";
    if (selectedBar >= bars) selectedBar = 0;
    ensureTimelineBars(allMetas, bars, snap.sections || []);

    $play.textContent = snap.playing ? (pl ? "❚❚ Pauza" : "❚❚ Pause") : (pl ? "▶ Graj" : "▶ Play");
    $play.classList.toggle("is-playing", snap.playing);
    $recBtn.setAttribute("aria-pressed", String(!!snap.recording));
    $metroBtn.setAttribute("aria-pressed", String(!!snap.metronome));
    $loopSecBtn.setAttribute("aria-pressed", String(snap.loopSection !== null && snap.loopSection !== undefined));
    $undoBtn.disabled = !snap.canUndo;
    $redoBtn.disabled = !snap.canRedo;
    const liveBpm = Math.round(snap.currentBpm || snap.bpm);
    const hasTempoMap = (snap.tempoMap?.length || 0) > 1;
    $bpmVal.textContent = hasTempoMap ? `${liveBpm} BPM*` : `${liveBpm} BPM`;
    $bpmVal.title = hasTempoMap
      ? `Dynamic tempo map active (base ${snap.bpm} BPM, current ${snap.currentBpm} BPM)`
      : `Song tempo (${snap.bpm} BPM)`;
    $trackCount.textContent = `${allMetas.length} TRK · ${bars}B`;
    $sampleBadge.textContent = `${snap.instrumentsTotal || 64} INST`;
    $sampleBadge.title = `${snap.instrumentsTotal || 64} MIT Instruments + ${snap.drumKitsTotal || 6} Drum Kits (${snap.samplesLoaded}/${snap.samplesTotal} decoded on demand)`;
    $addTrackBtn.disabled = (snap.customTracks?.length || 0) >= 12;
    $addTrackBtn.textContent = pl ? "+ Ścieżka" : "+ Track";
    $menuBtn.textContent = (snap.recording ? "● " : "") + (pl ? "Narzędzia ▾" : "Tools ▾");
    $aiBanner.hidden = aiHintDismissed;
    $aiBannerTxt.innerHTML = pl
      ? `<strong>✦ Ta strona najlepiej działa z agentem AI</strong> — poproś Claude in Chrome, agenta WebMCP albo Maskotkę w rogu, by skomponował utwór (64 instrumenty: gitary, saksofon, bas, orkiestra, synthy) i zmiksował go na żywo.`
      : `<strong>✦ Best experienced with an AI agent</strong> — ask Claude in Chrome, a WebMCP agent, or the Mascot below to compose across 64 instruments (guitars, sax, bass, orchestra, synths), add transitions &amp; mix live.`;
    $aiExamplesBtn.textContent = pl ? "Przykłady promptów" : "Prompt ideas";
    $bottom.classList.toggle("is-collapsed", editorCollapsed);
    $toggleBottom.textContent = editorCollapsed ? (pl ? "▴ Edytor" : "▴ Edit") : (pl ? "▾ Ukryj" : "▾ Hide");

    renderSectionPills(snap);

    const beat = Math.floor((snap.currentStep - 1) / 4) + 1;
    $lcd.innerHTML = `${pl ? "TAKT" : "BAR"} <b>${String(snap.currentBar).padStart(2, "0")}.${beat}</b> · <span class="daw-chord-lcd">${snap.currentChord}</span> · ${snap.loopSeconds}s`;

    for (const b of $modeBtns) {
      b.setAttribute("aria-pressed", String(b.dataset.musicMode === snap.mode));
    }
    if (document.activeElement !== $titleInput) {
      $titleInput.value = snap.songTitle || "Untitled Song";
    }
    $titleInput.placeholder = pl ? "Bez tytułu" : "Untitled Song";
    $newTopBtn.textContent = pl ? "+ Nowa" : "+ New";
    $newTopBtn.title = pl ? "Utwórz nową pustą piosenkę i nadaj tytuł" : "Start a new blank song with a custom title";
    $exportTopBtn.textContent = pl ? "⬇ Pobierz" : "⬇ Export";
    $exportTopBtn.title = pl ? "Pobierz utwór jako MP3, wideo MP4 albo WAV" : "Download song as MP3, MP4 video, or WAV";

    const trByBar = new Map();
    for (const tr of snap.transitions || []) {
      const prev = trByBar.get(tr.bar) || "";
      trByBar.set(tr.bar, prev + (TRANS_BADGE[tr.type] || "★"));
    }
    for (let i = 0; i < $barHdrs.length; i++) {
      const badge = trByBar.get(i) ? `${trByBar.get(i)} ` : "";
      $barHdrs[i].querySelector(".daw-bar-ch").textContent = badge + (snap.chords[i] || "—");
      $barHdrs[i].classList.toggle("is-sel", i === selectedBar);
      $barHdrs[i].classList.toggle("is-now", snap.playing && (snap.currentBar - 1) === i);
    }

    for (const meta of allMetas) {
      const tr = snap.tracks[meta.id];
      const r = rowEls[meta.id];
      if (!tr || !r) continue;
      r.name.textContent = pl ? meta.pl : meta.en;
      r.row.classList.toggle("is-selected", selectedTrack === meta.id);
      r.row.classList.toggle("is-muted", !!tr.mute);
      r.muteBtn.setAttribute("aria-pressed", String(!!tr.mute));
      r.soloBtn.setAttribute("aria-pressed", String(!!tr.solo));
      if (r.instBtn && tr.instrument) {
        const disp = formatInstDisplay(meta.id, tr.instrument);
        r.instLbl.textContent = disp.label;
        r.instBtn.style.setProperty("--inst-col", disp.color);
        r.instBtn.dataset.currentInst = tr.instrument;
        r.instBtn.title = `${disp.label} — ${pl ? "kliknij, aby zmienić instrument" : "click to browse sounds"}`;
      }
      if (document.activeElement !== r.vol) r.vol.value = String(tr.volume);
      const trackClips = snap.clips?.[meta.id] || [];
      for (let b = 0; b < bars; b++) {
        const on = trackClips[b] !== false;
        r.clipSlots[b]?.classList.toggle("is-off", !on);
        r.clipSlots[b]?.classList.toggle("is-sel", selectedTrack === meta.id && selectedBar === b);
        const tg = r.clipTogs[b];
        if (tg) {
          tg.setAttribute("aria-pressed", String(on));
          tg.textContent = on ? "●" : "✕";
        }
      }
    }

    updateMcpPill();
    drawAllTrackLanes();
    if (activeTab === "editor") renderEditorPanel();
    else if (activeTab === "fx") renderFxPanel();
    else if (activeTab === "keyboard") renderKeyboardPanel();
  }

  // --- Wire Transport, Tracks, Tabs & Events ---
  $play.addEventListener("click", () => {
    if (!engine.isPlaying) hostAudio?.setLessonMode?.(true);
    engine.togglePlay();
  });
  // Progressive-disclosure Tools menu + AI Agent Co-Producer Guide modal + Collapsible Editor
  function closeToolsMenu() {
    $menuPop.hidden = true;
    $menuBtn.setAttribute("aria-expanded", "false");
  }
  $menuBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const opening = $menuPop.hidden;
    $menuPop.hidden = !opening;
    $menuBtn.setAttribute("aria-expanded", String(opening));
  });
  document.addEventListener("click", (ev) => {
    if (!$menuPop.hidden && !ev.target.closest("#dawMenuPop") && !ev.target.closest("#dawMenuBtn")) {
      closeToolsMenu();
    }
  });
  $menuPop.addEventListener("click", (ev) => {
    if (ev.target.closest("button, a")) closeToolsMenu();
  });

  function openAiGuide() {
    const pl = getLang() === "pl";
    $aiModalTitle.textContent = pl
      ? "✦ Najlepiej działa z agentem AI (24 narzędzia na żywo)"
      : "✦ Best Experienced With an AI Agent (24 Live Tools)";
    $aiModalSub.textContent = pl
      ? "Music Lab wystawia 24 narzędzia WebMCP / DOM (w tym quiz wariantów z automatycznym oczekiwaniem music_get_variant_result, offline music_analyze, sub-mikser 8 bębnów, automatyzacja tempa, stereo LUFS i szybki render WAV/MP3). Otwórz Claude in Chrome, agenta WebMCP lub Maskotkę:"
      : "Music Lab exposes 24 live WebMCP & DOM producer tools (swipeable & A/B variant quizzes with auto-wait music_get_variant_result, offline music_analyze, 8-row drum sub-mixer, tempo map, stereo LUFS & offline WAV/MP3). Open Claude in Chrome, any WebMCP agent, or the Mascot:";
    const prompts = [
      {
        tag: pl ? "Euphoric Trance (138 BPM · Supersaw + Gate)" : "Euphoric Trance (138 BPM · Supersaw + Gate)",
        text: pl
          ? "Skomponuj 32-taktowy euforyczny Trance 138 BPM w Am (Am-F-C-G): perkusja tr909, rolling 16th trance bass, pady na Trance Supersaw z Trance Gate 0.85 i mocnym sidechainem, arpeggio na Euphoric Trance Pluck, riser + snare_roll i otwarcie filtra przed dropem w takcie 17!"
          : "Compose a 32-bar 138 BPM uplifting Trance track in Am (Am-F-C-G): tr909 drums, rolling 16th bass, Trance Supersaw pads with tranceGate 0.85 and heavy sidechain, Euphoric Trance Pluck 16th arp, and a 2-bar riser + snare_roll + filter sweep into the bar 17 drop!",
      },
      {
        tag: pl ? "Berlin Acid Techno (136 BPM · Rumble + TB-303)" : "Berlin Acid Techno (136 BPM · Rumble + TB-303)",
        text: pl
          ? "Zrób mroczny Berlin Acid Techno 136 BPM (16 taktów): zestaw Berlin Techno 909 + Rumble, hipnotyczny bas na Acid TB-303 z przesterem overdrive, Filter LFO 1/8 i płynnym otwieraniem filtra przez 16 taktów oraz off-beatowe open hi-haty 909."
          : "Create a 16-bar 136 BPM dark Berlin Acid Techno track: techno_rumble kick kit with off-beat open 909 hats, hypnotic Acid TB-303 bassline with overdrive pedal + 1/8 Filter LFO and a 16-bar filter sweep automation!",
      },
      {
        tag: pl ? "UK Jungle / Drum & Bass (172 BPM · Chopped Break + Reese)" : "UK Jungle / Drum & Bass (172 BPM · Chopped Break + Reese)",
        text: pl
          ? "Zbuduj 16-taktowy UK Jungle 172 BPM: zestaw Jungle / DnB Breakbeat z pociętym beatem i rollami 1/32 (r/R) na werblu, ciężki Jungle Reese Bass z Filter LFO 1/4, senne pady Space Choir Pad i przejście tape_stop przed drugą częścią."
          : "Compose a 16-bar 172 BPM UK Jungle / DnB track: jungle_break drums with syncopated ghost snares and 1/32 pitched snare rolls (r/R), growling reese_bass with 1/4 Filter LFO wobble, atmospheric Space Choir pads, and a tape_stop drop into Part B!",
      },
      {
        tag: pl ? "Rock / Metal Riff (Power Chords + Pedalboard)" : "Rock / Metal Riff (Power Chords + Pedalboard)",
        text: pl
          ? "Stwórz 16-taktowy ciężki numer rockowy 124 BPM: Acoustic Studio Kit, Picked Rock Bass, gitarowy riff na power chordach (E2-B2-E3, G2-D3-G3) z palm-mute na Distortion Rock Guitar z kostką Metal (drive 0.88, Cab 4x12 ON)."
          : "Compose a 16-bar 124 BPM rock track: Acoustic Studio Kit, Picked Rock Bass, and a heavy power-chord riff (E2-B2-E3, G2-D3-G3) with palm-mute chugs on Distortion Rock Guitar using the Metal pedal (drive 0.88, cabSim true).",
      },
      {
        tag: pl ? "Akustyczny Band / Folk + Saksofon" : "Acoustic Guitar Band + Saxophone",
        text: pl
          ? "Skomponuj 16-taktowy ciepły numer akustyczny 96 BPM: Acoustic Studio Kit, Upright Acoustic Bass, akordy na Acoustic Steel Guitar, arpeggio na Nylon Guitar i solówkę na Alto Saxophone."
          : "Compose a warm 16-bar 96 BPM acoustic track: Acoustic Studio Kit, Upright Acoustic Bass, strummed Acoustic Steel Guitar chords, Nylon Guitar arp, and an Alto Saxophone melody.",
      },
    ];
    $aiPromptList.innerHTML = prompts.map((p, i) => `
      <div class="daw-prompt-card">
        <div class="daw-pr-head">
          <span>${p.tag}</span>
          <button type="button" class="daw-chip" data-copy-prompt="${i}">${pl ? "Kopiuj prompt" : "Copy prompt"}</button>
        </div>
        <p>${p.text}</p>
      </div>
    `).join("");
    $aiPromptList.querySelectorAll("[data-copy-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.copyPrompt, 10);
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(prompts[idx].text).catch(() => {});
        btn.textContent = pl ? "Skopiowano ✓" : "Copied ✓";
        setTimeout(() => { btn.textContent = pl ? "Kopiuj prompt" : "Copy prompt"; }, 1400);
      });
    });
    $aiModal.hidden = false;
  }

  $mcp.addEventListener("click", openAiGuide);
  $aiExamplesBtn.addEventListener("click", openAiGuide);
  root.querySelector("#dawAiDismiss").addEventListener("click", () => {
    aiHintDismissed = true;
    try { localStorage.setItem("fxlab_music_ai_hint_off", "1"); } catch {}
    $aiBanner.hidden = true;
    requestAnimationFrame(() => refreshMetrics());
  });
  root.querySelector("#dawAiClose").addEventListener("click", () => { $aiModal.hidden = true; });
  $aiModal.addEventListener("click", (ev) => { if (ev.target === $aiModal) $aiModal.hidden = true; });
  root.querySelector("#dawAiOpenMascot").addEventListener("click", () => {
    $aiModal.hidden = true;
    document.querySelector(".ask-open")?.click();
  });

  $toggleBottom.addEventListener("click", () => {
    editorCollapsed = !editorCollapsed;
    syncAllUi();
    requestAnimationFrame(() => refreshMetrics());
  });

  $stop.addEventListener("click", () => engine.stop(true));
  $recBtn.addEventListener("click", () => {
    const next = !engine.getSnapshot().recording;
    engine.setRecording(next);
    if (next) {
      engine.setMetronome(true);
      activeTab = "keyboard";
      for (const x of $tabBtns) x.setAttribute("aria-selected", String(x.dataset.dawTab === "keyboard"));
      $panelEditor.hidden = true;
      $panelFx.hidden = true;
      $panelKbd.hidden = false;
      if (!engine.isPlaying) {
        hostAudio?.setLessonMode?.(true);
        engine.start();
      }
      syncAllUi();
    }
  });
  $metroBtn.addEventListener("click", () => engine.setMetronome(!engine.getSnapshot().metronome));
  $loopSecBtn.addEventListener("click", () => {
    const snap = engine.getSnapshot();
    if (snap.loopSection !== null && snap.loopSection !== undefined) {
      engine.setLoopSection(null);
    } else {
      const secs = snap.sections || [];
      const idx = Math.max(0, secs.findIndex((s) => selectedBar >= s.startBar && selectedBar < s.startBar + s.bars));
      engine.setLoopSection(idx);
    }
  });
  $undoBtn.addEventListener("click", () => engine.undo());
  $redoBtn.addEventListener("click", () => engine.redo());

  function renderSaveModal() {
    const slots = engine.listProjectSlots();
    $restoreAuto.hidden = !engine.hasAutosave();
    $jsonBox.value = engine.exportProjectJson();
    $slotsList.innerHTML = slots.length
      ? slots.map((s) => `
          <div class="daw-slot-row">
            <b>${s.name}</b>
            <span>${s.bars}B · ${s.bpm} BPM</span>
            <button type="button" class="daw-chip" data-load-slot="${s.name}">Load</button>
            <button type="button" class="daw-chip" data-del-slot="${s.name}" style="color:#fda4af">×</button>
          </div>
        `).join("")
      : `<div style="font-size:11px;color:#64748b">No saved slots yet. Your edits also autosave automatically in this browser.</div>`;
    $slotsList.querySelectorAll("[data-load-slot]").forEach((b) => {
      b.addEventListener("click", () => {
        engine.loadProjectSlot(b.dataset.loadSlot);
        $saveModal.hidden = true;
        syncAllUi();
      });
    });
    $slotsList.querySelectorAll("[data-del-slot]").forEach((b) => {
      b.addEventListener("click", () => {
        engine.deleteProjectSlot(b.dataset.delSlot);
        renderSaveModal();
      });
    });
  }
  // Inline Song Title editing + New Song modal + Stylish Instrument Browser events
  const commitInlineTitle = () => {
    const clean = engine.setSongTitle($titleInput.value);
    $titleInput.value = clean;
  };
  $titleInput.addEventListener("change", commitInlineTitle);
  $titleInput.addEventListener("blur", commitInlineTitle);
  $titleInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); commitInlineTitle(); $titleInput.blur(); }
    else if (ev.key === "Escape") { $titleInput.value = engine.state.songTitle || "Untitled Song"; $titleInput.blur(); }
  });

  function openNewSongModal() {
    const pl = getLang() === "pl";
    root.querySelector("#dawNewModalTitle").textContent = pl ? "✦ Nowa piosenka" : "✦ New Blank Song";
    root.querySelector("#dawNewTitleLbl").textContent = pl ? "Tytuł piosenki" : "Song Title";
    root.querySelector("#dawNewLenLbl").textContent = pl ? "Długość i tempo" : "Length & Tempo";
    root.querySelector("#dawNewCancel").textContent = pl ? "Anuluj" : "Cancel";
    $newCreate.textContent = pl ? "Utwórz pustą piosenkę" : "Create Blank Song";
    $newTitle.placeholder = pl ? "np. Zachód Słońca, Neonowy Funk…" : "e.g. Sunset Acoustic, Neon Highway…";
    $newTitle.value = "";
    $newBpm.value = String(engine.state.bpm || 100);
    newSongBars = 8;
    $newBarsSeg.querySelectorAll("[data-new-bars]").forEach((b) => {
      b.setAttribute("aria-pressed", String(parseInt(b.dataset.newBars, 10) === newSongBars));
    });
    $newModal.hidden = false;
    setTimeout(() => $newTitle.focus(), 10);
  }
  function createNewSongFromModal() {
    const title = $newTitle.value.trim() || (getLang() === "pl" ? "Nowa piosenka" : "Untitled Song");
    const bpm = clamp(parseInt($newBpm.value, 10) || 100, 65, 200);
    selectedTrack = "drums";
    selectedBar = 0;
    engine.newSong({ title, bars: newSongBars, bpm });
    $newModal.hidden = true;
    syncAllUi();
    syncAppUrl();
  }
  $newTopBtn.addEventListener("click", openNewSongModal);
  $newSongBtn.addEventListener("click", openNewSongModal);
  $newBarsSeg.querySelectorAll("[data-new-bars]").forEach((b) => {
    b.addEventListener("click", () => {
      newSongBars = parseInt(b.dataset.newBars, 10) || 8;
      $newBarsSeg.querySelectorAll("[data-new-bars]").forEach((x) => {
        x.setAttribute("aria-pressed", String(x === b));
      });
    });
  });
  $newCreate.addEventListener("click", createNewSongFromModal);
  $newTitle.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); createNewSongFromModal(); }
    else if (ev.key === "Escape") { $newModal.hidden = true; }
  });
  root.querySelector("#dawNewClose").addEventListener("click", () => { $newModal.hidden = true; });
  root.querySelector("#dawNewCancel").addEventListener("click", () => { $newModal.hidden = true; });
  $newModal.addEventListener("click", (ev) => { if (ev.target === $newModal) $newModal.hidden = true; });

  root.querySelector("#dawInstClose").addEventListener("click", closeInstBrowser);
  $instModal.addEventListener("click", (ev) => { if (ev.target === $instModal) closeInstBrowser(); });
  $instSearch.addEventListener("input", () => {
    instPickerQuery = $instSearch.value;
    renderInstBrowser();
  });
  $instSearch.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); closeInstBrowser(); }
    else if (ev.key === "Enter") {
      const first = $instGrid.querySelector("[data-pick-inst]");
      if (first) { ev.preventDefault(); first.click(); }
    }
  });
  $instSearchClear.addEventListener("click", () => {
    instPickerQuery = "";
    $instSearch.value = "";
    renderInstBrowser();
    $instSearch.focus();
  });

  // Client-side MP3 / MP4 / WAV Studio Export modal
  function updateExportModalSummary() {
    const pl = getLang() === "pl";
    const snap = engine.getSnapshot();
    const totalSec = (snap.loopSeconds || ((snap.bars * 4 * 60) / snap.bpm)) * exportLoops + 1.6;
    const vidSpec = pickVideoMimeType();
    root.querySelector("#dawExpModalTitle").textContent = pl ? "⬇ Pobierz utwór (MP3 / MP4 / WAV)" : "⬇ Export Song (MP3 / MP4 / WAV)";
    root.querySelector("#dawExpSub").textContent = pl
      ? `Utwór „${snap.songTitle}” (${snap.bars} taktów · ${snap.bpm} BPM). Nagrywanie odbywa się w czasie rzeczywistym bezpośrednio w przeglądarce (100% lokalnie).`
      : `Song “${snap.songTitle}” (${snap.bars} bars · ${snap.bpm} BPM). Captured cleanly in real time straight from the Web Audio master bus (100% local).`;
    root.querySelector("#dawExpVidTitle").textContent = vidSpec ? `${vidSpec.ext.toUpperCase()} Video` : "MP4 Video";
    root.querySelector("#dawExpVidSub").textContent = vidSpec
      ? `1280×720 HD visualizer · ${vidSpec.label}`
      : (pl ? "Brak wsparcia MediaRecorder w tej przeglądarce" : "Video capture unavailable in this browser");
    root.querySelector("#dawExpLoopsLbl").textContent = pl ? "Długość" : "Duration";
    $expEst.textContent = `~${totalSec.toFixed(1)}s`;
    $expFmtCards.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.expFmt === exportFormat)));
    $expLoopsBtns.forEach((b) => b.setAttribute("aria-pressed", String(parseInt(b.dataset.expLoops, 10) === exportLoops)));
    if (!activeExportJob) {
      $expStart.disabled = false;
      $expStart.textContent = pl ? `⬇ Nagraj i pobierz .${exportFormat}` : `⬇ Record & Download .${exportFormat}`;
      $expCancel.textContent = pl ? "Zamknij" : "Close";
    }
  }
  function openExportModal() {
    if (!activeExportJob) {
      $expProgWrap.hidden = true;
      $expBarFill.style.width = "0%";
      $expStatus.textContent = "";
    }
    updateExportModalSummary();
    $exportModal.hidden = false;
  }
  function closeExportModal() {
    if (activeExportJob) {
      activeExportJob.cancel();
      activeExportJob = null;
    }
    $exportModal.hidden = true;
  }
  $exportTopBtn.addEventListener("click", openExportModal);
  $exportMenuBtn.addEventListener("click", openExportModal);
  root.querySelector("#dawExpClose").addEventListener("click", closeExportModal);
  $expCancel.addEventListener("click", closeExportModal);
  $exportModal.addEventListener("click", (ev) => { if (ev.target === $exportModal && !activeExportJob) closeExportModal(); });
  $expFmtCards.forEach((c) => {
    c.addEventListener("click", () => {
      if (activeExportJob) return;
      exportFormat = c.dataset.expFmt;
      updateExportModalSummary();
    });
  });
  $expLoopsBtns.forEach((b) => {
    b.addEventListener("click", () => {
      if (activeExportJob) return;
      exportLoops = parseInt(b.dataset.expLoops, 10) || 1;
      updateExportModalSummary();
    });
  });
  $expStart.addEventListener("click", async () => {
    if (activeExportJob) return;
    const pl = getLang() === "pl";
    hostAudio?.setLessonMode?.(true);
    const labelMap = new Map([
      ...INSTRUMENTS.map((i) => [i.id, i.label]),
      ...DRUM_KITS.map((k) => [k.id, k.label]),
    ]);
    $expProgWrap.hidden = false;
    $expBarFill.style.width = "2%";
    $expStart.disabled = true;
    $expStart.textContent = pl ? "Nagrywanie…" : "Recording…";
    $expCancel.textContent = pl ? "Przerwij" : "Cancel";
    const job = startStudioExport(engine, {
      format: exportFormat,
      loops: exportLoops,
      instLabels: labelMap,
      onProgress: ({ pct, label }) => {
        $expBarFill.style.width = `${pct}%`;
        $expStatus.textContent = label;
      },
    });
    activeExportJob = job;
    try {
      await job.promise;
    } catch (err) {
      if (String(err?.message || "").includes("cancelled")) {
        $expStatus.textContent = pl ? "Eksport przerwany." : "Export cancelled.";
      } else {
        $expStatus.textContent = `Error: ${err?.message || err}`;
      }
    } finally {
      activeExportJob = null;
      updateExportModalSummary();
    }
  });

  $saveBtn.addEventListener("click", () => {
    $slotName.value = engine.state.songTitle || "";
    renderSaveModal();
    $saveModal.hidden = false;
  });
  root.querySelector("#dawSaveClose").addEventListener("click", () => { $saveModal.hidden = true; });
  $saveModal.addEventListener("click", (ev) => { if (ev.target === $saveModal) $saveModal.hidden = true; });
  root.querySelector("#dawSlotSave").addEventListener("click", () => {
    engine.saveProjectSlot($slotName.value);
    $slotName.value = "";
    renderSaveModal();
  });
  $restoreAuto.addEventListener("click", () => {
    if (engine.restoreAutosave()) {
      $saveModal.hidden = true;
      syncAllUi();
    }
  });
  root.querySelector("#dawJsonCopy").addEventListener("click", () => {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText($jsonBox.value).catch(() => {});
    const b = root.querySelector("#dawJsonCopy");
    b.textContent = "Copied ✓";
    setTimeout(() => { b.textContent = "Copy JSON"; }, 1400);
  });
  root.querySelector("#dawJsonImport").addEventListener("click", () => {
    try {
      engine.importProjectJson($jsonBox.value);
      $saveModal.hidden = true;
      syncAllUi();
    } catch (err) {
      flashMcpBadge(`JSON error: ${err.message}`);
    }
  });
  $arrange.addEventListener("wheel", (ev) => {
    if (Math.abs(ev.deltaX) > 2 || ev.shiftKey) userScrollLockUntil = Date.now() + 3500;
    drawSongMinimap();
  }, { passive: true });
  $arrange.addEventListener("scroll", () => { drawSongMinimap(); }, { passive: true });
  $arrange.addEventListener("pointerdown", () => { userScrollLockUntil = Date.now() + 2000; }, { passive: true });

  $followBtn?.addEventListener("click", () => {
    followPlayhead = !followPlayhead;
    $followBtn.setAttribute("aria-pressed", String(followPlayhead));
    if (followPlayhead) userScrollLockUntil = 0;
  });
  $quizBtn?.addEventListener("click", () => {
    variantQuiz.openDemo();
  });

  (() => {
    if (!$minimapWrap) return;
    let draggingMm = false;
    let movedMm = false;
    let startClientX = 0;
    const panToClientX = (clientX, shouldSeek = false) => {
      const rect = $minimapWrap.getBoundingClientRect();
      const frac = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const totalTimelineW = Math.max(1, cachedTimelineW || ($arrange.scrollWidth - 268));
      const visW = Math.max(80, $arrange.clientWidth - 268);
      const maxScroll = Math.max(0, totalTimelineW - visW);
      $arrange.scrollLeft = clamp(frac * totalTimelineW - visW * 0.35, 0, maxScroll);
      userScrollLockUntil = Date.now() + 3200;
      if (shouldSeek) {
        const bars = Math.max(1, engine.state.bars || 8);
        const barIdx = clamp(Math.floor(frac * bars), 0, bars - 1);
        selectedBar = barIdx;
        engine.seekBar(barIdx);
        userScrollLockUntil = 0;
      }
      drawSongMinimap(shouldSeek ? frac : null);
    };
    $minimapWrap.addEventListener("pointerdown", (ev) => {
      draggingMm = true;
      movedMm = false;
      startClientX = ev.clientX;
      $minimapWrap.setPointerCapture(ev.pointerId);
      panToClientX(ev.clientX, false);
    });
    $minimapWrap.addEventListener("pointermove", (ev) => {
      if (!draggingMm) return;
      if (Math.abs(ev.clientX - startClientX) > 4) movedMm = true;
      panToClientX(ev.clientX, false);
    });
    const endMm = (ev) => {
      if (!draggingMm) return;
      draggingMm = false;
      if (!movedMm) panToClientX(ev.clientX, true);
    };
    $minimapWrap.addEventListener("pointerup", endMm);
    $minimapWrap.addEventListener("pointercancel", () => { draggingMm = false; });
  })();
  root.querySelector("#dawBpmDn").addEventListener("click", () => {
    engine.setFx({ bpm: engine.state.bpm - 5 });
    syncAppUrl();
  });
  root.querySelector("#dawBpmUp").addEventListener("click", () => {
    engine.setFx({ bpm: engine.state.bpm + 5 });
    syncAppUrl();
  });
  root.querySelector("#dawFill").addEventListener("click", () => engine.triggerFill(4));
  root.querySelector("#dawReset").addEventListener("click", () => {
    engine.loadPreset(presetIdx, { keepTransport: true });
    syncAppUrl();
  });
  $addTrackBtn.addEventListener("click", () => {
    try {
      const created = engine.addTrack();
      selectedTrack = created.id;
      activeTab = "editor";
      for (const x of $tabBtns) x.setAttribute("aria-selected", String(x.dataset.dawTab === "editor"));
      $panelEditor.hidden = false;
      $panelFx.hidden = true;
      $panelKbd.hidden = true;
      syncAllUi();
      rowEls[created.id]?.row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      syncAppUrl();
    } catch {}
  });
  function setInfoCardOpen(open, { autoHideMs = 0 } = {}) {
    if (infoCardTimer) { clearTimeout(infoCardTimer); infoCardTimer = 0; }
    infoCardOpen = !!open;
    document.body.classList.toggle("is-music-card-open", visible && infoCardOpen);
    $infoBtn.setAttribute("aria-pressed", String(infoCardOpen));
    if (visible && infoCardOpen) {
      const card = document.getElementById("card");
      if (card?.classList.contains("is-collapsed")) {
        ignoreCardToggle = true;
        document.getElementById("cardToggle")?.click();
        ignoreCardToggle = false;
      }
      if (autoHideMs > 0) {
        infoCardTimer = setTimeout(() => {
          if (visible && infoCardOpen) setInfoCardOpen(false);
        }, autoHideMs);
      }
    }
  }
  const hostCard = document.getElementById("card");
  if (hostCard) {
    hostCard.addEventListener("pointerenter", () => {
      if (visible && infoCardTimer) { clearTimeout(infoCardTimer); infoCardTimer = 0; }
    });
    hostCard.addEventListener("focusin", () => {
      if (visible && infoCardTimer) { clearTimeout(infoCardTimer); infoCardTimer = 0; }
    });
  }
  const hostCardToggle = document.getElementById("cardToggle");
  if (hostCardToggle) {
    hostCardToggle.addEventListener("click", () => {
      if (visible && infoCardOpen && !ignoreCardToggle) {
        setInfoCardOpen(false);
      }
    });
  }
  $infoBtn.addEventListener("click", () => {
    setInfoCardOpen(!infoCardOpen);
  });

  root.querySelector("#dawCopyLink").addEventListener("click", () => {
    const btn = root.querySelector("#dawCopyLink");
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(location.href).catch(() => {});
    btn.textContent = getLang() === "pl" ? "Skopiowano ✓" : "Copied ✓";
    setTimeout(() => { btn.textContent = "Link"; }, 1500);
  });

  for (const b of $modeBtns) {
    b.addEventListener("click", () => {
      engine.setMode(b.dataset.musicMode);
      syncAppUrl();
    });
  }

  for (const tb of $tabBtns) {
    tb.addEventListener("click", () => {
      activeTab = tb.dataset.dawTab;
      if (editorCollapsed) editorCollapsed = false;
      for (const x of $tabBtns) x.setAttribute("aria-selected", String(x === tb));
      $panelEditor.hidden = activeTab !== "editor";
      $panelFx.hidden = activeTab !== "fx";
      $panelKbd.hidden = activeTab !== "keyboard";
      syncAllUi();
    });
  }

  document.addEventListener("fxlab:lang", () => syncAllUi());

  function refreshMetrics() {
    const firstLane = rowEls.drums?.lane;
    if (firstLane) cachedTimelineW = firstLane.offsetWidth || firstLane.getBoundingClientRect().width || 600;
    drawAllTrackLanes();
  }
  window.addEventListener("resize", refreshMetrics);

  function drawMasterScope(tel) {
    const w = $scope.width;
    const h = $scope.height;
    scopeCtx.clearRect(0, 0, w, h);
    scopeCtx.fillStyle = "#080b13";
    scopeCtx.fillRect(0, 0, w, h);

    // Subtle center line
    scopeCtx.strokeStyle = "rgba(56,189,248,0.16)";
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, h * 0.5);
    scopeCtx.lineTo(w, h * 0.5);
    scopeCtx.stroke();

    // Mini spectrum bars behind waveform
    if (tel.freqData && tel.playing) {
      const bins = 24;
      const bw = w / bins;
      scopeCtx.fillStyle = "rgba(168,85,247,0.28)";
      for (let i = 0; i < bins; i++) {
        const v = tel.freqData[i * 2] / 255;
        const bh = v * (h - 6);
        scopeCtx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
      }
    }

    // Crisp waveform line
    if (tel.waveData && tel.playing) {
      scopeCtx.strokeStyle = "#38bdf8";
      scopeCtx.lineWidth = 2;
      scopeCtx.beginPath();
      const len = tel.waveData.length;
      for (let i = 0; i < len; i += 4) {
        const x = (i / (len - 1)) * w;
        const y = h * 0.5 + tel.waveData[i] * (h * 0.72);
        if (i === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
      scopeCtx.stroke();
    }
  }

  syncAllUi();

  return {
    id: "music",
    defaultCamera: { yaw: 0, pitch: 0, dist: 4, lookY: 0, fovDeg: 45, autoOrbitSpeed: 0 },

    setVisible(isVis) {
      visible = !!isVis;
      document.body.classList.toggle("is-music-lab", visible);
      root.hidden = !visible;
      if (visible) {
        hostAudio?.setLessonMode?.(true);
        if (window.FXLAB) window.FXLAB.music = toolsCtrl.publicApi;
        toolsCtrl.registerWebMcp();
        setInfoCardOpen(true, { autoHideMs: 6500 });
        requestAnimationFrame(() => {
          refreshMetrics();
          syncAllUi();
        });
      } else {
        setInfoCardOpen(false);
        engine.stop(false);
        toolsCtrl.unregister();
      }
    },

    enterStep(idx) {
      presetIdx = clamp(idx, 0, MUSIC_PRESETS.length - 1);
      engine.loadPreset(presetIdx, { keepTransport: true });
      syncAllUi();
    },

    triggerAction(actionId) {
      if (actionId === "play") engine.togglePlay();
      else if (actionId === "fill") engine.triggerFill(4);
      syncAllUi();
    },

    isActionActive(actionId) {
      return actionId === "play" ? engine.isPlaying : false;
    },

    getTechBadge() {
      const snap = engine.getSnapshot();
      return `${snap.bpm} BPM · ${snap.mode === "retro" ? "8-BIT CHIP" : "80s ANALOG"} · DAW`;
    },

    onKeyDown(ev) {
      if (!visible) return false;
      if (ev.key === "Escape") {
        if (!$instModal.hidden) { closeInstBrowser(); return true; }
        if (!$newModal.hidden) { $newModal.hidden = true; return true; }
        if (!$exportModal.hidden) { closeExportModal(); return true; }
        if (!$saveModal.hidden) { $saveModal.hidden = true; return true; }
        if (!$aiModal.hidden) { $aiModal.hidden = true; return true; }
        if (!$menuPop.hidden) { closeToolsMenu(); return true; }
      }
      if (ev.target?.closest?.("input, textarea, select") || !$instModal.hidden || !$newModal.hidden || !$exportModal.hidden || !$saveModal.hidden || !$aiModal.hidden) {
        return false;
      }
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
        if (ev.shiftKey) engine.redo();
        else engine.undo();
        return true;
      }
      if (ev.key === " ") {
        if (!engine.isPlaying) hostAudio?.setLessonMode?.(true);
        engine.togglePlay();
        return true;
      }
      if (ev.key === "f" || ev.key === "F") {
        engine.triggerFill(4);
        return true;
      }
      const k = ev.key.toLowerCase();
      if (activeTab === "keyboard" && KEYMAP_NOTES[k] !== undefined && !ev.repeat) {
        const playTrack = selectedTrack === "drums" ? "lead" : selectedTrack;
        engine.recordLiveNote(KEYMAP_NOTES[k], playTrack, prNoteDur);
        const btn = $panelKbd.querySelector(`[data-kbd-midi="${KEYMAP_NOTES[k]}"]`);
        if (btn) {
          btn.classList.add("is-hit");
          setTimeout(() => btn.classList.remove("is-hit"), 160);
        }
        return true;
      }
      return false;
    },

    onReset() {
      engine.loadPreset(presetIdx, { keepTransport: true });
      syncAllUi();
    },

    applyUrlParams(params) {
      if (!params) return;
      const m = params.get("mode");
      if (m === "analog" || m === "retro") engine.setMode(m);
      const fxPatch = {};
      const bpm = parseFloat(params.get("bpm"));
      if (Number.isFinite(bpm)) fxPatch.bpm = bpm;
      const gate = parseFloat(params.get("gate"));
      if (Number.isFinite(gate)) fxPatch.gatedReverb = gate;
      const ch = parseFloat(params.get("chorus"));
      if (Number.isFinite(ch)) fxPatch.chorus = ch;
      const wm = parseFloat(params.get("warmth"));
      if (Number.isFinite(wm)) fxPatch.tapeWarmth = wm;
      const dl = parseFloat(params.get("delay"));
      if (Number.isFinite(dl)) fxPatch.delayMix = dl;
      const rv = parseFloat(params.get("rev"));
      if (Number.isFinite(rv)) fxPatch.reverbMix = rv;
      if (Object.keys(fxPatch).length) engine.setFx(fxPatch);
      const mood = params.get("mood");
      const arp = params.get("arp");
      if (mood || arp) engine.remixPattern({ ...(mood ? { mood } : {}), ...(arp ? { arpStyle: arp } : {}) });
      const muted = params.get("mute");
      if (muted && muted !== "1") {
        const set = new Set(muted.split(","));
        for (const t of TRACK_META) {
          if (set.has(t.id)) engine.setTrack(t.id, { mute: true });
        }
      }
      syncAllUi();
    },

    getUrlParams() {
      const snap = engine.getSnapshot();
      const out = { mode: snap.mode, bpm: String(snap.bpm), arp: snap.arpStyle };
      const muted = TRACK_META.filter((t) => snap.tracks[t.id]?.mute).map((t) => t.id);
      if (muted.length) out.mute = muted.join(",");
      return out;
    },

    update(dt) {
      if (!visible) return;
      const tel = engine.getTelemetry(dt);

      // Update per-track GPU VU meters (built-in + custom tracks)
      for (const [id, r] of Object.entries(rowEls)) {
        r.vu.style.transform = `scaleX(${clamp(tel.peaks[id] || 0, 0, 1).toFixed(3)})`;
      }

      // Update continuous vertical timeline playhead (pure GPU transform!) + Smart Horizontal Auto-Follow!
      const playFrac = tel.step128 / Math.max(1, tel.totalSteps);
      const playheadX = playFrac * cachedTimelineW;
      if (tel.playing) {
        $playhead.style.transform = `translate3d(${playheadX.toFixed(1)}px, 0, 0)`;
        $playhead.style.opacity = "0.95";
        if (followPlayhead && Date.now() > userScrollLockUntil && $arrange.scrollWidth > $arrange.clientWidth + 8) {
          const visW = Math.max(120, $arrange.clientWidth - 268);
          const maxScroll = Math.max(0, cachedTimelineW - visW);
          const curL = $arrange.scrollLeft;
          const outLeft = playheadX < curL + visW * 0.06;
          const outRight = playheadX > curL + visW * 0.72;
          if (outLeft || outRight) {
            const targetL = clamp(playheadX - visW * 0.20, 0, maxScroll);
            if (Math.abs(targetL - curL) > 6) {
              const isLoopWrap = playheadX < curL - visW * 0.5;
              $arrange.scrollTo({ left: targetL, behavior: isLoopWrap ? "auto" : "smooth" });
            }
          }
        }
      } else {
        $playhead.style.opacity = "0.28";
      }
      drawSongMinimap(playFrac);

      // Live LCD bar/beat + step sequencer playhead highlight (only when step changes)
      const step0 = tel.step - 1;
      const bar0 = tel.bar - 1;
      if (tel.playing && (bar0 !== lastRenderedBar || step0 !== lastRenderedStep16)) {
        lastRenderedBar = bar0;
        lastRenderedStep16 = step0;
        const snap = engine.getSnapshot();
        const pl = getLang() === "pl";
        const beat = Math.floor(step0 / 4) + 1;
        $lcd.innerHTML = `${pl ? "TAKT" : "BAR"} <b>${String(tel.bar).padStart(2, "0")}.${beat}</b> · <span class="daw-chord-lcd">${snap.currentChord}</span> · ${snap.loopSeconds}s`;
        const liveBpm = Math.round(snap.currentBpm || snap.bpm);
        $bpmVal.textContent = (snap.tempoMap?.length || 0) > 1 ? `${liveBpm} BPM*` : `${liveBpm} BPM`;
        renderSectionPills(snap);
        for (let i = 0; i < $barHdrs.length; i++) {
          $barHdrs[i].classList.toggle("is-now", i === bar0);
        }
        // Highlight live step column in active step sequencer / piano roll
        if (activeTab === "editor") {
          $panelEditor.querySelectorAll(".is-cur").forEach((el) => el.classList.remove("is-cur"));
          if (selectedTrack === "drums") {
            $panelEditor.querySelectorAll(`[data-step="${step0}"]`).forEach((el) => el.classList.add("is-cur"));
          } else if (selectedTrack === "bass") {
            $panelEditor.querySelector(`[data-bass-step="${step0}"]`)?.classList.add("is-cur");
          } else if (selectedTrack === "arp") {
            $panelEditor.querySelector(`[data-arp-step="${step0}"]`)?.classList.add("is-cur");
          } else if ((selectedTrack === "lead" || rowEls[selectedTrack]?.isCustom) && selectedBar === bar0) {
            $panelEditor.querySelectorAll(`[data-pr-step="${step0}"]`).forEach((el) => el.classList.add("is-cur"));
          }
        }
      }

      drawMasterScope(tel);
    },

    render(w, h) {
      // Clean solid dark studio backdrop — zero 3D scenes!
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0.043, 0.055, 0.090, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}
