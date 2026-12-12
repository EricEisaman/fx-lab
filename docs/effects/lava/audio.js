// Short, spatialized transients live on the shared FX Lab lesson bus.
const tones = {
  bubble: [150, 64, 0.28, 0.053],
  dip: [128, 43, 0.32, 0.11],
  metal: [1380, 1320, 0.44, 0.048],
  land: [240, 76, 0.18, 0.075],
  rock: [190, 69, 0.17, 0.082],
  flow: [284, 162, 0.21, 0.038],
  scrape: [560, 249, 0.14, 0.026],
  steam: [4900, 1300, 0.51, 0.077],
  crackle: [4800, 790, 0.087, 0.116],
  splash: [2340, 644, 0.151, 0.078],
  trickle: [1280, 920, 0.23, 0.051],
  wind: [690, 337, 0.33, 0.06],
};
const clips = {
  metal: new URL("../volcano/sfx/hammer.mp3", import.meta.url).href,
  steam: new URL("../volcano/sfx/quench.mp3", import.meta.url).href,
  dip: new URL("../volcano/sfx/surge.mp3", import.meta.url).href,
};
export function createFoley(host) {
  let cameraLast,
    view,
    model,
    ctx,
    buf,
    master,
    room,
    count = 0,
    played = 0,
    bed;
  const samples = new Map(),
    voices = new Set(),
    last = {};
  async function load() {
    for (const [name, url] of Object.entries(clips)) {
      try {
        const res = await fetch(url);
        if (res.ok) samples.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
      } catch {
        /* The procedural layer is always available. */
      }
    }
  }
  function init() {
    ctx = host.getContext();
    if (!ctx) return;
    master = ctx.createGain();
    master.connect(host.getLessonBus());
    room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.22), ctx.sampleRate);
    for (let i = 0; i < 2; i++) {
      const data = impulse.getChannelData(i);
      for (let j = 0; j < data.length; j++)
        data[j] = j < 0.027 * ctx.sampleRate ? 0 : (Math.random() * 2 - 1) * (1 - j / data.length) ** 3;
    }
    room.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.29;
    room.connect(wet);
    wet.connect(master);
    buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    void load();
  }
  // Coordinates relative to the camera avoid overriding other labs' listener.
  function spatial(x, y, z) {
    const filter = ctx.createBiquadFilter(),
      pan = ctx.createPanner();
    filter.type = "lowpass";
    pan.panningModel = "equalpower";
    pan.refDistance = 1.8;
    pan.rolloffFactor = 1.14;
    filter.connect(pan);
    pan.connect(master);
    pan.connect(room);
    function move(position) {
      if (position) [x, y, z] = position;
      const eye = view.eye,
        dx = x - eye[0],
        dy = y - eye[1],
        dz = z - eye[2];
      const along = (v) => v[0] * dx + v[1] * dy + v[2] * dz;
      const t = ctx.currentTime;
      pan.positionX.setTargetAtTime(along(view.right), t, 0.015);
      pan.positionY.setTargetAtTime(along(view.up), t, 0.015);
      pan.positionZ.setTargetAtTime(-along(view.fwd), t, 0.015);
      let blocked = false;
      for (let j = 1; j <= 12; j++) {
        const a = j / 15;
        if (model.bath.height(x - dx * a, z - dz * a) > y - dy * a + 0.04) {
          blocked = true;
          break;
        }
      }
      filter.frequency.setTargetAtTime(
        blocked ? 780 : Math.min(17000, 7500 + model.cup.heat * 4800),
        t,
        0.024,
      );
      pan.rolloffFactor = blocked ? 2.3 : 1.14;
    }
    move();
    return {
      move,
      filter,
      disconnect() {
        pan.disconnect();
        filter.disconnect();
      },
    };
  }
  function ambience() {
    const node = spatial(-0.55, 0.24, -1.15);
    const src = ctx.createBufferSource(),
      low = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    low.frequency.value = 198;
    low.Q.value = 0.77;
    gain.gain.value = 0.145;
    const jet = spatial(0, 0, 0),
      noise = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      level = ctx.createGain();
    noise.buffer = buf;
    noise.loop = true;
    band.type = "bandpass";
    band.Q.value = 0.82;
    level.gain.value = 0;
    noise.connect(band);
    band.connect(level);
    level.connect(jet.filter);
    noise.start(0, 1.43);
    src.connect(low);
    low.connect(gain);
    gain.connect(node.filter);
    src.start();
    return {
      move() {
        const time = ctx.currentTime,
          hiss = model.volume?.hiss;
        const power = hiss ? hiss.level * Math.exp(-Math.max(0, model.time - hiss.time) * 7) : 0;
        if (power > 0.001) jet.move(hiss.at);
        band.frequency.setTargetAtTime(1650 + Math.min(2900, (hiss?.pressure || 0) * 1750), time, 0.036);
        level.gain.setTargetAtTime(0.094 * power, time, 0.046);
        gain.gain.setTargetAtTime(model.volume ? 0.145 * model.feed : 0.145, time, 0.12);
        node.move();
        low.frequency.setTargetAtTime(
          175 + model.wind * 58 + model.bubbles.length * 11,
          ctx.currentTime,
          0.11,
        );
      },
      stop() {
        noise.stop();
        jet.disconnect();
        src.stop();
        node.disconnect();
      },
    };
  }
  function play(kind, x, y, z, energy) {
    const status = host?.getState();
    if (
      !cameraLast ||
      !status?.unlocked ||
      !status.soundEnabled ||
      status.paused ||
      document.hidden ||
      voices.size >= 22
    )
      return;
    view = cameraLast;
    if (!ctx) init();
    if (!ctx) return;
    const [a, b, d, g] = tones[kind],
      now = ctx.currentTime;
    const node = spatial(x, y, z);
    voices.add(node);
    const sample = samples.get(kind);
    const useSample = sample && now - (last[kind] ?? -10) > { dip: 1.17, steam: 0.39, metal: 0.22 }[kind];
    const gain = ctx.createGain();
    const duration = useSample ? Math.min(sample.duration, kind === "metal" ? 0.81 : 1.21) : d;
    const level = useSample ? { metal: 0.17, dip: 0.19, steam: 0.39 }[kind] : g;
    gain.connect(node.filter);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, level * energy),
      now + (kind === "crackle" ? 0.002 : 0.012),
    );
    gain.gain.setTargetAtTime(0.0001, now + duration * (useSample ? 0.51 : 0.07), duration * 0.17);
    const tonal = !useSample && ["bubble", "metal", "land"].includes(kind);
    const src = tonal ? ctx.createOscillator() : ctx.createBufferSource();
    let out = src;
    if (useSample) {
      src.buffer = sample;
      played++;
      last[kind] = now;
      src.playbackRate.value = 0.74 + 0.13 * energy + 0.09 * model.cup.heat;
    } else {
      if (!tonal) {
        src.buffer = buf;
        out = ctx.createBiquadFilter();
        out.Q.value = 1.6;
        if (kind === "crackle") {
          out.type = "bandpass";
          out.Q.value = 3.2;
        }
        src.connect(out);
      }
      out.frequency.setValueAtTime(a * (0.84 + 0.22 * energy + 0.13 * Math.random()), now);
      out.frequency.exponentialRampToValueAtTime(b, now + d * 0.68);
    }
    out.connect(gain);
    src.onended = () => {
      voices.delete(node);
      node.disconnect();
      gain.disconnect();
    };
    src.start(now, useSample ? (kind === "steam" ? 0.14 : 0) : tonal ? 0 : Math.random() * 0.4);
    src.stop(now + duration);
    count++;
  }
  return {
    play,
    get count() {
      return count;
    },
    get loaded() {
      return samples.size;
    },
    get played() {
      return played;
    },
    set(camera, state) {
      const params = host?.getState();
      cameraLast = camera;
      view =
        camera && params?.unlocked && params.soundEnabled && !params.paused && !document.hidden
          ? camera
          : null;
      model = state;
      if (view && !ctx) init();
      if (!ctx) return;
      if (view) {
        bed ??= ambience();
        bed.move();
        for (const v of voices) v.move();
      } else if (bed) {
        bed.stop();
        bed = null;
        for (const v of voices) v.disconnect();
        voices.clear();
      }
      master.gain.setTargetAtTime(view ? 1 : 0, ctx.currentTime, 0.017);
    },
  };
}
