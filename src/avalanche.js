import { clamp, shoulder, surface, westLimit } from "./mountain.js";
import { sampleSnow } from "./snowpack.js";
import { recoverySite } from "./recovery.js";

export const warningSeconds = 2.5;
export const depositSeconds = 12;
const patrolSeconds = 8;
const digSeconds = 3;
const runout = 120;

// Follow the gully in two-metre steps. Momentum smooths out small bumps.
// The path is fixed at release and shared by every replay frame.
function release(r, depth, natural) {
  let x = shoulder.x,
    drift = 0,
    speed = 5,
    elapsed = 0;
  const path = [];
  for (let u = 0; u <= runout; u += 2) {
    const d = shoulder.d + u;
    const width = 6 + depth * 14 + u * 0.045;
    path.push({ x, d, width, speed, elapsed });
    const cross = (surface(x - 2, d) - surface(x + 2, d)) / 4;
    drift += (cross - drift) * 0.23;
    const next = clamp(x + drift, westLimit + width, shoulder.x + 14);
    const drop = surface(x, d) - surface(next, d + 2);
    // Gravitational energy minus drag and friction on the flatter apron.
    const v = Math.sqrt(
      Math.max(4, speed ** 2 * 0.985 + 2 * 9.81 * (drop - 0.19)),
    );
    elapsed += 4 / (speed + v);
    x = next;
    speed = v;
  }
  return {
    path,
    depth,
    natural,
    start: r.time,
    end: r.time + warningSeconds + path.at(-1).elapsed,
  };
}

export function slideFront(slide, time) {
  const t = time - slide.start - warningSeconds;
  const { path } = slide;
  if (t <= 0) return path[0];
  const i = path.findIndex((p) => p.elapsed > t);
  if (i < 0) return path.at(-1);
  const a = path[i - 1],
    b = path[i];
  const f = (t - a.elapsed) / (b.elapsed - a.elapsed);
  return {
    x: a.x + (b.x - a.x) * f,
    d: a.d + (b.d - a.d) * f,
    width: a.width + (b.width - a.width) * f,
    speed: a.speed + (b.speed - a.speed) * f,
  };
}

function checkRelease(r) {
  const u = r.d - shoulder.d;
  if (!r.pack || Math.abs(r.x - shoulder.x) > 85 || u < -60 || u > runout + 60)
    return;
  const { x, d } = shoulder;
  const deposited = sampleSnow(r.pack.deposited, x, d);
  // A spent slab needs new deposits, even when the visible layer is saturated.
  const depth = Math.min(
    sampleSnow(r.pack.depth, x, d),
    deposited - r.releasedSnow,
  );
  if (depth + 1e-6 < 0.065) return;
  const cross = surface(x - 0.5, d) - surface(x + 0.5, d);
  const slope = surface(x, d - 0.5) - surface(x, d + 0.5);
  const grade = Math.hypot(slope, cross);
  if (grade < 0.5) return;
  const natural = depth * grade >= 0.088;
  if (
    !natural &&
    (r.ride ||
      r.stun ||
      r.dropped ||
      r.sport === "wing" ||
      r.air ||
      r.speed < 0.65 ||
      Math.abs(r.x - x) > 7 ||
      u < 0 ||
      u > 26)
  )
    return;
  r.slide = release(r, depth, natural);
  r.releasedSnow = deposited;
}

// The moving front is dangerous. The powder behind it is visual only.
export function advanceSlide(r) {
  if (!r.slide) checkRelease(r);
  const slide = r.slide;
  if (!slide) return;
  if (r.time > slide.end + depositSeconds) {
    r.slide = null;
    return;
  }
  if (
    r.time < slide.start + warningSeconds ||
    r.time > slide.end ||
    r.ride ||
    r.stun ||
    r.dropped ||
    r.invincible ||
    r.sport === "wing" ||
    r.jump > 1.6
  )
    return;
  const front = slideFront(slide, r.time);
  const side = Math.abs(r.x - front.x) / front.width;
  if (
    side > 1 ||
    r.d < shoulder.d - 0.65 ||
    r.d > front.d + 0.5 ||
    r.d < front.d - 5
  )
    return;
  return { front, full: slide.depth * (1 - 0.65 * side) >= 0.105 };
}

export function bury(r, { front, full }) {
  for (const velocity of Object.values(r.fall.velocities))
    velocity.z -= Math.min(7, front.speed * 0.65);
  r.downhillStart = null;
  r.burial = {
    full,
    settled: r.time + r.stun,
    rescue: r.time + r.stun + patrolSeconds,
  };
}

export function canDig(r) {
  const b = r.burial;
  return (
    b &&
    !b.full &&
    !b.dig &&
    r.time >= b.settled &&
    b.rescue > r.time + digSeconds
  );
}

export function digOut(r) {
  if (!canDig(r)) return;
  const b = r.burial;
  r.burial = { ...b, dig: r.time, rescue: r.time + digSeconds };
}

export function finishRescue(r) {
  if (!r.burial || r.time < r.burial.settled) return;
  const hips = r.fall.points.hips;
  // Patrol brings the rider and equipment clear of the moving snow.
  const spot = recoverySite(
    r,
    r.burial.dig ? hips : { x: shoulder.x + 25, z: hips.z },
  );
  Object.assign(r, {
    x: spot.x,
    d: spot.d,
    treeIndex: 0,
    travel: "boots",
    carry: true,
    stance: 0,
    switchRide: false,
    fall: null,
    burial: null,
    landing: null,
    requested: false,
    stun: 0,
    invincible: 2,
    impact: 0,
    walkSpeed: 0,
    speed: 0,
    turn: 0,
    lean: 0,
    tuck: 0,
    stride: 0,
    gait: 0,
    load: 0,
    sink: 0,
    depth: 0,
    balance: 0,
    skid: 0,
    airtime: 0,
    bank: 0,
    pitch: 0,
  });
  r.resets++;
}

export function burialStatus(r) {
  const b = r.burial;
  if (r.time < b.settled) return "Caught in avalanche";
  if (b.dig) return "Digging out";
  return b.full ? "Fully buried" : "Partially buried";
}

export function slideWarning(r) {
  if (!r.slide || r.time > r.slide.end || r.stun || r.ride || r.dropped) return;
  const front = slideFront(r.slide, r.time);
  if (
    r.sport === "wing" ||
    r.d < front.d - 6 ||
    r.d > front.d + 65 ||
    Math.abs(r.x - front.x) > front.width + 12
  )
    return;
  const remaining = r.slide.start + warningSeconds - r.time;
  const warning = remaining > 0;
  return {
    title: warning
      ? r.slide.natural
        ? "Snow cracking"
        : "Slab triggered"
      : "Avalanche",
    detail:
      r.travel !== "ski" && r.d < shoulder.d + 1
        ? "Back away from the fracture"
        : "Steer clear of the slide",
    progress: warning ? remaining / warningSeconds : 1,
  };
}
