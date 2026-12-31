import {
  clamp,
  park,
  inPark,
  finish,
  ice,
  stormDepth,
  line,
  features,
  saddleX,
  cornices,
  random,
} from "./mountain.js";
import { crash, newRun } from "./run.js";
import { advanceFall } from "./fall.js";
import { skiers } from "./skier.js";
import { pivotSteps, stations } from "./resort.js";
import { updateIdle } from "./idle.js";
import { sampleSnow } from "./snowpack.js";
import { weatherTime } from "./weather.js";
import { slideFront } from "./avalanche.js";

const dt = 1 / 90;
const valley = stations.at(-1).d - 2;
const levels = [
  { speed: 5.7, width: 6.4, wave: 11 },
  { speed: 10.8, width: 5, wave: 14 },
  { speed: 16.5, width: 4, wave: 17 },
  { speed: 23, width: 3.2, wave: 23 },
];
const lanes = [0, -1, 1, -2, 2];
const jackets = ["#4676df", "#aaeb38", "#ab65c9", "#f5eee4"];
const outfits = skiers.concat(
  skiers.map((base, i) => ({
    ...base,
    coat: jackets[i],
    yoke: base.panels,
    helmet: jackets[(i + 1) % 4],
    pants: skiers[(i + 2) % 4].pants,
    lens: base.accent,
    accent: jackets[i],
  })),
);
const distance = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ease = (v, target, max) => v + clamp(target - v, -max, max);

export function riderProfile(id) {
  const slot = (id * 17 + 7) % 60;
  const level = slot < 16 ? 0 : slot < 38 ? 1 : slot < 52 ? 2 : 3;
  const sport = slot < [10, 28, 46, 56][level] ? "ski" : "board";
  const style = outfits[(id * 3 + 1) % outfits.length];
  return { sport, level, style };
}

// Route along the groomed centre, bringing the whole line through each
// narrow passage and over the crest before letting riders spread out.
function corridor(lane, d) {
  const x = line(d, lane);
  if (Math.abs(lane) === 2)
    for (const h of features) {
      if (h.x >= saddleX) continue;
      if (Math.sign(h.x) !== Math.sign(lane)) continue;
      const u = clamp((Math.abs(d - h.d) - 30) / 42, 0, 1);
      if (u < 1)
        return { x: h.x + (x - h.x) * u * u * (3 - 2 * u), width: 3.8 + u * 4 };
    }
  // Keep the central trail clear of chalet corners around the stations.
  if (!lane && stations.some((s) => Math.abs(d - s.d) < 50))
    return { x: Math.min(x, 9), width: 7 };
  if (inPark(x, d, 23))
    return { x: park.x + Math.sign(x - park.x) * 21, width: 6 };
  return { x, width: 8 };
}

function createRider(id, count, rand) {
  const { sport, style, level } = riderProfile(id);
  const lane = lanes[id % lanes.length];
  const group = Math.floor(id / lanes.length);
  const pair = group % 4 === 2;
  const gap = finish / (count / lanes.length);
  const d =
    (32 +
      (pair ? (group - 1) * gap + 12 : group * gap) +
      (id % lanes.length) * 23) %
    finish;
  const x = corridor(lane, d).x;
  const pace = levels[level].speed * (0.88 + 0.23 * rand());
  const a = Object.assign(newRun(false, style, sport), {
    id,
    lane,
    level,
    x,
    d,
    phase: rand() * Math.PI * 2,
    pace,
    speed: pace,
    goal: 0,
    target: pace,
    state: "ride",
    timer: 0,
    stopAt: d + 160 + rand() * 420,
    nextJump: d + 75 + rand() * 250,
    brake: 0,
    trail: [],
    partner: pair
      ? id - lanes.length
      : group % 4 === 1 && id + lanes.length < count
        ? id + lanes.length
        : null,
    trick: 0,
    lap: 0,
    waited: false,
    seat: 0,
  });
  if (!lane && group > 0 && group <= stations.length) {
    const station = stations[group - 1];
    Object.assign(a, {
      x: 31,
      d: station.d - 2,
      state: "queue",
      timer: group === 1 ? 42 : 5 + id * 0.25,
      travel: "boots",
      stance: 0,
      speed: 0,
    });
  }
  return a;
}

