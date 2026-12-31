import { Vector3, Euler, Quaternion } from "three";
import { clamp } from "./mountain.js";
import { idleMotion, warmAfter } from "./idle.js";
import { rideYaw } from "./freestyle.js";
import { strideLength } from "./resort.js";

const vec = (...a) => new Vector3(...a);
const unit = (v) => clamp(v, 0, 1);
const mix = (from, to, t) => from + (to - from) * t;
const q = (...a) => new Quaternion().setFromEuler(new Euler(...a, "YXZ"));

// Counter the jacket's tilt so the rider can look down the trail over
// one shoulder without tipping the helmet sideways in a crouch.
function lookDownhill(head, spine, reverse, yaw) {
  if (!reverse) return;
  const gaze = spine
    .clone()
    .invert()
    .multiply(q(-0.05, yaw, 0));
  head.slerp(gaze, reverse);
}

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
    warmPhase: pose === "stand" ? Math.max(0, t - warmAfter) : 0,
    warmBlend: Number(pose === "stand" && t > warmAfter),
    skid: 0,
    travel: pose === "boots" ? "boots" : "ski",
    carry: true,
    stride: t * 7.15,
    gait: pose === "boots" ? 1 : 0,
    pitch: 0,
    bank: 0,
    lean: turn,
    turn,
    tuck: pose === "tuck" ? 1 : 0,
    speed: pose === "stand" ? 0 : pose === "boots" ? 1.48 : 22,
    jump: 0,
    impact: 0,
    stun: 0,
    air: null,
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

// Bring the gloves together in front of the jacket, then raise them
// toward the face. With poles, leave room between the two handles.
function warmHands(hand, hips, spine, s, idle, poles) {
  if (!idle.rub && !idle.shrug) return;
  const { rub, lift, friction, shrug, squeeze } = idle;
  const target = (x, y, z) => vec(x, y, z).applyQuaternion(spine).add(hips);
  hand.lerp(
    target(
      s * (poles ? 0.156 : 0.064),
      0.33 + (poles ? 0.135 : 0.205) * lift + s * friction * 0.034,
      -0.385 + 0.036 * lift + s * 0.016 * friction,
    ),
    rub,
  );
  hand.lerp(
    target(
      s * (0.244 - 0.038 * squeeze),
      0.14 + 0.16 * squeeze + idle.shiver * 0.013,
      -0.29,
    ),
    shrug,
  );
}

function poleTip(wrist, s, spread, height) {
  const length = 1.177;
  const down = clamp(height, -0.6, length - 0.026);
  const span = Math.sqrt(length ** 2 - down ** 2);
  return wrist
    .clone()
    .add(vec(s * span * Math.sin(spread), -down, span * Math.cos(spread)));
}

// The middle of each support phase coincides with the bootprint beat.
// During support the boot moves back by exactly the distance travelled.
// A smooth return arc clears the snow and rolls from heel to toe.
function footCycle(stride, s) {
  const cycles = stride / (2 * Math.PI) + (s < 0 ? 0.5 : 0);
  const t = cycles - Math.floor(cycles);
  const u = unit((t - 0.52) / 0.48);
  const returning = u * u * (3 - 2 * u);
  const lift = Math.sin(Math.PI * u) ** 2;
  return {
    travel: t - 0.25 - returning,
    lift,
    roll: -Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u),
  };
}

