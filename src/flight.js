import { clamp, finish, surface } from "./mountain.js";

const path = (d) => 43 - 0.29 * d;
export const rings = [0, 0, -17, -33, -17, 10, 34, 19, -12, -34, -12, 0].map(
  (x, i) => {
    const d = 120 + i * 192;
    return { x, d, y: path(d), radius: 9 };
  },
);
const trim = -Math.atan(0.29);
export function launch(r) {
  Object.assign(r, {
    speed: 34,
    pitch: trim,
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
  if (r.canopy > 0) {
    r.canopy = Math.min(1, r.canopy + dt * 1.8);
    r.turn *= Math.exp(-dt * 4);
    r.bank *= Math.exp(-dt * 4);
    r.pitch *= Math.exp(-dt * 4);
    r.speed *= Math.exp(-dt * 1.8);
    r.jump = Math.max(0, r.jump - dt * Math.min(13, 4 + r.jump * 0.5));
    if (!r.jump) {
      r.speed = 0;
      r.done = true;
    }
    return;
  }
  const steer = Number(!!k.right) - Number(!!k.left);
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
    20,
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
