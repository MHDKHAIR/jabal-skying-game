import { Vector3, Euler, Quaternion } from "three";
import { clamp } from "./mountain.js";

const vec = (...a) => new Vector3(...a);
const unit = (v) => clamp(v, 0, 1);
const mix = (from, to, t) => from + (to - from) * t;
const q = (...a) => new Quaternion().setFromEuler(new Euler(...a, "YXZ"));

// Solve two rigid segments in the plane defined by the joint and its bend guide.
// Limit the target instead of lengthening the arm to reach it.
export function bend(base, target, guide, upper, lower) {
  const axis = target.clone().sub(base);
  const length = clamp(
    axis.length(),
    Math.abs(upper - lower) + 0.005,
    upper + lower - 0.0001,
  );
  if (axis.lengthSq() < 1e-10) axis.set(0, -1, 0);
  axis.normalize();
  const across = guide.clone().addScaledVector(axis, -axis.dot(guide));
  if (across.lengthSq() < 1e-9)
    across.crossVectors(
      axis,
      Math.abs(axis.x) < 0.8 ? vec(1, 0, 0) : vec(0, 0, 1),
    );
  const along =
    (upper * upper - lower * lower + length * length) / (2 * length);
  const reach = Math.sqrt(Math.max(0, upper * upper - along * along));
  return {
    joint: base
      .clone()
      .addScaledVector(axis, along)
      .addScaledVector(across.normalize(), reach),
    end: base.clone().addScaledVector(axis, length),
  };
}

export function previewPose(pose, t) {
  const turn = pose === "carve" ? Math.sin(t * 1.72) * 0.87 : 0;
  return {
    time: t,
    lean: turn,
    turn,
    tuck: pose === "tuck" ? 1 : 0,
    speed: pose === "stand" ? 0 : 22,
    jump: 0,
    impact: 0,
    stun: 0,
    air: null,
    park: false,
    d: 0,
  };
}

// Filter input edges, including landing impulses and short pole pushes,
// independently of the browser frame rate.
export function makeMotion() {
  const state = {
    brake: 0,
    grab: 0,
    flight: 0,
    drive: 0,
    compact: 0,
    shock: 0,
    fall: 0,
    stroke: 0,
  };
  function update(run, controls, dt) {
    const airborne = unit(run.jump * 2.7);
    const smooth = (key, x, rate) =>
      (state[key] = mix(state[key], x, dt > 0 ? 1 - Math.exp(-dt * rate) : 1));
    smooth("brake", Number(!!controls.brake && !run.air), 9);
    smooth("grab", (run.air?.grab || 0) * airborne, 17);
    smooth("flight", airborne, 15);
    smooth(
      "drive",
      Number(!!controls.push && !run.air && !controls.brake && !run.stun),
      8,
    );
    smooth("compact", run.air?.active || run.air?.grab ? airborne : 0, 13);
    smooth("shock", run.impact, 20);
    smooth("fall", run.stun ? unit(run.stun * 3) : 0, 14);
    state.stroke =
      (state.stroke + dt * (6.6 + run.speed * 0.043)) % (2 * Math.PI);
    return state;
  }
  return update;
}

