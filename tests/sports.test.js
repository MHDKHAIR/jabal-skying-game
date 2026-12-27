import assert from "node:assert/strict";
import test from "node:test";
import { newRun, step, recover } from "../src/run.js";
import { launch, rings } from "../src/flight.js";
import { finish, surface } from "../src/mountain.js";
import { check, load } from "../src/progress.js";
import { destinations, setTravel, board, travelTo } from "../src/resort.js";
import { skiers, createSkier } from "../src/skier.js";
import { skeleton, makeMotion } from "../src/motion.js";
import { fallPose } from "../src/fall.js";

const dt = 1 / 90;
function create(sport, park = false) {
  if (sport !== "wing") return newRun(park, skiers[0], sport);
  const r = newRun(false, skiers[0]);
  travelTo(
    r,
    destinations.findIndex((p) => p.name === "West Cliff"),
  );
  assert.ok(launch(r));
  return r;
}
for (const snow of [0, 1]) {
  const label = snow ? "snowy" : "clear";
  test(
    label + " wingsuit course can be flown entirely through the centres",
    () => {
      const r = create("wing");
      for (let i = 0; i < 190 * 90 && !r.flightResult; i++) {
        const ring = rings[r.ringIndex];
        // Anticipate the time needed to level out after banking.
        const dx = ring
          ? ring.x - r.x - (r.turn * 0.37 + r.lean * 0.17) * r.speed
          : 0;
        const y = surface(r.x, r.d) + r.jump;
        step(
          r,
          {
            left: dx < -0.75,
            right: dx > 0.75,
            brake: y < 43 - 0.29 * r.d - 0.25,
          },
          snow,
          dt,
        );
      }
      assert.ok(r.flightResult.complete && !r.rescued);
      assert.equal(r.d, finish);
      assert.equal(r.canopy, 0);
      assert.equal(r.bags, 1);
      assert.equal(r.sport, "ski");
      assert.equal(r.jump, 0);
      assert.equal(r.speed, 0);
      assert.equal(r.rings, 12);
      assert.equal(r.precision, 12);
      assert.equal(r.flightScore, 3000);
      const p = load();
      check(r, p);
      assert.deepEqual(p.earned, [18, 19, 20]);
    },
  );
  test(label + " snowboard park supports a backflip off every kicker", () => {
    const r = create("board", true);
    for (let i = 0; i < 240 * 90 && !r.parkResult; i++) {
      if (!r.air) r.pending = "back";
      step(r, {}, snow, dt);
    }
    assert.equal(r.parkResult.score, r.score);
    assert.equal(r.launches, 12);
    assert.equal(r.flips, 12);
    assert.equal(r.landed, 12);
    assert.equal(r.hits, 0);
    const p = load();
    check(r, p);
    assert.ok(p.earned.includes(16) && p.earned.includes(17));
    assert.ok(p.earned.every((i) => i < 18));
  });
}
test("diving gains speed and loses altitude compared to pulling up", () => {
  const dive = create("wing"),
    lift = create("wing");
  for (let i = 0; i < 120; i++) {
    step(dive, {}, 0, dt);
    step(lift, {}, 0, dt);
  }
  for (let i = 0; i < 90; i++) {
    step(dive, { push: true }, 0, dt);
    step(lift, { brake: true }, 0, dt);
  }
  assert.ok(dive.speed > lift.speed + 3);
  assert.ok(dive.jump < lift.jump - 7);
});
test("the reserve prevents a low flight from finishing the course or earning downhill XP", () => {
  const r = create("wing");
  assert.equal(setTravel(r, "boots"), false);
  assert.equal(travelTo(r, 1), false);
  assert.equal(board(r, 1), false);
  const resets = r.resets;
  recover(r);
  assert.equal(r.resets, resets);
  for (let i = 0; i < 90 * 20 && !r.flightResult; i++)
    step(r, { push: true }, 0, dt);
  assert.ok(r.flightResult && r.rescued && r.d < finish);
  assert.equal(r.jump, 0);
  assert.equal(r.distance, 0);
  assert.deepEqual(check(r, load()), []);
});
test("a ring scores only once when passing its edge, and zero beyond it", () => {
  for (const [x, score] of [
    [0, 250],
    [8.99, 100],
    [9.01, 0],
  ]) {
    const r = create("wing"),
      ring = rings[0];
    r.d = ring.d - 0.1;
    r.x = ring.x + x;
    r.jump = ring.y + 0.029 - surface(r.x, r.d);
    for (let i = 0; i < 5; i++) step(r, {}, 0, dt);
    assert.equal(r.ringIndex, 1);
    assert.equal(r.flightScore, score);
  }
});
function bindings(pose) {
  const [a, b] = pose.sides.map((s) =>
    s.foot
      .clone()
      .sub(pose.board)
      .applyQuaternion(pose.boardRotation.clone().invert()),
  );
  assert.ok(Math.abs(a.z + 0.273) < 1e-6 && Math.abs(b.z - 0.273) < 1e-6);
  assert.ok(Math.abs(a.x) + Math.abs(b.x) < 1e-6);
}
test("braking turns the board sideways while both feet stay fixed", () => {
  const r = create("board");
  const motion = makeMotion();
  for (let i = 0; i < 28; i++) {
    step(r, { brake: true }, 0, dt);
    bindings(skeleton(r.style, r, motion(r, { brake: true }, dt)));
  }
  assert.ok(r.skid > 0.75 && r.speed < 2);
  assert.equal(setTravel(r, "tour"), false);
  assert.equal(setTravel(r, "boots"), true);
  assert.equal(r.skid, 0);
  assert.equal(setTravel(r, "ski"), true);
});
test("a snowboard stays connected during a tree impact and recovery", () => {
  const r = Object.assign(create("board"), { x: 16, d: 21.85, speed: 18 });
  step(r, {}, 0, dt);
  assert.ok(r.fall);
  assert.equal(r.fall.points.nose0, undefined);
  assert.equal(r.fall.points.pole0, undefined);
  for (let i = 0; i < 270 && r.fall; i++) {
    bindings(fallPose(r.fall, r.style.scale));
    step(r, {}, 0, dt);
  }
  assert.equal(r.fall, null);
  assert.equal(r.sport, "board");
  assert.equal(r.hits, 1);
});
test("switching gear on one character clears ski, board and canopy meshes", () => {
  const player = createSkier(skiers[0]);
  const visible = () => {
    const names = [];
    player.root.traverseVisible((o) => names.push(o.name));
    return names;
  };
  const r = create("board");
  player.pose(r, {}, 0);
  assert.ok(visible().includes("Snowboard"));
  assert.ok(!visible().includes("Pole and glove"));
  assert.ok(!visible().includes("Ski and binding"));
  setTravel(r, "boots");
  player.pose(r, {}, dt);
  assert.ok(visible().includes("Snowboard"));
  r.carry = false;
  player.pose(r, {}, dt);
  assert.ok(!visible().includes("Snowboard"));
  const w = create("wing");
  w.canopy = 1;
  player.pose(w, {}, 0);
  assert.ok(visible().includes("Ram air canopy"));
  player.pose(create("ski"), {}, 0);
  assert.ok(!visible().includes("Ram air canopy"));
  assert.ok(!visible().includes("Snowboard"));
  assert.equal(visible().filter((s) => s === "Ski and binding").length, 2);
});
