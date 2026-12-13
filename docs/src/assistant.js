/* The Sigma Scholars Studio mascot on FX Lab: explains graphics effects and stages, toggles split-screen
   and triggers interactive simulations. Uses the browser's built-in model via genaicode/browser.
   Loaded by index.html only where that model exists. */
import { createPageAgent } from "../vendor/genaicode-browser.js";
import { mountAsk, esc } from "../ask/ask.js";

const FX = window.FXLAB;
const ALL_STEPS = FX.EFFECTS.flatMap(e => e.steps.map((s, idx) => ({ effect: e, step: s, idx })));
const stepLine = (e, s) => `${s.id} (${e.en}, ${s.era}): "${s.en}". ${s.noteEn}`;
const STOP = new Set("the a an is are was were do does did how what where when why which who in on of to for and or it this that with i my me you can show effect step".split(" "));
const words = t => String(t).toLowerCase().match(/[a-z0-9-]{2,}/g)?.filter(w => !STOP.has(w)) ?? [];

const tools = [
  {
    name: "list_effects",
    description: "List all eight FX Lab effects (Pixel-Art Gaussian Splats, Evolution of Fire, Evolution of Water, Evolution of Shadows, Evolution of Cloth, Evolution of Fur, Evolution of Glass & Caustics, Evolution of Clouds & Sky) and their step ids.",
    run: () => FX.EFFECTS.map(e => `${e.id} ("${e.en}"): ` + e.steps.map(s => `${s.id} "${s.en}" (${s.era})`).join("; ")).join("\n"),
  },
  {
    name: "current_view",
    description: "The effect, step and split-screen mode currently running on screen.",
    run: () => {
      const c = FX.current();
      return `${stepLine(c.effect, c.step)} Split compare is ${c.split ? "ON" : "OFF"}.`;
    },
  },
  {
    name: "find_technique",
    description: "Find steps covering a specific rendering technique, e.g. \"bayer\", \"doom\", \"caustics\", \"fresnel\", \"navier-stokes\", \"splash\".",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    run: ({ query }) => {
      const q = words(query);
      if (!q.length) return "Give one or two key words.";
      const hits = ALL_STEPS.map(x => {
        const low = `${x.effect.id} ${x.effect.en} ${x.step.id} ${x.step.era} ${x.step.en} ${x.step.noteEn}`.toLowerCase();
        return { x, score: q.reduce((n, w) => n + (low.includes(w) ? 1 : 0), 0) };
      }).filter(h => h.score).sort((a, b) => b.score - a.score);
      return hits.length ? hits.slice(0, 4).map(h => stepLine(h.x.effect, h.x.step)).join("\n") : "No step matches. Try list_effects.";
    },
  },
  {
    name: "show_step",
    description: "Switch the screen to any step by its step id (e.g. S5, F2, F8, W4, W8).",
    inputSchema: { type: "object", properties: { id: { type: "string", enum: ALL_STEPS.map(x => x.step.id) } }, required: ["id"] },
    run: ({ id }) => FX.showByStepId(id) ? `Now showing ${stepLine(FX.current().effect, FX.current().step)}` : "No such step.",
  },
  {
    name: "set_split",
    description: "Turn the before/after split-screen comparison divider on or off.",
    inputSchema: { type: "object", properties: { enabled: { type: "boolean" } }, required: ["enabled"] },
    run: ({ enabled }) => { FX.setSplit(enabled); return `Split comparison is now ${enabled ? "ON" : "OFF"}.`; },
  },
  {
    name: "trigger_action",
    description: "Trigger the current step's interactive action (e.g. Sweep Sphere on F8, Drop Sphere on W8, Sweep Sun on SH8/G8, Sunset Sweep on CL8, Show Cards on CL3, Storm Front on CL7, High Dispersion on G6, Frost Glass on G7, Launch Ball on C8, Shake & Gust on FU8, Shell Slices on FU3, Push Sphere on C7, Texel Grid on SH4, Wide Sun on SH5-SH7, Reveal Discs on S1, Wireframe on F3/C3, Voxel Grid on F7).",
    run: () => FX.triggerAction() ? "Triggered the current step's interactive action." : "This step has no extra action button.",
  },
  {
    name: "about",
    description: "What FX Lab is, where the code lives and its licence.",
    run: () => [
      "FX Lab is an interactive WebGL2, WebGPU & Web Audio sandbox by ericeisaman showcasing real-time graphics and audio effects.",
      "It includes 39 interactive effects — from Pixel-Art Gaussian Splats, Fire, Water, Shadows, Cloth, Fur, Glass, Clouds, Neon Alley, Rotoscoping, SFX Lab, and Music Lab (a live 5-track 80s synthwave & MIT multi-sample mixer with WebMCP support).",
      "Plain JavaScript, raw WebGL2/WebGPU and Web Audio, zero external libraries. Source code: https://github.com/ericeisaman/fx-lab (MIT).",
    ].join("\n"),
  },
];

