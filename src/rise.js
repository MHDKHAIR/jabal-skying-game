import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { fallPose } from "./fall.js";
import { bend, skeleton } from "./motion.js";
import { surface } from "./mountain.js";
import { riseSeconds } from "./recovery.js";

const vec = (...args) => new Vector3(...args);
const rotation = (x, y, z) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
const delta = (a, b) => a.clone().sub(b);

// Rotate around a socket, keeping each bone at its full length. Sweep
// around the snow surface instead of taking a shortcut through the ground.
function swing(base, from, to, t, floor, clearance, brace) {
  const length = to.length();
  const a = Math.atan2(from.x, from.z);
  const turn = Math.atan2(to.x, to.z) - a;
  const heading = a + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
  const elevation = (v) => Math.atan2(v.y, Math.hypot(v.x, v.z));
  const pitch = MathUtils.lerp(elevation(from), elevation(to), t);
  const dir = vec(Math.sin(heading), 0, Math.cos(heading));
  let dy = length * Math.sin(pitch);
  if (brace) dy = MathUtils.lerp(dy, -0.96 * length, brace);
  return aboveSnow(base, dir, length, dy, floor, clearance);
}

function aboveSnow(base, dir, length, dy, floor, clearance) {
  const result = vec();
  for (let i = 0; i < 3; i++) {
    result
      .copy(base)
      .addScaledVector(dir, Math.sqrt(Math.max(0, length ** 2 - dy ** 2)));
    result.y += dy;
    const ground = floor(result.x, result.z) + clearance;
    if (result.y >= ground - 0.0001) break;
    dy = Math.min(length, ground - base.y);
  }
  return result;
}

// The boots may start on the opposite side of the body from where they
// will plant. Give each swinging leg room as the pelvis turns underneath.
function separateLegs(sides, pelvis, floor, weight, brace) {
  function separate(base, key, length, gap, direction) {
    const span = delta(sides[1][key], sides[0][key]);
    direction ??= span.clone().normalize();
    const overlap = 1 - MathUtils.smoothstep(span.length(), 0.12, 0.58);
    const push =
      Math.max(0, gap - span.dot(direction)) * overlap * weight * 0.5;
    if (!push && key === "knee") return;
    for (const side of sides) {
      const dir = delta(side[key], side[base])
        .addScaledVector(direction, side.s * push)
        .setLength(length);
      const dy = dir.y;
      const point = aboveSnow(
        side[base],
        dir.setY(0).normalize(),
        length,
        dy,
        floor,
        0.092,
      );
      const offset = point.sub(side[key]);
      if (key === "knee") side.knee.add(offset);
      side.ankle.add(offset);
      side.foot.add(offset);
    }
  }
  separate("hip", "knee", 0.452, 0.2, vec(1, 0, 0).applyQuaternion(pelvis));
  separate(
    "knee",
    "ankle",
    0.43,
    0.205,
    vec(0.55, -brace * 0.4, brace * 0.73).normalize(),
  );
  separate("knee", "ankle", 0.43, 0.18);
}

