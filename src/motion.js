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
    travel: pose === "boots" ? "boots" : "ski",
    carry: true,
    stride: t * 4,
    gait: 0.8,
    pitch: 0,
    bank: 0,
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

// Ground travel uses the direction of the slope under each boot. Keep
// the torso upright, plant the support foot and lift the opposite heel.
function walkingPose(style, r) {
  const boots = r.travel === "boots";
  const cycle = r.stride,
    gait = r.gait;
  const swing = Math.sin(cycle) * gait;
  const step = Math.cos(cycle) * gait;
  const slope = Math.tan(r.pitch),
    cross = Math.tan(r.bank);
  const low = boots ? 0.056 : 0;
  const stance = r.stance ?? 0;
  const twist = r.sport === "board" ? stance : 0;
  const hips = vec(
    0.032 * step,
    0.985 -
      low -
      0.08 * stance -
      0.03 * Math.abs(swing) -
      0.058 * Math.abs(slope) * gait,
    0.016,
  );
  const spine = q(
    -0.074 - 0.17 * stance - 0.098 * gait - 0.12 * Math.max(0, slope),
    0.135 * swing - 1.03 * twist,
    -0.045 * step,
  );
  const head = q(
    0.054 + 0.065 * gait,
    -0.13 * swing + 0.92 * twist,
    0.03 * step,
  );
  const sides = [-1, 1].map((s) => {
    const lift = unit(s * step);
    const z = -s * swing * (boots ? 0.245 : 0.34);
    const x = s * (boots ? 0.111 : 0.155);
    const foot = vec(
      x,
      x * cross - slope * z - low + lift * (boots ? 0.135 : 0.057),
      z,
    );
    const orient = q(r.pitch - (boots ? 0.36 : 0.045) * lift, 0, r.bank);
    const ankle = vec(0, 0.154, -0.02).applyQuaternion(orient).add(foot);
    const hip = vec(s * 0.102 * style.build, 0, 0).add(hips);
    const leg = bend(ankle, hip, vec(0.08 * s, 0, -1), 0.43, 0.452);
    const shoulder = vec(s * 0.196 * style.build, 0.472, 0)
      .applyQuaternion(spine)
      .add(hips);
    const hand = vec(
      s * 0.335,
      0.985 - low + 0.056 * lift,
      -0.21 + 0.215 * s * swing,
    );
    const arm = bend(shoulder, hand, vec(s * 0.32, -0.18, 1), 0.327, 0.326);
    const wrist = arm.end;
    const angle = 0.62 - 0.21 * s * swing - r.pitch * 0.73;
    const tip = wrist
      .clone()
      .add(vec(s * 0.19, -1.1616 * Math.cos(angle), 1.1616 * Math.sin(angle)));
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
    };
  });
  return { hips, spine, head, sides };
}

