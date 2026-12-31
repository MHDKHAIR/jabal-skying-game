import * as T from "three";
import { clamp, random } from "./mountain.js";
import {
  slideFront,
  warningSeconds,
  maximumRunout,
  burialCover,
} from "./avalanche.js";
import { weatherTime } from "./weather.js";
import { sampleSnow } from "./snowpack.js";
import { uploadInstances } from "./instances.js";

// Reveal the scoured bed a row at a time behind the front. Reuse a single
// strip for the nearest face, including when seeking across a map jump.
function slideBed(group, height) {
  const cols = 19,
    rows = maximumRunout / 2 + 1;
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(rows * cols * 3), 3);
  geometry.setAttribute("position", pos);
  const indices = [];
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const k = i * cols + j;
      indices.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
    }
  geometry.setIndex(indices);
  const bed = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({
      color: 0x7094ae,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
  bed.frustumCulled = false;
  group.add(bed);
  let current;
  return (slide, front, remaining) => {
    bed.visible = !!slide && remaining > 0;
    if (!bed.visible) return;
    if (current !== slide) {
      current = slide;
      let k = 0;
      for (const p of slide.path) {
        for (let j = 0; j < cols; j++) {
          const side = (2 * j) / (cols - 1) - 1;
          const x =
            p.x + side * p.width * (0.9 + 0.045 * Math.sin(p.d * 1.3 + side));
          pos.setXYZ(k++, x, height(x, p.d) + 0.029, -p.d);
        }
      }
      // Collapse unused rows so they cannot affect the last row's normals.
      for (; k < pos.count; k++) pos.copyAt(k, pos, k - cols);
      geometry.computeVertexNormals();
      pos.needsUpdate = true;
    }
    const revealed = Math.floor((front.d - slide.path[0].d) / 2);
    geometry.setDrawRange(0, revealed * (cols - 1) * 6);
    bed.material.opacity = 0.36 * remaining;
  };
}

// Evaluate the whole slide at the recorded time, including on backwards seeks.
export function avalancheView(group, height, cloud, tint) {
  const bed = slideBed(group, height);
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
    const { burial } = r;
    const time = weatherTime(r);
    const slide = Object.values(r.slides ?? {}).find(
      ({ path: [p] }) => Math.abs(r.x - p.x) < 220 && Math.abs(r.d - p.d) < 310,
    );
    blocks.count = cracks.count = 0;
    cloud.setCount(0);
    const origin = slide?.path[0];
    bed(null);
    if (slide) {
      const age = Math.max(0, time - slide.start);
      const moving = age - warningSeconds;
      const fill =
        sampleSnow(r.pack?.deposited, origin.x, origin.d) - slide.deposited;
      const settled =
        time < slide.end ? 1 : clamp(1 - (fill - 0.08) / 0.1, 0, 1);
      if (settled) fracture(origin, Math.min(1, age * 2.5) * settled);
      if (moving >= 0 && settled) {
        const front = slideFront(slide, time);
        bed(slide, front, settled);
        const force = clamp((slide.end - time) * 0.85, 0, 1);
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
            const point =
              slide.path[
                Math.floor((1 - phase * phase) * (slide.path.length - 1))
              ];
            if (point.d < front.d - 3)
              block(
                point.x +
                  (phase > 0.6 ? Math.sign(side) * 0.94 : side) * point.width,
                point.d,
                0,
                radius * 1.35,
                radius * (0.18 + 0.37 * (1 - phase)) * settled,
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
      const cover = burialCover(r);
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