export function risePose(style, r, state, support) {
  const { start, fall } = r.rising;
  const t = (r.time - start) / riseSeconds;
  const phase = (a, b) => MathUtils.smoothstep(t, a, b);
  const stand = skeleton(style, r, state, support);
  if (t >= 1) return stand;
  const floor = (x, z) =>
    support?.walkFloor
      ? support.walkFloor(x, z, style.scale)
      : x * Math.tan(r.bank) - z * Math.tan(r.pitch);
  const down = fallPose(fall, style.scale);
  const yaw = rotation(0, r.turn, 0);
  const origin = vec(r.x, surface(r.x, r.d) + 0.017, -r.d);
  const startHip = delta(fall.points.hips, origin)
    .divideScalar(style.scale)
    .applyQuaternion(yaw);
  const torso = yaw.clone().multiply(down.spine);
  const local = down.spine.clone().invert();
  // Brace on the lower shoulder's side and bring the opposite foot forward.
  const brace = down.sides[0].shoulder.y < down.sides[1].shoulder.y ? -1 : 1;
  const gather = phase(0.1, 0.39);
  const shift = phase(0.42, 0.73);
  const extend = phase(0.58, 0.96);
  const straighten = phase(0.65, 1);
  const braceHips = vec(
    brace * (0.035 - 0.105 * shift),
    0.46 + 0.11 * shift,
    0.21 - 0.16 * shift,
  );
  const bracePelvis = rotation(-0.34, -brace * 0.18, 0);
  const braceSpine = rotation(
    -1.42 + 0.44 * shift,
    brace * 0.18,
    -brace * 0.09,
  );
  const hips = startHip.lerp(braceHips, gather).lerp(stand.hips, extend);
  const pelvis = torso
    .clone()
    .slerp(bracePelvis, gather)
    .slerp(stand.pelvis, extend);
  // Untwist separately from lifting the chest, so a face-up rider rolls
  // onto one side instead of taking the head down through the slope.
  const roll = phase(0, 0.36);
  const twist = (q) => new Quaternion(0, q.y, 0, q.w).normalize();
  const tilt = (q) => q.clone().multiply(twist(q).invert());
  const spine = tilt(torso)
    .slerp(new Quaternion(), roll)
    .slerp(new Quaternion().slerp(tilt(braceSpine), roll), roll)
    .multiply(twist(torso).slerp(twist(braceSpine), roll))
    .slerp(stand.spine, straighten);
  const head = new Quaternion()
    .slerp(rotation(0.46, -brace * 0.15, 0), phase(0, 0.32))
    .slerp(stand.head, phase(0.56, 0.96));
  const sides = stand.sides.map((end, i) => {
    const { s } = end;
    const old = down.sides[i];
    const trailing = s === brace;
    const plant = trailing ? phase(0.09, 0.42) : phase(0.02, 0.39);
    const step = trailing ? phase(0.52, 0.82) : 1;
    const lift = Math.sin(Math.PI * step);
    function socket(key, parent, final, braced) {
      const offset = delta(end[key], stand.hips).applyQuaternion(
        final.clone().invert(),
      );
      const point = old[key]
        .clone()
        .applyQuaternion(local)
        .lerp(offset, gather)
        .applyQuaternion(parent)
        .add(hips);
      if (key === "shoulder") offset.y = 0.472;
      const target = offset.applyQuaternion(braced).add(braceHips);
      return { point, target };
    }
    const hip = socket("hip", pelvis, stand.pelvis, bracePelvis);
    const shoulder = socket("shoulder", spine, stand.spine, braceSpine);
    function reach(
      base,
      middle,
      tip,
      socket,
      goal,
      guide,
      progress,
      upper,
      lower,
      clearance,
    ) {
      if (progress >= 1) return bend(socket.point, goal, guide, upper, lower);
      const { joint, end } = bend(socket.target, goal, guide, upper, lower);
      const bone = (a, b) => delta(old[a], old[b]).applyQuaternion(yaw);
      const press =
        trailing && tip === "wrist"
          ? phase(0, 0.18) * (1 - phase(0.25, 0.4))
          : 0;
      const mid = swing(
        socket.point,
        bone(middle, base),
        delta(joint, socket.target),
        progress,
        floor,
        clearance,
        press,
      );
      const heel = tip === "ankle";
      return {
        joint: mid,
        end: swing(
          mid,
          bone(tip, middle),
          delta(end, joint),
          progress,
          floor,
          clearance,
          heel ? 0.65 * Math.sin(Math.PI * progress) : press,
        ),
      };
    }

    // Keep the leading boot planted through the push. Only the rear
    // foot steps under the pelvis as the rider transfers their weight.
    const foot = end.foot.clone();
    foot.z += (1 - step) * 0.36;
    foot.y = floor(foot.x, foot.z) - 0.056 + 0.075 * lift + 0.07 * (1 - step);
    const planted = end.orient
      .clone()
      .multiply(rotation(-0.49 * (1 - step), 0, 0));
    const orient = yaw.clone().multiply(old.orient).slerp(planted, plant);
    const pivot = vec(0, 0.154, -0.02);
    const ankle = pivot.clone().applyQuaternion(planted).add(foot);
    const leg = reach(
      "hip",
      "knee",
      "ankle",
      hip,
      ankle,
      vec(s * 0.41, 0.3, -1).lerp(delta(end.knee, end.hip), extend),
      plant,
      0.452,
      0.43,
      0.092,
    );
    foot.copy(leg.end).sub(pivot.applyQuaternion(orient));

    const release = trailing ? phase(0.49, 0.89) : phase(0.43, 0.79);
    const hand = vec(s * 0.36, 0, trailing ? -0.31 : -0.41);
    hand.y = floor(hand.x, hand.z) + 0.075;
    hand.lerp(end.wrist, release);
    hand.x += s * 0.11 * Math.sin(Math.PI * release);
    const arm = reach(
      "shoulder",
      "elbow",
      "wrist",
      shoulder,
      hand,
      vec(s * 0.82, 0, 1).lerp(delta(end.elbow, end.shoulder), straighten),
      trailing ? phase(0, 0.4) : phase(0.06, 0.42),
      0.327,
      0.326,
      0.072,
    );
    return {
      s,
      hip: hip.point,
      knee: leg.joint,
      ankle: leg.end,
      foot,
      orient,
      shoulder: shoulder.point,
      elbow: arm.joint,
      wrist: arm.end,
    };
  });
  if (t < 0.42)
    separateLegs(
      sides,
      pelvis,
      floor,
      phase(0, 0.1) * (1 - phase(0.35, 0.42)),
      brace,
    );
  return { hips, pelvis, spine, head, sides };
}
