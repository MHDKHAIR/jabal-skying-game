import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, PlaneGeometry } from "three";
import {
  park,
  upper,
  line,
  powderDepth,
  trailOffset,
} from "../src/mountain.js";
import { newRun, recover, step } from "../src/run.js";
import { check, xp } from "../src/progress.js";
import { tracks } from "../src/tracks.js";
import { snowTile } from "../src/snow.js";
import { meshHeight } from "../src/landscape.js";

test("all trails stay packed, with deeper drifts under snowfall", () => {
  for (let d = 0; d < upper; d += 19)
    for (const lane of [-1, 0, 1]) {
      const x = line(d, lane);
      assert.ok(Math.abs(trailOffset(x, d)) < 1e-8);
      for (const side of [-1, 1]) {
        assert.equal(powderDepth(x + side * 8, d, 1), 0);
        const a = powderDepth(x + side * 16, d, 0);
        assert.ok(a > 0.1 && a < 0.42);
        assert.ok(Math.abs(powderDepth(x + side * 16, d, 1) - a - 0.16) < 1e-9);
        assert.equal(powderDepth(park.x + side * 11, park.d + d * 0.9, 1), 0);
      }
    }
});

test("in loose snow skis sink less at speed, meet more drag and turn more slowly", () => {
  function sample(x, speed) {
    const r = Object.assign(newRun(true), {
      x: park.x + x,
      speed,
      invincible: 1,
    });
    for (let i = 0; i < 9; i++) step(r, { right: true }, 1, 1 / 90);
    return r;
  }
  const packed = sample(0, 20),
    fast = sample(16, 20),
    slow = sample(16, 5);
  assert.equal(packed.sink, 0);
  assert.ok(fast.sink > 0 && fast.sink < slow.sink);
  assert.ok(fast.speed < packed.speed && fast.turn < packed.turn);
  assert.ok(fast.offPiste > 0);
  assert.equal(packed.offPiste, 0);
  recover(fast);
  assert.equal(fast.depth, 0);
  assert.equal(fast.sink, 0);
});

test("airborne distance is excluded from powder achievements", () => {
  const r = Object.assign(newRun(true), { x: park.x + 16, offPiste: 149.99 });
  step(r, { jump: true }, 1, 1 / 90);
  assert.ok(r.air);
  for (let i = 0; i < 45; i++) step(r, {}, 1, 1 / 90);
  assert.equal(r.powder, 0);
  assert.equal(r.offPiste, 149.99);
  assert.equal(r.sink, 0);
  for (let i = 0; i < 100; i++) step(r, {}, 1, 1 / 90);
  assert.ok(r.offPiste > 150);
  const profile = { earned: [1] };
  const before = xp(profile);
  assert.deepEqual(check(r, profile), ["Fresh lines  ·  +250 XP"]);
  assert.deepEqual(check(r, profile), []);
  assert.equal(xp(profile) - before, 250);
});

test("both triangles of a nonuniform snow cell agree with the rendered plane", () => {
  const grid = new PlaneGeometry(4, 3);
  const { position } = grid.attributes;
  for (const [i, y] of [2, 3, 1, 7].entries()) position.setY(i, y);
  const data = { position, xs: [-2, 2], ds: [41, 44] };
  assert.equal(meshHeight(data, -2, 41), 1);
  assert.equal(meshHeight(data, 2, 44), 3);
  assert.equal(meshHeight(data, 0, 42.5), 2);
  assert.equal(meshHeight(data, -1, 43.25), 2);
  assert.equal(meshHeight(data, 1, 41.75), 4.5);
});

test("tracks follow the snow and break during jumps and resets, with bounded storage", () => {
  const scene = new Group(),
    trace = tracks(scene, (x, d) => -d * 0.29);
  const geo = scene.children[0].geometry;
  const r = newRun();
  const ride = () => {
    r.d += 0.2;
    trace(r, 0);
  };
  ride();
  ride();
  assert.equal(geo.drawRange.count, 12);
  const { position } = geo.attributes;
  for (let i = 0; i < 8; i++)
    assert.ok(
      Math.abs(position.getY(i) - position.getZ(i) * 0.29 - 0.009) < 1e-6,
    );
  r.air = {};
  ride();
  r.air = null;
  ride();
  recover(r);
  ride();
  assert.equal(geo.drawRange.count, 12);
  for (let i = 0; i < 500; i++) ride();
  assert.equal(geo.drawRange.count, 501 * 12);
  for (let i = 0; i < 1700; i++) ride();
  assert.equal(geo.drawRange.count, geo.index.count);
  assert.ok(position.array.every(Number.isFinite));
});

test("relief texture is repeatable and contains both positive and negative slopes", () => {
  const map = snowTile();
  assert.deepEqual(map, snowTile());
  assert.equal(map.length, 256 * 256 * 4);
  for (let c = 0; c < 3; c++) {
    assert.ok(map.some((n, i) => i % 4 === c && n < 96));
    assert.ok(map.some((n, i) => i % 4 === c && n > 160));
  }
});
