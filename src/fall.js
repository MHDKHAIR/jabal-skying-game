import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { clamp, surface } from "./mountain.js";
import { makeMotion, skeleton } from "./motion.js";
import { rideYaw } from "./freestyle.js";

const vec = (...args) => new Vector3(...args);
const rotation = (x, y, z) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
const diff = (a, b) => a.clone().sub(b);
const up = vec(0, 1, 0);
const sides = [0, 1];

// Distances and collision radii are in metres. Light extremities yield
// more than the torso when constraints pull the linked bodies together.
export function beginFall(r, hit, obstacle) {
  const style = r.style,
    scale = style.scale;
  const slope = rotation(r.pitch, -r.turn, r.bank);
  const origin = vec(r.x, surface(r.x, r.d) + r.jump + 0.017, -r.d);
  const pivot = vec(0, 0.77 * scale, 0);
  const initial = makeMotion()(
    { ...r, jump: r.air ? Math.max(0.4, r.jump) : 0 },
    {},
    0,
  );
  const joints = skeleton(style, r, initial);
  if (r.air) {
    origin.add(pivot.clone().applyQuaternion(slope));
    slope.multiply(rotation(r.air.pitch, r.air.yaw + rideYaw(r), r.air.roll));
    origin.sub(pivot.applyQuaternion(slope));
  } else if (r.switchRide) slope.multiply(rotation(0, Math.PI, 0));
  const world = (v) =>
    v.clone().multiplyScalar(scale).applyQuaternion(slope).add(origin);
  const torso = (v) => world(v.applyQuaternion(joints.spine).add(joints.hips));
  const points = {},
    velocities = {},
    nodes = [],
    links = [];
  const forward = vec(Math.sin(r.turn), 0, -Math.cos(r.turn));
  const right = vec(-forward.z, 0, forward.x);
  const intensity = clamp((hit + 0.38 * r.speed) / 21, 0.22, 1);
  const velocity = forward.clone().multiplyScalar(r.speed);
  const angular = right.clone().multiplyScalar(-2.6 - 2.4 * intensity);
  if (obstacle) {
    const normal = vec(obstacle.nx, 0, -obstacle.nd);
    const side = normal.dot(right);
    velocity.addScaledVector(normal, -Math.min(0, velocity.dot(normal)) * 1.16);
    velocity.addScaledVector(
      right,
      (side < 0 ? -1 : 1) * (0.8 + 1.1 * intensity),
    );
    angular.addScaledVector(forward, (side < 0 ? -1 : 1) * 3.3);
  } else if (r.air) {
    // Continue the failed trick about its original axis at impact.
    const { pitch, yaw, roll } = r.air;
    angular.set(
      Math.sign(pitch) * 5.6,
      Math.sign(yaw) * 4,
      Math.sign(roll) * 5.6,
    );
    if (!angular.lengthSq()) angular.set(-3, 0, 0);
    angular.applyQuaternion(rotation(r.pitch, -r.turn, r.bank));
  }
  velocity.multiplyScalar(0.65 - 0.3 * r.depth);
  velocity.y = r.air ? clamp(r.vy * 0.5, -6, 4) : 0;
  const hips = world(joints.hips);
  function node(key, p, radius, weight) {
    points[key] = p;
    nodes.push({ key, radius: radius * scale, weight });
    velocities[key] = velocity
      .clone()
      .add(angular.clone().cross(diff(p, hips)));
  }
  function link(a, b, length, minimum = false) {
    links.push({
      a,
      b,
      length: length ? length * scale : points[a].distanceTo(points[b]),
      minimum,
    });
  }
  node("hips", hips, 0.185, 0.32);
  node("pack", torso(vec(0, 0.29, 0.16)), 0.153, 0.44);
  node("head", torso(vec(0, 0.69, 0)), 0.168, 0.58);
  for (const i of sides) {
    const j = joints.sides[i],
      s = j.s;
    node("shoulder" + i, world(j.shoulder), 0.126, 0.45);
    node("hip" + i, world(j.hip), 0.128, 0.52);
    node("elbow" + i, world(j.elbow), 0.09, 1.1);
    node("hand" + i, world(j.wrist), 0.078, 1.4);
    if (r.sport !== "board") node("pole" + i, world(j.tip), 0.018, 8);
    node("knee" + i, world(j.knee), 0.107, 0.85);
    node("ankle" + i, world(j.ankle), 0.165, 1.1);
    velocities["hand" + i].addScaledVector(right, s * (1 + intensity));
    velocities["ankle" + i].addScaledVector(right, s * 0.72);
    link("shoulder" + i, "elbow" + i, 0.327);
    link("elbow" + i, "hand" + i, 0.326);
    if (r.sport !== "board") link("hand" + i, "pole" + i, 1.177);
    link("hip" + i, "knee" + i, 0.452);
    link("knee" + i, "ankle" + i, 0.43);
    link("hip" + i, "ankle" + i, 0.38, true);
    link("shoulder" + i, "hand" + i, 0.23, true);
    link("hips", "hand" + i, 0.285, true);
    link("hips", "elbow" + i, 0.3, true);
    link("head", "knee" + i, 0.36, true);
    if (r.sport === "board") continue;
    // Each binding releases into a separate two-point runner. Its tip
    // receives a different impulse than its tail, producing yaw and spin.
    for (const [part, z] of [
      ["nose", -0.94],
      ["tail", 0.78],
    ]) {
      const key = part + i;
      node(
        key,
        world(vec(0, 0, z).applyQuaternion(j.orient).add(j.foot)),
        0.025,
        1,
      );
      velocities[key]
        .multiplyScalar(0.69)
        .addScaledVector(right, s * (1.9 + intensity - z * 0.95))
        .addScaledVector(forward, 1.6 + 0.7 * s);
      velocities[key].y += 1.3 - z * 1.45;
    }
    link("nose" + i, "tail" + i, 1.72);
  }
  link("knee0", "knee1", 0.213, true);
  if (r.sport === "board") link("ankle0", "ankle1");
  else link("ankle0", "ankle1", 0.19, true);
  // Triangulate the torso including a point behind the spine so that
  // its front and back cannot swap when the skier rolls upside down.
  const core = [
    "hips",
    "pack",
    "shoulder0",
    "shoulder1",
    "hip0",
    "hip1",
    "head",
  ];
  core.forEach((a, i) => core.slice(0, i).forEach((b) => link(a, b)));
  const focus = hips.clone().lerp(points.head, 0.28);
  const weights = Object.fromEntries(nodes.map((n) => [n.key, n.weight]));
  return {
    points,
    velocities,
    nodes,
    links,
    weights,
    obstacle,
    intensity,
    focus,
    speed: r.speed,
    age: 0,
  };
}