// Forecast relative motion, including a rider already cutting across
// the trail. Brake if there is no room to pass on either side.
function choose(a, run, others) {
  const spec = levels[a.level];
  const lead = clamp(a.speed * 1.45, 10, 40);
  const path = corridor(a.lane, a.d + lead);
  const desired =
    path.x + Math.sin(a.phase + (a.d + lead) / spec.wave) * spec.width;
  const stop = a.d >= a.stopAt;
  let goal = stop
    ? path.x + Math.sign(Math.cos(a.phase)) * path.width
    : desired;
  a.cover = run.pack
    ? sampleSnow(run.pack.depth, a.x, a.d) / stormDepth
    : run.snow;
  let speed = a.pace * (1 - 0.26 * a.cover - 0.07 * run.wind);
  if (ice(a.x, a.d)) speed *= 0.71;
  if (a.partner !== null) {
    const friend = others[a.partner];
    const gap = friend.d - a.d;
    if (friend.state === "ride" && Math.abs(gap) < 70) {
      speed =
        (a.pace + friend.pace) * 0.5 * (1 - 0.26 * a.cover) +
        clamp(gap * 0.1, -4, 4);
      // Wait only once until the companion has caught up.
      if (gap >= -12) a.waited = false;
      if (gap < -32 && !a.waited) a.stopAt = a.d;
    }
  }
  let nearest = Infinity;
  function avoid(b) {
    const ahead = b.d - a.d;
    if (
      ahead < -0.25 ||
      ahead > lead + 6 ||
      ahead >= nearest ||
      Math.abs(b.x - a.x) > 13
    )
      return;
    const closing = a.speed - Math.cos(b.turn) * b.speed;
    const t = clamp(ahead / Math.max(1, closing), 0, 1.65);
    const cross = b.x + Math.sin(b.turn) * b.speed * t;
    const lateral = a.x + (goal - a.x) * clamp(ahead / lead, 0, 1);
    if (Math.abs(lateral - cross) > 2.9 || (closing < 0 && ahead > 4)) return;
    nearest = ahead;
    const side = cross > path.x ? -1 : 1;
    goal = cross + side * 4.3;
    if (
      ahead < Math.max(4, a.speed * 0.57) ||
      Math.abs(goal - path.x) > path.width
    )
      speed = Math.min(speed, Math.max(1.4, b.speed * 0.65));
  }
  if (run.fall) {
    const p = run.fall.points.hips;
    avoid({ x: p.x, d: -p.z, speed: 0, turn: 0 });
  } else if (!run.ride && run.jump < 2 && run.sport !== "wing") avoid(run);
  // Lane membership is fixed for the entire session, including lift trips.
  // Visit the same candidates in ID order without scanning the other lanes.
  for (let i = a.id % lanes.length; i < others.length; i += lanes.length) {
    const b = others[i];
    if (b !== a && b.state !== "lift") avoid(b);
  }
  a.goal = clamp(goal, path.x - path.width, path.x + path.width);
  a.target = stop ? 0 : Math.max(1.4, speed);
  if (
    run.slide &&
    weatherTime(run) < run.slide.end &&
    Math.abs(a.lane) === 2 &&
    nearest === Infinity
  ) {
    const front = slideFront(run.slide, weatherTime(run));
    if (Math.abs(a.d - front.d) < 60 && Math.abs(a.x - front.x) < 65) {
      // Move to the sheltered edge of the piste and keep going past the slide.
      a.goal = path.x + Math.sign(path.x - front.x) * path.width;
      a.target = Math.max(12, speed);
    }
  }
  a.lead = lead;
}

function resumeRide(a, rand) {
  a.waited = a.state === "rest";
  a.state = "ride";
  // Replan on the first moving tick, before a cached stop can trigger again.
  a.lead = 0;
  a.stopAt = a.d + 220 + rand() * 500;
}

