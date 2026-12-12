import { tools } from "./model.js";
import { LIMIT, UNIT } from "./particles.js";

const labels = [
  ["Ladle", "Chochla", "M3 13Q9 11 15 13Q9 24 3 13ZM14 13L21 4M6 9Q4 7 7 5M10 10Q8 8 11 6"],
  ["Rod", "Pręt", "M7 17L15 9M14 8L19 3L21 5L16 10ZM3 15Q0 21 9 21Q18 20 14 16M5 18Q9 20 12 17"],
  ["Tongs", "Szczypce", "M5 3L18 17L16 21L14 20M19 3L6 17L8 21L10 20M11 11H13V13H11Z"],
  ["Stone", "Kamień", "M3 15L6 7L13 4L20 9L22 16L15 20L7 19ZM6 7L11 12L20 9M11 12L7 19"],
  ["Water", "Woda", "M12 2C11 6 5 10 5 14A7 7 0 0 0 19 14C19 10 13 6 12 2ZM8 14Q8 17 11 18"],
  ["Mould", "Forma", "M2 10L15 4L22 8V14L9 20L2 16ZM2 10L9 14L22 8M9 14V20M7 10L15 6"],
  ["Bellows", "Miech", "M2 13L8 12Q12 2 19 7L22 4M8 12Q13 23 19 17L22 20M8 12H20M12 9L19 8M12 15L19 16"],
  ["Orbit", "Kamera", "M8 12A4 4 0 1 1 16 12A4 4 0 1 1 8 12M4 8C-5 16 19 21 22 12Q22 9 19 8M4 4V8H8"],
  ["Slow", "Wolniej", "M12 3A9 9 0 1 1 3 12M12 7V12L16 14M4 8H7M7 4H8"],
  ["More", "Więcej", "M3 8H21V20H3ZM7 8V4H17V8M3 13H21M9 12V15H15V12"],
];
const items = [
  ["receiver", "Spare ladle", "Chochla II"],
  ["glass", "Glass", "Szkło"],
  ["ice", "Ice", "Lód"],
  ["wood", "Wood", "Drewno"],
  ["stamp", "Stamp", "Stempel"],
  ["break", "Fracture", "Rozbij"],
  ["dam", "Build up", "Nasyp"],
  ["channel", "Carve", "Kanał"],
  ["macro", "Macro", "Makro"],
  ["cut", "Core", "Rdzeń"],
  ["hands", "Glove", "Rękawica"],
];
const hints = {
  receiver: ["Place the second ladle, then pour into it", "Postaw drugą chochlę i przelej do niej lawę"],
  glass: ["Place the glass, fill it with the ladle", "Ustaw szkło i nalej lawy chochlą"],
  ice: ["Drop ice onto the melt", "Wrzuć lód do lawy"],
  wood: ["Drop wood on a hot spot", "Rzuć drewno na gorącą lawę"],
  stamp: ["Stamp a warm deposit or mould", "Odciśnij znak w ciepłej lawie na brzegu lub w formie"],
  break: ["Break basalt to expose its core", "Rozbij skorupę i odsłoń środek"],
  dam: ["Build an island or a dam", "Usyp wyspę lub tamę"],
  channel: ["Carve a channel in the bank", "Wyżłób kanał w brzegu"],
  carry: ["Tap to pour · Hold to dose", "Stuknij, by nalać · Przytrzymaj, by dozować"],
  dip: ["Tap the pool to refill", "Nabierz lawy z jeziora"],
  reheat: ["Dip in lava to remelt", "Zanurz w lawie, by stopić osad"],
  pour: ["Pouring", "Przelewanie"],
  rod: ["Drag to stir the melt", "Przeciągnij, by zamieszać"],
  water: ["Tap for a splash · Hold and sweep", "Stuknij lub przytrzymaj i przesuwaj"],
  sweep: ["Cool the glowing ends too", "Schłodź też żarzące się końce"],
  lift: ["Ready · Select Mould to lift", "Gotowe · Wybierz Formę, by wyjąć"],
  stone: ["Tap to drop a stone", "Stuknij, by wrzucić kamień"],
  mould: ["Fill the iron mould first", "Najpierw napełnij formę"],
  quench: ["Cool the casting with water", "Schłodź odlew wodą"],
  ready: ["Hold and drag to lift out", "Przytrzymaj i wyjmij odlew"],
  tongs: ["Drag a stone or cold crust", "Złap kamień lub zimną skorupę"],
  bellows: ["Hold to blow smoke and sparks", "Rozdmuchaj dym i iskry"],
  orbit: ["Drag to orbit · Pinch to zoom", "Obróć scenę · Zbliż dwoma palcami"],
};
export function panel(s) {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("panel.css", import.meta.url);
  document.head.append(css);
  const el = document.createElement("aside");
  el.id = "lavaDesk";
  el.hidden = true;
  document.body.append(el);
  const rack = document.createElement("div");
  rack.className = "lavaRack";
  rack.setAttribute("role", "group");
  const caption = document.createElement("div");
  caption.className = "lavaHint";
  const tip = document.createElement("span"),
    level = document.createElement("b");
  caption.append(level, tip);
  el.append(rack, caption);
  const drawer = document.createElement("section");
  drawer.className = "lavaDrawer";
  drawer.hidden = true;
  drawer.id = "lavaWorkshop";
  const controls = document.createElement("div");
  controls.className = "lavaChoices";
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "5";
  slider.max = "100";
  slider.step = "1";
  const label = document.createElement("label");
  const desc = document.createElement("span");
  label.append(desc, slider);
  const meter = document.createElement("output");
  drawer.append(controls, label, meter);
  const liquid = document.createElement("div");
  liquid.className = "lavaActions";
  const modes = [
    ["place", "Auto", "Auto"],
    ["tip", "Pour", "Przelej"],
    ["dip", "Dip", "Zanurz"],
  ];
  const actions = modes.map(([id]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.onclick = () => option("handling", id);
    liquid.append(button);
    return button;
  });
  const tap = document.createElement("button"),
    feed = document.createElement("button");
  tap.type = feed.type = "button";
  tap.onclick = () => option("continuous", !s.continuous);
  feed.onclick = () => option("feed", 1 - s.feed);
  const direction = document.createElement("input"),
    dirTitle = document.createElement("span"),
    dirLabel = document.createElement("label");
  direction.type = "range";
  direction.min = "-180";
  direction.max = "180";
  direction.step = "5";
  direction.oninput = () => option("direction", Number(direction.value));
  dirLabel.append(dirTitle, direction);
  drawer.insertBefore(liquid, label);
  drawer.insertBefore(dirLabel, meter);
  const toggles = document.createElement("div");
  toggles.className = "lavaToggles";
  toggles.append(tap, feed);
  drawer.insertBefore(toggles, meter);
  const chute = document.createElement("label"),
    name = document.createElement("span"),
    deflect = document.createElement("input");
  deflect.type = "range";
  deflect.min = "-100";
  deflect.max = "100";
  deflect.step = "5";
  deflect.oninput = () => option("sluice", Number(deflect.value) / 100);
  chute.append(name, deflect);
  drawer.insertBefore(chute, meter);
  el.append(drawer);
  const choices = items.map(([id]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.onclick = () => {
      if (tools.includes(id)) {
        s.select(id);
        drawer.hidden = true;
      } else option(id, !s[id]);
      update();
    };
    controls.append(b);
    return b;
  });
  const dial = () => (s.tool === "tongs" ? "grip" : s.tool === "water" ? "rate" : "tilt");
  slider.oninput = () => option(dial(), Number(slider.value) / 100);
  function option(key, value) {
    if (s.volume && key === "handling" && modes.some((m) => m[0] === value)) s.handling = value;
    else if (s.volume && key === "direction" && Number.isFinite(value))
      s.direction = Math.max(-180, Math.min(180, value));
    else if (s.volume && key === "sluice" && Number.isFinite(value))
      s.sluice = Math.min(1, Math.max(-1, value));
    else if (s.volume && key === "continuous") s.continuous = !!value;
    else if (s.volume && key === "feed" && Number.isFinite(value)) s.feed = Math.min(1, Math.max(0, value));
    else if (["tilt", "grip", "rate"].includes(key) && Number.isFinite(value))
      s[key] = Math.max(0.05, Math.min(1, value));
    else if (["hands", "macro", "cut"].includes(key)) {
      if (key === "macro") s.focus = value ? [s.x, s.y + 0.15, s.z] : null;
      s[key] = !!value;
    } else return false;
    update();
    return true;
  }
  let lang = 0,
    prev = "";
  const buttons = labels.map(([, , path], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      path +
      '"/></svg><span></span>';
    b.onclick = () => {
      if (i === 9) drawer.hidden = !drawer.hidden;
      else {
        drawer.hidden = true;
        if (i === 8) s.slow = !s.slow;
        else s.select(tools[i]);
      }
      update();
    };
    rack.append(b);
    return b;
  });
  buttons[9].setAttribute("aria-controls", drawer.id);
  drawer.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      drawer.hidden = true;
      buttons[9].focus();
      update();
    }
  });
  function language(l) {
    lang = Number(l === "pl");
    rack.setAttribute("aria-label", lang ? "Narzędzia" : "Tools");
    buttons.forEach((b, i) => {
      b.title = b.lastChild.textContent = labels[i][lang];
      b.setAttribute("aria-label", b.title);
    });
    choices.forEach((b, i) => (b.textContent = items[i][lang + 1]));
    prev = "";
    update();
  }
  function update() {
    if (el.hidden) return;
    const c = s.cup;
    const cast = s.bath.cast();
    const pct = Math.round((100 * cast.solid) / Math.max(cast.volume, 1e-8));
    const rate = Math.round(s[dial()] * 100);
    let hint = s.tool;
    if (s.tool === "ladle")
      hint = c.count < 1 ? "dip" : c.heat <= 0.255 ? "reheat" : s.mode === "pour" ? "pour" : "carry";
    if (s.tool === "mould") {
      if (s.grab || cast.volume > 0.0008) hint = s.grab || cast.ready ? "ready" : "quench";
    }
    if (s.tool === "water" && cast.volume > 0.0008) {
      if (cast.ready) hint = "lift";
      else if (pct > 10) hint = "sweep";
    }
    const vessel = s.volume && ["ladle", "glass", "receiver"].includes(s.tool);
    const id = tools.indexOf(s.tool);
    const secondary = vessel && s.tool !== "ladle" && s.vessels.find((o) => o.glass === (s.tool === "glass"));
    const val = secondary
      ? ((secondary.count * UNIT + secondary.water) * 1000).toFixed(1).replace(".", lang ? "," : ".") + " L"
      : s.volume && s.tool === "water" && !s.continuous
        ? (s.water.jug.remaining * 1000).toFixed(1).replace(".", lang ? "," : ".") + " L"
        : s.tool === "water" && s.water.jug.dose > 0
          ? (s.water.jug.dose * 1000).toFixed(2).replace(".", lang ? "," : ".") + (lang ? " l" : " L")
          : s.tool === "ladle"
            ? Math.round((100 * c.count) / LIMIT) + "%"
            : id < 8
              ? labels[id][lang]
              : items[id - 8][1 + lang];
    const changed = [
      val,
      s.handling,
      s.direction,
      s.feed,
      s.sluice,
      s.continuous,
      hint,
      s.tool,
      s.slow,
      s.macro,
      s.cut,
      s.hands,
      drawer.hidden,
      rate,
      pct,
      Math.round(cast.volume * 1000),
      Math.round(cast.peak * 100),
    ].join("/");
    if (changed === prev) return;
    prev = changed;
    level.textContent =
      cast.volume > 0.0002 && ["mould", "water"].includes(s.tool)
        ? (s.volume && s.tool === "water" && !s.continuous ? val + " · " : "") +
          pct +
          "% " +
          (lang ? "zastygło" : "solid")
        : val;
    buttons[9].setAttribute("aria-expanded", String(!drawer.hidden));
    if (!drawer.hidden) {
      liquid.hidden = !vessel;
      dirLabel.hidden = !vessel || s.tool === "ladle";
      toggles.hidden = !s.volume;
      actions.forEach((b, i) => {
        b.textContent = modes[i][lang + 1];
        b.setAttribute("aria-pressed", String(s.handling === modes[i][0]));
      });
      tap.textContent = ["Continuous water", "Stały dopływ wody"][lang];
      tap.setAttribute("aria-pressed", String(s.continuous));
      feed.textContent = ["Lava inlet", "Dopływ lawy"][lang];
      feed.setAttribute("aria-pressed", String(s.feed > 0));
      chute.hidden = !s.volume || !s.feed;
      deflect.value = String(s.sluice * 100);
      name.textContent =
        ["Inlet angle ", "Kąt dopływu "][lang] +
        Math.round((Math.atan2(1.6 * s.sluice, 0.82) * 180) / Math.PI) +
        "°";
      direction.value = s.direction;
      dirTitle.textContent = ["Direction ", "Kierunek "][lang] + s.direction + "°";
      choices.forEach((b, i) =>
        b.setAttribute(
          "aria-pressed",
          String(tools.includes(items[i][0]) ? s.tool === items[i][0] : s[items[i][0]]),
        ),
      );
      const title =
        s.tool === "tongs"
          ? ["Grip", "Zacisk"]
          : s.tool === "water"
            ? ["Flow", "Strumień"]
            : ["Tilt", "Przechył"];
      desc.textContent = title[lang] + " " + rate + "%";
      slider.value = String(rate);
      meter.textContent =
        (lang ? "Forma " : "Mould ") +
        (cast.volume * 1000).toFixed(1) +
        " L  ·  " +
        pct +
        "% " +
        (lang ? "stałe" : "solid");
    }
    tip.textContent =
      vessel && s.handling === "tip"
        ? ["Hold over destination to tilt · Release to stop", "Przytrzymaj nad celem, aby przelać"][lang]
        : vessel && s.handling === "dip"
          ? ["Hold to submerge · Release to raise", "Przytrzymaj, by zanurzyć · Puść, by podnieść"][lang]
          : s.volume && s.tool === "water" && s.water.jug.remaining < 0.00015
            ? ["Release to refill", "Puść, żeby napełnić dzbanek"][lang]
            : s.volume && ["glass", "receiver"].includes(s.tool)
              ? ["Drag to move · More → Pour or Dip", "Przesuń · Więcej → Przelej lub Zanurz"][lang]
              : hints[hint][lang];
    buttons.forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        String(i === 9 ? !drawer.hidden || id >= 8 : i === 8 ? s.slow : s.tool === tools[i]),
      ),
    );
  }
  return {
    option,
    language,
    close() {
      drawer.hidden = true;
      update();
    },
    update,
    show(v) {
      el.hidden = !v;
      drawer.hidden = true;
      document.body.classList.toggle("lava-active", v);
      update();
    },
  };
}
