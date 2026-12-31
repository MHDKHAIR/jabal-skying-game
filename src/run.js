import { launch, fly } from "./flight.js";
import {
  ice,
  park,
  inPark,
  parkEnd,
  cornices,
  lanes,
  powderDepth,
  stormDepth,
  clamp,
  finish,
  westLimit,
  eastLimit,
  saddleX,
  eastPeak,
  gates,
  line,
  surface,
  lips,
} from "./mountain.js";
import { flight, rotate, grade } from "./freestyle.js";

import { beginFall, advanceFall } from "./fall.js";
import { obstacle, deflect } from "./collision.js";
import { advanceLift, walk, setTravel } from "./resort.js";
import { standUp } from "./recovery.js";
import { updateIdle } from "./idle.js";
import { rates, startMinute, dayMinutes } from "./daylight.js";
import { sampleSnow } from "./snowpack.js";
import {
  advanceSlide,
  bury,
  recoverBurial,
  advanceRescue,
} from "./avalanche.js";
const gravity = 9.81;
export function newRun(
  startAtPark = false,
  style = { scale: 1, build: 1, phase: 0 },
  sport = "ski",
) {
  const run = {
    sport: sport === "board" ? "board" : "ski",
    bags: 2,
    canopy: 0,
    rings: 0,
    precision: 0,
    flightScore: 0,
    downhillStart: null,
    parkScore: 0,
    parkJumps: 0,
    parkLandings: 0,
    parkSport: null,
    style,
    travel: "ski",
    switchRide: false,
    stance: 1,
    carry: true,
    walked: 0,
    walkSpeed: 0,
    skid: 0,
    gait: 0,
    stride: 0,
    ride: null,
    rides: 0,
    x: startAtPark ? park.x : 0,
    d: startAtPark ? park.d : 0,
    speed: 5,
    turn: 0,
    lean: 0,
    tuck: 0,
    jump: 0,
    vy: 0,
    airtime: 0,
    bestAir: 0,
    time: 0,
    weatherOffset: 0,
    minute: startMinute,
    timeMode: "auto",
    stillTime: 0,
    warmPhase: 0,
    warmBlend: 0,
    pivotStep: 0,
    snow: 0,
    pack: null,
    slides: {},
    slide: null,
    burial: null,
    mist: 0,
    blizzard: 0,
    clothingSnow: 0,
    wind: 0,
    windTravel: 0,
    powder: 0,
    depth: 0,
    sink: 0,
    offPiste: 0,
    resets: 0,
    distance: 0,
    boardDistance: 0,
    boardTricks: 0,
    balance: 0,
    top: 0,
    passed: 0,
    gateIndex: startAtPark ? gates.filter((g) => g.d <= park.d).length : 0,
    hits: 0,
    stun: 0,
    fall: null,
    graze: null,
    invincible: 0,
    score: 0,
    bestTrick: 0,
    landed: 0,
    flips: 0,
    spins: 0,
    combos: 0,
    air: null,
    landing: null,
    pending: null,
    impact: 0,
    bank: 0,
    pitch: 0,
    load: 0,
    lipIndex: 0,
    launches: 0,
    treeIndex: 0,
  };
  return run;
}
// Playable runs require a deliberate get-up. Unattended simulations and
// computer riders can still use the automatic recovery policy.
export function newPlayerRun(...args) {
  return { ...newRun(...args), manualRecovery: true };
}
export function recover(run) {
  if (run.burial) return recoverBurial(run);
  if (run.ride || run.sport === "wing" || run.dropped) return;
  if (run.manualRecovery && run.fall) {
    run.requested = true;
    return;
  }
  const centres = lanes.map((n) => line(run.d, n));
  centres.push(eastPeak.x);
  if (inPark(run.x, run.d, 20)) centres.push(park.x);
  run.downhillStart = null;
  run.x = centres.sort((a, b) => Math.abs(a - run.x) - Math.abs(b - run.x))[0];
  run.resets++;
  Object.assign(run, {
    stillTime: 0,
    warmPhase: 0,
    warmBlend: 0,
    pivotStep: 0,
    balance: 0,
    depth: 0,
    sink: 0,
    speed: run.travel === "ski" ? 4 : 0,
    switchRide: false,
    walkSpeed: 0,
    skid: 0,
    gait: 0,
    turn: 0,
    lean: 0,
    jump: 0,
    vy: 0,
    stun: 0,
    fall: null,
    graze: null,
    invincible: 1,
    air: null,
    pending: null,
    impact: 0,
    load: 0,
    bank: 0,
    pitch: 0,
    airtime: 0,
  });
}

