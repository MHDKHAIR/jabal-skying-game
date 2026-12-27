import { test } from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { newPlayerRun, newRun, step, crash, recover } from "../src/run.js";
import {
  setTravel,
  swapGear,
  travelTo,
  board,
  walkable,
  stations,
} from "../src/resort.js";
import { nearestGear, collectGear, pickupReach } from "../src/recovery.js";
import { riderProfile, riderImpact, traffic } from "../src/traffic.js";
import { trafficView } from "../src/trafficView.js";
import { activityLevels, activityKey, presets } from "../src/quality.js";
import { snapshot, interpolate } from "../src/suspension.js";
import { recorder, sample, impacts } from "../src/replay.js";
import { skiers, createSkier } from "../src/skier.js";
import { height, finish, inPark, cliffs } from "../src/mountain.js";

const dt = 1 / 90;
const advance = (r, n) => {
  for (let i = 0; i < n; i++) step(r, {}, r.snow, dt);
};
function approach(sport, id = 0) {
  const r = newPlayerRun(false, skiers[1], sport),
    move = traffic(60);
  r.traffic = move(r);
  const target = r.traffic.riders.find((a) => a.id === id);
  Object.assign(r, { x: target.x, d: target.d - 1.02, speed: 29 });
  for (let tick = 0; tick < 20 && !r.fall; tick++) {
    const before = snapshot(r);
    step(r, {}, 0, dt);
    r.traffic = move(r, before);
  }
  return { r, move };
}

test("mountain activity saves valid levels and the normal population has four skill groups", () => {
  assert.deepEqual(activityLevels, {
    private: 0,
    quiet: 150,
    normal: 225,
    busy: 300,
  });
  assert.equal(activityKey("bad"), "normal");
  assert.equal(activityKey("private"), "private");
  assert.equal(traffic(0)(newPlayerRun()).riders.length, 0);
  const profiles = Array.from({ length: 60 }, (_, id) => riderProfile(id));
  assert.equal(profiles.filter((a) => a.sport === "ski").length, 34);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => profiles.filter((a) => a.level === i).length),
    [16, 22, 14, 8],
  );
  const run = newPlayerRun();
  for (const count of [150, 225, 300]) {
    const world = traffic(count),
      ids = new Set();
    for (let d = 0; d <= finish; d += 100) {
      run.d = d;
      run.resets++;
      for (const a of world(run).riders) {
        ids.add(a.id);
        assert.ok(!inPark(a.x, a.d));
        for (const p of cliffs)
          assert.ok(Math.hypot(a.d - p.d, a.x - p.x) > 12);
      }
    }
    assert.equal(ids.size, count);
  }
});

for (const sport of ["ski", "board"]) {
  for (const id of [0, 3])
    test(
      sport +
        " contact with AI " +
        riderProfile(id).sport +
        " causes two falls with one impact",
      () => {
        const { r, move } = approach(sport, id);
        assert.equal(r.hits, 1);
        assert.ok(r.fall);
        const other = r.traffic.riders.find((a) => a.id === id);
        assert.ok(other.fall);
        assert.equal(other.state, "crash");
        const points = r.score,
          dist = r.distance;
        for (let i = 0; i < 360; i++) {
          const before = snapshot(r);
          step(r, {}, 0, dt);
          r.traffic = move(r, before);
        }
        assert.equal(r.hits, 1);
        assert.ok(r.fall);
        assert.equal(r.score, points);
        assert.equal(r.distance, dist);
        assert.ok(!r.traffic.riders.find((a) => a.id === id).fall);
      },
    );
  test(
    sport +
      " waits indefinitely for input, stands in boots and requires every loose item",
    () => {
      const { r } = approach(sport);
      advance(r, 360);
      const fallen = r.fall;
      advance(r, 540);
      assert.equal(r.fall, fallen);
      assert.equal(setTravel(r, "boots"), false);
      recover(r);
      advance(r, 1);
      assert.ok(r.rising);
      assert.equal(r.travel, "boots");
      assert.equal(r.carry, false);
      assert.equal(collectGear(r), false);
      const rig = createSkier(r.style);
      for (let i = 0; i < 130; i++) {
        rig.pose(r, {}, dt);
        rig.root.updateMatrixWorld();
        rig.root.traverse((o) =>
          assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
        );
        step(r, { push: true }, 0, dt);
      }
      assert.ok(!r.stun && !r.rising);
      assert.equal(r.dropped.length, sport === "board" ? 1 : 2);
      assert.equal(collectGear(r), false);
      const initial = r.dropped;
      while (r.dropped) {
        const start = r.x;
        recover(r);
        assert.equal(r.x, start);
        assert.equal(setTravel(r, "ski"), false);
        assert.equal(setTravel(r, "tour"), false);
        assert.equal(swapGear(r), false);
        assert.equal(travelTo(r, 0), false);
        assert.equal(board(r, 1), false);
        const { gear } = nearestGear(r);
        assert.ok(walkable({ treeIndex: 0 }, gear.x, gear.d));
        for (
          let tick = 0;
          tick < 1300 && nearestGear(r).range > pickupReach;
          tick++
        ) {
          const { angle } = nearestGear(r);
          r.turn += angle;
          step(r, { push: true, tuck: true }, 0, dt);
        }
        assert.ok(collectGear(r));
        assert.equal(r.travel, "boots");
      }
      assert.equal(initial.length, sport === "board" ? 1 : 2);
      assert.equal(r.carry, true);
      assert.ok(setTravel(r, "ski"));
    },
  );
}