// Dynamic tool list: appends all 18 live Music Lab producer, arranger & sound-designer tools whenever Music Lab is active.
function getActiveTools() {
  const musicApi = window.FXLAB?.music;
  if (FX.current()?.effect?.id === "music" && musicApi && typeof musicApi.getToolDefs === "function") {
    return [
      ...tools,
      ...musicApi.getToolDefs().map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
        run: (args) => t.run(args),
      })),
    ];
  }
  return tools;
}

const agent = createPageAgent({
  name: "mascot",
  instructions: [
    "You are the Sigma Scholars Studio mascot on FX Lab, an interactive WebGL2, WebGPU & Web Audio sandbox (including Music Lab, a live 5-track 80s synthwave & multi-sample mixer).",
    "Use the tools for every fact. Never invent steps or techniques the tools do not return.",
    "When the user asks to see an effect or technique, call show_step (and trigger_action or set_split when helpful).",
    "When Music Lab is active, you have 24 studio producer tools (`music_*`): compose 4..128-bar multi-section songs in any time signature (4/4, 3/4, 5/4, 6/8, 7/8) at 65..200 BPM (`music_compose_song`, `music_extend_section`) with slash chords (Am/E), padRhythm stabs & voicings, acid bass slides/accents (>16 steps + bassBars), arp gate/octaves/direction, and 1/32 & triplet notes; mix 8 individual drum rows (`music_set_track` on `drums.kick`, `drums.snare`, `drums.clap`, `drums.hat`, `drums.crash`, `drums.tom`, `drums.ride`, `drums.shaker` with separate volume/pan/EQ/drive/reverb/sidechain/tune/decay/mute/solo + float step velocities); sculpt every track with dual HPF+LPF filters, compressor, M/S stereoWidth, per-track delay, LFO (filter/pan/volume), reverb pre-delay+IR, ADSR, filter env, glide, unison 1..7, humanize/groove, and `fx_noise` sweeps/sub-drops; automate `master.bpm`, track params & `drums.<row>.*` (`music_set_automation`); present interactive swipeable/A-B musical variant quizzes (`music_present_variants`) and automatically wait/poll for completion via `music_get_variant_result({ quizId, waitMs: 20000 })` without making the user reply manually; use `music_analyze` (fast offline per-bar + per-track LUFS/stereo/5-band FFT ears!) & `music_get_meter`; tune Master EQ & Soft Limiter (`music_set_fx`); render offline WAV/MP3 (`music_export_audio`) and import custom samples (`music_import_sample`). Call the tools directly!",
    "Name steps by their id in backticks, like `S5`, `F8`, `W8`, `M1`, or `CL8`.",
    "Answer in English, in one to four short sentences.",
    "If the tools do not answer the question, say you do not know.",
  ].join(" "),
  tools: getActiveTools,
  nano: { language: "en", maxSteps: 5, ...(self.__fxLabModel ? { languageModel: self.__fxLabModel } : {}) },
});