// Sample the tip and tail along each ski. Pressure shifts to the outside ski
// during a carve. Positive heading points right, d is horizontal distance downhill.
export function contact(r) {
  const dx = Math.sin(r.turn),
    dd = Math.cos(r.turn);
  const sample = (side, ahead) =>
    surface(r.x + dx * ahead + side * dd, r.d + dd * ahead - side * dx);
  const left = sample(-0.18, 0),
    right = sample(0.18, 0);
  const leftSlope = (sample(-0.18, 0.7) - sample(-0.18, -0.7)) / 1.4;
  const rightSlope = (sample(0.18, 0.7) - sample(0.18, -0.7)) / 1.4;
  const weight = 0.5 + 0.4 * r.lean;
  const slope = weight * leftSlope + (1 - weight) * rightSlope;
  return {
    slope,
    bank: Math.atan((right - left) / 0.36),
    pitch: Math.atan(slope),
  };
}
export function crash(r, reason, hit, obstacle) {
  r.fall = beginFall(r, hit, obstacle);
  r.impact = r.fall.intensity;
  r.pending = null;
  r.stun = 1.18 + clamp((hit - 7) * 0.085, 0, 1.1);
  r.hits++;
  r.speed = 0;
  r.landing = {
    grade: "Crash",
    reason,
    score: 0,
    time: r.time,
    duration: r.stun,
  };
  r.air = null;
  r.jump = r.vy = 0;
}
function takeoff(r, ground, slope, boost, pivotHop = false) {
  r.air = flight(r.switchRide);
  r.depth = r.sink = 0;
  r.air.pivotHop = pivotHop;
  if (!pivotHop) {
    r.air.queued = r.pending;
    r.pending = null;
  }
  r.airtime = 0;
  r.air.y = ground;
  r.pitch = Math.atan(slope);
  r.vy = r.speed * slope + boost;
}
// Standalone fixed-condition simulations pass the reference cover directly.
// In a live session falling snow only affects the ground via accumulated depth.
function coverAt(r, snow) {
  return r.pack ? sampleSnow(r.pack.depth, r.x, r.d) / stormDepth : snow;
}
function touchDown(r, snow) {
  r.depth = powderDepth(r.x, r.d, coverAt(r, snow));
  const ski = contact(r);
  const hit = Math.max(0, (r.speed * ski.slope - r.vy) * Math.cos(ski.pitch));
  const result = grade(
    r.air,
    hit * (1 - 0.38 * r.depth),
    Math.hypot(r.pitch - ski.pitch, r.bank - ski.bank),
  );
  if (result.grade === "Crash") {
    crash(r, result.reason, hit);
    return;
  }
  r.impact = Math.min(1, hit / 9);
  r.switchRide = result.switchRide;
  r.sink = Math.min(0.16, r.depth * 0.43 * r.impact);
  r.landing = { ...result, time: r.time };
  r.bestAir = Math.max(r.bestAir, r.airtime);
  r.speed *=
    result.grade === "Unstable" ? 0.63 : clamp(1 - hit * 0.009, 0.8, 1);
  r.score += result.score;
  if (r.air.parkJump) {
    r.parkScore += result.score;
    if (result.score) r.parkLandings++;
  }
  r.bestTrick = Math.max(r.bestTrick, result.score);
  if (result.score) {
    r.landed++;
    if (r.sport === "board") r.boardTricks++;
  }
  r.flips += result.tricks.filter((t) => t.includes("flip")).length;
  r.spins += result.tricks.filter((t) => t.includes("360")).length;
  if (result.tricks.length >= 2) r.combos++;
  r.air = null;
  r.jump = r.vy = 0;
  r.pitch = ski.pitch;
  r.bank = ski.bank;
}

