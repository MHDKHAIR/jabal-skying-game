import * as T from "three";
import { clamp, random } from "./mountain.js";
import { slideFront, warningSeconds, depositSeconds } from "./avalanche.js";
import { uploadInstances } from "./instances.js";

// Evaluate the whole slide at the recorded time, including on backwards seeks.
export function avalancheView(group, height, cloud, tint) {
  const seed = random(461);
  const grains = Array.from({ length: cloud.pos.count }, () => ({
    side: seed() * 2 - 1,
    phase: seed(),
    radius: 0.3 + seed() * 0.8,
    turn: seed() * Math.PI,
    rise: seed(),
  }));
  const blocks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0xd8eaff, flatShading: true }),
    grains.length + 32,
  );
  const cracks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0x25445d }),
    112,
  );
  for (const mesh of [blocks, cracks]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  cloud.mat.blending = T.NormalBlending;
  cloud.mat.color = tint;
  const part = new T.Object3D();
  function block(x, d, y, radius, thick, turn, roll) {
    part.position.set(x, height(x, d) + y, -d);
    part.scale.set(radius, thick, radius * 0.85);
    part.rotation.set(roll, turn, 0, "YXZ");
    part.updateMatrix();
    blocks.setMatrixAt(blocks.count++, part.matrix);
  }
  const a = new T.Vector3(),
    b = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0),
    delta = new T.Vector3();
  function fissure(start, end, width) {
    delta.subVectors(end, start);
    part.position.lerpVectors(start, end, 0.5);
    part.scale.set(delta.length() + 0.025, width * 0.55, width);
    part.quaternion.setFromUnitVectors(axis, delta.normalize());
    part.updateMatrix();
    cracks.setMatrixAt(cracks.count++, part.matrix);
  }
  const fork = new T.Vector3(),
    tip = new T.Vector3();
  function fracture(origin, progress) {
    const n = Math.ceil(32 * progress);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= n; i++) {
        const x = origin.x + (side * i * origin.width) / 32;
        const d =
          origin.d + 0.45 + 0.25 * Math.sin(i * 3.7) + 0.3 * Math.sin(i * 0.41);
        b.set(x, height(x, d) + 0.025, -d);
        if (i) {
          fissure(a, b, (0.03 + 0.06 * progress) * (1 - (0.6 * i) / 32));
          if (i % 6 === 3) {
            fork.copy(b);
            for (let j = 1; j <= 4; j++) {
              const px = x + side * (0.14 * j + 0.12 * Math.sin(i + j * 2));
              const pd = d + j * 0.32;
              tip.set(px, height(px, pd) + 0.018, -pd);
              fissure(fork, tip, 0.064 - 0.012 * j);
              fork.copy(tip);
            }
          }
        }
        a.copy(b);
      }
    }
  }
  return function draw(r) {
    const { slide, time, burial } = r;
    blocks.count = cracks.count = 0;
    cloud.setCount(0);
    const origin = slide?.path[0];
    if (
      slide &&
      Math.abs(r.x - origin.x) < 220 &&
      Math.abs(r.d - origin.d) < 310
    ) {
      const age = Math.max(0, time - slide.start);
      const moving = age - warningSeconds;
      if (moving < 0.7) fracture(origin, Math.min(1, age * 2.5));
      if (moving >= 0) {
        const front = slideFront(slide, time);
        const force = clamp((slide.end - time) * 0.85, 0, 1);
        const settled = clamp((slide.end + depositSeconds - time) / 4, 0, 1);
        const power = clamp(slide.depth / 0.13, 0.55, 1.35);
        for (let i = 0; i < grains.length; i++) {
          const { side, phase, radius, turn, rise } = grains[i];
          const x = front.x + side * front.width;
          const d =
            front.d -
            phase * Math.min(5, front.d - origin.d) +
            Math.cos(side * 7) * 0.42;
          if (i < 108) {
            const size = radius * power * (0.55 + force * 0.5) * settled;
            const roll = Math.min(
              moving,
              slide.end - slide.start - warningSeconds,
            );
            block(
              x,
              d,
              size * rise * force,
              size * 1.5,
              size,
              turn,
              roll * 3 + turn,
            );
          } else {
            const point = slide.path[Math.floor(phase * slide.path.length)];
            if (point.d < front.d - 3)
              block(
                point.x + side * point.width,
                point.d,
                0,
                radius * 1.35,
                radius * 0.38 * settled,
                turn,
                0,
              );
          }
          if (force) {
            const t = (phase + moving * 0.72) % 1;
            const px = x + side * t * 1.8;
            const pd = d - t * Math.min(6, moving * 4);
            cloud.pos.setXYZ(
              i,
              px,
              height(px, pd) + power * (0.4 + rise * 4 * t),
              -pd,
            );
          }
        }
        if (force) {
          cloud.mat.opacity = 0.2 * force;
          cloud.pos.needsUpdate = true;
          cloud.setCount(grains.length);
        }
      }
    }
    if (burial) {
      const { hips, head } = r.fall.points;
      // Pile shallow debris towards the legs, leaving the head exposed.
      const center = burial.full ? hips : a.copy(hips).lerp(head, -0.65);
      const cover =
        T.MathUtils.smoothstep(
          time,
          burial.settled - 0.65,
          burial.settled + 0.25,
        ) * clamp((burial.rescue - time) / 2, 0, 1);
      for (let i = 0; i < 32 && cover; i++) {
        const { side, phase, radius, turn } = grains[i];
        const extent = Math.sqrt(i / 32);
        const size = (1.3 - extent * 0.6) * cover * (burial.full ? 1 : 0.7);
        block(
          center.x + extent * Math.cos(phase * 6.28),
          -center.z + extent * side * 1.4,
          0,
          size,
          size * (burial.full ? 1 : 0.27) * (0.85 + radius * 0.3),
          turn,
          0,
        );
      }
    }
    uploadInstances(cracks);
    uploadInstances(blocks);
  };
}
