import { interpolateFall } from "./fall.js";
import { Euler, Quaternion } from "three";
import { clamp, surface } from "./mountain.js";

// The display can receive zero, one or several simulation ticks per frame.
// Keep the previous tick separate from the mutable aerial trick state.
export function snapshot(r) {
  return { ...r, air: r.air ? { ...r.air } : null };
}

const lerp = (a, b, t) => a + (b - a) * t;
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const continuous = [
  "time",
  "warmPhase",
  "warmBlend",
  "pivotStep",
  "snow",
  "clothingSnow",
  "wind",
  "windTravel",
  "x",
  "d",
  "lean",
  "balance",
  "stance",
  "speed",
  "skid",
  "tuck",
  "sink",
  "depth",
  "stride",
  "gait",
  "jump",
  "impact",
  "pitch",
  "bank",
];
export function interpolate(previous, r, t) {
  if (
    !previous ||
    previous.resets !== r.resets ||
    previous.travel !== r.travel ||
    previous.ride !== r.ride ||
    previous.sport !== r.sport ||
    !!previous.canopy !== !!r.canopy
  )
    return r;
  const frame = { ...r };
  for (const key of continuous) frame[key] = lerp(previous[key], r[key], t);
  if (r.sport === "wing") frame.canopy = lerp(previous.canopy, r.canopy, t);
  frame.turn = angle(previous.turn, r.turn, t);
  if (previous.fall && r.fall)
    frame.fall = interpolateFall(previous.fall, r.fall, t);
  if (previous.air && r.air) {
    frame.air = { ...r.air };
    for (const key of ["roll", "yaw", "pitch", "stanceYaw"])
      frame.air[key] = angle(previous.air[key], r.air[key], t);
  }
  return frame;
}

// Exact critically damped response to a target held over this display frame.
// Unlike smoothing a world height, smoothing the offset cannot lag downhill.
function spring(rate) {
  let value = 0,
    velocity = 0;
  return (target, dt, reset) => {
    if (reset) {
      value = target;
      velocity = 0;
      return value;
    }
    const delta = value - target,
      c = velocity + rate * delta,
      decay = Math.exp(-rate * dt);
    value = target + (delta + c * dt) * decay;
    velocity = (velocity - rate * c * dt) * decay;
    return value;
  };
}

export function bodyFilter() {
  const pitch = spring(20),
    bank = spring(17),
    extension = spring(29),
    distance = spring(16);
  let resets;
  return (r, dt) => {
    const reset = resets !== r.resets || dt === 0 || r.travel !== "ski";
    resets = r.resets;
    const ground = surface(r.x, r.d);
    const dx = Math.sin(r.turn),
      dd = Math.cos(r.turn);
    // Look both ways along the skis to isolate short bumps from a
    // sustained gradient. The legs absorb a crest and extend into a dip.
    const span = clamp(r.speed * 0.12, 0.85, 3.5);
    const ahead = surface(r.x + dx * span, r.d + dd * span);
    const behind = surface(r.x - dx * span, r.d - dd * span);
    const planted =
      r.sport !== "wing" && !r.air && !r.stun && r.travel === "ski";
    const bend = planted
      ? clamp(((ahead + behind) * 0.5 - ground) * 0.84, -0.115, 0.052)
      : 0;
    const lift = extension(bend, dt, reset);
    const y = ground + r.jump + lift;
    const bodyPitch = pitch(r.pitch, dt, reset);
    const bodyBank = bank(r.bank, dt, reset);
    const back = distance(
      4.32 + 0.035 * r.speed + Math.min(1.9, r.jump * 0.29),
      dt,
      reset,
    );
    const cameraY = y + back * 0.29 + 1.69 - r.jump * 0.025;
    return { pitch: bodyPitch, bank: bodyBank, y, cameraY, back };
  };
}

export function suspension() {
  const filter = bodyFilter();
  return (r, dt, height, recorded) => {
    const {
      pitch: bodyPitch,
      bank: bodyBank,
      y,
      cameraY,
      back,
    } = recorded ?? filter(r, dt);
    const planted =
      r.sport !== "wing" && !r.air && !r.stun && r.travel === "ski";
    const rotation = new Quaternion().setFromEuler(
      new Euler(bodyPitch, -r.turn, bodyBank, "YXZ"),
    );
    const facing = r.switchRide ? Math.PI : 0;
    if (facing) rotation.multiply(new Quaternion(0, 1, 0, 0));
    const inverse = rotation.clone().invert();

    function plant(foot, orient, scale, edge, brakeYaw) {
      if (!planted) return;
      // Transform each binding to world space. Read its own height, fore/aft
      // slope and camber from the same triangles that receive the tracks.
      const offset = foot
        .clone()
        .multiplyScalar(scale)
        .applyQuaternion(rotation);
      const x = r.x + offset.x,
        d = r.d - offset.z;
      const yaw = r.turn - facing - brakeYaw;
      const sx = Math.sin(yaw),
        sd = Math.cos(yaw);
      const sample = (f, b) => height(x + sx * f + sd * b, d + sd * f - sx * b);
      const slope = Math.atan((sample(0.67, 0) - sample(-0.67, 0)) / 1.34);
      const roll = Math.atan(
        ((sample(0, 0.17) - sample(0, -0.17)) * Math.cos(slope)) / 0.34,
      );
      // Project along world up, leaving horizontal stance and edge lift intact.
      offset.y = sample(0, 0) - y + 0.019 * Math.abs(edge);
      foot.copy(offset.applyQuaternion(inverse).divideScalar(scale));
      orient
        .setFromEuler(new Euler(slope, -yaw, roll - 0.46 * edge, "YXZ"))
        .premultiply(inverse);
    }
    function walkFloor(x, z, scale) {
      const sn = Math.sin(r.turn),
        cs = Math.cos(r.turn);
      return (
        (height(
          r.x + (x * cs - z * sn) * scale,
          r.d - (z * cs + x * sn) * scale,
        ) -
          y) /
        scale
      );
    }
    return {
      pitch: bodyPitch,
      bank: bodyBank,
      y,
      cameraY,
      back,
      plant,
      walkFloor,
    };
  };
}