function glide(r, k, cover, dt) {
  const steer = k.steer ?? Number(!!k.right) - Number(!!k.left);
  r.lean += (steer - r.lean) * dt * 7;

  r.depth = powderDepth(r.x, r.d, cover);
  // Skis plane higher at speed. Loading the edges cuts further into the snow.
  const slick = ice(r.x, r.d);
  const loose = Math.min(1.28, r.depth / 0.58);
  const penetration = Math.min(
    0.16,
    (r.depth * ((r.sport === "board" ? 0.28 : 0.4) + 0.12 * Math.abs(r.lean))) /
      (1 + 0.005 * r.speed ** 2),
  );
  r.sink += (penetration - r.sink) * (1 - Math.exp(-dt * 13));
  const board = r.sport === "board";
  if (board) {
    const edge = k.brake
      ? (r.lean < 0 ? -1 : 1) * 0.98
      : (steer - r.turn) * 0.32;
    r.skid += (edge - r.skid) * (1 - Math.exp(-dt * 7));
  }
  const grip =
    (slick ? 0.56 : 1) *
    (board ? 0.84 : 1) *
    (1 - 0.19 * cover) *
    (1 - 0.32 * loose);
  // Quick steering taps keep the slalom response. Stay on the same edge
  // through a carve to point across the fall line, up to a full traverse.
  const traverse = clamp((steer * r.turn - 0.8) / 0.45, 0, 1);
  const heading = steer * (1.08 + (Math.PI / 2 - 1.08) * traverse);
  const rate = clamp((heading - r.turn) * 3.1, -2.45, 2.45);
  r.turn += rate * dt * grip * Math.min(1, 19 / Math.max(1, r.speed));
  const ski = contact(r);
  r.pitch = ski.pitch;
  r.bank = ski.bank;
  r.load = (r.lean * r.speed) / 28;
  // Counter the cross-slope and shift weight as the edges change direction.
  const target = clamp(
    ski.bank * 1.6 + ((steer - r.lean) * r.speed) / 42,
    -1,
    1,
  );
  r.balance += (target - r.balance) * (1 - Math.exp(-9 * dt));
  const normal = gravity * Math.cos(ski.pitch);
  const friction =
    normal *
    (slick
      ? 0.004
      : 0.018 + 0.016 * cover + 0.055 * Math.abs(r.load) + 0.055 * loose);
  const drag =
    (0.0041 + cover * 0.0013 - 0.00135 * r.tuck + 0.0048 * loose) *
    r.speed ** 2;
  const thrust = k.brake
    ? slick
      ? -5.4
      : board
        ? -11.5
        : -13
    : -gravity * Math.sin(ski.pitch) +
      (k.push ? (board ? 0.92 : 1.55) : 0) -
      Math.abs(r.skid) * 1.6;
  r.speed = clamp(r.speed + dt * (thrust - drag - friction), 0, 36);
  if (k.jump) {
    const pop = (5.8 + 0.027 * r.speed) * (1 - 0.14 * loose);
    takeoff(r, surface(r.x, r.d), ski.slope, pop);
  } else if (k.switchStance) {
    // Unweight both edges for a short hop. Save any queued ramp trick.
    takeoff(r, surface(r.x, r.d), ski.slope, 3.45, true);
  }
}

// Integrate at a fixed timestep. In flight gravity acts in world space,
// independent of what the mountain is doing underneath the skier.
export function step(r, k, snow, dt) {
  const turn = r.turn,
    busy = r.stun || r.ride || r.air,
    resets = r.resets;
  advanceRun(r, k, snow, dt);
  const hit = advanceSlide(r);
  if (hit) {
    crash(r, "Avalanche", 10 + hit.front.speed * 0.45);
    bury(r, hit);
  }
  if (
    r.parkSport &&
    !r.air &&
    (r.d >= parkEnd || r.lipIndex === lips.length || r.sport === "wing")
  ) {
    r.parkResult = {
      sport: r.parkSport,
      score: r.parkScore,
      jumps: r.parkJumps,
    };
    r.parkSport = null;
  }
  const turning = Math.abs(r.turn - turn) > 1e-5;
  updateIdle(r, dt, busy || r.speed > 0.01 || turning || resets !== r.resets);
}