function basis(across, vertical) {
  const y = vertical.normalize(),
    z = across.cross(y).normalize();
  const x = y.clone().cross(z);
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(x, y, z),
  );
}
function spine(p) {
  return basis(
    diff(p.shoulder1, p.shoulder0),
    p.shoulder0.clone().lerp(p.shoulder1, 0.5).sub(p.hips),
  );
}

// Keep the knee on the forward side of the hip-to-ankle axis. Spread
// the correction between all three particles instead of rotating the
// lower leg through the snow. The hip can still turn out to either side.
function kneeLimit(p, i, forward) {
  const hip = p["hip" + i],
    ankle = p["ankle" + i],
    knee = p["knee" + i];
  const axis = diff(ankle, hip).normalize();
  const guide = forward.clone().projectOnPlane(axis);
  if (guide.lengthSq() < 0.01) return;
  guide.normalize();
  const bend = diff(knee, hip).dot(guide);
  if (bend >= 0) return;
  knee.addScaledVector(guide, -0.54 * bend);
  ankle.addScaledVector(guide, 0.48 * bend);
  hip.addScaledVector(guide, 0.16 * bend);
}

// Position based dynamics at the same fixed rate as the skis. A new set
// of points is produced every tick so replay cannot mutate a past pose.
export function advanceFall(r, dt) {
  const f = r.fall,
    p = {},
    velocities = {};
  const floor = (x, z) => surface(x, -z);
  const hit = f.obstacle;
  for (const { key } of f.nodes) {
    p[key] = f.points[key].clone().addScaledVector(f.velocities[key], dt);
    p[key].y -= 9.81 * dt * dt;
  }
  const delta = vec();
  const weights = f.weights;
  for (let pass = 0; pass < 10; pass++) {
    const forward = vec(0, 0, -1).applyQuaternion(spine(p));
    for (const i of sides) kneeLimit(p, i, forward);
    for (const { a, b, length, minimum } of f.links) {
      delta.subVectors(p[b], p[a]);
      const dist = delta.length();
      if (dist < 1e-8 || (minimum && dist >= length)) continue;
      delta.multiplyScalar(
        (dist - length) / (dist * (weights[a] + weights[b])),
      );
      p[a].addScaledVector(delta, weights[a]);
      p[b].addScaledVector(delta, -weights[b]);
    }
    for (const { key, radius } of f.nodes) {
      const v = p[key];
      if (hit) {
        // A chalet face is planar. Trunks and towers have a finite
        // radius so a glancing blow can carry a limb around the side.
        if (hit.radius) {
          const dx = v.x - hit.x,
            dz = v.z + hit.d,
            dist = Math.hypot(dx, dz);
          if (dist < hit.radius + radius && dist > 0) {
            const push = (hit.radius + radius - dist) / dist;
            v.x += dx * push;
            v.z += dz * push;
          }
        } else {
          const gap = (v.x - hit.x) * hit.nx + (-v.z - hit.d) * hit.nd;
          if (gap < radius) {
            v.x += hit.nx * (radius - gap);
            v.z -= hit.nd * (radius - gap);
          }
        }
      }
      v.y = Math.max(v.y, floor(v.x, v.z) + radius);
    }
  }
  for (const { key, radius } of f.nodes) {
    const v = p[key];
    const velocity = diff(v, f.points[key]).divideScalar(dt);
    if (v.y <= floor(v.x, v.z) + radius + 0.003) {
      const normal = vec(
        floor(v.x - 0.1, v.z) - floor(v.x + 0.1, v.z),
        0.2,
        floor(v.x, v.z - 0.1) - floor(v.x, v.z + 0.1),
      ).normalize();
      const before = f.velocities[key].dot(normal);
      const kick = before < -1.5 ? -before * 0.12 : 0;
      const ski = key.startsWith("nose") || key.startsWith("tail");
      velocity.addScaledVector(normal, kick - velocity.dot(normal));
      velocity.multiplyScalar(
        Math.exp(-dt * ((ski ? 1.45 : 5.8) + r.depth * 6)),
      );
    }
    // Projection can otherwise create a large impulse on the first
    // frame of a partially inverted landing that overlaps the snow.
    velocities[key] = velocity
      .clampLength(0, Math.min(29, f.velocities[key].length() + 1.3))
      .multiplyScalar(Math.exp(-dt * 0.55));
  }
  // Smooth the tracking point independently of the head and skis so
  // short contact impulses never shake the chase camera.
  const target = p.hips.clone().lerp(p.head, 0.28);
  const focus = f.focus.clone().lerp(target, 1 - Math.exp(-24 * dt));
  return { ...f, points: p, velocities, focus, age: f.age + dt };
}