function walkingPose(style, r, support) {
  const boots = r.travel === "boots",
    poles = r.sport !== "board" && !r.dropped && !r.shovel;
  const stride = r.stride,
    gait = r.gait,
    pivot = r.pivotStep ?? 0;
  const weight = unit(gait + pivot);
  const swing = Math.cos(stride) * gait;
  const transfer = Math.sin(stride) * weight;
  const slope = Math.tan(r.pitch),
    cross = Math.tan(r.bank);
  const climb = unit((r.pitch - 0.18) / 0.7);
  const strideSpan = strideLength(r);
  const low = boots ? 0.056 : 0;
  const stance = r.stance ?? 0;
  const twist = r.sport === "board" ? stance : 0;
  const idle = idleMotion(r, style, (1 - weight) * (1 - stance));
  const rush = unit((Math.abs(r.walkSpeed ?? r.speed) - 1.6) / 1.1);
  const yaw = swing * 0.095 + idle.shift * 0.04;
  const hips = vec(
    0.046 * transfer + idle.shift * 0.039,
    0.977 -
      low -
      0.08 * stance -
      gait *
        (0.036 +
          0.039 * Math.cos(2 * stride) +
          0.065 * Math.abs(slope) +
          rush * 0.028) +
      0.006 * idle.breath -
      idle.flex +
      0.18 * climb,
    0.02 + 0.012 * idle.shift + climb * (boots ? 0.06 : 0.13),
  );
  const feet = [-1, 1].map((s) => {
    const phase = footCycle(stride, s);
    const lift = phase.lift * weight;
    const z = (phase.travel * strideSpan * gait) / style.scale;
    const x = s * ((boots ? 0.113 : 0.155) + 0.024 * lift + 0.02 * pivot);
    const roll =
      phase.roll * weight * (boots ? 0.36 : 0.055) * (1 - 0.7 * climb);
    const rise = lift * (boots ? 0.135 + 0.035 * rush : 0.05);
    const toeOut = -s * (boots ? 0.072 : 0.009);
    const foot = vec(x, 0, z);
    const orient = q(r.pitch + roll, toeOut, r.bank);
    if (support?.plant && !r.stun)
      support.plant(foot, orient, style.scale, 0, toeOut, rise, roll);
    else foot.y = x * cross - slope * z - low + rise + Math.abs(roll) * 0.11;
    // A touring binding holds the toe and lets the heel lift independently.
    let board, boardRotation;
    if (!boots && climb) {
      board = foot.clone();
      boardRotation = orient.clone();
      const toe = vec(0, 0.056, -0.18);
      foot.add(toe.clone().applyQuaternion(orient));
      orient.multiply(q(-0.72 * climb, 0, 0));
      foot.sub(toe.applyQuaternion(orient));
    }
    const ankle = vec(0, 0.154, -0.02).applyQuaternion(orient).add(foot);
    const socket = vec(
      s * 0.102 * style.build,
      s * transfer * 0.01,
      0,
    ).applyAxisAngle(vec(0, 1, 0), yaw);
    // Let the pelvis follow the lower foot on steep traverses.
    const reach2 =
      0.868 ** 2 -
      (ankle.x - hips.x - socket.x) ** 2 -
      (ankle.z - hips.z - socket.z) ** 2;
    hips.y = Math.min(
      hips.y,
      ankle.y - socket.y + Math.sqrt(Math.max(0.1, reach2)),
    );
    return { s, foot, orient, ankle, socket, board, boardRotation };
  });
  const dig = r.shovel?.blend ?? 0;
  const scoop = dig ? (dig * (1 - Math.cos(r.shovel.phase))) / 2 : 0;
  const toss = dig ? dig * Math.sin(r.shovel.phase) : 0;
  hips.y -= 0.15 * dig + 0.14 * scoop;
  const spine = q(
    -0.07 -
      0.32 * dig -
      0.35 * scoop -
      0.17 * stance -
      0.105 * gait -
      0.085 * rush -
      0.14 * Math.max(0, slope) -
      0.014 * idle.breath -
      0.105 * idle.shrug,
    -0.12 * swing -
      1.03 * twist +
      0.065 * idle.shift +
      0.036 * idle.shiver +
      0.32 * toss,
    -0.052 * transfer - 0.043 * idle.shift,
  );
  const head = q(
    0.057 + 0.072 * gait - idle.chin,
    0.1 * swing + 0.92 * twist + idle.glance,
    0.03 * transfer,
  );
  const sides = feet.map((side) => {
    const { s, ankle, socket } = side;
    const guide = vec((0.1 + 0.32 * climb) * s, 0, -1);
    const leg = bend(ankle, socket.add(hips), guide, 0.43, 0.452);
    const shoulder = vec(
      s * 0.196 * style.build,
      0.472 + 0.045 * idle.squeeze + 0.009 * idle.breath,
      0,
    )
      .applyQuaternion(spine)
      .add(hips);
    const arc = s * Math.cos(stride - 0.22) * gait;
    const hand = vec(
      s * (0.29 + 0.033 * gait) + idle.shift * 0.03,
      hips.y +
        (poles ? 0.061 : -0.074) +
        0.088 * arc ** 2 -
        0.071 * arc +
        0.016 * idle.breath,
      (poles ? -0.19 : -0.113) + (0.25 + 0.065 * rush) * arc,
    );
    warmHands(hand, hips, spine, s, idle, poles);
    if (r.shovel) {
      // The upper hand guides the grip while the lower hand lifts the blade.
      hand.set(
        0.13 - 0.17 * toss,
        hips.y + 0.24 - 0.06 * scoop,
        -0.31 - 0.11 * dig,
      );
      if (s < 0)
        hand.add(
          vec(-0.15, -0.2 - 0.11 * scoop, -0.29 + 0.1 * scoop)
            .normalize()
            .multiplyScalar(0.38),
        );
    }
    const arm = bend(
      shoulder,
      hand,
      vec(s * 0.48, -0.57, 1).applyQuaternion(spine),
      0.327,
      0.326,
    );
    const wrist = arm.end;
    const poleDrop = wrist.y - 0.024 - Math.max(0, -arc) * 0.11 + 0.39 * slope;
    return {
      s,
      foot: side.foot,
      orient: side.orient,
      board: side.board,
      boardRotation: side.boardRotation,
      ankle,
      knee: leg.joint,
      hip: leg.end,
      shoulder,
      elbow: arm.joint,
      wrist,
      tip: poleTip(wrist, s, 0.34 + 0.32 * idle.rub, poleDrop),
    };
  });
  return { hips, spine, head, sides, pelvis: q(0, yaw, 0.06 * transfer) };
}