function advanceRun(r, k, snow, dt) {
  r.time += dt;
  r.minute = (r.minute + rates[r.timeMode] * dt) % dayMinutes;
  if (r.sport === "wing") return fly(r, k, snow, dt);
  if (r.ride) return advanceLift(r, dt);
  if (r.stun > 0) {
    if (r.burial) {
      if (r.time < r.burial.settled) {
        r.fall = advanceFall(r, dt);
        r.stun = r.burial.settled - r.time;
      } else {
        r.stun = Number.EPSILON;
        advanceRescue(r);
      }
      return;
    }
    if (r.rising) {
      r.stun = Math.max(0, r.stun - dt);
      if (!r.stun) {
        r.rising = null;
        r.landing = null;
        r.invincible = 1.5;
      }
      return;
    }
    if (r.manualRecovery && r.fall && r.stun <= dt) {
      r.stun = Number.EPSILON;
      if (r.requested) standUp(r);
      return;
    }
    r.stun -= dt;
    if (r.stun <= 0) recover(r);
    else if (r.fall) r.fall = advanceFall(r, dt);
    return;
  }
  if (k.launch && !k.jump && launch(r)) return;
  r.invincible = Math.max(0, r.invincible - dt);
  // Ease from the upright walking stance to the downhill tuck over a few beats.
  r.stance += (Number(r.travel === "ski") - r.stance) * (1 - Math.exp(-dt * 8));
  if (r.travel !== "ski") return walk(r, k, coverAt(r, snow), dt);
  if (r.downhillStart === null && r.d >= 0 && r.d <= 18 && r.x < saddleX) {
    r.downhillStart = r.time - dt;
    r.startHits = r.hits;
    r.passed = r.gateIndex = 0;
  }
  r.impact *= Math.exp(-dt * 7);
  r.tuck += (Number(!!k.tuck) - r.tuck) * dt * 7;
  const ground = surface(r.x, r.d);
  if (!r.air) glide(r, k, coverAt(r, snow), dt);
  if (r.air) {
    if (k.switchStance && r.air.switchTime === null) r.air.switchTime = 0;
    r.speed *= Math.exp(-0.0012 * r.speed * dt);
    r.lean *= Math.exp(-6 * dt);
    r.balance *= Math.exp(-6 * dt);
    if (r.vy >= 0) r.bank *= Math.exp(-6 * dt);
    rotate(
      r.air,
      k.trick,
      r.tuck,
      Number(!!k.grabRight) - Number(!!k.grabLeft),
      dt,
    );
  }
  const oldD = r.d,
    oldX = r.x;
  r.x += Math.sin(r.turn) * r.speed * dt;
  r.d = Math.min(finish, r.d + Math.cos(r.turn) * r.speed * dt);
  if (r.x < westLimit || r.x > eastLimit) {
    r.x = clamp(r.x, westLimit, eastLimit);
    r.turn = 0;
    r.speed *= 0.97;
  }
  const y = surface(r.x, r.d);
  if (!r.air && r.speed > 7) {
    for (const lip of cornices) {
      if (oldD < lip.d && r.d >= lip.d && Math.abs(r.x - lip.x) < 7) {
        // Use the approach along the actual line, including cross-slope
        // velocity when cutting diagonally across a lip.
        const dx = 0.5 * Math.sin(r.turn),
          dd = 0.5 * Math.cos(r.turn);
        const rim = surface(r.x, lip.d);
        const slope = (rim - surface(r.x - dx, lip.d - dd)) * 2;
        takeoff(r, rim, slope, 1.35);
        r.launches++;
      }
    }
  }
  // A tumble can carry the body past an unscored gate or ramp.
  while (gates[r.gateIndex]?.d <= oldD) r.gateIndex++;
  while (lips[r.lipIndex] <= oldD) r.lipIndex++;
  const lip = lips[r.lipIndex];
  if (oldD < lip && r.d >= lip) {
    r.lipIndex++;
    if (!r.air && r.speed > 6 && Math.abs(r.x - park.x) < 5.5) {
      const slope = (surface(r.x, lip) - surface(r.x, lip - 0.25)) / 0.25;
      takeoff(r, surface(r.x, lip), slope * Math.cos(r.turn), 1.2);
      r.launches++;
      r.air.parkJump = true;
      if (!r.parkSport) {
        r.parkJumps = r.parkScore = r.parkLandings = 0;
        r.parkSport = r.sport;
      } else if (r.parkSport !== r.sport) r.parkSport = "mixed";
      r.parkJumps++;
    }
    r.pending = null;
  }
  if (r.air) {
    r.airtime += dt;
    r.air.y += r.vy * dt - (gravity * dt * dt) / 2;
    r.vy -= gravity * dt;
    r.jump = Math.max(0, r.air.y - y);
    // Let the rider spot the slope progressively as the skis descend.
    const landingSurface = contact(r);
    const target = landingSurface.pitch;
    if (r.vy < 0)
      r.bank += (landingSurface.bank - r.bank) * (1 - Math.exp(-7 * dt));
    const response = r.vy < 0 ? 6 : 1.6;
    r.pitch += (target - r.pitch) * (1 - Math.exp(-response * dt));
    if (!r.jump) touchDown(r, snow);
  }
  const travelled = Math.hypot(r.speed * dt, ground - y);
  r.distance += travelled;
  if (r.sport === "board") r.boardDistance += travelled;
  if (!r.air) {
    if (snow > 0.5) r.powder += r.speed * dt;
    if (r.depth >= 0.1) r.offPiste += r.speed * dt;
  }
  r.top = Math.max(r.top, r.speed * 3.6);
  const g = gates[r.gateIndex];
  if (g && oldD < g.d && r.d >= g.d) {
    r.gateIndex++;
    if (Math.abs(r.x - g.x) < 6) r.passed++;
  }
  if (!r.invincible && !r.stun) {
    const hit = obstacle(r, oldX, oldD);
    if (hit && !deflect(r, hit)) {
      const closing =
        r.speed *
        Math.max(0, -Math.sin(r.turn) * hit.nx - Math.cos(r.turn) * hit.nd);
      crash(r, hit.name + " collision", closing, hit);
    }
  }
  if (r.d >= finish && !r.air && !r.stun) {
    if (r.downhillStart !== null) {
      r.downhillResult = {
        sport: r.sport,
        elapsed: r.time - r.downhillStart,
        passed: r.passed,
        clean: r.hits === r.startHits,
      };
    } else if (oldD < finish && r.passed) {
      r.gateResult = { passed: r.passed };
    }
    setTravel(r, "boots");
    r.turn = Math.PI;
  }
}
