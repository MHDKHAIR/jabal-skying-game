import * as T from "three";
import { uploadInstances } from "./instances.js";
import { createSkier, skiers } from "./skier.js";
import { riderProfile } from "./traffic.js";
import { skeleton, makeMotion, previewPose } from "./motion.js";
import { fallPose } from "./fall.js";
import { clamp } from "./mountain.js";
import { sampleSnow } from "./snowpack.js";
import { shovelSeconds } from "./avalanche.js";

const patrol = {
  ...skiers[0],
  coat: "#dc1426",
  yoke: "#ffffff",
  helmet: "#ffffff",
  pack: "#b30017",
};

// Approach across the slope so the snow mound doesn't hide the shovel.
export function patrolPosition(r) {
  const b = r.burial;
  if (!b || b.arrival === Infinity || r.time >= b.deadline) return;
  const hips = r.fall.points.hips;
  const remaining = Math.max(0, b.arrival - r.time);
  const distance = 1.25 + remaining * 1.65;
  return { x: hips.x + distance, d: -hips.z, remaining };
}

// The close pool uses the player's articulated rig. More distant outfits,
// tracks and spray are each batched for the entire visible group.
export function trafficView(group, height, nodes, tint = new T.Color()) {
  const pools = new Map();
  function batch(geometry, material, count) {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const far = batch(new T.BoxGeometry(), new T.MeshLambertMaterial(), 24 * 20);
  const motion = makeMotion();
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const marks = batch(
    plane,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    4500,
  );
  const spray = batch(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      opacity: 0.55,
      transparent: true,
      depthWrite: false,
    }),
    400,
  );
  const part = new T.Object3D(),
    root = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  const axis = new T.Vector3(0, 1, 0);
  // Use the same joint positions for the instanced silhouette. A change
  // of detail must not turn a sideways rider into a forward-facing skier.
  const direction = new T.Vector3();
  function simple(pose, style, state) {
    const body = pose.fall
      ? fallPose(pose.fall, style.scale)
      : skeleton(style, pose, state);
    function drawPart(c, w, h, l) {
      part.scale.set(w, h, l);
      part.updateMatrix();
      far.setMatrixAt(
        far.count,
        matrix.multiplyMatrices(root.matrix, part.matrix),
      );
      far.setColorAt(far.count++, color.set(c));
    }
    function limb(c, from, to, width) {
      direction.subVectors(to, from);
      const length = direction.length();
      part.position.lerpVectors(from, to, 0.5);
      part.quaternion.setFromUnitVectors(axis, direction.normalize());
      drawPart(c, width, length + 0.025, width);
    }
    part.quaternion.copy(body.spine);
    part.position.set(0, 0.25, 0).applyQuaternion(body.spine).add(body.hips);
    drawPart(style.coat, 0.415, 0.6, 0.28);
    part.position.set(0, 0.26, 0.19).applyQuaternion(body.spine).add(body.hips);
    drawPart(style.pack, 0.3, 0.46, 0.14);
    part.position
      .set(0, 0.68, -0.02)
      .applyQuaternion(body.spine)
      .add(body.hips);
    part.quaternion.multiply(body.head);
    drawPart(style.helmet, 0.264, 0.305, 0.29);
    for (const j of body.sides) {
      limb(style.pants, j.hip, j.knee, 0.18);
      limb(style.pants, j.knee, j.ankle, 0.15);
      limb(style.coat, j.shoulder, j.elbow, 0.153);
      limb(style.coat, j.elbow, j.wrist, 0.126);
      part.position.copy(j.ankle);
      part.quaternion.copy(j.orient);
      drawPart(style.panels, 0.13, 0.23, 0.245);
      if (pose.sport === "ski") {
        limb(0x3a4450, j.wrist, j.tip, 0.019);
        if (pose.travel === "ski") {
          part.position.copy(j.board ?? j.foot);
          part.quaternion.copy(j.boardRotation ?? j.orient);
          drawPart(style.panels, 0.115, 0.035, 1.88);
        }
      }
    }
    if (pose.travel === "boots") {
      part.position.copy(body.hips);
      part.position.z += 0.34;
      part.rotation.set(0, 0, 0);
      drawPart(style.panels, 1.77, pose.sport === "board" ? 0.29 : 0.21, 0.05);
    } else if (body.board) {
      part.position.copy(body.board);
      part.quaternion.copy(body.boardRotation);
      drawPart(style.panels, 0.32, 0.048, 1.59);
    }
  }

  function trail(a, board, time, pack) {
    for (let i = 1; i < a.trail.length; i++) {
      const p = a.trail[i - 1],
        q = a.trail[i];
      if (q.break || p.break || p.boots !== q.boots || time - q.time > 6)
        continue;
      const dx = q.x - p.x,
        dd = q.d - p.d,
        len = Math.hypot(dx, dd);
      if (len > 2.8 || len < 0.01) continue;
      const turn = Math.atan2(dx, dd);
      const slope = (height(q.x, q.d) - height(p.x, p.d)) / len;
      part.rotation.set(Math.atan(slope), -turn, 0, "YXZ");
      const boots = q.boots;
      const fill = pack
        ? sampleSnow(pack.deposited, q.x, q.d) - q.deposited
        : 0;
      const remaining =
        1 - T.MathUtils.smoothstep(fill, 0, boots ? 0.045 : 0.032);
      if (!remaining) continue;
      part.scale.set(
        remaining * (boots ? 0.13 : board ? 0.28 : 0.086),
        1,
        boots ? 0.25 : len * Math.hypot(1, slope) + 0.03,
      );
      for (let side = boots || board ? 0 : -1; side <= 1; side += 2) {
        const offset = boots ? (i % 2 ? 0.12 : -0.12) : side * 0.16;
        const x = (q.x + p.x) / 2 + (offset * dd) / len,
          d = (q.d + p.d) / 2 - (offset * dx) / len;
        part.position.set(x, height(x, d) + 0.012, -d);
        part.updateMatrix();
        marks.setMatrixAt(marks.count++, part.matrix);
      }
    }
  }
  function powder(a, time) {
    if (a.jump || a.speed < 3 || a.fall) return;
    const force = clamp(Math.abs(a.lean) + a.brake, 0, 1);
    const sn = Math.sin(a.turn),
      cs = Math.cos(a.turn);
    for (let i = 0; i < force * 14; i++) {
      const t = (time * 2.8 + i * 0.618 + a.id) % 1;
      const f = 0.54 + t * a.speed * 0.18;
      const w = (i % 2 ? 1 : -1) * (0.15 + t * 0.54) - a.lean * t;
      const x = a.x - sn * f + cs * w,
        d = a.d - cs * f - sn * w;
      part.position.set(x, height(x, d) + 0.05 + force * 1.1 * t * (1 - t), -d);
      part.scale.setScalar(0.023 + 0.055 * t);
      part.updateMatrix();
      spray.setMatrixAt(spray.count++, part.matrix);
    }
  }
  function model(style) {
    if (!pools.has(style)) pools.set(style, []);
    const pool = pools.get(style);
    let rig = pool.find((o) => !o.root.visible);
    if (!rig) {
      rig = createSkier(style, nodes, false);
      rig.root.traverse((o) => (o.castShadow = false));
      group.add(rig.root);
      pool.push(rig);
    }
    rig.root.visible = true;
    return rig;
  }
  function drawPatrol(r) {
    const position = patrolPosition(r);
    if (!position) return;
    const { x, d, remaining } = position;
    const rig = model(patrol);
    const pose = {
      ...previewPose("boots", r.time),
      x,
      d,
      sport: "ski",
      carry: false,
      shovel: {
        blend: 1 - T.MathUtils.smoothstep(remaining, 0, 0.5),
        phase:
          6 *
          Math.PI *
          Math.max(0, (r.time - r.burial.arrival) / shovelSeconds),
      },
      turn: -Math.PI / 2,
      gait: Math.min(1, remaining * 3),
      pitch: Math.atan(height(x - 1, d) - height(x, d)),
      bank: Math.atan(height(x, d + 1) - height(x, d)),
    };
    rig.root.position.set(x, height(x, d) + 0.022, -d);
    rig.root.rotation.set(0, -pose.turn, 0);
    rig.pose(pose, {}, 0);
  }
  const nearby = [];
  return function draw(r, quality) {
    group.visible = !!r.traffic || !!r.burial;
    if (!group.visible) return;
    marks.material.color.set(0x7192af).multiply(tint);
    spray.material.color.set(0xe4f4ff).multiply(tint);
    const budget = quality.riders;
    for (const pool of pools.values())
      for (const o of pool) o.root.visible = false;
    drawPatrol(r);
    far.count = marks.count = spray.count = 0;
    nearby.length = 0;
    for (const a of r.traffic?.riders ?? []) {
      const dist = Math.hypot(a.x - r.x, a.d - r.d);
      if (dist < budget.reach) nearby.push({ a, dist });
    }
    nearby.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(budget.visible, nearby.length); i++) {
      const { a, dist } = nearby[i];
      const { style, sport } = riderProfile(a.id),
        board = sport === "board";
      const sn = Math.sin(a.turn),
        cs = Math.cos(a.turn);
      const elapsed = clamp(r.time - a.time, 0, 1 / 30);
      const advance =
        (a.state === "ride"
          ? a.speed
          : a.travel === "boots"
            ? a.walkSpeed
            : 0) * elapsed;
      const x = a.x + sn * advance,
        d = a.d + cs * advance,
        y = height(x, d);
      const pitch = Math.atan(height(x + sn, d + cs) - y);
      const bank = Math.atan(height(x + cs, d - sn) - y);
      root.position.set(x, y + a.jump + 0.022, -d);
      root.rotation.set(pitch * a.stance, -a.turn, bank * a.stance, "YXZ");
      root.scale.setScalar(style.scale);
      if (a.spin) {
        const rot = 2 * Math.PI * a.phase ** 2 * (3 - 2 * a.phase);
        root.translateY(0.8 * style.scale);
        if (a.spin === 1) root.rotateOnAxis(axis, rot);
        else root.rotateX(rot);
        root.translateY(-0.8 * style.scale);
      }
      if (a.fall) {
        root.position.copy(a.fall.points.hips);
        root.quaternion.identity();
      }
      root.updateMatrix();
      const pose = {
        ...a,
        x,
        d,
        sport,
        pitch,
        bank,
        time: r.time,
        carry: true,
        impact: 0,
        stun: a.fall ? 1 : 0,
        stride: a.stride + (a.walkSpeed * elapsed * Math.PI) / 0.65,
        air: a.jump ? { grab: a.spin === 0 ? 1 : 0, active: a.spin } : null,
      };
      // The pool can assign different people to a rig between frames.
      // Sample the recorded rider directly, without inheriting its previous occupant's pose.
      const state = motion(pose, {}, 0);
      state.brake = a.brake;
      if ((i < budget.full && dist < 32) || (a.fall && dist < 55)) {
        const rig = model(style);
        rig.root.position.copy(root.position);
        rig.root.quaternion.copy(root.quaternion);
        rig.pose(pose, {}, 0, null, state);
      } else simple(pose, style, state);
      if (dist < 70) trail(a, board, r.time, r.pack);
      if (dist < 46 && quality.detail > 0) powder(a, r.time);
    }
    for (const mesh of [far, spray, marks]) uploadInstances(mesh);
  };
}
