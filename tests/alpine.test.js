import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene, Texture, Vector3 } from "three";
import { alpineSky } from "../src/sky.js";
import { treeGeometry } from "../src/landscape.js";
import { presets, qualityKey } from "../src/quality.js";
import {
  finish,
  height,
  ice,
  lake,
  park,
  westLimit,
  eastLimit,
  shoulder,
  powderDepth,
  trailOffset,
  trees,
} from "../src/mountain.js";
import { ridgePoint } from "../src/ridges.js";
import { destinations, setTravel, travelTo } from "../src/resort.js";
import { newRun, step } from "../src/run.js";

test("a skyline landmark stays in world space through a full camera orbit, tilt and zoom", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(62, 1.6, 0.08, 860);
  scene.add(camera);
  const downhill = new Texture();
  const uphill = new Texture();
  const { sky, storm } = alpineSky(scene, downhill, uphill, new Texture());
  assert.equal(sky.material.uniforms.photo.value, downhill);
  assert.equal(sky.material.uniforms.uphill.value, uphill);
  const peak = new Vector3(0.32, 0.09, -0.94).setLength(
    sky.geometry.parameters.radius,
  );
  const project = (yaw, pitch = 0, roll = 0) => {
    camera.rotation.set(pitch, yaw, roll, "YXZ");
    camera.updateProjectionMatrix();
    scene.updateMatrixWorld();
    return sky.localToWorld(peak.clone()).project(camera);
  };
  const start = project(0);
  const anchor = sky.matrixWorld.clone();
  assert.ok(project(0.29).x > start.x + 0.2);
  assert.ok(project(0, 0.2).y < start.y - 0.25);
  assert.ok(project(0, 0, 0.45).y < start.y);
  storm.value = 1;
  assert.ok(start.distanceTo(project(Math.PI * 2)) < 1e-10);
  camera.fov = 38;
  assert.ok(project(0).x > start.x);
  camera.position.set(55, -400, -1500);
  project(0.4, 0.1);
  assert.ok(sky.matrixWorld.equals(anchor));
  assert.ok(
    sky.geometry.parameters.radius > camera.position.distanceTo(sky.position),
  );
});
test("clouds drift independently of the peaks and rewind with the run", () => {
  const { sky, update } = alpineSky(
    new Scene(),
    new Texture(),
    new Texture(),
    new Texture(),
  );
  const { drift, storm } = sky.material.uniforms;
  sky.updateMatrix();
  const anchor = sky.matrix.clone();
  update(12, 0);
  const start = drift.value;
  update(12, 0, 100);
  assert.ok(drift.value > start);
  update(32, 1);
  assert.ok(drift.value > start);
  assert.equal(storm.value, 1);
  update(12, 0.5);
  assert.equal(drift.value, start);
  assert.equal(storm.value, 0.5);
  sky.updateMatrix();
  assert.ok(sky.matrix.equals(anchor));
});
for (const kind of ["fir", "pine", "larch"]) {
  test(
    kind + " crowns bend progressively while the trunk stays anchored",
    () => {
      const { uv, bend } = treeGeometry(kind).attributes;
      const rows = new Map();
      for (let i = 0; i < uv.count; i++) {
        const y = uv.getY(i);
        if (rows.has(y)) assert.equal(bend.getX(i), rows.get(y));
        rows.set(y, bend.getX(i));
      }
      const weights = [...rows.keys()]
        .sort((a, b) => a - b)
        .map((y) => rows.get(y));
      assert.deepEqual(weights.slice(0, 2), [0, 0]);
      assert.ok(
        Math.abs(weights.at(-1) - { fir: 1, pine: 0.72, larch: 1.15 }[kind]) <
          1e-6,
      );
      for (let i = 2; i < weights.length; i++)
        assert.ok(
          weights[i] - weights[i - 1] > weights[i - 1] - weights[i - 2],
        );
    },
  );
}
test("all three tree models span the mountain, clear of pistes and lift towers", () => {
  const bands = Array.from({ length: 6 }, () => new Set());
  let last = -Infinity;
  for (const { kind, x, d, width } of trees) {
    assert.ok(d >= last);
    last = d;
    assert.ok(width > 0 && Math.abs(trailOffset(x, d)) >= 12.5);
    assert.ok(Math.abs(x - 36) >= 6);
    if (d >= 0 && d < finish)
      bands[Math.floor((d / finish) * bands.length)].add(kind);
  }
  for (const band of bands)
    assert.deepEqual(band, new Set(["pine", "fir", "larch"]));
});
test("mountain settings preserve saved profiles and fall back to adaptive rendering", () => {
  for (const key of Object.keys(presets)) assert.equal(qualityKey(key), key);
  for (const key of [undefined, "bad", "constructor", "__proto__"])
    assert.equal(qualityKey(key), "auto");
  assert.ok(
    presets.performance.reach < presets.auto.reach &&
      presets.high.shadow > presets.auto.shadow,
  );
});
test("the lake is level, clear of obstacles and never applied to the park", () => {
  const level = height(lake.x, lake.d);
  for (let x = lake.x - lake.rx; x <= lake.x + lake.rx; x += 2)
    for (let d = lake.d - lake.rd; d <= lake.d + lake.rd; d += 2) {
      if (!ice(x, d)) continue;
      assert.equal(height(x, d), level);
      assert.equal(powderDepth(x, d, 1), 0);
      assert.equal(ice(park.x, d), false);
    }
  assert.ok(!trees.some((t) => ice(t.x, t.d)));
});
test("snow banks meet the unchanged central course without height steps", () => {
  for (let d = 0; d < finish; d += 7)
    for (const x of [-15, 15, lake.x + 93]) {
      assert.ok(Math.abs(height(x + 0.0001, d) - height(x - 0.0001, d)) < 0.01);
    }
});
test("cliff faces stay outside the playable corridor on both sides of every chunk", () => {
  for (let d = -64; d <= finish + 96; d += 8)
    for (let i = 0; i <= 32; i++)
      for (const side of [-1, 1]) {
        const [x, y, z] = ridgePoint(side, d, i / 32);
        assert.ok(side === 1 ? x > eastLimit : x < westLimit);
        assert.ok(Number.isFinite(y));
        assert.equal(z, -d);
      }
});
for (const sport of ["ski", "board"]) {
  for (const snow of [0, 1])
    test(
      sport +
        " crosses West Shoulder and lands on Glacier in " +
        (snow ? "snow" : "sun"),
      () => {
        const r = newRun(false, undefined, sport);
        assert.ok(travelTo(r, destinations.indexOf(shoulder)));
        assert.ok(setTravel(r, "ski"));
        const resets = r.resets;
        let heading = 0,
          bank = 0,
          landed = false;
        for (let i = 0; i < 3600 && r.d < shoulder.d + 300; i++) {
          const right = r.d > shoulder.d + 70 && r.x < -177;
          step(r, { right }, snow, 1 / 90);
          heading = Math.max(heading, r.turn);
          bank = Math.max(bank, Math.abs(r.bank));
          if (r.launches && !r.air && r.depth === 0) landed = true;
        }
        assert.ok(r.offPiste > 100 && heading > 1.45 && bank > 0.4);
        assert.equal(r.launches, 1);
        assert.ok(landed && r.bestAir > 1 && r.d >= shoulder.d + 300);
        assert.equal(r.hits, 0);
        assert.equal(r.resets, resets);
        assert.equal(r.sport, sport);
      },
    );
  test(
    sport + " can reach and cross the ice from the map in both weather modes",
    () => {
      for (const snow of [0, 1]) {
        const r = newRun(false, undefined, sport);
        assert.ok(
          travelTo(
            r,
            destinations.findIndex((p) => p.name === lake.name),
          ),
        );
        assert.ok(setTravel(r, "ski"));
        let crossed = false;
        for (let i = 0; i < 90 * 24 && r.d < lake.d + lake.rd + 5; i++) {
          step(r, {}, snow, 1 / 90);
          if (ice(r.x, r.d)) crossed = true;
        }
        assert.ok(crossed && r.d > lake.d + lake.rd);
        assert.equal(r.hits, 0);
      }
    },
  );
  test(sport + " has longer braking and a wider turn on ice", () => {
    const sample = (x, d) => {
      const r = Object.assign(newRun(false, undefined, sport), {
        x,
        d,
        speed: 14,
      });
      for (let i = 0; i < 40; i++)
        step(r, { brake: true, left: true }, 0, 1 / 90);
      return r;
    };
    const slick = sample(lake.x, lake.d),
      packed = sample(0, 0);
    assert.ok(slick.speed > packed.speed + 2);
    assert.ok(Math.abs(slick.turn) < Math.abs(packed.turn));
  });
}
