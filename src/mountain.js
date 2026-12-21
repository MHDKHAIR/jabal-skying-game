export const finish = 2400;
export const limit = 206;
export const altitude = 3100;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// World coordinates in metres, with positive d pointing down the mountain (-Z).
export function height(x, d) {
  return (
    -0.29 * d +
    2.6 * Math.sin(d / 31) +
    1.4 * Math.sin(x / 17 + d / 22) +
    0.32 * Math.sin(d / 7 + x / 11) +
    0.24 * Math.cos(x / 5 - d / 9) +
    Math.max(0, Math.abs(x) - 170) ** 2 * 0.004
  );
}
export function line(d, lane = 0) {
  return (
    12 * Math.sin(d / 68) -
    7 * Math.sin(d / 39) +
    lane * (88 + 11 * Math.cos(d / 50))
  );
}
export const gates = Array.from({ length: 24 }, (_, i) => {
  const d = 50 + 100 * i;
  return { x: line(d), d };
});
export const trees = [];
const rand = random(153);
for (let d = -10; d < finish + 70; d += 6) {
  for (let x = -231; x < 231; x += 6) {
    const px = x + rand() * 5,
      pd = d + rand() * 5;
    const dist = Math.min(...[-1, 0, 1].map((n) => Math.abs(px - line(pd, n))));
    if (
      dist < 13 ||
      rand() > 0.23 + Math.sin(px / 19 + pd / 15) * 0.18 ||
      (pd < 100 && dist < 24)
    )
      continue;
    trees.push({ x: px, d: pd, h: 4 + rand() * 9 });
  }
}

// Jitter within each row changes the order. The collision loop stops at the
// first tree beyond the skier, so the complete list must be sorted.
trees.sort((a, b) => a.d - b.d);

// A straight park line with space on either side to bypass the jumps.
// The same surface is sampled by the ski contacts and the visible snow mesh.
export const lips = Array.from({ length: 12 }, (_, i) => 45 + 200 * i);
export function parkBase(x, d) {
  return (
    -0.29 * d +
    0.6 * Math.sin(x / 17) +
    Math.max(0, Math.abs(x) - 170) ** 2 * 0.004
  );
}
export function ramp(x, d) {
  const i = Math.round((d - 45) / 200);
  if (i < 0 || i >= lips.length) return 0;
  const offset = d - lips[i];
  if (offset < -14 || offset > 5) return 0;
  const side = clamp((8 - Math.abs(x)) / 3, 0, 1);
  const rise = offset <= 0 ? (1 + offset / 14) ** 2 : 1 - offset / 5;
  return side * rise * (i === 0 ? 2.85 : 2.55);
}
export function surface(x, d, park) {
  return park ? parkBase(x, d) + ramp(x, d) : height(x, d);
}