const T = {
  en: {
    askOpen: "Ask the mascot", askTitle: "Ask about FX Lab", askNew: "New", askClose: "Close",
    askNote: "Runs on your browser's built-in model. Nothing leaves this page. It answers in English and can be wrong.",
    askPlaceholder: "How does palette cycling work?", askSend: "Ask", askStop: "Stop",
    askDownload: "Download the model (once)", askDownloading: "Downloading", askLoading: "Starting the model…",
    askHello: "Hi! Ask how any shader step works, or tell me which effect you want to inspect.",
    askThinking: "Thinking…",
    askChips: ["What am I looking at?", "Show me Doom fire", "Drop the sphere in water"],
    askMusicChips: ["Jump to Part B chorus", "Write a new verse & melody", "Compose a darker 112 BPM track", "Make a 2-bar pad intro"],
    askTool: {
      list_effects: "effects", current_view: "this view", find_technique: "searching",
      show_step: "switching step", set_split: "split view", trigger_action: "running action", about: "about",
      music_get_mix: "reading mix", music_transport: "transport", music_set_track: "mixing track",
      music_set_fx: "tuning 80s FX", music_remix_pattern: "remixing pattern", music_compose_song: "composing song",
      music_extend_section: "extending song", music_set_section_pattern: "section groove", music_set_melody: "writing melody", music_set_arrangement: "arranging clips",
      music_set_automation: "automating sweep", music_set_transition: "adding transition", music_project: "project action",
      music_add_track: "adding track", music_remove_track: "removing track", music_new_song: "new blank song",
      music_load_preset: "loading preset", music_trigger_fill: "drum fill",
    },
  },
  pl: {
    askOpen: "Zapytaj maskotkę", askTitle: "Zapytaj o FX Lab", askNew: "Od nowa", askClose: "Zamknij",
    askNote: "Działa na modelu wbudowanym w przeglądarkę. Nic nie wychodzi z tej strony. Odpowiada po angielsku i czasem się myli.",
    askPlaceholder: "How does palette cycling work?", askSend: "Zapytaj", askStop: "Stop",
    askDownload: "Pobierz model (raz)", askDownloading: "Pobieranie", askLoading: "Uruchamiam model…",
    askHello: "Cześć! Zapytaj jak działa wybrany krok albo powiedz, który efekt chcesz zobaczyć.",
    askThinking: "Myślę…",
    askChips: ["What am I looking at?", "Show me Doom fire", "Drop the sphere in water"],
    askMusicChips: ["Jump to Part B chorus", "Write a new verse & melody", "Compose a darker 112 BPM track", "Make a 2-bar pad intro"],
    askTool: {
      list_effects: "efekty", current_view: "ten widok", find_technique: "szukam",
      show_step: "przełączam krok", set_split: "podział", trigger_action: "akcja", about: "o stronie",
      music_get_mix: "czytam miks", music_transport: "transport", music_set_track: "miksuję ścieżkę",
      music_set_fx: "stroję FX 80s", music_remix_pattern: "remiks wzoru", music_compose_song: "komponuję utwór",
      music_extend_section: "rozbudowuję utwór", music_set_section_pattern: "rytm sekcji", music_set_melody: "piszę melodię", music_set_arrangement: "układam klipy",
      music_set_automation: "automatyzacja", music_set_transition: "przejście FX", music_project: "projekt",
      music_add_track: "dodaję ścieżkę", music_remove_track: "usuwam ścieżkę", music_new_song: "nowy utwór",
      music_load_preset: "zmieniam preset", music_trigger_fill: "przejście bębnów",
    },
  },
};

const stepIds = new Set(ALL_STEPS.map(x => x.step.id.toLowerCase()));
function rich(s) {
  return esc(s)
    .replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/`([^`\n]+)`/g, (m, x) => stepIds.has(x.toLowerCase()) ? `<a href="#${x}" data-step="${x}">${x}</a>` : `<code>${x}</code>`)
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/\n/g, "<br>");
}

const { redraw } = mountAsk(agent, {
  texts: () => {
    const base = T[FX.lang()];
    if (FX.current()?.effect?.id === "music") {
      return { ...base, askChips: base.askMusicChips };
    }
    return base;
  },
  rich,
  onClick: t => {
    const a = t.closest("[data-step]");
    if (!a) return false;
    FX.showByStepId(a.dataset.step);
    return true;
  },
});

document.addEventListener("fxlab:lang", redraw);
document.addEventListener("click", ev => {
  if (ev.target.closest?.(".ask [data-step]")) ev.preventDefault();
});