test("skiers and snowboarders leaving stations stagger their breaks and resume downhill", () => {
  const distances = [];
  for (const [i, id] of [5, 10, 15].entries()) {
    const r = newPlayerRun(),
      move = traffic(30);
    r.d = stations[i].d;
    let rider = move(r).riders.find((a) => a.id === id);
    const start = rider.d;
    function advanceRider() {
      // Follow outside the range that triggers falls and avoidance.
      r.d = rider.d + 120;
      const time = r.time;
      r.time += dt;
      rider = move(r, { time }).riders.find((a) => a.id === id);
    }
    while (rider.state !== "rest" && r.time < 150) advanceRider();
    assert.equal(rider.state, "rest");
    const stoppedAt = rider.d;
    distances.push(stoppedAt - start);
    // Allow the longest scheduled break (9 s) and one second to accelerate.
    for (let i = 0; i < 10 * 90; i++) advanceRider();
    assert.equal(rider.state, "ride");
    assert.ok(rider.d > stoppedAt + 0.5);
    assert.equal(rider.seat, 0);
  }
  // The first stops should vary by more than just braking distance.
  assert.ok(Math.max(...distances) - Math.min(...distances) > 50);
});

test("relative sweeps ignore overhead jumps, lift travel, wingsuits and resets", () => {
  for (const props of [
    { jump: 3 },
    { ride: {} },
    { sport: "wing" },
    { resets: 1 },
    { invincible: 1 },
  ]) {
    const r = Object.assign(newPlayerRun(), props),
      a = newRun();
    assert.equal(riderImpact(r, { ...r, resets: 0 }, a, 0, 0), false);
    assert.equal(r.fall, null);
  }
  const r = Object.assign(newPlayerRun(), { x: 1.3 }),
    a = newRun();
  assert.ok(riderImpact(r, { ...r, x: -1.3 }, a, 0, 0));
});

test("a park landing or tree crash accepts a queued stand request and cannot skip pickup", () => {
  for (const park of [false, true]) {
    const r = newPlayerRun(park, skiers[0]);
    if (park) crash(r, "Hard landing", 16);
    else {
      Object.assign(r, { x: 16, d: 21.85, speed: 18 });
      step(r, {}, 0, dt);
    }
    assert.ok(r.fall);
    recover(r);
    assert.ok(r.fall);
    advance(r, 400);
    assert.equal(r.travel, "boots");
    assert.ok(r.dropped);
    assert.equal(r.hits, 1);
  }
});

test("replay retains the AI fall, stand animation and dropped gear independently of live play", () => {
  const { r, move } = approach("board"),
    tape = recorder();
  const point = r.traffic.riders[0].fall.points.hips.clone();
  for (let i = 0; i < 490; i++) {
    tape.record(r, {});
    if (i === 240) recover(r);
    const before = snapshot(r);
    step(r, {}, 0, dt);
    r.traffic = move(r, before);
  }
  const clip = tape.clip();
  assert.deepEqual(impacts(clip), [0]);
  assert.deepEqual(clip[0].r.traffic.riders[0].fall.points.hips, point);
  assert.ok(sample(clip, 277.5).r.rising);
  const gear = nearestGear(r).gear;
  r.x = gear.x;
  r.d = gear.d;
  assert.ok(collectGear(r));
  assert.equal(clip.at(-1).r.dropped.length, 1);
  assert.equal(r.dropped, null);
  const past = sample(clip, 100.5).r;
  assert.ok(past.fall);
  assert.ok(interpolate(clip[250].r, clip[251].r, 0.5).rising);
});

test("visible AI riders stay on valid snow with bounded tracks and render across all presets", () => {
  const r = newPlayerRun(false, skiers[1]),
    move = traffic(300),
    scene = new Group(),
    draw = trafficView(scene, height);
  let prior;
  for (let i = 0; i < 90 * 65; i++) {
    r.sport = "wing";
    r.time = i * dt;
    r.d = r.time * 73;
    r.traffic = move(r, prior);
    prior = { time: r.time };
    if (i % 45) continue;
    for (const a of r.traffic.riders) {
      assert.ok(a.trail.length <= 90);
      assert.ok(!inPark(a.x, a.d));
      if (a.fall || a.jump) continue;
      assert.ok(
        walkable({ park: false, treeIndex: 0 }, a.x, a.d),
        a.id + " at " + a.x + ", " + a.d,
      );
    }
    if (i % 450) continue;
    for (const quality of Object.values(presets)) draw(r, quality);
    scene.updateMatrixWorld();
    scene.traverseVisible((o) => {
      assert.ok(o.matrixWorld.elements.every(Number.isFinite));
      if (o.isInstancedMesh) assert.ok(o.count <= o.instanceMatrix.count);
    });
  }
});
