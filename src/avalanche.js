import { weatherTime } from "./weather.js";
import {
  avalancheZones,
  clamp,
  eastLimit,
  surface,
  westLimit,
} from "./mountain.js";
import { sampleSnow } from "./snowpack.js";
import { recoverySite } from "./recovery.js";
import { travelTo } from "./resort.js";

export const warningSeconds = 2.5;
export const shovelSeconds = 3;
const settlingSeconds = 12;
export const maximumRunout = 180;
const triggerDepth = 0.065;

// Follow the gully in two-metre steps. Momentum smooths out small bumps.
// The path is fixed at release and shared by every replay frame.
function release(face, start, { depth, natural, deposited, grade }) {
  const load = clamp((depth - triggerDepth) / 0.13, 0, 1);
  const runout = Math.min(maximumRunout, 80 + 78 * load + 66 * (grade - 0.5));
  let x = face.x,
    drift = 0,
    speed = 4.6 + 2.8 * load,
    elapsed = 0;
  const path = [];
  const widthAt = (u) => 6 + depth * 14 + u * (0.034 + 0.025 * load);
  for (let u = 0; u <= runout; u += 2) {
    const d = face.d + u;
    path.push({ x, d, width: widthAt(u), speed, elapsed });
    const cross = (surface(x - 2, d) - surface(x + 2, d)) / 4;
    drift += (cross - drift) * 0.23;
    const nextWidth = widthAt(u + 2);
    const next = clamp(
      x + drift,
      Math.max(westLimit + nextWidth, face.x - 14),
      Math.min(eastLimit - nextWidth, face.x + 14),
    );
    const drop = surface(x, d) - surface(next, d + 2);
    // Gravitational energy minus drag and friction on the flatter apron.
    const v = Math.sqrt(
      Math.max(4, speed ** 2 * 0.985 + 2 * 9.81 * (drop - 0.215 + load * 0.06)),
    );
    elapsed += 4 / (speed + v);
    x = next;
    speed = v;
  }
  return {
    path,
    depth,
    natural,
    deposited,
    start,
    end: start + warningSeconds + path.at(-1).elapsed,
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

// The map and the simulation use the same release thresholds. Each face
// remembers its last slab, even after the visible layer saturates again.
export function avalancheRisk(r, face) {
  const { x, d } = face;
  const last = r.slides?.[face.name];
  const deposited = sampleSnow(r.pack?.deposited, x, d);
  const depth = Math.max(
    0,
    Math.min(
      sampleSnow(r.pack?.depth, x, d),
      deposited - (last?.deposited ?? 0),
    ),
  );
  const grade = Math.hypot(
    surface(x - 0.5, d) - surface(x + 0.5, d),
    surface(x, d - 0.5) - surface(x, d + 0.5),
  );
  const unstable = grade >= 0.5 && depth + 1e-6 >= triggerDepth;
  const natural = unstable && depth * grade >= 0.088;
  const time = weatherTime(r);
  const level =
    last && time <= last.end
      ? "Active"
      : last && time <= last.end + settlingSeconds
        ? "Settling"
        : natural
          ? "High"
          : unstable
            ? "Moderate"
            : "Low";
  return { depth, grade, deposited, natural, unstable, level };
}

function nearbySlide(r, time) {
  if (!r.pack) return null;
  for (const face of avalancheZones) {
    const u = r.d - face.d;
    const dx = Math.abs(r.x - face.x);
    if (dx > 85 || u < -60 || u > maximumRunout + 60) continue;
    const last = r.slides[face.name];
    if (last && time <= last.end + settlingSeconds) return last;
    const risk = avalancheRisk(r, face);
    if (!risk.unstable) continue;
    if (
      !risk.natural &&
      (r.ride ||
        r.stun ||
        r.dropped ||
        r.sport === "wing" ||
        r.air ||
        r.speed < 0.65 ||
        dx > 7 ||
        u < 0 ||
        u > 26)
    )
      continue;
    const slide = release(face, time, risk);
    // Previous replay samples keep the earlier dictionary and paths.
    r.slides = { ...r.slides, [face.name]: slide };
    return slide;
  }
  return r.slide && time <= r.slide.end + settlingSeconds ? r.slide : null;
}

// The moving front is dangerous. The powder behind it is visual only.
export function advanceSlide(r) {
  const time = weatherTime(r);
  const slide = nearbySlide(r, time);
  r.slide = slide;
  if (!slide) return;
  if (
    time < slide.start + warningSeconds ||
    time > slide.end ||
    r.ride ||
    r.stun ||
    r.dropped ||
    r.invincible ||
    r.sport === "wing" ||
    r.jump > 1.6
  )
    return;
  const front = slideFront(slide, time);
  const side = Math.abs(r.x - front.x) / front.width;
  if (
    side > 1 ||
    // One uphill step clears the crown, even in deep powder.
    r.d < slide.path[0].d - 0.3 ||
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
  const settled = r.time + r.stun;
  r.burial = {
    safeX: front.x + (front.x > 0 ? -1 : 1) * (front.width + 17),
    full,
    settled,
    deadline: settled + (full ? 20 : 30),
    digSeconds: full ? 12 : 3,
    travelSeconds: 6 + Math.round(3 * r.blizzard),
    dugOut: Infinity,
    arrival: Infinity,
  };
}

export function canDig(r) {
  const b = r.burial;
  return (
    b &&
    b.dugOut === Infinity &&
    r.time >= b.settled &&
    r.time < b.arrival &&
    r.time < b.deadline
  );
}

export function canCallPatrol(r) {
  const b = r.burial;
  return (
    b && b.arrival === Infinity && r.time >= b.settled && r.time < b.deadline
  );
}

export function callPatrol(r) {
  if (!canCallPatrol(r)) return;
  const b = r.burial;
  // Replace the object so earlier replay samples keep their original clocks.
  r.burial = { ...b, arrival: r.time + b.travelSeconds };
}

export function recoverBurial(r) {
  const b = r.burial;
  if (r.time >= b.deadline) {
    clearBurial(r);
    travelTo(r, 0);
  } else if (canDig(r)) {
    r.burial = { ...b, dugOut: r.time + b.digSeconds };
  }
}

export function advanceRescue(r) {
  const b = r.burial;
  const assisted = b.arrival + shovelSeconds;
  const finish = Math.min(b.dugOut, assisted);
  // Compare scheduled times even when one tick crosses both deadlines.
  if (finish > b.deadline || r.time < finish) return;
  const hips = r.fall.points.hips;
  // Patrol brings the rider and equipment clear of the moving snow.
  const location = b.dugOut <= assisted ? hips : { x: b.safeX, z: hips.z };
  const spot = recoverySite(r, location);
  clearBurial(r);
  r.x = spot.x;
  r.d = spot.d;
  r.resets++;
}

function clearBurial(r) {
  Object.assign(r, {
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
}

export function burialStatus(r) {
  const b = r.burial;
  if (r.time < b.settled) return "Caught in avalanche";
  if (r.time >= b.deadline) return "Out of air";
  if (r.time >= b.arrival) return "Patrol digging";
  if (b.dugOut !== Infinity) return "Digging out";
  if (b.arrival !== Infinity) return "Patrol en route";
  return b.full ? "Fully buried" : "Partially buried";
}

// Shared by the camera, sound and debris. The player can still see the
// rescuer at close range as the mound is cleared.
export function burialCover(r) {
  const b = r.burial;
  if (!b) return 0;
  const settling = clamp((r.time - b.settled + 0.65) / 0.9, 0, 1);
  const time = Math.min(r.time, b.deadline);
  const remaining = Math.min(
    (b.dugOut - time) / b.digSeconds,
    (b.arrival + shovelSeconds - time) / shovelSeconds,
  );
  return settling * clamp(remaining, 0, 1);
}

export function slideShake(r) {
  if (!r.slide || r.ride || r.sport === "wing") return 0;
  const t = weatherTime(r);
  const age = t - r.slide.start - warningSeconds;
  if (age <= 0 || t >= r.slide.end) return 0;
  const front = slideFront(r.slide, t);
  const distance = Math.hypot(r.x - front.x, r.d - front.d, r.jump);
  return clamp(1 - distance / 40, 0, 1) * Math.min(1, age * 5, r.slide.end - t);
}

export function slideWarning(r) {
  if (!r.slide || weatherTime(r) > r.slide.end || r.stun || r.ride || r.dropped)
    return;
  const front = slideFront(r.slide, weatherTime(r));
  if (
    r.sport === "wing" ||
    r.d < front.d - 6 ||
    r.d > front.d + 65 ||
    Math.abs(r.x - front.x) > front.width + 12
  )
    return;
  const remaining = r.slide.start + warningSeconds - weatherTime(r);
  const warning = remaining > 0;
  return {
    title: warning
      ? r.slide.natural
        ? "Snow cracking"
        : "Slab triggered"
      : "Avalanche",
    remaining: Math.max(0, remaining),
    detail:
      r.travel !== "ski" && r.d < r.slide.path[0].d + 1
        ? "Back away from the fracture"
        : "Steer clear of the slide",
    progress: warning ? remaining / warningSeconds : 1,
  };
}