function stationStep(a, rand) {
  a.timer -= dt;
  if (a.state === "lift") {
    if (a.timer <= 0) {
      if (a.lane) {
        Object.assign(a, {
          d: 0,
          x: line(0, a.lane),
          speed: 3,
          turn: 0,
          travel: "ski",
          stance: 1,
          nextJump: 150,
          lap: a.lap + 1,
        });
        resumeRide(a, rand);
      } else
        Object.assign(a, {
          d: 16,
          x: 32,
          state: "queue",
          timer: 2.5,
          lap: a.lap + 1,
        });
    }
    return;
  }
  if (a.state === "queue") {
    if (a.timer < 1 && a.d < valley - 68)
      a.turn = ease(a.turn, -Math.PI / 2, 2.7 * dt);
    if (a.timer > 0) return;
    if (a.d > valley - 68) {
      a.state = "lift";
      a.timer = 120;
      return;
    }
    a.state = "walkOut";
  }
  const inbound = a.state === "walkIn";
  const target = inbound ? 32 : corridor(0, a.d).x;
  if (a.state !== "align")
    a.turn = ease(a.turn, inbound ? Math.PI / 2 : -Math.PI / 2, 3.3 * dt);
  const speed = Math.min(1.75, Math.sqrt(Math.abs(target - a.x) * 5));
  a.walkSpeed = ease(a.walkSpeed, speed, 4 * dt);
  const oldX = a.x;
  a.x = ease(a.x, target, a.walkSpeed * dt);
  a.gait = ease(a.gait, Math.min(1, a.walkSpeed * 1.1), 5 * dt);
  a.stride += (Math.abs(a.x - oldX) * Math.PI) / 0.65;
  if (Math.abs(a.x - target) > 0.01) return;
  if (!inbound && a.turn < 0) {
    a.state = "align";
    a.turn = Math.min(0, a.turn + dt * 3.5);
    a.gait = 0;
    a.walkSpeed = 0;
    if (a.turn < 0) return;
  }
  a.gait = 0;
  a.walkSpeed = 0;
  if (inbound) {
    a.state = "queue";
    a.timer = 3;
  } else {
    Object.assign(a, {
      turn: 0,
      travel: "ski",
      stance: 1,
      speed: 3,
      nextJump: a.d + 190,
    });
    resumeRide(a, rand);
  }
}