export function skeleton(style, r, m, support) {
  if (r.travel === "boots" || r.travel === "tour") return walkingPose(style, r);
  if (r.sport === "board") return snowboardPose(style, r, m, support);
  if (r.sport === "wing") return wingsuitPose(style, r);
  const { lean, tuck, time, speed, balance = 0 } = r;
  const { flight, brake, shock, compact, drive, stroke, grab, fall } = m;
  const edge = lean * (1 - flight) * unit(speed / 9);
  const carve = Math.abs(edge);
  const settling = 1 - (r.stance ?? 1);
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
    0.315 * edge + 0.082 * balance + 0.009 * idle,
    0.992 -
      0.064 * settling -
      0.333 * low -
      0.044 * flight +
      0.006 * idle -
      0.065 * shock,
    0.048 + 0.202 * low - 0.053 * drive,
  );
  const spine = q(
    -0.095 -
      0.12 * Math.sin(settling * Math.PI) -
      0.74 * low -
      0.15 * tuck +
      0.105 * flight +
      0.03 * pump,
    0.22 * edge + 0.33 * grab + 0.018 * idle,
    -0.245 * edge - 0.19 * balance - 0.16 * grab,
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
    support?.plant(foot, orient, style.scale, edge, 0.235 * s * brake);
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

// Bind both boots to one rigid deck. Twist the shoulders toward the nose
// while the hips remain across the board. The knees flex over the edge.
function snowboardPose(style, r, m, support) {
  const edge = r.lean * unit(r.speed / 8) * (1 - m.flight);
  const reach = Math.abs(m.grab);
  const crouch = unit(
    0.32 * unit(r.speed / 8) +
      0.52 * r.tuck +
      0.24 * Math.abs(edge) +
      0.45 * m.shock +
      0.53 * m.compact +
      0.22 * reach,
  );
  const board = vec(0, 0.01, 0),
    boardRotation = q(0, -r.skid, -edge * 0.47);
  support?.plant(board, boardRotation, style.scale, edge, -r.skid);
  board.y += 0.068 * Math.abs(edge) + 0.07 * m.compact;
  const stance = r.stance ?? 1;
  const hips = vec(
    edge * 0.31 + 0.082 * (r.balance ?? 0),
    0.918 - 0.313 * crouch,
    0.025 + 0.05 * m.brake,
  );
  const spine = q(
    -0.16 - 0.53 * crouch,
    -1.03 * stance - r.skid - 0.13 * edge,
    -edge * 0.26 - 0.19 * (r.balance ?? 0),
  );
  const head = q(
    0.15 + 0.44 * crouch,
    0.92 * stance + r.skid * 0.6,
    0.17 * edge,
  );
  const sides = [-1, 1].map((s) => {
    const foot = vec(0, 0.026, s * 0.273)
      .applyQuaternion(boardRotation)
      .add(board);
    const orient = boardRotation
      .clone()
      .multiply(q(0, -Math.PI / 2 - s * 0.22, 0));
    const ankle = vec(0, 0.154, -0.02).applyQuaternion(orient).add(foot);
    const hip = vec(s * 0.102 * style.build, 0, 0)
      .applyQuaternion(q(0, -1.43 - r.skid, 0))
      .add(hips);
    const leg = bend(
      ankle,
      hip,
      vec(1, 0, s * 0.29).applyQuaternion(boardRotation),
      0.43,
      0.452,
    );
    const shoulder = vec(0.196 * s * style.build, 0.472, 0)
      .applyQuaternion(spine)
      .add(hips);
    const wristTarget = vec(
      s * 0.55,
      0.31 - crouch * 0.27 + edge * s * 0.21,
      0.08,
    )
      .applyQuaternion(spine)
      .add(hips);
    const grip = vec(0.124, 0.032, s * 0.36)
      .applyQuaternion(boardRotation)
      .add(board);
    wristTarget.lerp(grip, unit(s * m.grab));
    const arm = bend(
      shoulder,
      wristTarget,
      vec(-0.25, -1, s * 0.8),
      0.327,
      0.326,
    );
    return {
      s,
      hip: leg.end,
      knee: leg.joint,
      foot,
      ankle,
      orient,
      shoulder,
      elbow: arm.joint,
      wrist: arm.end,
      grip,
      tip: arm.end.clone().add(vec(0, -1.177, 0)),
    };
  });
  return { board, boardRotation, hips, spine, head, sides };
}

function wingsuitPose(style, r) {
  // Fold into the glide gradually as the flyer leaves the ledge.
  const stand = r.cliff ? 1 - unit(r.time / 0.78) : 0;
  const open = Math.max(r.canopy, stand),
    flutter = 0.012 * Math.sin(7 * r.time);
  const hips = vec(0, 0.98, 0);
  const spine = q((-Math.PI / 2 + 0.06 + flutter) * (1 - open), 0, 0);
  const head = q((1.05 - 0.04 * r.lean) * (1 - open), -0.22 * r.lean, 0);
  const local = (x, y, z) => vec(x, y, z).applyQuaternion(spine).add(hips);
  const sides = [-1, 1].map((s) => {
    const hip = local(0.105 * s, 0, 0);
    const leg = bend(
      hip,
      local((0.334 - 0.18 * open) * s, -0.84, 0.116 * (1 - open)),
      local(0, -0.2, -1).sub(hips),
      0.452,
      0.43,
    );
    const orient = spine.clone().multiply(q(-1.21 * (1 - open), 0, 0));
    const ankle = leg.end,
      foot = ankle.clone().sub(vec(0, 0.154, -0.02).applyQuaternion(orient));
    const shoulder = local(s * 0.196 * style.build, 0.472, 0);
    const wrist = local(
      s * (0.806 - 0.47 * open),
      0.27 + 0.49 * r.canopy - 0.32 * stand,
      0.08 - 0.16 * open + 0.058 * s * r.lean + flutter,
    );
    const arm = bend(
      shoulder,
      wrist,
      local(s, -0.32, 0.07).sub(hips),
      0.327,
      0.326,
    );
    return {
      s,
      hip,
      knee: leg.joint,
      ankle,
      foot,
      orient,
      shoulder,
      elbow: arm.joint,
      wrist: arm.end,
    };
  });
  return { hips, spine, head, sides };
}
