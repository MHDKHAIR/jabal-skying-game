import {
  region,
  clamp,
  cliffs,
  finish,
  firstTree,
  gates,
  ledgeHeight,
  westLimit,
  eastLimit,
  lips,
  surface,
} from "./mountain.js";

const trim = -Math.atan(0.29);
export const rings = [
  cliffs[0].x,
  -20,
  -17,
  -33,
  -17,
  10,
  34,
  19,
  -12,
  -34,
  -12,
  0,
].map((x, i) => {
  const d = 150 + i * 400;
  return { x, d, y: ledgeHeight - 0.29 * d, radius: 9 };
});
export function atCliff(r) {
  return cliffs.some(
    (p) => Math.abs(p.x - r.x) <= 5 && r.d <= p.d && r.d >= p.d - 4,
  );
}
export function canLaunch(r) {
  if (
    !r.bags ||
    r.sport === "wing" ||
    r.dropped ||
    r.ride ||
    r.stun ||
    r.air ||
    r.d >= finish
  )
    return false;
  return (
    (atCliff(r) && r.speed < 0.2) || (r.travel === "ski" && r.speed * 3.6 > 80)
  );
}
export function launch(r) {
  if (!canLaunch(r)) return false;
  const cliff = atCliff(r) && r.speed < 0.2;
  Object.assign(r, {
    returnSport: r.travel === "boots" ? "ski" : r.sport,
    sport: "wing",
    switchRide: false,
    travel: "ski",
    stance: 1,
    cliff,
    downhillStart: null,
    elapsedFlight: 0,
    grace: cliff ? 0.75 : 2.5,
    manual: false,
    canopy: 0,
    rescued: false,
    speed: cliff ? 9 : r.speed,
    pitch: cliff ? 0 : trim,
    turn: cliff ? 0 : r.turn,
    bank: 0,
    jump: 0,
    depth: 0,
    sink: 0,
    skid: 0,
    gait: 0,
    walkSpeed: 0,
    tuck: 0,
    balance: 0,
    pending: null,
    landing: null,
    ringIndex: rings.filter((p) => p.d <= r.d).length,
    rings: 0,
    precision: 0,
    flightScore: 0,
    flightDistance: 0,
    flightTop: 0,
    resets: r.resets + 1,
  });
  return true;
}
function deploy(r, manual) {
  if (!r.bags || r.canopy) return;
  r.bags--;
  r.grace = 0;
  r.manual = manual;
  r.rescued = !manual && r.d < finish;
  r.canopy = 0.001;
}
function land(r) {
  const complete = r.d >= finish;
  r.flightResult = {
    time: r.time,
    score: r.flightScore,
    rings: r.rings,
    complete,
  };
  r.landing = {
    time: r.time,
    grade: "Touchdown",
    reason:
      (r.returnSport === "board" ? "Snowboard" : "Skis") +
      " · " +
      (r.bags ? "1 bag left" : "Lift to " + region.stations[0] + " for bags"),
  };
  Object.assign(r, {
    sport: r.returnSport,
    canopy: 0,
    manual: false,
    cliff: false,
    pitch: 0,
    bank: 0,
    lean: 0,
    speed: complete ? 0 : r.speed,
    jump: 0,
    impact: 0.3,
    invincible: 1.25,
    treeIndex: firstTree(r.d - 2),
    resets: r.resets + 1,
  });
  // Skip snow challenges crossed overhead, including during a canopy glide.
  while (gates[r.gateIndex]?.d <= r.d) r.gateIndex++;
  while (lips[r.lipIndex] <= r.d) r.lipIndex++;
}

export function fly(r, k, snow, dt) {
  const y = surface(r.x, r.d) + r.jump;
  const steer = k.steer ?? Number(!!k.right) - Number(!!k.left);
  r.elapsedFlight += dt;
  r.grace = Math.max(0, r.grace - dt);
  if (k.jump) {
    if (!r.canopy) deploy(r, true);
    else if (r.bags && r.d < finish) {
      r.manual = false;
      r.canopy = 0;
      r.rescued = false;
      r.grace = 0.5;
    }
  }
  if (r.canopy) {
    r.canopy = Math.min(1, r.canopy + dt * 1.8);
    r.turn += (steer * 1.1 - r.turn) * (1 - Math.exp(-dt * 3));
    r.lean += (steer - r.lean) * (1 - Math.exp(-dt * 4));
    r.bank *= Math.exp(-dt * 4);
    r.pitch *= Math.exp(-dt * 4);
    const glide = r.d < finish;
    const glideSpeed = k.brake ? 2 : k.push ? 10 : 7;
    r.speed += ((glide ? glideSpeed : 0) - r.speed) * (1 - Math.exp(-dt * 1.8));
    if (glide) {
      const travel = r.speed * dt;
      r.x = clamp(r.x + travel * Math.sin(r.turn), westLimit, eastLimit);
      r.d = Math.min(finish, r.d + travel * Math.cos(r.turn));
      r.flightDistance += travel;
      while (rings[r.ringIndex]?.d <= r.d) r.ringIndex++;
    }
    const descent = glide
      ? k.brake
        ? 4
        : k.push
          ? 9
          : 6
      : Math.min(13, 4 + r.jump * 0.5);
    r.jump = Math.max(0, y - surface(r.x, r.d) - dt * descent);
    if (!r.jump) land(r);
    return;
  }

  // A short climb on snow carries the rider above the auto-open threshold.
  // The impulse decays with flight time, independent of the session clock.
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
    r.cliff && r.elapsedFlight < 1.1 ? 9 + 23 * r.elapsedFlight : 20,
    50,
  );
  const advance = r.speed * Math.cos(r.pitch) * dt;
  const prevD = r.d,
    prevX = r.x;
  r.x = clamp(r.x + advance * Math.sin(r.turn), westLimit, eastLimit);
  r.d = Math.min(finish, r.d + advance * Math.cos(r.turn));
  const floor = surface(r.x, r.d);
  const boost = r.cliff
    ? 2 * Math.max(0, 1 - r.elapsedFlight / 0.5)
    : 18 * Math.max(0, 1 - r.elapsedFlight / 4);
  const nextY = clamp(
    y + (r.speed * Math.sin(r.pitch) + boost) * dt,
    floor,
    floor + 92,
  );
  r.jump = nextY - floor;
  r.flightTop = Math.max(r.flightTop, r.speed * 3.6);
  r.flightDistance += dt * r.speed;
  const ring = rings[r.ringIndex];
  if (ring && prevD < ring.d && r.d >= ring.d) {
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
    r.flightScore += score;
    r.landing = {
      time: r.time,
      grade: centre ? "Bullseye" : hit ? "Ring cleared" : "Missed ring",
      score,
    };
  }
  if ((!r.grace && r.jump <= 16) || r.d >= finish) deploy(r, false);
}
