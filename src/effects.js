import * as T from "three";
import { surface } from "./mountain.js";

function particles(scene, n, size) {
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(n * 3).fill(-1000), 3);
  geometry.setAttribute("position", pos);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "white");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const mat = new T.PointsMaterial({
    map: new T.CanvasTexture(canvas),
    size,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const cloud = new T.Points(geometry, mat);
  cloud.frustumCulled = false;
  scene.add(cloud);
  return { cloud, pos, mat };
}
export function effects(scene) {
  const snow = particles(scene, 2400, 0.081);
  const spray = particles(scene, 320, 0.12);
  const flakes = Array.from({ length: snow.pos.count }, () => [
    Math.random() * 40,
    Math.random() * 22,
    Math.random() * 38,
  ]);
  const dust = [];
  const track = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(400 * 3), 3);
  track.setAttribute("position", points);
  const lines = new T.LineSegments(
    track,
    new T.LineBasicMaterial({
      color: 0x7293b8,
      transparent: true,
      opacity: 0.61,
    }),
  );
  lines.frustumCulled = false;
  scene.add(lines);
  let prev = null,
    idx = 0;
  return (run, weather, dt, brake) => {
    const { x, d, time, turn, lean } = run;
    const y = surface(x, d, run.park);
    snow.cloud.visible = weather > 0.01;
    snow.mat.opacity = weather * 0.98;
    snow.cloud.position.set(x, y, -d);
    if (snow.cloud.visible) {
      flakes.forEach(([a, b, c], i) =>
        snow.pos.setXYZ(
          i,
          ((a + time * 2.7) % 40) - 20,
          12 - ((b + time * 3.1) % 22),
          ((c + d) % 38) - 32,
        ),
      );
      snow.pos.needsUpdate = true;
    }
    if (!run.jump && run.speed > 1 && dt > 0) {
      const p = [-1, 1].map((s) => [
        x + s * 0.18 * Math.cos(turn),
        d - s * 0.18 * Math.sin(turn),
      ]);
      if (prev && Math.hypot(x - prev[0][0], d - prev[0][1]) < 3) {
        for (let i = 0; i < 2; i++)
          for (const [a, b] of [prev[i], p[i]]) {
            points.setXYZ(idx++ % 400, a, surface(a, b, run.park) + 0.047, -b);
          }
        points.needsUpdate = true;
      }
      prev = p;
      const amount =
        (0.15 + Math.abs(lean) + Number(brake) + run.impact * 4) *
        run.speed *
        dt *
        24;
      for (let j = 0; j < amount; j++)
        dust.push({
          x: x + Math.random() * 0.42 - 0.21,
          y: y + 0.08,
          z: -d,
          vx: (Math.random() - 0.5) * 3 - lean * 3,
          vy: Math.random() * (2 + run.impact * 3),
          age: 0,
        });
    } else prev = null;
    while (dust.length && (dust[0].age > 0.42 || dust.length > 320))
      dust.shift();
    dust.forEach((pt, i) => {
      pt.age += dt;
      spray.pos.setXYZ(
        i,
        pt.x + pt.vx * pt.age,
        pt.y + pt.vy * pt.age - 4 * pt.age ** 2,
        pt.z + pt.age * 2,
      );
    });
    spray.pos.needsUpdate = true;
    spray.cloud.geometry.setDrawRange(0, dust.length);
    spray.mat.opacity = 0.24;
  };
}
