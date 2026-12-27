import { clamp } from "./mountain.js";

// Radians are local to the skier. A negative x rotation pitches the head forward.
const moves = {
  front: ["Frontflip", "pitch", -1, 0.88, 550],
  back: ["Backflip", "pitch", 1, 0.88, 500],
  leftRoll: ["Left flip", "roll", 1, 0.92, 600],
  rightRoll: ["Right flip", "roll", -1, 0.92, 600],
  leftSpin: ["Left 360", "yaw", 1, 0.78, 250],
  rightSpin: ["Right 360", "yaw", -1, 0.78, 250],
};
// Facing is independent of velocity. Keep the half turn separate so it
// can overlap a flip without replacing the trick or changing the camera.
export function rideYaw(r) {
  return r.air?.stanceYaw ?? (r.switchRide ? Math.PI : 0);
}

export function flight(switchRide = false) {
  return {
    stanceYaw: switchRide ? Math.PI : 0,
    switchFrom: switchRide ? Math.PI : 0,
    switchTime: null,
    pitch: 0,
    roll: 0,
    yaw: 0,
    active: null,
    queued: null,
    elapsed: 0,
    tricks: [],
    base: 0,
    grab: 0,
    held: 0,
    grabbed: 0,
    rotation: 0,
  };
}
export function rotate(air, key, tuck, grab, dt) {
  if (air.switchTime !== null) {
    air.switchTime += dt;
    const t = clamp(air.switchTime / 0.54, 0, 1);
    air.stanceYaw =
      air.switchFrom + (Math.PI - 2 * air.switchFrom) * t * t * (3 - 2 * t);
  }
  if (Object.hasOwn(moves, key)) air.queued = key;
  if (!air.active && air.queued) {
    air.active = air.queued;
    air.queued = null;
    air.elapsed = 0;
  }
  if (air.active) {
    const [label, axis, sign, duration, points] = moves[air.active];
    // A compact pose shortens the rotation. Ease into and out of each
    // revolution to model winding up and opening the body before landing.
    air.elapsed = clamp(
      air.elapsed + (dt * (1 + 0.34 * tuck)) / duration,
      0,
      1,
    );
    const t = air.elapsed;
    air[axis] = sign * 2 * Math.PI * (t * t * (3 - 2 * t));
    air.rotation = 360 * t * t * (3 - 2 * t);
    if (t === 1) {
      air.tricks.push(label);
      air.base += points;
      air[axis] = 0;
      air.active = null;
      air.rotation = 0;
    }
  }
  if (grab !== air.grab) air.held = 0;
  air.grab = grab;
  if (grab) {
    air.held += dt;
    const flag = grab < 0 ? 1 : 2;
    if (air.held >= 0.2 && !(air.grabbed & flag)) {
      air.grabbed |= flag;
      air.tricks.push(grab < 0 ? "Left grab" : "Right grab");
      air.base += 150;
    }
  }
}
export function displayTrick(air) {
  const parts = [...air.tricks];
  if (air.active) parts.push(moves[air.active][0]);
  if (air.switchTime !== null) parts.push("180°");
  if (air.grab && air.held < 0.2) parts.push("Grab");
  return parts.join(" + ");
}
export function grade(air, impact, slopeError) {
  const spin = air.active?.endsWith("Spin");
  const yaw = air.stanceYaw + air.yaw;
  // Both ends of the equipment can lead, but an inverted flip still fails.
  const yawError = Math.abs(Math.asin(Math.sin(yaw))) * (180 / Math.PI);
  const offset = Math.max(
    yawError,
    spin ? 0 : Math.min(air.rotation, 360 - air.rotation),
  );
  const error = offset + (Math.abs(slopeError) * 180) / Math.PI;
  // Yaw is more forgiving than contacting the ground on a tip or shoulder.
  const limit = !air.active || spin ? 49 : 37;
  if (error > limit || impact > 14.5)
    return {
      grade: "Crash",
      score: 0,
      reason: error > limit ? "Incomplete rotation" : "Hard impact",
    };
  const [grade, factor] =
    error > 25 || impact > 12
      ? ["Unstable", 0.5]
      : error > 15 || impact > 10
        ? ["Acceptable", 1]
        : error > 7 || impact > 7.5
          ? ["Clean", 1.5]
          : ["Perfect", 2];
  // A near-complete rotation can be spotted on landing. A newly started one
  // never earns points, even if the rider is still upright.
  const spotted = air.active && air.rotation > 310;
  const tricks = [...air.tricks];
  let base = air.base;
  if (spotted) {
    tricks.push(moves[air.active][0]);
    base += moves[air.active][4];
  }
  const switchRide = Math.cos(yaw) < 0;
  if (switchRide !== !!air.switchFrom && !air.pivotHop) {
    tricks.push("180°");
    base += 125;
  }
  return {
    switchRide,
    grade,
    score: Math.round(base * factor),
    name: tricks.join(" + "),
    tricks,
    factor,
  };
}
