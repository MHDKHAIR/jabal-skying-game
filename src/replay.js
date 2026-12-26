import { bodyFilter, interpolate, snapshot } from "./suspension.js";
import { makeMotion } from "./motion.js";
import { clamp } from "./mountain.js";

export const fps = 90;
const capacity = 20 * fps + 1;
// Reach 95% of the selected weather in six seconds, even after a reversal.
const weatherBlend = 1 - Math.exp(-1 / (2 * fps));

// Store simulation samples rather than pixels so the camera stays free.
// Each clip keeps its own spring and joint history, independent of display FPS.
export function recorder() {
  const frames = new Array(capacity);
  const body = bodyFilter(),
    motion = makeMotion();
  let count = 0,
    previousWeather,
    weather;
  function record(run, controls, snow) {
    const dt = count ? 1 / fps : 0;
    previousWeather = weather ?? Number(snow);
    weather = previousWeather + (Number(snow) - previousWeather) * weatherBlend;
    const r = snapshot(run);
    if (r.air) r.air.tricks = r.air.tricks.slice();
    if (r.ride) r.ride = { ...r.ride };
    frames[count++ % capacity] = {
      r,
      weather,
      body: body(r, dt),
      motion: { ...motion(r, controls, dt) },
    };
  }
  function clip() {
    const start = Math.max(0, count - capacity);
    return Array.from(
      { length: count - start },
      (_, i) => frames[(start + i) % capacity],
    );
  }
  // Use the same two ticks for live rendering and replay interpolation.
  function liveWeather(t) {
    return previousWeather + (weather - previousWeather) * t;
  }
  return { record, clip, liveWeather };
}

function mix(a, b, t) {
  const result = {};
  for (const key in a) result[key] = a[key] + (b[key] - a[key]) * t;
  return result;
}
export function sample(frames, position) {
  const pos = clamp(position, 0, frames.length - 1);
  const index = Math.floor(pos);
  const a = frames[index],
    b = frames[index + 1],
    t = pos - index;
  if (
    !t ||
    a.r.resets !== b.r.resets ||
    a.r.travel !== b.r.travel ||
    !!a.r.ride !== !!b.r.ride ||
    b.r.done
  )
    return a;
  // A lift snapshot has a distinct elapsed time, but it's the same cabin.
  const from = a.r.ride ? { ...a.r, ride: b.r.ride } : a.r;
  const r = interpolate(from, b.r, t);
  const motion = mix(a.motion, b.motion, t);
  if (b.motion.stroke < a.motion.stroke) motion.stroke += 2 * Math.PI * t;
  return {
    r,
    body: mix(a.body, b.body, t),
    motion,
    weather: a.weather + (b.weather - a.weather) * t,
  };
}

// Locate the highest point of each jump even if the clip begins or ends in flight.
export function jumps(frames) {
  const points = [];
  frames.forEach(({ r }, i) => {
    if (!r.air) return;
    if (!frames[i - 1]?.r.air) points.push({ start: i, peak: i });
    const jump = points.at(-1);
    if (r.jump > frames[jump.peak].r.jump) jump.peak = i;
  });
  return points;
}

// One marker per impact, even if the rolling buffer starts during a fall.
export function impacts(frames) {
  const markers = [];
  frames.forEach(({ r }, i) => {
    if (r.fall && !frames[i - 1]?.r.fall) markers.push(i);
  });
  return markers;
}
