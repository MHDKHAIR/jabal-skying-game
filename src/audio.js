// Filtered, looping noise for wind and edge friction.
let ctx, gain, filter;
export function initSound() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.loop = true;
    src.buffer = buffer;
    filter = ctx.createBiquadFilter();
    gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }
  ctx.resume();
}
export function wind(enabled, speed = 0, edge = 0) {
  if (!ctx) return;
  filter.frequency.setTargetAtTime(
    240 + speed * 27 + edge * 1150,
    ctx.currentTime,
    0.13,
  );
  gain.gain.setTargetAtTime(
    enabled ? 0.042 + speed * 0.006 + edge * 0.036 : 0,
    ctx.currentTime,
    0.17,
  );
}

// Short low-frequency transient on ski contact. No network audio or samples.
export function thump(force, crash) {
  if (!ctx) return;
  const tone = ctx.createOscillator(),
    level = ctx.createGain(),
    now = ctx.currentTime;
  const length = crash ? 0.36 : 0.16;
  tone.frequency.setValueAtTime(crash ? 118 : 160, now);
  tone.frequency.exponentialRampToValueAtTime(45, now + length);
  level.gain.setValueAtTime(0.001, now);
  level.gain.exponentialRampToValueAtTime(
    Math.max(0.01, force * 0.17),
    now + 0.012,
  );
  level.gain.exponentialRampToValueAtTime(0.001, now + length);
  tone.connect(level).connect(ctx.destination);
  tone.start(now);
  tone.stop(now + length);
}
