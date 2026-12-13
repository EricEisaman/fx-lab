// Music Lab Client-Side Studio Exporter: MP3 (192 kbps via lazy-loaded lamejs),
// MP4 Video (1280x720 30fps reactive studio visualizer + AAC audio via MediaRecorder),
// and Lossless 16-bit Stereo WAV. 100% in-browser, zero server upload.

let lameLoadPromise = null;

function loadLameJs() {
  if (typeof window !== "undefined" && window.lamejs?.Mp3Encoder) {
    return Promise.resolve(window.lamejs);
  }
  if (lameLoadPromise) return lameLoadPromise;
  lameLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = new URL("../../vendor/lame.min.js", import.meta.url).href;
    s.async = true;
    s.onload = () => {
      if (window.lamejs?.Mp3Encoder) resolve(window.lamejs);
      else reject(new Error("lamejs loaded without Mp3Encoder"));
    };
    s.onerror = () => reject(new Error("Failed to load MP3 encoder (lame.min.js)"));
    document.head.appendChild(s);
  });
  return lameLoadPromise;
}

export function slugifyTitle(title) {
  const clean = String(title || "music-lab-track")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || "music-lab-track";
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

function floatToInt16(floatArr) {
  const out = new Int16Array(floatArr.length);
  for (let i = 0; i < floatArr.length; i++) {
    const s = Math.max(-1, Math.min(1, floatArr[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

function concatFloat32(chunks) {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export function encodeWavBlob(leftF32, rightF32, sampleRate) {
  const numFrames = leftF32.length;
  const dataBytes = numFrames * 4;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, dataBytes, true);
  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, leftF32[i]));
    const r = Math.max(-1, Math.min(1, rightF32[i]));
    v.setInt16(pos, l < 0 ? l * 0x8000 : l * 0x7fff, true); pos += 2;
    v.setInt16(pos, r < 0 ? r * 0x8000 : r * 0x7fff, true); pos += 2;
  }
  return new Blob([buf], { type: "audio/wav" });
}

export async function encodeMp3Blob(leftF32, rightF32, sampleRate, bitrateKbps = 192) {
  const lame = await loadLameJs();
  const enc = new lame.Mp3Encoder(2, sampleRate, bitrateKbps);
  const leftI16 = floatToInt16(leftF32);
  const rightI16 = floatToInt16(rightF32);
  const blockSize = 1152;
  const chunks = [];
  for (let i = 0; i < leftI16.length; i += blockSize) {
    const lChunk = leftI16.subarray(i, i + blockSize);
    const rChunk = rightI16.subarray(i, i + blockSize);
    const mp3buf = enc.encodeBuffer(lChunk, rChunk);
    if (mp3buf.length > 0) chunks.push(new Uint8Array(mp3buf));
  }
  const end = enc.flush();
  if (end.length > 0) chunks.push(new Uint8Array(end));
  return new Blob(chunks, { type: "audio/mpeg" });
}

export function pickVideoMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return null;
  const candidates = [
    { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4", label: "MP4 (H.264 + AAC)" },
    { mime: "video/mp4;codecs=avc1,mp4a.40.2",        ext: "mp4", label: "MP4 (H.264 + AAC)" },
    { mime: "video/mp4",                              ext: "mp4", label: "MP4" },
    { mime: "video/webm;codecs=vp9,opus",             ext: "webm", label: "WebM (VP9 + Opus)" },
    { mime: "video/webm;codecs=vp8,opus",             ext: "webm", label: "WebM (VP8 + Opus)" },
    { mime: "video/webm",                             ext: "webm", label: "WebM" },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    } catch {}
  }
  return null;
}

function drawVisualizerFrame(vctx, W, H, snap, tel, elapsedSec, musicSec, totalSec, instLabels) {
  // Deep studio radial background
  const bg = vctx.createRadialGradient(W * 0.5, H * 0.36, 40, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, "#17213a");
  bg.addColorStop(0.55, "#0d1323");
  bg.addColorStop(1, "#060912");
  vctx.fillStyle = bg;
  vctx.fillRect(0, 0, W, H);

  // Subtle perspective grid lines
  vctx.strokeStyle = "rgba(56,189,248,0.06)";
  vctx.lineWidth = 1;
  for (let x = 0; x < W; x += 64) {
    vctx.beginPath(); vctx.moveTo(x, 0); vctx.lineTo(x, H); vctx.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    vctx.beginPath(); vctx.moveTo(0, y); vctx.lineTo(W, y); vctx.stroke();
  }

  // Header strip
  vctx.fillStyle = "rgba(56,189,248,0.9)";
  vctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  vctx.fillText("FX LAB · MUSIC LAB", 56, 56);

  const metaTxt = `${snap.bpm} BPM  ·  ${snap.bars} BARS  ·  ${snap.mode === "retro" ? "8-BIT CHIP" : "STUDIO DAW"}`;
  vctx.fillStyle = "#94a3b8";
  vctx.textAlign = "right";
  vctx.fillText(metaTxt, W - 56, 56);
  vctx.textAlign = "left";

  // Song Title
  vctx.fillStyle = "#f8fafc";
  vctx.font = "800 54px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const title = snap.songTitle || "Untitled Song";
  vctx.fillText(title, 56, 134, W - 260);

  // Active Chord Pill (top right below meta)
  const chord = snap.currentChord || "Dm7";
  vctx.fillStyle = "rgba(168,85,247,0.18)";
  vctx.strokeStyle = "rgba(192,132,252,0.55)";
  vctx.lineWidth = 2;
  vctx.beginPath();
  vctx.roundRect(W - 216, 84, 160, 56, 14);
  vctx.fill();
  vctx.stroke();
  vctx.fillStyle = "#e9d5ff";
  vctx.font = "800 28px ui-monospace, SFMono-Regular, Menlo, monospace";
  vctx.textAlign = "center";
  vctx.fillText(chord, W - 136, 122);
  vctx.textAlign = "left";

  // Reactive 48-bar mirrored spectrum
  const specX = 56, specW = W - 112, specMidY = 345, maxBarH = 148;
  const bins = 48;
  const gap = 6;
  const barW = (specW - gap * (bins - 1)) / bins;
  const freq = tel?.freqData;
  for (let i = 0; i < bins; i++) {
    const raw = freq ? (freq[Math.min(freq.length - 1, i * 2 + 1)] / 255) : 0;
    const h = Math.max(4, Math.pow(raw, 1.15) * maxBarH);
    const x = specX + i * (barW + gap);
    const hue = 195 + (i / bins) * 95;
    vctx.fillStyle = `hsla(${hue}, 92%, 62%, 0.85)`;
    vctx.beginPath();
    vctx.roundRect(x, specMidY - h, barW, h * 2, 4);
    vctx.fill();
  }

  // Glowing master waveform overlay
  const wave = tel?.waveData;
  if (wave && wave.length > 8) {
    vctx.save();
    vctx.strokeStyle = "#e0f2fe";
    vctx.shadowColor = "#38bdf8";
    vctx.shadowBlur = 14;
    vctx.lineWidth = 2.8;
    vctx.beginPath();
    const step = 4;
    for (let i = 0; i < wave.length; i += step) {
      const px = specX + (i / (wave.length - 1)) * specW;
      const py = specMidY + wave[i] * 105;
      if (i === 0) vctx.moveTo(px, py);
      else vctx.lineTo(px, py);
    }
    vctx.stroke();
    vctx.restore();
  }

  // Active Track Meters Row
  const trackIds = Object.keys(snap.tracks || {}).slice(0, 6);
  const trackColors = { drums: "#fb7185", bass: "#fb923c", pads: "#c084fc", arp: "#38bdf8", lead: "#34d399" };
  const meterY = 548;
  const colW = (W - 112 - (trackIds.length - 1) * 14) / Math.max(1, trackIds.length);
  trackIds.forEach((id, idx) => {
    const tr = snap.tracks[id];
    const x = 56 + idx * (colW + 14);
    const col = trackColors[id] || "#fbbf24";
    const peak = Math.min(1, tel?.trackPeaks?.[id] || 0);
    vctx.fillStyle = "rgba(15,23,42,0.88)";
    vctx.strokeStyle = "rgba(51,65,85,0.65)";
    vctx.lineWidth = 1.5;
    vctx.beginPath();
    vctx.roundRect(x, meterY, colW, 68, 10);
    vctx.fill();
    vctx.stroke();

    vctx.fillStyle = col;
    vctx.font = "800 13px ui-monospace, SFMono-Regular, Menlo, monospace";
    vctx.fillText(id.toUpperCase(), x + 12, meterY + 23);

    vctx.fillStyle = "#cbd5e1";
    vctx.font = "600 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const instTxt = instLabels.get(tr?.instrument) || tr?.instrument || "";
    vctx.fillText(instTxt, x + 12, meterY + 42, colW - 24);

    // VU bar
    vctx.fillStyle = "#090d18";
    vctx.fillRect(x + 12, meterY + 52, colW - 24, 6);
    vctx.fillStyle = col;
    vctx.fillRect(x + 12, meterY + 52, (colW - 24) * peak, 6);
  });

  // Bottom progress bar + timestamp
  const prog = Math.max(0, Math.min(1, elapsedSec / Math.max(0.1, totalSec)));
  vctx.fillStyle = "#162036";
  vctx.beginPath();
  vctx.roundRect(56, 650, W - 112, 10, 5);
  vctx.fill();
  const pGrad = vctx.createLinearGradient(56, 0, W - 56, 0);
  pGrad.addColorStop(0, "#38bdf8");
  pGrad.addColorStop(1, "#a855f7");
  vctx.fillStyle = pGrad;
  vctx.beginPath();
  vctx.roundRect(56, 650, (W - 112) * prog, 10, 5);
  vctx.fill();

  const fmt = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };
  vctx.fillStyle = "#94a3b8";
  vctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  const barTxt = elapsedSec <= musicSec ? `BAR ${String(snap.currentBar).padStart(2, "0")} / ${snap.bars}` : "REVERB TAIL";
  vctx.fillText(`${barTxt}   ·   ${fmt(elapsedSec)} / ${fmt(totalSec)}`, 56, 688);
  vctx.textAlign = "right";
  vctx.fillStyle = "#64748b";
  vctx.fillText("Sigma Scholars Studio", W - 56, 688);
  vctx.textAlign = "left";
}

export async function exportOfflineAudio(engine, {
  format = "wav",
  loops = 1,
  tailSeconds = 2.0,
  bitrateKbps = 192,
  sampleRate = 44100,
  download = true,
  onProgress = () => {},
} = {}) {
  const fmt = format === "mp3" ? "mp3" : "wav";
  const snap0 = engine.getSnapshot();
  const slug = slugifyTitle(snap0.songTitle);
  onProgress({ phase: "rendering", pct: 18, label: "OfflineAudioContext rendering…" });
  const [rendered] = await Promise.all([
    engine.renderOfflineAudio({ loops, tailSeconds, sampleRate }),
    fmt === "mp3" ? loadLameJs() : Promise.resolve(),
  ]);
  onProgress({ phase: "encoding", pct: 78, label: fmt === "mp3" ? "Encoding MP3 (192 kbps)…" : "Encoding 16-bit WAV…" });
  const blob = fmt === "mp3"
    ? await encodeMp3Blob(rendered.left, rendered.right, rendered.sampleRate, bitrateKbps)
    : encodeWavBlob(rendered.left, rendered.right, rendered.sampleRate);
  const filename = `${slug}.${fmt}`;
  if (download) triggerDownload(blob, filename);
  onProgress({ phase: "done", pct: 100, label: `Saved ${filename}` });
  return {
    format: fmt,
    filename,
    bytes: blob.size,
    durationSeconds: rendered.durationSeconds,
    musicSeconds: rendered.musicSeconds,
    sampleRate: rendered.sampleRate,
    peakDb: rendered.peakDb,
    rmsDb: rendered.rmsDb,
    downloaded: !!download,
    blob,
  };
}

/**
 * Bounce the current Music Lab song to MP3, MP4 (720p visualizer), or WAV.
 * WAV & MP3 use fast non-realtime OfflineAudioContext rendering; MP4 uses 720p MediaRecorder.
 * Returns a controller with `{ cancel(), promise }`.
 */
export function startStudioExport(engine, {
  format = "mp3",
  loops = 1,
  instLabels = new Map(),
  onProgress = () => {},
} = {}) {
  let cancelled = false;
  let cleanupFn = null;

  const promise = (async () => {
    if ((format === "wav" || format === "mp3") && typeof engine.renderOfflineAudio === "function") {
      const res = await exportOfflineAudio(engine, { format, loops, tailSeconds: 2.0, download: true, onProgress });
      if (cancelled) throw new Error("Export cancelled");
      return res;
    }

    const { ctx, tapNode } = engine.getAudioTap();
    if (ctx.state === "suspended") await ctx.resume();

    // Ensure every active instrument & drum kit sample is fully decoded before bouncing!
    onProgress({ phase: "loading", pct: 2, label: "Loading studio samples…" });
    const snap0 = engine.getSnapshot();
    const loads = [engine.ensureDrumKitLoaded(snap0.tracks.drums?.instrument || "linndrum")];
    for (const [id, tr] of Object.entries(snap0.tracks || {})) {
      if (id !== "drums" && tr?.instrument) loads.push(engine.ensureInstrumentLoaded(tr.instrument));
    }
    if (format === "mp3") loads.push(loadLameJs());
    await Promise.all(loads);
    if (cancelled) throw new Error("Export cancelled");

    const loopSec = typeof snap0.loopSeconds === "number" && snap0.loopSeconds > 0
      ? snap0.loopSeconds
      : (snap0.bars * 4 * 60) / snap0.bpm;
    const musicSec = loopSec * Math.max(1, Math.min(4, Math.round(loops)));
    const tailSec = 1.6;
    const totalSec = musicSec + tailSec;
    const slug = slugifyTitle(snap0.songTitle);

    // Disable section loop during full-song bounce, restore afterward
    const prevLoopSec = snap0.loopSection;
    if (prevLoopSec !== null && prevLoopSec !== undefined) engine.setLoopSection(null);

    engine.stop(true);
    await new Promise((r) => setTimeout(r, 80));
    if (cancelled) throw new Error("Export cancelled");

    if (format === "mp4") {
      const videoSpec = pickVideoMimeType();
      if (!videoSpec) throw new Error("MediaRecorder video capture is not supported in this browser.");

      const dest = ctx.createMediaStreamDestination();
      tapNode.connect(dest);

      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const vctx = canvas.getContext("2d");
      const vStream = canvas.captureStream(30);
      const mixed = new MediaStream([
        ...vStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const chunks = [];
      const rec = new MediaRecorder(mixed, {
        mimeType: videoSpec.mime,
        videoBitsPerSecond: 3_500_000,
        audioBitsPerSecond: 192_000,
      });
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

      const stoppedP = new Promise((resolve) => { rec.onstop = resolve; });
      let rafId = 0;
      let stopTimer = 0;
      let endTimer = 0;
      const startMs = performance.now();

      cleanupFn = () => {
        cancelAnimationFrame(rafId);
        clearTimeout(stopTimer);
        clearTimeout(endTimer);
        try { if (rec.state !== "inactive") rec.stop(); } catch {}
        try { tapNode.disconnect(dest); } catch {}
        vStream.getTracks().forEach((t) => t.stop());
        engine.stop(true);
        if (prevLoopSec !== null && prevLoopSec !== undefined) engine.setLoopSection(prevLoopSec);
      };

      // Draw initial frame before starting recorder
      drawVisualizerFrame(vctx, 1280, 720, engine.getSnapshot(), engine.getTelemetry(), 0, musicSec, totalSec, instLabels);
      rec.start(250);
      engine.start();

      const tick = () => {
        if (cancelled) return;
        const elapsed = (performance.now() - startMs) / 1000;
        const curSnap = engine.getSnapshot();
        const tel = engine.getTelemetry();
        drawVisualizerFrame(vctx, 1280, 720, curSnap, tel, elapsed, musicSec, totalSec, instLabels);
        const pct = Math.min(96, Math.round((elapsed / totalSec) * 95));
        onProgress({
          phase: "recording",
          pct,
          label: elapsed <= musicSec
            ? `Recording ${videoSpec.ext.toUpperCase()} · Bar ${curSnap.currentBar}/${curSnap.bars} (${pct}%)`
            : `Capturing reverb tail…`,
        });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      await new Promise((resolve) => {
        stopTimer = setTimeout(() => { if (!cancelled) engine.stop(false); }, musicSec * 1000);
        endTimer = setTimeout(resolve, totalSec * 1000);
      });
      if (cancelled) throw new Error("Export cancelled");

      cancelAnimationFrame(rafId);
      onProgress({ phase: "encoding", pct: 98, label: `Finalizing ${videoSpec.ext.toUpperCase()}…` });
      rec.stop();
      await stoppedP;
      try { tapNode.disconnect(dest); } catch {}
      vStream.getTracks().forEach((t) => t.stop());
      engine.stop(true);
      if (prevLoopSec !== null && prevLoopSec !== undefined) engine.setLoopSection(prevLoopSec);

      const blob = new Blob(chunks, { type: videoSpec.mime });
      const filename = `${slug}.${videoSpec.ext}`;
      triggerDownload(blob, filename);
      onProgress({ phase: "done", pct: 100, label: `Downloaded ${filename} (${(blob.size / 1048576).toFixed(2)} MB)` });
      return { filename, size: blob.size, format: videoSpec.ext, label: videoSpec.label };
    }

    // Audio PCM capture for MP3 & WAV
    const leftChunks = [];
    const rightChunks = [];
    const proc = ctx.createScriptProcessor(4096, 2, 2);
    const silentSink = ctx.createGain();
    silentSink.gain.value = 0.0;
    proc.onaudioprocess = (ev) => {
      if (cancelled) return;
      leftChunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      rightChunks.push(new Float32Array(ev.inputBuffer.getChannelData(1)));
    };
    tapNode.connect(proc);
    proc.connect(silentSink);
    silentSink.connect(ctx.destination);

    let progTimer = 0;
    let stopTimer = 0;
    let endTimer = 0;
    const startMs = performance.now();

    cleanupFn = () => {
      clearInterval(progTimer);
      clearTimeout(stopTimer);
      clearTimeout(endTimer);
      try { tapNode.disconnect(proc); proc.disconnect(); silentSink.disconnect(); } catch {}
      engine.stop(true);
      if (prevLoopSec !== null && prevLoopSec !== undefined) engine.setLoopSection(prevLoopSec);
    };

    engine.start();
    progTimer = setInterval(() => {
      if (cancelled) return;
      const elapsed = (performance.now() - startMs) / 1000;
      const curSnap = engine.getSnapshot();
      const pct = Math.min(92, Math.round((elapsed / totalSec) * 92));
      onProgress({
        phase: "recording",
        pct,
        label: elapsed <= musicSec
          ? `Recording ${format.toUpperCase()} · Bar ${curSnap.currentBar}/${curSnap.bars} (${pct}%)`
          : `Capturing reverb tail…`,
      });
    }, 150);

    await new Promise((resolve) => {
      stopTimer = setTimeout(() => { if (!cancelled) engine.stop(false); }, musicSec * 1000);
      endTimer = setTimeout(resolve, totalSec * 1000);
    });
    if (cancelled) throw new Error("Export cancelled");

    clearInterval(progTimer);
    try { tapNode.disconnect(proc); proc.disconnect(); silentSink.disconnect(); } catch {}
    engine.stop(true);
    if (prevLoopSec !== null && prevLoopSec !== undefined) engine.setLoopSection(prevLoopSec);

    const leftF32 = concatFloat32(leftChunks);
    const rightF32 = concatFloat32(rightChunks);
    onProgress({ phase: "encoding", pct: 95, label: `Encoding ${format.toUpperCase()}…` });
    await new Promise((r) => setTimeout(r, 30));

    const blob = format === "mp3"
      ? await encodeMp3Blob(leftF32, rightF32, ctx.sampleRate, 192)
      : encodeWavBlob(leftF32, rightF32, ctx.sampleRate);
    const filename = `${slug}.${format}`;
    triggerDownload(blob, filename);
    onProgress({ phase: "done", pct: 100, label: `Downloaded ${filename} (${(blob.size / 1048576).toFixed(2)} MB)` });
    return { filename, size: blob.size, format };
  })();

  return {
    promise,
    cancel() {
      cancelled = true;
      cleanupFn?.();
    },
  };
}
