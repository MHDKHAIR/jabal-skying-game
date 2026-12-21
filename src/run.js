import {
  clamp,
  height,
  finish,
  limit,
  gates,
  line,
  trees,
} from "./mountain.js";

export function newRun() {
  return {
    x: 0,
    d: 0,
    speed: 5,
    turn: 0,
    lean: 0,
    tuck: 0,
    jump: 0,
    vy: 0,
    airtime: 0,
    bestAir: 0,
    time: 0,
    powder: 0,
    distance: 0,
    top: 0,
    passed: 0,
    gateIndex: 0,
    hits: 0,
    stun: 0,
    invincible: 0,
    done: false,
  };
}

export function recover(run) {
  const lanes = [-1, 0, 1].map((n) => line(run.d, n));
  run.x = lanes.sort((a, b) => Math.abs(a - run.x) - Math.abs(b - run.x))[0];
  Object.assign(run, {
    speed: 4,
    turn: 0,
    lean: 0,
    jump: 0,
    vy: 0,
    stun: 0,
    invincible: 1,
  });
}

// Integrate at a fixed timestep so turning and jump height don't depend on frame rate.
export function step(r, k, snow, dt) {
  if (r.done) return;
  r.time += dt;
  if (r.stun > 0) {
    r.stun -= dt;
    if (r.stun <= 0) recover(r);
    return;
  }
  r.invincible = Math.max(0, r.invincible - dt);
  const steer = Number(!!k.right) - Number(!!k.left);
  r.tuck += (Number(!!k.tuck) - r.tuck) * dt * 6;
  r.lean += (steer - r.lean) * dt * 7;
  if (k.jump && r.jump === 0) {
    r.vy = 5.1 + 0.045 * r.speed;
    r.airtime = 0;
  }
  const ground = height(r.x, r.d);
  if (r.jump === 0) {
    r.turn += (steer * 1.08 - r.turn) * dt * 3.1;
    const slope =
      ground - height(r.x + Math.sin(r.turn), r.d + Math.cos(r.turn));
    const drag = (0.0046 + snow * 0.0014 - 0.0014 * r.tuck) * r.speed ** 2;
    const thrust = k.brake ? -13 : 9.81 * slope + (k.push ? 1.35 : 0);
    r.speed = clamp(
      r.speed + dt * (thrust - drag - Math.abs(r.turn) * 0.72),
      0,
      36,
    );
  }
  const oldD = r.d;
  r.x += Math.sin(r.turn) * r.speed * dt;
  r.d = Math.min(finish, r.d + Math.cos(r.turn) * r.speed * dt);
  if (Math.abs(r.x) > limit) {
    r.x = clamp(r.x, -limit, limit);
    r.turn = 0;
    r.speed *= 0.97;
  }
  const drop = ground - height(r.x, r.d);
  if (r.vy || r.jump) {
    r.jump = Math.max(0, r.jump + r.vy * dt);
    r.vy -= 9.81 * dt;
    r.airtime += dt;
    if (!r.jump) {
      r.vy = 0;
      r.bestAir = Math.max(r.bestAir, r.airtime);
    }
  }
  r.distance += Math.hypot(r.speed * dt, drop);
  if (snow > 0.5) r.powder += r.speed * dt;
  r.top = Math.max(r.top, r.speed * 3.6);
  const g = gates[r.gateIndex];
  if (g && oldD < g.d && r.d >= g.d) {
    r.gateIndex++;
    if (Math.abs(r.x - g.x) < 6) r.passed++;
  }
  r.done = r.d >= finish;
  if (!r.invincible && !r.done) {
    for (const t of trees) {
      if (t.d > r.d + 1) break;
      if (t.d > r.d - 1 && (t.x - r.x) ** 2 + (t.d - r.d) ** 2 < 0.92) {
        r.stun = 1.1;
        r.speed = 0;
        r.hits++;
        break;
      }
    }
  }
}
