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
import { sampleSnow } from "./snowpack.js";
import { gustStrength } from "./weather.js";
import { avalancheView } from "./avalancheView.js";

// Repeat a seeded field around the rider. Individual eddies move in world
// space, so riding through one or rewinding a clip leaves its path intact.
const wrap = (value, size) => value - size * Math.floor(value / size);
const seed = random(631);
const gusts = Array.from({ length: 24 }, (_, i) => ({
  x: seed() * 40,
  d: i * 1.5,
  phase: seed() * Math.PI * 2,
  grains: Array.from({ length: 40 }, () => [
    (seed() + seed() - 1) * 5,
    (seed() + seed() - 1) * 2.4,
    seed() ** 2,
  ]),
}));
const grainCount = gusts.length * gusts[0].grains.length;

export function writeSpindrift(run, height, grains, mist) {
  const { x, d, wind, windTravel } = run;
  const strength = wind * (1 + run.blizzard * gustStrength(run));
  let count = 0,
    wisps = 0;
  for (const gust of gusts) {
    const cx = x + wrap(gust.x + windTravel - x + 20, 40) - 20;
    const cd = d + wrap(gust.d + windTravel * 0.16 - d + 9, 36) - 9;
    const phase = gust.phase + windTravel * 0.42;
    const lift = strength * (0.96 + 0.68 * Math.sin(phase));
    for (let i = 0; i < gust.grains.length; i++) {
      const [dx, dd, rise] = gust.grains[i];
      const px = cx + dx,
        pd = cd + dd + 0.35 * Math.sin(phase + dx);
      if (
        ice(px, pd) ||
        caves.some(
          (c) =>
            Math.abs(px - c.x) < caveRadius &&
            Math.abs(pd - c.d) < caveLength / 2,
        )
      )
        continue;
      const py =
        height(px, pd) + 0.04 + lift * rise * (1 + 0.26 * Math.sin(phase - dx));
      grains.setXYZ(count, px, py, -pd);
      if (i % 4 === 0) mist.setXYZ(wisps++, px, py + 0.12, -pd);
      count++;
    }
  }
  return { count, wisps };
}

function particles(scene, nodes, n, size, aspect = 1) {
  const Attribute = nodes ? T.InstancedBufferAttribute : T.BufferAttribute;
  const pos = new Attribute(new Float32Array(n * 3).fill(-1000), 3);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.translate(16, 16);
  ctx.scale(1, aspect);
  ctx.translate(-16, -16);
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "white");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const options = {
    map: new T.CanvasTexture(canvas),
    size,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  };
  const cloud = nodes
    ? nodes.particles(options, pos)
    : new T.Points(
        new T.BufferGeometry().setAttribute("position", pos),
        new T.PointsMaterial(options),
      );
  cloud.frustumCulled = false;
  scene.add(cloud);
  function setCount(count) {
    cloud.visible = count > 0;
    if (nodes) cloud.count = count;
    else cloud.geometry.setDrawRange(0, count);
  }
  return { cloud, pos, mat: cloud.material, setCount };
}
export function effects(scene, height, scale, nodes, tint = new T.Color()) {
  const pattern = random(1978);
  const slide = avalancheView(
    scene,
    height,
    particles(scene, nodes, 240, 5.2),
    tint,
  );
  const snow = particles(scene, nodes, 2400, 0.081);
  const grains = particles(scene, nodes, grainCount, 0.095, 0.65);
  const mist = particles(scene, nodes, grainCount / 4, 2.3, 0.36);
  mist.mat.blending = T.NormalBlending;
  grains.cloud.name = "Windblown snow";
  mist.cloud.name = "Powder mist";
  const spray = particles(scene, nodes, 480, 0.105);
  const plume = particles(scene, nodes, 160, 0.57);
  plume.mat.blending = T.NormalBlending;
  for (const layer of [mist, plume, spray, grains]) layer.mat.color = tint;
  const flakes = Array.from({ length: snow.pos.count }, () => [
    pattern() * 40,
    pattern() * 22,
    pattern() * 38,
  ]);
  const dust = [];
  const trace = tracks(scene, height, nodes, tint);
  const prints = bootprints(scene, height, tint);
  let emitted = 0;
  function marks(run, brake) {
    trace(run, run.travel === "tour" ? 0 : brake, scale);
    prints(run, scale);
  }
  function update(run, dt, brake, orbit, history = false) {
    marks(run, brake);
    const { x, d, time, turn, lean, snow: weather, wind, windTravel } = run;
    const flying = run.sport === "wing";
    if (!history) {
      slide(run);
      const visible = wind > 0.015 && !run.ride && run.jump < 18;
      grains.cloud.visible = mist.cloud.visible = visible;
      if (visible) {
        const { count, wisps } = writeSpindrift(
          run,
          height,
          grains.pos,
          mist.pos,
        );
        grains.setCount(count);
        mist.setCount(wisps);
        grains.pos.needsUpdate = mist.pos.needsUpdate = true;
        const strength = wind * (1 - T.MathUtils.smoothstep(run.jump, 9, 18));
        grains.mat.opacity = 0.64 * strength;
        mist.mat.opacity = (0.34 + 0.24 * run.blizzard) * strength;
      }
      snow.cloud.visible = weather > 0.01;
      snow.mat.opacity = weather * 0.98;
      if (!flying)
        for (const cave of caves) {
          if (Math.abs(x - cave.x) < caveRadius)
            snow.mat.opacity *= T.MathUtils.smoothstep(
              Math.abs(d - cave.d),
              caveLength / 2 - 4,
              caveLength / 2 + 4,
            );
        }
      if (snow.cloud.visible) {
        snow.cloud.position.set(x, surface(x, d) + (flying ? run.jump : 0), -d);
        flakes.forEach(([a, b, c], i) =>
          snow.pos.setXYZ(
            i,
            wrap(a + time * 0.52 + windTravel - x, 40) - 20,
            12 - ((b + time * 3.1) % 22),
            wrap(c + d - windTravel * 0.16, 38) -
              (orbit || run.travel !== "ski" ? 19 : 32),
          ),
        );
        snow.pos.needsUpdate = true;
      }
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
      !ice(x, d) &&
      run.travel === "ski" &&
      !run.air &&
      run.speed > 1 &&
      dt > 0
    ) {
      // Throw powder outwards from the tails. A loaded outer edge, braking
      // or a landing generates a wider, taller fan.
      const rand = history ? random(Math.round(run.time * 90)) : Math.random;
      const loose = run.depth + 0.31 * sampleSnow(run.pack?.depth, x, d);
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
    // A seek advances up to 90 hidden samples. Preserve the emission and
    // expiry sequence, but write particle vertices only for the visible frame.
    if (history) {
      for (const pt of dust) pt.age += dt;
      return;
    }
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
    spray.setCount(dust.length);
    plume.setCount(Math.ceil(dust.length / 3));
    spray.mat.opacity = 0.34;
    plume.mat.opacity = 0.17 + 0.46 * run.depth;
  }
  update.marks = marks;
  update.reset = () => {
    trace.reset();
    prints.reset();
    emitted = dust.length = 0;
  };
  return update;
}
