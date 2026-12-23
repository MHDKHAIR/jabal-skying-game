import * as T from "three";
import {
  caves,
  caveLength,
  caveRadius,
  ice,
  surface,
  random,
} from "./mountain.js";
import { tracks, bootprints } from "./tracks.js";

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
export function effects(scene, height, scale) {
  const pattern = random(1978);
  const snow = particles(scene, 2400, 0.081);
  const spray = particles(scene, 480, 0.105);
  const plume = particles(scene, 160, 0.57);
  plume.mat.blending = T.NormalBlending;
  plume.mat.color.set(0xe4f3ff);
  const flakes = Array.from({ length: snow.pos.count }, () => [
    pattern() * 40,
    pattern() * 22,
    pattern() * 38,
  ]);
  const dust = [];
  const trace = tracks(scene, height);
  const prints = bootprints(scene, height);
  let emitted = 0;
  function update(run, weather, dt, brake, orbit, history = false) {
    trace(run, run.travel === "tour" ? 0 : brake, scale);
    prints(run, scale);
    const { x, d, time, turn, lean } = run;
    const flying = run.sport === "wing";
    const y = surface(x, d, run.park) + (flying ? run.jump : 0);
    snow.cloud.visible = weather > 0.01;
    snow.mat.opacity = weather * 0.98;
    if (!run.park && !flying)
      for (const cave of caves) {
        if (Math.abs(x - cave.x) < caveRadius)
          snow.mat.opacity *= T.MathUtils.smoothstep(
            Math.abs(d - cave.d),
            caveLength / 2 - 4,
            caveLength / 2 + 4,
          );
      }
    snow.cloud.position.set(x, y, -d);
    if (!history && snow.cloud.visible) {
      flakes.forEach(([a, b, c], i) =>
        snow.pos.setXYZ(
          i,
          ((a + time * 2.7) % 40) - 20,
          12 - ((b + time * 3.1) % 22),
          ((c + d) % 38) - (orbit || run.travel !== "ski" ? 19 : 32),
        ),
      );
      snow.pos.needsUpdate = true;
    }
    const fall = run.fall;
    if (fall && dt > 0 && fall.age < 0.48) {
      const hips = fall.points.hips;
      const rand = random(Math.round(time * 90));
      const power = (1 - fall.age / 0.48) * (0.55 + fall.intensity);
      const ground = height(hips.x, -hips.z);
      if (hips.y - ground < 1.12) {
        const count = Math.ceil(680 * dt * power);
        for (let i = 0; i < count; i++) {
          const a = rand() * Math.PI * 2;
          const v = 1.4 + rand() * 3.2 * power;
          dust.push({
            x: hips.x + Math.sin(a) * 0.24,
            y: ground + 0.07,
            z: hips.z + Math.cos(a) * 0.24,
            vx: v * Math.sin(a) + 0.25 * fall.velocities.hips.x,
            vz: v * Math.cos(a) + 0.25 * fall.velocities.hips.z,
            vy: rand() * 3 * power,
            age: -dt * rand(),
          });
        }
      }
    }
    if (
      !flying &&
      !ice(x, d, run.park) &&
      run.travel === "ski" &&
      !run.air &&
      run.speed > 1 &&
      dt > 0
    ) {
      // Throw powder outwards from the tails. A loaded outer edge, braking
      // or a landing generates a wider, taller fan.
      const rand = history ? random(Math.round(run.time * 90)) : Math.random;
      const loose = run.depth + 0.05 * weather;
      const pressure =
        0.085 + Math.abs(lean) + brake + run.impact * 4 + loose * 2.7;
      emitted += pressure * run.speed * dt * 25;
      const dx = Math.sin(turn),
        dd = Math.cos(turn);
      for (; emitted >= 1; emitted--) {
        const side = rand() < 0.5 + lean * 0.32 ? -1 : 1;
        const cross = side * (0.14 + rand() * 0.12);
        const velocity = side * (0.65 + rand() * 1.7) - lean * 2.2;
        const back = rand() * 2.2;
        const ahead = -0.42 - rand() * 0.39;
        const px = x + cross * dd + ahead * dx,
          pd = d - cross * dx + ahead * dd;
        dust.push({
          x: px,
          y: height(px, pd) + 0.04,
          z: -pd,
          vx: velocity * dd - back * dx,
          vz: velocity * dx + back * dd,
          vy: rand() * (1.35 + pressure * 0.54 + 1.6 * loose),
          age: -dt * rand(),
        });
      }
    }
    const expired = dust.findIndex((pt) => pt.age < 0.49);
    dust.splice(
      0,
      Math.max(expired < 0 ? dust.length : expired, dust.length - 480),
    );
    dust.forEach((pt, i) => {
      pt.age += dt;
      const t = pt.age;
      const a = pt.x + pt.vx * t,
        b = pt.y + pt.vy * t - 4.905 * t * t,
        c = pt.z + pt.vz * t;
      spray.pos.setXYZ(i, a, b, c);
      if (i % 3 === 0) plume.pos.setXYZ(i / 3, a, b + 0.05, c);
    });
    for (const group of [spray, plume]) group.pos.needsUpdate = true;
    spray.cloud.geometry.setDrawRange(0, dust.length);
    plume.cloud.geometry.setDrawRange(0, Math.ceil(dust.length / 3));
    spray.mat.opacity = 0.34;
    plume.mat.opacity = 0.17 + 0.46 * run.depth;
  }
  update.reset = () => {
    trace.reset();
    prints.reset();
    emitted = dust.length = 0;
  };
  return update;
}