export function skeleton(style, r, m, support) {
  if (r.travel === "boots" || r.travel === "tour")
    return walkingPose(style, r, support);
  if (r.sport === "board") return snowboardPose(style, r, m, support);
  if (r.sport === "wing") return wingsuitPose(style, r);
  const facing = Math.cos(rideYaw(r));
  const reverse = (1 - facing) / 2;
  const { speed } = r;
  const lean = r.lean * facing;
  const balance = (r.balance ?? 0) * facing;
  const tuck = r.tuck * (1 - 0.65 * reverse);
  const { flight, brake, shock, compact, drive, stroke, grab, fall } = m;
  const edge = lean * (1 - flight) * unit(speed / 9);
  const carve = Math.abs(edge);
  const settling = 1 - (r.stance ?? 1);
  const reach = Math.cos(stroke) * drive;
  const glide = unit(speed / 14);
  const idle = idleMotion(r, style, (1 - glide) * (1 - flight) * (1 - fall));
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
    0.315 * edge + 0.082 * balance + 0.046 * idle.shift,
    0.992 -
      0.064 * settling -
      0.333 * low -
      0.044 * flight +
      0.007 * idle.breath -
      idle.flex -
      0.065 * shock,
    0.048 + 0.202 * low - 0.053 * drive,
  );
  // Open the hips a little, turn the shoulders farther, then spot the
  // descent over the shoulder. Keep both bindings facing uphill.
  const twist = -1.47 * reverse;
  const armYaw = q(0, twist, 0);
  const pelvis = q(0, 0.24 * edge - 0.48 * reverse, 0);
  const spine = q(
    -0.095 -
      0.12 * Math.sin(settling * Math.PI) -
      0.74 * low -
      0.15 * tuck +
      0.105 * flight +
      0.03 * pump -
      0.017 * idle.breath -
      0.1 * idle.shrug,
    twist +
      0.22 * edge +
      0.33 * grab +
      0.069 * idle.shift +
      0.038 * idle.shiver,
    -0.245 * edge - 0.19 * balance - 0.16 * grab - 0.043 * idle.shift,
  );
  const head = q(
    0.04 + 0.62 * low + 0.13 * tuck - 0.07 * shock - 0.045 * pump - idle.chin,
    -0.45 * edge + idle.glance,
    0.17 * edge,
  );
  lookDownhill(head, spine, reverse, twist - 1.32 + 0.14 * edge + 0.2 * grab);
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
      .applyQuaternion(pelvis)
      .add(hips);
    // The leg is solved from the fixed binding to the moving pelvis.
    const leg = bend(
      ankle,
      hip,
      vec(0.29 * edge + s * (0.082 + 0.24 * hold), 0, -1),
      0.43,
      0.452,
    );
    const shoulder = local(
      s * 0.196 * style.build,
      0.472 + 0.048 * idle.squeeze + 0.009 * idle.breath,
      0,
    );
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
        0.016 * idle.breath,
      -0.311 -
        0.15 * glide -
        0.245 * tuck -
        0.105 * inside +
        0.245 * flight -
        0.309 * reach,
    );
    hand.sub(hips).applyQuaternion(armYaw).add(hips);
    hand.x -= reverse * (0.28 + 0.15 * s) * (1 - flight);
    hand.z += reverse * s * 0.1;
    warmHands(hand, hips, spine, s, idle, true);
    // Reach to the inside edge ahead of the toepiece on the grabbed ski.
    const grip = vec(0, 0.046, -0.303).applyQuaternion(orient).add(foot);
    hand.lerp(grip, hold);
    const elbowGuide = vec(
      s * (0.6 + 0.5 * hold),
      -0.25 - 0.84 * tuck,
      1,
    ).applyQuaternion(armYaw);
    const arm = bend(shoulder, hand, elbowGuide, 0.327, 0.326);
    const wrist = arm.end;
    // Keep poles a fixed length. Lower the basket into the snow on a pole plant.
    const vertical = Math.min(
      wrist.y,
      wrist.y -
        0.032 -
        0.12 * tuck -
        0.48 * flight -
        0.055 * glide +
        0.145 * drive -
        0.084 * inside,
    );
    const spread =
      0.25 + 0.2 * carve + 0.19 * flight - 0.12 * tuck + 0.47 * idle.rub;
    const tip = poleTip(wrist, s, spread, vertical);
    if (reverse)
      tip
        .sub(wrist)
        .applyQuaternion(q(0, -Math.PI * reverse, 0))
        .add(wrist);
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
  return { hips, pelvis, spine, head, sides };
}

