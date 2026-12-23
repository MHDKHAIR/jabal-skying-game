import { clamp, finish, surface } from "./mountain.js";

export const ledgeHeight = 43;
const path = (d) => ledgeHeight - 0.29 * d;
export const rings = [0, 0, -17, -33, -17, 10, 34, 19, -12, -34, -12, 0].map(
  (x, i) => {
    const d = 120 + i * 192;
    return { x, d, y: path(d), radius: 9 };
  },
);
const trim = -Math.atan(0.29);
export function launch(r, cliff = false) {
  Object.assign(r, {
    cliff,
    waiting: cliff,
    manual: false,
    speed: cliff ? 0 : 34,
    pitch: cliff ? 0 : trim,
    jump: path(0) - surface(0, 0, false),
    ringIndex: 0,
    rings: 0,
    precision: 0,
    canopy: 0,
    rescued: false,
    flightDistance: 0,
    flightTop: 0,
  });
}

// A trimmed glide follows the mountain's average grade. Banking redirects
// the horizontal velocity. Diving trades height for speed and pulling up
// increases drag. Flight progress and records are separate from skiing.
export function fly(r, k, snow, dt) {
  const y = surface(r.x, r.d, false) + r.jump;
  const steer = Number(!!k.right) - Number(!!k.left);
  if (r.waiting) {
    if (!k.jump) return;
    r.waiting = false;
    r.speed = 9;
  } else if (k.jump && !r.canopy) {
    r.manual = true;
    r.canopy = 0.001;
  }
  if (r.canopy > 0) {
    r.canopy = Math.min(1, r.canopy + dt * 1.8);
    r.turn += ((r.manual ? steer * 1.1 : 0) - r.turn) * (1 - Math.exp(-dt * 3));
    r.lean += ((r.manual ? steer : 0) - r.lean) * (1 - Math.exp(-dt * 4));
    r.bank *= Math.exp(-dt * 4);
    r.pitch *= Math.exp(-dt * 4);
    const glide = r.manual && r.d < finish;
    const glideSpeed = k.brake ? 2 : k.push ? 10 : 7;
    r.speed += ((glide ? glideSpeed : 0) - r.speed) * (1 - Math.exp(-dt * 1.8));
    if (glide) {
      const travel = r.speed * dt;
      r.x = clamp(r.x + travel * Math.sin(r.turn), -150, 150);
      r.d = Math.min(finish, r.d + travel * Math.cos(r.turn));
      r.flightDistance += travel;
    }
    const descent = glide
      ? k.brake
        ? 4
        : k.push
          ? 9
          : 6
      : Math.min(13, 4 + r.jump * 0.5);
    r.jump = Math.max(0, y - surface(r.x, r.d, false) - dt * descent);
    if (!r.jump) {
      r.speed = 0;
      r.done = true;
    }
    return;
  }
  const tilt = Number(!!k.brake) - Number(!!k.push);
  const target = trim + tilt * 0.24;
  r.lean += (steer - r.lean) * (1 - Math.exp(-dt * 4.8));
  r.bank = -r.lean * 0.98;
  r.turn += (r.lean * 0.66 - r.turn) * (1 - Math.exp(-dt * 2.8));
  r.pitch += (target - r.pitch) * (1 - Math.exp(-dt * 3.9));
  const drag =
    0.00236 +
    0.00033 * snow +
    Math.abs(r.lean) * 0.00043 +
    Math.max(0, tilt) * 0.001;
  r.speed = clamp(
    r.speed + dt * (-9.81 * Math.sin(r.pitch) - drag * r.speed ** 2),
    r.cliff && r.time < 1.1 ? 9 + 23 * r.time : 20,
    50,
  );
  const advance = r.speed * Math.cos(r.pitch) * dt;
  const prevD = r.d,
    prevX = r.x;
  r.x = clamp(r.x + advance * Math.sin(r.turn), -150, 150);
  r.d = Math.min(finish, r.d + advance * Math.cos(r.turn));
  const floor = surface(r.x, r.d, false);
  const nextY = Math.min(floor + 92, y + r.speed * Math.sin(r.pitch) * dt);
  r.jump = nextY - floor;
  r.flightTop = Math.max(r.flightTop, r.speed * 3.6);
  r.flightDistance += dt * r.speed;
  const ring = rings[r.ringIndex];
  if (ring && r.d >= ring.d) {
    const t = (ring.d - prevD) / (r.d - prevD);
    const offset = Math.hypot(
      prevX + (r.x - prevX) * t - ring.x,
      y + (nextY - y) * t - ring.y,
    );
    r.ringIndex++;
    const hit = offset <= ring.radius;
    const centre = offset <= ring.radius * 0.35;
    const score = hit ? (centre ? 250 : 100) : 0;
    if (hit) r.rings++;
    if (centre) r.precision++;
    r.score += score;
    r.landing = {
      time: r.time,
      grade: centre ? "Bullseye" : hit ? "Ring cleared" : "Missed ring",
      score,
    };
  }
  if (r.jump <= 16 || r.d >= finish) {
    r.rescued = r.d < finish;
    r.canopy = 0.001;
  }
}
