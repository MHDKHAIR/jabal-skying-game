// Rates are mountain minutes per second of simulation. The run timer,
// weather and physics always use elapsed seconds.
export const rates = { auto: 1, slow: 0.25, fast: 4, fixed: 0 };
export const startMinute = 16 * 60;
export const dayMinutes = 24 * 60;

export function timeLabel(minutes) {
  const m = Math.floor(minutes + 1e-8) % dayMinutes;
  const two = (n) => String(n).padStart(2, "0");
  return two(Math.floor(m / 60)) + ":" + two(m % 60);
}

// One continuous orbit. The setting sun faces down the valley, with the
// moon opposite it. Fade direct light to zero before exchanging shadows.
function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function daylight(minutes) {
  const phase = ((minutes - 360) * Math.PI) / 720;
  const arc = Math.sin(phase);
  const east = Math.cos(phase);
  const x = 0.28 * east - 0.576 * arc;
  const y = 0.8 * arc;
  const z = 0.96 * east + 0.168 * arc;
  const day = smooth(-0.2, 0.35, y);
  const dusk = smooth(-0.22, 0, y) * (1 - smooth(0, 0.4, y));
  const night = 1 - smooth(-0.17, 0.06, y);
  const direct = smooth(0, 0.25, Math.abs(y));
  return { x, y, z, day, dusk, night, direct };
}
