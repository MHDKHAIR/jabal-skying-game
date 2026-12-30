import { interpolateFall } from "./fall.js";
import { Euler, Quaternion, Vector3 } from "three";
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
  "mist",
  "blizzard",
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
  if (t < 1) frame.pack = previous.pack;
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

// Running surfaces in model space [distance towards nose, half width, rise].
// The upturned tips can clear the snow without lifting the whole binding.
const skiBase = [
  [-0.78, 0.055, 0.025],
  [-0.65, 0.057, 0.004],
  [-0.3, 0.048, 0],
  [0, 0.043, 0],
  [0.3, 0.05, 0],
  [0.55, 0.054, 0],
  [0.795, 0.061, 0.009],
  [0.95, 0.063, 0.043],
  [1.05, 0.03, 0.11],
];
const boardBase = [
  [-0.77, 0.12, 0.054],
  [-0.69, 0.153, 0.013],
  [-0.59, 0.15, -0.002],
  [-0.3, 0.14, 0],
  [0, 0.127, 0],
  [0.3, 0.14, 0],
  [0.59, 0.15, -0.002],
  [0.69, 0.153, 0.013],
  [0.77, 0.12, 0.054],
];
const sole = [
  [-0.094, 0.05, 0.056],
  [0.04, 0.05, 0.056],
  [0.18, 0.05, 0.056],
  [0.207, 0.03, 0.078],
];

export function suspension() {
  const filter = bodyFilter();
  const point = new Vector3();
  return (r, dt, height, recorded) => {
    const {
      pitch: bodyPitch,
      bank: bodyBank,
      y,
      cameraY,
      back,
    } = recorded ?? filter(r, dt);
    const planted = r.sport !== "wing" && !r.air && !r.stun && !r.ride;
    const stance = r.sport === "wing" ? 1 : r.stance;
    const rotation = new Quaternion().setFromEuler(
      new Euler(stance * bodyPitch, -r.turn, stance * bodyBank, "YXZ"),
    );
    const facing = r.switchRide && !r.air ? Math.PI : 0;
    if (facing) rotation.multiply(new Quaternion(0, 1, 0, 0));
    const inverse = rotation.clone().invert();

    function plant(foot, orient, scale, edge, yawOffset, lift = 0, swing = 0) {
      if (!planted) return;
      // Transform each binding to world space. Read its own height, fore/aft
      // slope and camber from the same triangles that receive the tracks.
      const offset = foot
        .clone()
        .multiplyScalar(scale)
        .applyQuaternion(rotation);
      const x = r.x + offset.x,
        d = r.d - offset.z;
      const boots = r.travel === "boots";
      const base = boots ? sole : r.sport === "board" ? boardBase : skiBase;
      const yaw = r.turn - facing - yawOffset;
      const sx = Math.sin(yaw),
        sd = Math.cos(yaw);
      const sample = (f, b) => height(x + sx * f + sd * b, d + sd * f - sx * b);
      const span = (boots ? 0.14 : 0.67) * scale;
      const slope = Math.atan(
        (sample(span, 0) - sample(-span, 0)) / (2 * span),
      );
      const roll = Math.atan(
        ((sample(0, 0.17) - sample(0, -0.17)) * Math.cos(slope)) / 0.34,
      );
      // Rise onto the toe on steep climbs instead of forcing the ankle
      // through the shin. Touring skis keep their full running length.
      const pitch = (boots ? clamp(slope, -0.55, 0.35) : slope) + swing;
      orient.setFromEuler(new Euler(pitch, -yaw, roll - 0.46 * edge, "YXZ"));
      // Seat both edges against the rendered triangles. An edged deck,
      // even on level ground, needs more clearance than a flat one.
      let floor = -Infinity;
      for (const [forward, width, rise] of base) {
        for (let side = -1; side <= 1; side += 2) {
          point
            .set(side * width, rise, -forward)
            .multiplyScalar(scale)
            .applyQuaternion(orient);
          floor = Math.max(floor, height(x + point.x, d - point.z) - point.y);
        }
      }
      offset.y = floor - y + lift * scale;
      foot.copy(offset.applyQuaternion(inverse).divideScalar(scale));
      orient.premultiply(inverse);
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
      rotation,
      // Powder depth affects travel, but the opaque snow mesh stays put.
      rootY: y + 0.017 - Math.min(r.sink, 0.014),
      cameraY,
      back,
      plant,
      walkFloor,
    };
  };
}
