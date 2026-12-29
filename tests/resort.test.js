import test from "node:test";
import assert from "node:assert/strict";
import { Group, Matrix4, Vector3 } from "three";
import { newRun, step, recover } from "../src/run.js";
import {
  advanceLift,
  board,
  cable,
  destinations,
  discoverySites,
  nearby,
  routes,
  setTravel,
  stations,
  travelTo,
  blocked,
} from "../src/resort.js";
import { finish, height, line, trees, lake } from "../src/mountain.js";
import { createSkier, skiers } from "../src/skier.js";
import { bootprints, tracks } from "../src/tracks.js";
import { check } from "../src/progress.js";

const dt = 1 / 90;
function move(r, keys, seconds) {
  for (let n = 0; n < seconds * 90; n++) step(r, keys, 0, dt);
}
for (const travel of ["tour", "boots"]) {
  test(
    travel + " can stop, walk uphill, turn around, and descend again",
    () => {
      const r = newRun();
      r.d = 25;
      assert.ok(setTravel(r, travel));
      move(r, {}, 1);
      assert.equal(r.d, 25);
      move(r, { brake: true }, 2);
      assert.ok(r.d < 24);
      move(r, {}, 1);
      const d = r.d;
      move(r, { right: true }, Math.PI / (travel === "tour" ? 1.87 : 2.35));
      assert.ok(Math.cos(r.turn) < -0.999);
      move(r, { push: true, jump: true }, 2);
      assert.ok(r.d < d - 1);
      assert.equal(r.air, null);
      assert.equal(r.distance, 0);
      assert.equal(r.score, 0);
      recover(r);
      assert.equal(r.speed, 0);
      assert.equal(r.travel, travel);
      assert.ok(setTravel(r, "ski"));
      const start = r.d;
      move(r, {}, 2);
      assert.ok(r.d > start);
    },
  );
}
test("a jump cannot be cancelled by using the map or removing skis", () => {
  const r = newRun();
  step(r, { jump: true }, 0, dt);
  assert.ok(r.air);
  assert.equal(setTravel(r, "boots"), false);
  assert.equal(travelTo(r, 1), false);
  assert.equal(r.travel, "ski");
});

test("both boards are horizontal across the lumbar pack on every outfit", () => {
  for (const style of skiers) {
    const { root, pose } = createSkier(style);
    const r = newRun();
    setTravel(r, "boots");
    for (const turn of [0, 0.72, Math.PI]) {
      r.turn = turn;
      move(r, { push: true }, 0.38);
      pose(r, {}, dt);
      root.rotation.y = -r.turn;
      root.updateMatrixWorld();
      const rack = root.getObjectByName("Lumbar ski carrier");
      const pelvis = root.getObjectByName("Pelvis");
      assert.ok(rack.visible && rack.position.z > pelvis.position.z + 0.24);
      assert.ok(Math.abs(rack.position.y - pelvis.position.y) < 0.14);
      const skis = rack.children.filter((n) => n.name === "Ski and binding");
      assert.equal(skis.length, 2);
      for (const ski of skis) {
        const axis = new Vector3(0, 0, 1).transformDirection(ski.matrixWorld);
        assert.ok(Math.abs(axis.y) < 1e-7);
        assert.ok(ski.visible);
      }
      assert.equal(
        root.children.filter((n) => n.name === "Ski boot").length,
        2,
      );
    }
    r.carry = false;
    pose(r, {}, dt);
    assert.equal(root.getObjectByName("Lumbar ski carrier").visible, false);
    setTravel(r, "tour");
    pose(r, {}, dt);
    const boards = root.children.filter((n) => n.name === "Ski and binding");
    assert.equal(boards.length, 2);
    for (const board of boards)
      assert.ok(board.visible && board.position.y < 0.2);
  }
});
test("boots leave discrete prints instead of ski grooves", () => {
  const scene = new Group();
  const print = bootprints(scene, height),
    trace = tracks(scene, height);
  const r = newRun();
  setTravel(r, "boots");
  for (let i = 0; i < 270; i++) {
    step(r, { push: true }, 0, dt);
    print(r, 1);
    trace(r, 0);
  }
  assert.ok(scene.children[0].count >= 8);
  assert.equal(scene.children[1].geometry.drawRange.count, 0);
  const n = scene.children[0].count;
  setTravel(r, "tour");
  for (let i = 0; i < 90; i++) {
    step(r, { push: true }, 0, dt);
    print(r, 1);
    trace(r, 0);
  }
  assert.equal(scene.children[0].count, n);
  assert.ok(scene.children[1].geometry.drawRange.count > 0);
});