function ride(a, run, tick, others, rand) {
  if (a.fall) {
    a.stun -= dt;
    if (a.stun <= 0) {
      const p = a.fall.points.hips;
      a.d = clamp(-p.z, 0, finish - 1);
      const path = corridor(a.lane, a.d);
      a.x = clamp(p.x, path.x - path.width, path.x + path.width);
      Object.assign(a, {
        fall: null,
        state: "rest",
        timer: 1.6,
        turn: 0,
        lean: 0,
        stun: 0,
        impact: 0,
      });
    } else a.fall = advanceFall(a, dt);
    return;
  }
  if (a.state === "rest") {
    a.timer -= dt;
    if (a.sport === "board")
      a.seat = ease(a.seat, Number(a.timer > 1), dt * 1.5);
    if (a.timer <= 0) resumeRide(a, rand);
    return;
  }
  if (a.state !== "ride") return stationStep(a, rand);
  if (!a.lead || (tick + a.id) % 9 === 0) choose(a, run, others);
  const slick = ice(a.x, a.d);
  const braking = a.speed > a.target + 0.5;
  const aim = Math.atan2(a.goal - a.x, a.lead);
  const steer = clamp(angle(a.turn, aim) * 3.1, -1, 1);
  const grip =
    (slick ? 0.5 : 1) * (a.sport === "board" ? 0.84 : 1) * (1 - a.cover * 0.18);
  const oldD = a.d;
  if (!a.air) {
    a.turn = ease(a.turn, aim, dt * grip * 1.7);
    a.lean += (steer - a.lean) * dt * 8;
    a.skid = a.sport === "board" ? a.lean * 0.18 + a.brake * 0.74 : 0;
    a.brake += (Number(braking) - a.brake) * dt * 6;
    a.tuck += (Number(a.speed > 16 && !braking) - a.tuck) * dt * 4;
    a.speed = ease(a.speed, a.target, dt * (braking ? (slick ? 4 : 8) : 2.8));
    if (!a.target && a.speed < 0.25) {
      a.speed = 0;
      a.lean = 0;
      a.brake = 0;
      a.state = "rest";
      a.timer = 3 + rand() * 6;
      return;
    }
  }
  a.d += Math.cos(a.turn) * a.speed * dt;
  const path = corridor(a.lane, a.d);
  a.x = clamp(
    a.x + Math.sin(a.turn) * a.speed * dt,
    path.x - path.width,
    path.x + path.width,
  );
  if (!a.lane && a.d >= valley && !a.air) {
    Object.assign(a, {
      state: "walkIn",
      d: valley,
      travel: "boots",
      stance: 0,
      speed: 0,
      lean: 0,
      brake: 0,
      skid: 0,
    });
    return;
  }
  if (a.d >= finish) {
    Object.assign(a, {
      state: "lift",
      timer: 118,
      travel: "boots",
      speed: 0,
      stance: 0,
      air: null,
      jump: 0,
    });
    return;
  }
  if (!a.air && a.d > 80 && a.d < valley - 68) {
    const crest = cornices.some(
      (c) => oldD < c.d && a.d >= c.d && Math.abs(a.x - c.x) < 7,
    );
    if (
      (crest && a.speed > 7) ||
      (a.d > a.nextJump && a.level > 0 && a.speed > 8 && run.snow < 0.8)
    ) {
      a.air = { pitch: 0, yaw: 0, roll: 0 };
      a.flightTime = 0;
      a.duration = crest ? 1.26 : 0.62 + 0.18 * a.level;
      a.trick = a.level === 3 && rand() < 0.48 ? 2 : a.level >= 2 ? 1 : 0;
      a.nextJump = a.d + 160 + rand() * 340;
    }
  }
  if (a.air) {
    a.flightTime += dt;
    const t = clamp(a.flightTime / a.duration, 0, 1);
    a.jump = 4.905 * a.duration ** 2 * t * (1 - t);
    a.air[a.trick === 2 ? "pitch" : "yaw"] = a.trick
      ? Math.PI * 2 * t * t * (3 - 2 * t)
      : 0;
    if (t === 1) {
      a.air = null;
      if (distance(a, run) < 75 && rand() < 0.09 / Math.max(1, a.level)) {
        crash(a, "Missed landing", 10);
      }
    }
  } else if (
    (tick + a.id) % 90 === 0 &&
    a.level === 0 &&
    distance(a, run) < 60 &&
    rand() < 0.008
  ) {
    crash(a, "Lost balance", 6);
  }
}