export function interpolateFall(a, b, t) {
  const points = {};
  for (const key in b.points)
    points[key] = a.points[key].clone().lerp(b.points[key], t);
  return {
    ...b,
    age: a.age + (b.age - a.age) * t,
    points,
    focus: a.focus.clone().lerp(b.focus, t),
  };
}

export function fallPose(fall, scale) {
  const p = fall.points;
  const local = (key) => diff(p[key], p.hips).divideScalar(scale);
  const torso = spine(p);
  const across = vec(1, 0, 0).applyQuaternion(torso);
  const boardPose = {};
  if (!p.nose0) {
    const axis = diff(p.ankle1, p.ankle0).normalize();
    const normal = diff(p.knee0, p.ankle0)
      .add(diff(p.knee1, p.ankle1))
      .projectOnPlane(axis)
      .normalize();
    boardPose.boardRotation = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(normal.clone().cross(axis), normal, axis),
    );
    boardPose.board = local("ankle0")
      .lerp(local("ankle1"), 0.5)
      .addScaledVector(normal, -0.162);
  }
  return {
    ...boardPose,
    hips: vec(),
    spine: torso,
    head: new Quaternion(),
    sides: sides.map((i) => {
      const ankle = local("ankle" + i),
        knee = local("knee" + i);
      const orient = basis(across.clone(), diff(knee, ankle));
      const foot = ankle
        .clone()
        .sub(vec(0, 0.154, -0.02).applyQuaternion(orient));
      let board, boardRotation;
      if (p.nose0) {
        const nose = local("nose" + i),
          tail = local("tail" + i);
        board = tail.clone().lerp(nose, 0.78 / 1.72);
        const axis = diff(tail, nose).normalize();
        const side = up.clone().cross(axis).normalize();
        boardRotation = new Quaternion().setFromRotationMatrix(
          new Matrix4().makeBasis(side, axis.clone().cross(side), axis),
        );
      } else {
        orient
          .copy(boardPose.boardRotation)
          .multiply(rotation(0, -Math.PI / 2 - (2 * i - 1) * 0.22, 0));
        foot.copy(
          vec(0, 0.026, (2 * i - 1) * 0.273)
            .applyQuaternion(boardPose.boardRotation)
            .add(boardPose.board),
        );
      }
      return {
        foot,
        orient,
        ankle,
        knee,
        board,
        boardRotation,
        hip: local("hip" + i),
        shoulder: local("shoulder" + i),
        elbow: local("elbow" + i),
        wrist: local("hand" + i),
        tip: p.nose0 ? local("pole" + i) : undefined,
      };
    }),
  };
}