test("boot impressions follow the planted foot, deepen in powder and stop on ice", () => {
  const scene = new Group();
  const floor = (x, d) => 0.3 * x - 0.4 * d;
  const print = bootprints(scene, floor);
  const marks = scene.getObjectByName("Bootprints");
  const r = Object.assign(newRun(), { travel: "boots", gait: 1 });
  function plant(beat) {
    r.stride = beat * Math.PI;
    r.d = beat * 0.65;
    print(r);
  }
  plant(0);
  plant(1);
  r.depth = 0.6;
  plant(2);
  const right = new Matrix4(),
    left = new Matrix4();
  marks.getMatrixAt(0, right);
  marks.getMatrixAt(1, left);
  assert.ok(right.elements[12] > 0 && left.elements[12] < 0);
  assert.ok(left.elements[5] > right.elements[5] * 3);
  assert.ok(marks.geometry.attributes.position.array.some((v) => v > 0.5));
  for (const matrix of [right, left]) {
    const p = new Vector3(0.04, 0, -0.08).applyMatrix4(matrix);
    assert.ok(Math.abs(p.y - floor(p.x, -p.z) - 0.005) < 1e-6);
  }
  plant(1);
  const reverse = new Matrix4();
  marks.getMatrixAt(2, reverse);
  assert.ok(reverse.elements[12] < 0);
  print({ ...r, ...lake, stride: 0 });
  assert.equal(marks.count, 3);
  for (let i = 0; i < 410; i++) plant(i);
  assert.equal(marks.count, 384);
  print.reset();
  assert.equal(marks.count, 0);
});

test("gondolas travel only between adjacent stations and never score descent distance", () => {
  const r = newRun();
  assert.ok(!board(r, 1));
  travelTo(r, 2);
  assert.equal(nearby(r), 2);
  assert.equal(board(r, 0), false);
  assert.ok(board(r, 1));
  move(r, { push: true }, 15);
  assert.ok(r.d > stations[1].d && r.d < stations[2].d);
  assert.ok(!setTravel(r, "ski"));
  assert.ok(!travelTo(r, 0));
  move(r, {}, 15.1);
  assert.equal(nearby(r), 1);
  assert.equal(r.walked, 0);
  assert.equal(r.distance, 0);
  assert.equal(r.passed, 0);
  assert.equal(r.rides, 1);
  const profile = { earned: [] };
  assert.deepEqual(check(r, profile), ["Above the pines  ·  +175 XP"]);
  assert.ok(board(r, 0));
  advanceLift(r, 30);
  assert.equal(nearby(r), 0);
  assert.deepEqual(check(r, profile), []);
  assert.equal(r.travel, "boots");
});
test("all map destinations are accessible and the cabin clears the terrain", () => {
  const profile = { discoveries: { zermatt: discoverySites.map((p) => p.id) } };
  for (const [i, p] of destinations.entries()) {
    const r = newRun();
    assert.ok(travelTo(r, i, profile));
    assert.ok(!blocked(p.x, p.d));
    assert.ok(!trees.some((t) => Math.hypot(t.x - p.x, t.d - p.d) < 1));
    assert.equal(r.travel, "boots");
    assert.equal(r.downhillStart, null);
  }
  for (let d = stations[0].d; d <= stations.at(-1).d; d++)
    for (const x of [34, 38]) assert.ok(cable(d) - height(x, d) > 4);
  assert.ok(travelTo(newRun(true), 2));
});
for (const [i, route] of routes.entries())
  test(route.name + " is skiable to the valley in both weathers", () => {
    for (const snow of [0, 1]) {
      const r = newRun();
      travelTo(r, i + stations.length);
      setTravel(r, "ski");
      for (let j = 0; j < 90 * 260 && r.travel === "ski"; j++) {
        const offset =
          line(r.d + r.speed * 0.38, route.lane) -
          r.x -
          r.turn * r.speed * 0.25;
        step(
          r,
          { left: offset < -0.45, right: offset > 0.45, tuck: true },
          snow,
          dt,
        );
      }
      assert.equal(r.hits, 0);
      assert.equal(r.d, finish);
      assert.equal(r.travel, "boots");
      assert.ok(r.downhillResult);
    }
  });