// Both feet share one deck transform. In deck space +X is the toe edge,
// -Z is the nose. The leading knee absorbs pressure ahead of the hips
// while the trailing leg steers. The chest opens toward the line of travel.
function snowboardPose(style, r, m, support) {
  const seat = r.seat ?? 0,
    skid = r.skid ?? 0,
    stance = r.stance ?? 1;
  const glide = unit(r.speed / 10);
  const facing = Math.cos(rideYaw(r));
  const reverse = (1 - facing) / 2;
  const edge = r.lean * glide * (1 - m.flight) * facing;
  const toe = Math.max(edge, 0),
    heel = Math.max(-edge, 0);
  const balance = (r.balance ?? 0) * facing;
  const reach = Math.abs(m.grab);
  const idle = idleMotion(
    r,
    style,
    (1 - glide) * (1 - seat) * (1 - m.flight) * (1 - m.fall),
  );
  const pulse = Math.sin(2.7 * r.time + style.phase) * glide * (1 - m.flight);
  const load = unit(
    0.29 * glide +
      0.42 * r.tuck +
      0.15 * toe +
      0.29 * heel +
      0.17 * m.brake * glide +
      0.49 * m.shock +
      0.48 * m.compact +
      0.24 * reach,
  );
  const board = vec(0, 0.01, 0),
    boardRotation = q(0, -skid, -edge * 0.47);
  support?.plant(board, boardRotation, style.scale, edge, -skid);
  if (!support || r.air) board.y += 0.068 * Math.abs(edge);
  board.y += 0.07 * m.compact;
  const deckYaw = q(0, -skid, 0);
  const pressure = 0.04 * glide + 0.038 * toe - 0.058 * m.brake * glide;
  const hips = vec(
    -0.047 - 0.071 * load + 0.305 * edge + 0.064 * balance - 0.54 * seat,
    0.956 -
      0.323 * load -
      0.72 * seat +
      0.009 * pulse +
      0.007 * idle.breath -
      idle.flex,
    -pressure * facing + 0.048 * idle.shift + 0.012 * pulse + 0.058 * m.grab,
  )
    .applyQuaternion(deckYaw)
    .add(board);
  const pelvis = q(
    -0.075 - 0.14 * load,
    -1.39 - 0.36 * reverse - skid + 0.08 * edge + 0.045 * idle.shift,
    0.055 * edge,
  );
  const open =
    -1.13 * stance -
    0.88 * reverse -
    skid * 0.68 +
    0.16 * glide * facing +
    0.11 * heel -
    0.07 * toe;
  const spine = q(
    -0.158 -
      0.49 * load -
      0.143 * r.tuck -
      0.087 * toe +
      0.063 * heel -
      0.09 * idle.shrug -
      0.016 * idle.breath,
    open +
      0.067 * idle.shift +
      0.032 * idle.shiver +
      0.026 * pulse -
      0.25 * m.grab,
    -0.15 * edge -
      0.13 * balance +
      0.049 * idle.shift -
      0.062 * glide +
      0.1 * m.grab,
  );
  // A stopped rider can look across the hill. Leave enough neck travel
  // for a glance even when the board is sideways under heavy braking.
  const gaze = clamp(
    -Math.PI * reverse - open - 0.15 * facing - 0.28 * edge,
    -1.26,
    0.94 + 0.32 * glide,
  );
  const head = q(
    0.121 + 0.38 * load + 0.11 * r.tuck - idle.chin,
    clamp(gaze * (1 - 0.88 * idle.rub) + idle.glance, -1.16, 1.26),
    0.13 * edge + 0.06 * glide,
  );
  lookDownhill(head, spine, reverse, open - 0.85 - 0.16 * edge + 0.33 * skid);
  const sides = [-1, 1].map((s) => {
    const lead = s * facing < 0;
    const foot = vec(0, 0.026, s * 0.273)
      .applyQuaternion(boardRotation)
      .add(board);
    const orient = boardRotation
      .clone()
      .multiply(q(0, -Math.PI / 2 - s * 0.22, 0));
    const ankle = vec(0, 0.154, -0.02).applyQuaternion(orient).add(foot);
    const hip = vec(s * 0.102 * style.build, 0, 0)
      .applyQuaternion(pelvis)
      .add(hips);
    const guide = vec(
      1,
      0,
      s * (lead ? 0.35 : 0.21) - 0.14 * glide * facing + 0.12 * edge,
    ).applyQuaternion(boardRotation);
    const leg = bend(ankle, hip, guide, 0.43, 0.452);
    const shoulder = vec(
      s * 0.196 * style.build,
      0.472 + 0.042 * idle.squeeze + 0.01 * idle.breath,
      0,
    )
      .applyQuaternion(spine)
      .add(hips);
    const spread =
      0.115 +
      0.15 * glide +
      0.092 * Math.abs(edge) +
      0.19 * m.flight -
      0.09 * r.tuck;
    const hand = vec(
      s * (spread + (lead ? 0.057 : 0) * glide),
      -0.553 +
        0.149 * glide +
        0.115 * Math.abs(edge) +
        0.12 * m.flight +
        s * 0.064 * edge +
        0.027 * s * pulse +
        0.024 * idle.breath,
      (lead ? -0.17 : -0.104) -
        0.085 * glide +
        0.11 * s * edge -
        0.072 * r.tuck,
    )
      .applyQuaternion(q(0, open, 0))
      .add(shoulder);
    warmHands(hand, hips, spine, s, idle, false);
    const grip = vec(0.124, 0.032, s * 0.36)
      .applyQuaternion(boardRotation)
      .add(board);
    hand.lerp(grip, unit(s * m.grab));
    const elbow = vec(s * 0.46, -0.55, 1).applyQuaternion(spine);
    const arm = bend(shoulder, hand, elbow, 0.327, 0.326);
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
  return { board, boardRotation, hips, pelvis, spine, head, sides };
}

function wingsuitPose(style, r) {
  // Fold into the glide gradually as the flyer leaves the ledge.
  const stand = r.cliff ? 1 - unit(r.elapsedFlight / 0.78) : 0;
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