// Closest point of the relative motion segment, including vertical
// clearance. Fast travel, lifts and replay never sweep across a trail.
export function riderImpact(r, before, a, oldX, oldD) {
  if (
    Math.abs(a.d - r.d) > 2 ||
    Math.abs(a.x - r.x) > 2 ||
    r.invincible ||
    r.sport === "wing" ||
    r.ride ||
    r.stun ||
    r.dropped ||
    r.resets !== before.resets ||
    a.fall ||
    a.state === "lift"
  )
    return false;
  const x = before.x - oldX,
    d = before.d - oldD;
  const dx = r.x - a.x - x,
    dd = r.d - a.d - d;
  const t = clamp(-(x * dx + d * dd) / (dx * dx + dd * dd || 1), 0, 1);
  if (
    (x + t * dx) ** 2 + (d + t * dd) ** 2 > 0.92 ** 2 ||
    Math.abs(r.jump - a.jump) > 1.45
  )
    return false;
  const speed = Math.max(5, Math.hypot(dx, dd) / dt);
  // A rider on foot releases carried equipment too. Do not create a
  // second set while the first is still waiting to be collected.
  r.travel = "ski";
  r.stance = 1;
  crash(
    r,
    (a.sport === "board" ? "Snowboarder" : "Skier") + " collision",
    speed,
  );
  r.fall.riderId = a.id;
  if (a.travel === "boots") {
    a.travel = "ski";
    a.stance = 1;
  }
  crash(a, "Rider collision", speed);
  // Exchange momentum along the impact normal. Give the shoulders a
  // small opposing deflection so both bodies do not slide through each other.
  const norm = Math.hypot(x, d) || 1;
  const impulse = clamp(-(dx * x + dd * d) / norm / dt, 0, 30) * 0.32;
  const lateral = Math.sign(x || 1) * Math.min(1.8, 0.12 * speed);
  for (const body of [a, r]) {
    const sign = body === r ? 1 : -1;
    for (const v of Object.values(body.fall.velocities)) {
      v.x += sign * ((impulse * x) / norm + lateral);
      v.z -= (sign * impulse * d) / norm;
    }
  }
  a.state = "crash";
  a.jump = 0;
  a.lead = 0;
  return true;
}

function record(a, time) {
  const {
    id,
    x,
    d,
    speed,
    turn,
    lean,
    tuck,
    skid,
    jump,
    brake,
    state,
    travel,
    stance,
    gait,
    stride,
    fall,
    lap,
  } = a;
  const phase = a.air ? a.flightTime / a.duration : 0;
  return {
    id,
    x,
    d,
    speed,
    turn,
    lean,
    tuck,
    skid,
    jump,
    brake,
    state,
    travel,
    stance,
    gait,
    stride,
    fall,
    lap,
    spin: a.air ? a.trick : 0,
    phase,
    time,
    trail: a.trail,
    seat: a.seat,
    stillTime: a.stillTime,
    warmPhase: a.warmPhase,
    warmBlend: a.warmBlend,
    pivotStep: a.pivotStep,
    walkSpeed: a.walkSpeed,
  };
}

export function traffic(count) {
  const rand = random(952);
  const others = Array.from({ length: count }, (_, id) =>
    createRider(id, count, rand),
  );
  let tick = 0,
    frame,
    reset;
  return function advance(run, before) {
    let changed = reset !== run.resets;
    reset = run.resets;
    if (before && run.time > before.time) {
      tick++;
      for (const a of others) {
        a.time = run.time;
        const x = a.x,
          d = a.d;
        const priorTurn = a.turn;
        ride(a, run, tick, others, rand);
        if (!changed && riderImpact(run, before, a, x, d)) changed = true;
        const turning = priorTurn !== a.turn;
        if (a.travel === "boots")
          pivotSteps(a, turning && a.walkSpeed < 0.12, dt);
        updateIdle(a, dt, x !== a.x || d !== a.d || a.speed > 0.01 || turning);
      }
    }
    if (changed || tick % 3 === 0 || !frame) {
      const riders = [];
      for (const a of others) {
        if (
          a.state === "lift" ||
          Math.abs(a.d - run.d) > 215 ||
          Math.abs(a.x - run.x) > 215
        ) {
          if (a.trail.length) a.trail = [];
          continue;
        }
        if (tick % 6 === 0 && distance(a, run) < 80) {
          const last = a.trail.at(-1);
          if (
            !last ||
            distance(last, a) > (a.travel === "boots" ? 0.55 : 0.22)
          ) {
            const mark = {
              x: a.x,
              d: a.d,
              turn: a.turn,
              boots: a.travel === "boots",
              time: run.time,
              deposited: sampleSnow(run.pack?.deposited, a.x, a.d),
              break: !!(a.air || a.fall || ice(a.x, a.d)),
            };
            a.trail = [...a.trail.slice(-89), mark];
          }
        }
        riders.push(record(a, run.time));
      }
      frame = { time: run.time, riders };
    }
    return frame;
  };
}
