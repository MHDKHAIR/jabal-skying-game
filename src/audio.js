import { soundEvents, soundscape } from "./soundscape.js";
import { burialCover } from "./avalanche.js";

let ctx, noise, scene;

// The sound generator is independent of gameplay and wildlife randomness.
function whiteNoise(context) {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 4,
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

export function initSound() {
  if (!window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch {
    // A browser can deny an audio device while still supporting the game.
    ctx = null;
  }
}

export function silence() {
  scene?.stop();
  scene = null;
}

export function updateSound(run, right, brake, profile) {
  if (ctx?.state !== "running" || !profile.sound) return;
  noise ??= whiteNoise(ctx);
  scene ??= mountainAudio(ctx, noise, profile);
  scene.update(run, right, brake);
}

export function gearSound() {
  scene?.play("gear");
}

// Every source, including a delayed impact or call, goes through the
// same fade when leaving the live run. Reuse the context and noise on resume.
export function mountainAudio(ctx, noise, profile) {
  const master = ctx.createGain();
  master.gain.value = 0.8;
  const snow = ctx.createBiquadFilter();
  snow.type = "lowpass";
  snow.frequency.value = 20000;
  master.connect(snow).connect(ctx.destination);
  function bus(percent) {
    const node = ctx.createGain();
    node.gain.value = (percent / 100) ** 2;
    node.connect(master);
    return node;
  }
  const ambience = bus(profile.ambience);
  const effects = bus(profile.effects);
  const loops = [];
  function source(type, frequency, resonance = 0.7) {
    if (type === "sine" || type === "triangle") {
      const wave = ctx.createOscillator();
      wave.type = type;
      wave.frequency.value = frequency;
      return { input: wave, output: wave, pitch: wave.frequency };
    }
    const input = ctx.createBufferSource();
    input.buffer = noise;
    input.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = resonance;
    filter.frequency.value = frequency;
    input.connect(filter);
    return { input, output: filter, pitch: filter.frequency };
  }
  function voice(target, type, frequency, pan, resonance) {
    const { input, output, pitch } = source(type, frequency, resonance);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    output.connect(gain).connect(stereo).connect(target);
    return { input, level: gain.gain, pan: stereo.pan, pitch };
  }
  function start(input, time) {
    if (input.buffer) input.start(time, Math.random() * noise.duration);
    else input.start(time);
  }
  function layer(target, type, pan = 0, resonance) {
    const v = voice(target, type, 300, pan, resonance);
    loops.push(v.input);
    start(v.input, ctx.currentTime);
    return ([level, pitch, position], now) => {
      v.level.setTargetAtTime(level, now, 0.042);
      v.pitch.setTargetAtTime(pitch, now, 0.055);
      if (position !== undefined) v.pan.setTargetAtTime(position, now, 0.035);
    };
  }
  // Decorrelate the two sides of the wind without placing the whole
  // weather system on one side of the listener.
  const windLeft = layer(ambience, "lowpass", -0.72);
  const windRight = layer(ambience, "lowpass", 0.72);
  const layers = {
    breeze([level, pitch], now) {
      windLeft([level * 0.8, pitch], now);
      windRight([level * 0.8, pitch], now);
    },
    trees: layer(ambience, "bandpass"),
    howl: layer(ambience, "bandpass", 0, 3.2),
    snowfall: layer(ambience, "bandpass"),
    motor: layer(ambience, "triangle"),
    edge: layer(effects, "bandpass", 0, 1.6),
    powder: layer(effects, "lowpass"),
    avalanche: layer(effects, "lowpass", 0, 1.5),
    fabric: layer(effects, "bandpass"),
    left: layer(ambience, "bandpass"),
    right: layer(ambience, "bandpass"),
  };
  const wildlife = new Set(["eagle", "fox", "ibex", "hare", "deer"]);
  function play(name, volume = 1, pan = 0) {
    const target = wildlife.has(name) || name === "pulley" ? ambience : effects;
    if (!target.gain.value || !volume) return;
    const now = ctx.currentTime;
    function hit(type, from, to, peak, length, delay = 0, attack = 0.006) {
      const t = now + delay;
      const v = voice(target, type, from, pan);
      v.pitch.setValueAtTime(from, t);
      v.pitch.exponentialRampToValueAtTime(to, t + length);
      v.level.setValueAtTime(0, t);
      v.level.linearRampToValueAtTime(volume * peak, t + attack);
      v.level.exponentialRampToValueAtTime(0.00001, t + length);
      start(v.input, t);
      v.input.stop(t + length);
    }
    switch (name) {
      case "fracture":
        hit("bandpass", 4200, 720, 0.56, 0.18);
        hit("lowpass", 2300, 120, 0.65, 0.55, 0.08);
        hit("bandpass", 2900, 350, 0.4, 0.37, 0.33);
        break;
      case "open":
        hit("lowpass", 3200, 400, 0.39, 0.7, 0, 0.09);
        hit("sine", 118, 46, 0.18, 0.43, 0.1);
        break;
      case "crash":
      case "land":
        hit("sine", 146, 45, 0.23, 0.31);
        hit("lowpass", 2700, 330, 0.38, name === "crash" ? 0.64 : 0.26);
        if (name === "crash") hit("bandpass", 3600, 820, 0.2, 0.18, 0.055);
        break;
      case "gear":
      case "pulley":
        hit("triangle", 370, 95, 0.105, 0.09);
        hit("bandpass", 3200, 780, 0.21, 0.13, 0.055);
        hit("sine", 167, 70, 0.1, 0.18, 0.06);
        break;
      case "ice":
      case "step":
        hit("sine", 123, 58, 0.08, 0.14);
        hit("bandpass", name === "ice" ? 4100 : 1350, 680, 0.22, 0.21);
        hit("lowpass", 2400, 510, 0.12, 0.17, 0.047);
        break;
      case "eagle":
        hit("sine", 1850, 2570, 0.06, 0.16, 0, 0.08);
        hit("triangle", 2460, 1280, 0.063, 0.62, 0.09, 0.045);
        hit("sine", 1940, 1460, 0.038, 0.24, 0.49);
        break;
      case "hare":
        for (let i = 0; i < 3; i++)
          hit("lowpass", 1250, 390, 0.26, 0.17, i * 0.14);
        break;
      case "fox":
      case "ibex":
      case "deer": {
        const pitch = { fox: 690, ibex: 370, deer: 210 }[name];
        hit("triangle", pitch, pitch * 0.48, 0.13, 0.36, 0, 0.042);
        hit("bandpass", 1700, 540, 0.23, 0.42, 0, 0.04);
        break;
      }
    }
  }
  const events = soundEvents();
  let last = -Infinity;
  return {
    play,
    update(run, right, brake) {
      events(run, right, play);
      const now = ctx.currentTime;
      if (now - last < 1 / 32) return;
      last = now;
      const cover = burialCover(run) * (run.burial?.full ? 1 : 0.72);
      snow.frequency.setTargetAtTime(20000 * 0.013 ** cover, now, 0.09);
      const mix = soundscape(run, right, brake);
      for (const key in layers) layers[key](mix[key], now);
    },
    stop() {
      const end = ctx.currentTime + 0.035;
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, end);
      loops[0].onended = () => {
        master.disconnect();
        snow.disconnect();
      };
      for (const loop of loops) loop.stop(end);
    },
  };
}
