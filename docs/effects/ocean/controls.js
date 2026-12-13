import { VIEWS } from "./camera.js";

const labels = {
  above: ["Above", "Nad wodą"], surface: ["Waterline", "Linia wody"],
  under: ["Dive", "Pod wodą"], look: ["Look 360°", "Rozejrzyj się"],
};

export function cameraControls(director) {
  const panel = document.createElement("div");
  panel.className = "ocean-camera";
  panel.setAttribute("role","group");
  const style = document.createElement("style");
  style.textContent = `
    .ocean-camera {position:absolute;top:7px;right:var(--right);display:flex;gap:4px;
      padding:4px;background:#151423d9;pointer-events:auto}
    .ocean-camera button {font-size:13px;padding:5px 10px;min-height:31px;box-shadow:none}
    .ocean-camera a {font-size:13px;padding:0 8px;display:grid;align-items:center;color:var(--cream);
      border-left:1px solid #ffffff47;margin-left:4px;white-space:nowrap}
    .ocean-camera [data-view=look] {margin-left:4px;color:#99f5e7}
    .ocean-camera [data-view=look][aria-pressed=true] {color:var(--ink);background:var(--turquoise)}
    .no-hud .ocean-camera {display:none}
    @media (max-width:780px) {
      .ocean-camera {left:50%;right:auto;transform:translateX(-50%);gap:3px;top:4px}
      .ocean-camera button {font-size:clamp(11px,3.3vw,13px);padding:4px clamp(4px,1.8vw,9px);min-height:33px}
      .ocean-camera [data-view=look] {margin-left:1px}
      .ocean-camera a {font-size:11px;padding:0 4px;margin-left:0}
      .ocean-camera button {font-size:clamp(10px,2.95vw,13px);padding-inline:clamp(3px,1.3vw,9px)}
      #stage:has(.ocean-camera:not([hidden])) .split-tags {top:115px}
    }
    @media (min-width:781px) {
      #stage:has(.ocean-camera:not([hidden])) .card.is-collapsed :is(#pauseBtn,#resetBtn) {display:inline-block}
    }
    @media (min-width:781px) and (max-width:1080px) {
      #stage:has(.ocean-camera:not([hidden])) .split-tags {top:118px}
    }
  `;
  document.head.append(style);
  panel.hidden = true;
  document.getElementById("stage").append(panel);
  const buttons = {};
  let cam, lastDist, tilt = 0, anchor = null, tween = null, view = "above", lang = "en";
  for (const id of Object.keys(labels)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.view = id;
    button.addEventListener("click", () => select(id));
    buttons[id] = button;
    panel.append(button);
  }

  const prototype = document.createElement("a");
  const url = new URL("../../ocean/breaker/",import.meta.url);
  // The main controller canonicalises the query before the effect loads.
  const navigation = performance.getEntriesByType("navigation")[0];
  const unsupported = new URL(navigation?.name || location.href).searchParams.get("fallback") === "webgpu";
  panel.append(prototype);

  function refresh() {
    const pl = lang === "pl";
    url.searchParams.set("lang",lang);
    if (!unsupported) prototype.href = url.href;
    prototype.textContent = unsupported ? "WebGL2" : "WebGPU ↗";
    prototype.title = unsupported
      ? (pl ? "WebGPU niedostępne. Używasz WebGL2." : "WebGPU unavailable. Using WebGL2.")
      : (pl ? "Otwarty ocean z bojką · FFT + FLIP 3D" : "Open ocean with buoy · FFT + 3D FLIP");
    panel.setAttribute("aria-label", pl ? "Kamera oceanu" : "Ocean camera");
    for (const [id, button] of Object.entries(buttons)) {
      button.textContent = id === "look" && anchor ? (pl ? "Wróć do boi" : "Face buoy") : labels[id][+pl];
      button.setAttribute("aria-pressed", String(id === "look" ? !!anchor : id === view));
      button.title = button.textContent + (id === "look" ? " (F)" : " (V)");
    }
  }
  function select(id, instant = false) {
    if (!cam) return;
    if (anchor) {
      cam.yaw = anchor.yaw;
      cam.pitch = anchor.pitch;
      cam.dist = anchor.dist;
      anchor = null;
    } else if (id === "look") {
      anchor = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, tilt };
    }
    tween = null;
    if (Object.hasOwn(VIEWS, id)) {
      view = id;
      const target = VIEWS[id];
      if (instant || director || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        Object.assign(cam, target);
      } else {
        const pitch = target.pitch + 2*Math.PI*Math.round((cam.pitch-target.pitch)/(2*Math.PI));
        tween = { start: performance.now(), from: { ...cam }, target: { ...target, pitch } };
      }
    }
    refresh();
    if (!instant) window.FXLAB?.syncUrl();
  }
  return {
    setVisible(on) { panel.hidden = !on; },
    setLanguage(value) { lang = value; refresh(); },
    reset(camera) {
      cam = camera;
      anchor = tween = null;
      const changed = view !== "above";
      view = "above";
      refresh();
      if (changed) window.FXLAB?.syncUrl();
    },
    getUrlParams() { return { view: view === "above" ? null : view }; },
    applyUrlParams(params, camera) {
      cam = camera;
      if (Object.hasOwn(VIEWS, params.get("view"))) select(params.get("view"), true);
    },
    onKeyDown(ev) {
      if (ev.metaKey || ev.altKey || ev.ctrlKey) return false;
      const key = ev.key.toLowerCase();
      if (key !== "v" && key !== "f") return false;
      const choices = Object.keys(VIEWS);
      if (!ev.repeat) select(key === "f" ? "look" : choices[(choices.indexOf(view)+1)%choices.length]);
      return true;
    },
    update(camera, lastTilt = 0) {
      cam = camera;
      tilt = lastTilt;
      if (tween?.last && (cam.pitch !== tween.last.pitch || cam.dist !== tween.last.dist)) tween = null;
      if (tween) {
        const t = Math.min(1,(performance.now()-tween.start)/820);
        const weight = t*t*(3-2*t);
        for (const k of ["pitch","dist","lookY"]) cam[k] = tween.from[k]+weight*(tween.target[k]-tween.from[k]);
        tween.last = { pitch: cam.pitch, dist: cam.dist };
        if (t === 1) tween = null;
      }
      if (!tween && !anchor) {
        // Zooming along a tilted orbit must not pull the floating lens
        // out of the water. A vertical drag always leaves the waterline.
        const slope = Math.sin(cam.pitch);
        if (!director && view === "surface" && lastDist !== cam.dist &&
            Math.abs(cam.lookY + slope*lastDist) < 1e-6) cam.lookY = -slope*cam.dist;
        const elevation = cam.lookY + slope*cam.dist;
        const next = elevation > .3 ? "above" : elevation < -.3 ? "under" : "surface";
        if (next !== view) {
          view = next;
          refresh();
          window.FXLAB?.syncUrl();
        }
      }
      lastDist = anchor?.dist ?? cam.dist;
      return anchor;
    },
  };
}