export function skeleton(style, r, m) {
  const { lean, tuck, time, speed } = r;
  const { flight, brake, shock, compact, drive, stroke, grab, fall } = m;
  const edge = lean * (1 - flight) * unit(speed / 9);
  const carve = Math.abs(edge);
  const reach = Math.cos(stroke) * drive;
  const glide = unit(speed / 14);
  const idle = Math.sin(time * 2.15 + style.phase);
  const pump = Math.sin(stroke) * drive;
  const low = unit(
    0.29 * glide +
      0.51 * tuck +
      0.26 * carve +
      0.13 * brake +
      0.61 * shock +
      0.4 * compact +
      0.39 * Math.abs(grab) +
      0.38 * fall -
      0.1 * pump +
      0.07 * drive,
  );
  const hips = vec(
    0.315 * edge + 0.009 * idle,
    0.992 - 0.333 * low - 0.044 * flight + 0.006 * idle,
    0.048 + 0.202 * low - 0.053 * drive,
  );
  const spine = q(
    -0.095 - 0.74 * low - 0.15 * tuck + 0.105 * flight + 0.03 * pump,
    0.22 * edge + 0.33 * grab + 0.018 * idle,
    -0.245 * edge - 0.16 * grab,
  );
  const head = q(
    0.04 + 0.62 * low + 0.13 * tuck - 0.07 * shock - 0.045 * pump,
    -0.45 * edge - 0.09 * Math.sin(time * 0.91) * (1 - glide),
    0.17 * edge,
  );
  const local = (x, y, z) => vec(x, y, z).applyQuaternion(spine).add(hips);
  const sides = [-1, 1].map((s) => {
    const inside = unit(edge * s);
    const hold = unit(s * grab);
    const foot = vec(
      s * (0.154 + 0.055 * carve + 0.112 * brake + 0.047 * flight + 0.1 * hold),
      0.014 * carve + 0.251 * hold + 0.081 * compact,
      -0.135 * inside + 0.06 * s * flight + 0.19 * hold,
    );
    const orient = q(
      0.27 * hold + 0.085 * s * flight,
      0.235 * s * brake + 0.055 * s * flight,
      -0.46 * edge + 0.21 * s * hold,
    );
    const ankle = vec(0, 0.154, -0.02).applyQuaternion(orient).add(foot);
    const hip = vec(s * 0.102 * style.build, 0, 0)
      .applyAxisAngle(vec(0, 1, 0), 0.24 * edge)
      .add(hips);
    // The leg is solved from the fixed binding to the moving pelvis.
    const leg = bend(
      ankle,
      hip,
      vec(0.29 * edge + s * (0.082 + 0.24 * hold), 0, -1),
      0.43,
      0.452,
    );
    const shoulder = local(s * 0.196 * style.build, 0.472, 0);
    const hand = vec(
      s *
        (0.318 +
          0.105 * carve +
          0.393 * flight -
          0.161 * tuck -
          0.103 * compact) +
        edge * 0.057,
      1.012 -
        0.15 * low +
        0.09 * tuck +
        0.18 * flight +
        0.125 * inside -
        0.074 * shock +
        0.111 * reach +
        0.013 * idle,
      -0.311 -
        0.15 * glide -
        0.245 * tuck -
        0.105 * inside +
        0.245 * flight -
        0.309 * reach,
    );
    // Reach to the inside edge ahead of the toepiece on the grabbed ski.
    const grip = vec(0, 0.046, -0.303).applyQuaternion(orient).add(foot);
    hand.lerp(grip, hold);
    const elbowGuide = vec(s * (0.6 + 0.5 * hold), -0.25 - 0.84 * tuck, 1);
    const arm = bend(shoulder, hand, elbowGuide, 0.327, 0.326);
    const wrist = arm.end;
    // Keep poles a fixed length. Lower the basket into the snow on a pole plant.
    const length = 1.177;
    const vertical = clamp(
      wrist.y -
        0.032 -
        0.12 * tuck -
        0.48 * flight -
        0.055 * glide +
        0.145 * drive -
        0.084 * inside,
      -0.6,
      Math.min(wrist.y, length - 0.026),
    );
    const span = Math.sqrt(length * length - vertical * vertical);
    const spread = 0.25 + 0.2 * carve + 0.19 * flight - 0.12 * tuck;
    const tip = wrist
      .clone()
      .add(
        vec(s * span * Math.sin(spread), -vertical, span * Math.cos(spread)),
      );
    return {
      s,
      foot,
      orient,
      ankle,
      knee: leg.joint,
      hip: leg.end,
      shoulder,
      elbow: arm.joint,
      wrist,
      tip,
      grip,
    };
  });
  return { hips, spine, head, sides };
}
