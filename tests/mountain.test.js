import test from "node:test";
import assert from "node:assert/strict";
import { newPlayerRun, step } from "../src/run.js";
import { canLaunch, rings } from "../src/flight.js";
import {
  advanceLift,
  board,
  destinations,
  setTravel,
  swapGear,
  travelTo,
} from "../src/resort.js";
import { finish, gates, lips, park, surface } from "../src/mountain.js";
import { load, recordResults } from "../src/progress.js";
import { recorder, sample } from "../src/replay.js";
import { snapshot } from "../src/suspension.js";

const dt = 1 / 90;
function tick(r, k = {}, n = 1) {
  for (let i = 0; i < n; i++) step(r, k, 0, dt);
}
function visit(r, name) {
  assert.ok(
    travelTo(
      r,
      destinations.findIndex((p) => p.name === name),
    ),
  );
}

for (const sport of ["ski", "board"]) {
  test(
    sport + " launches only on request above 80 km/h and keeps momentum",
    () => {
      for (const kmh of [79.99, 80, 80.01]) {
        const r = Object.assign(newPlayerRun(false, undefined, sport), {
          speed: kmh / 3.6,
          turn: 0.33,
          d: 140,
          time: 94,
        });
        assert.equal(canLaunch(r), kmh > 80);
        tick(r, { launch: true });
        if (kmh <= 80) {
          assert.equal(r.sport, sport);
          assert.equal(r.bags, 2);
          continue;
        }
        assert.equal(r.sport, "wing");
        assert.equal(r.speed, kmh / 3.6);
        assert.equal(r.turn, 0.33);
        tick(r, {}, 270);
        assert.ok(r.jump > 16 && !r.canopy);
        assert.equal(r.bags, 2);
        tick(r, { jump: true });
        assert.equal(r.bags, 1);
        for (let i = 0; i < 1800 && r.sport === "wing"; i++) tick(r);
        assert.equal(r.sport, sport);
        assert.equal(r.travel, "ski");
        assert.equal(r.bags, 1);
        const d = r.d;
        tick(r);
        assert.ok(r.d > d);
      }
      const r = Object.assign(newPlayerRun(false, undefined, sport), {
        speed: 26,
      });
      tick(r, { jump: true });
      assert.ok(r.air && !canLaunch(r));
      assert.equal(r.sport, sport);
    },
  );
}
test("both deployments and touchdown rewind without changing the live session", () => {
  const r = newPlayerRun(),
    tape = recorder();
  visit(r, "West Cliff");
  swapGear(r);
  r.score = 750;
  const record = (k = {}, n = 1) => {
    for (let i = 0; i < n; i++) {
      tick(r, k);
      tape.record(r, k);
    }
  };
  record();
  record({ launch: true });
  record({}, 135);
  record({ jump: true });
  record({}, 60);
  record({ jump: true });
  assert.ok(!r.canopy && r.bags === 1);
  record({}, 50);
  record({ jump: true });
  assert.ok(r.canopy && !r.bags);
  record({ jump: true });
  assert.ok(r.canopy && !r.bags);
  while (r.sport === "wing" && r.time < 19) record();
  assert.equal(r.sport, "ski");
  assert.equal(r.score, 750);
  assert.equal(r.bags, 0);
  assert.ok(r.d > 100 && r.d < finish);
  const live = structuredClone(r),
    frames = tape.clip();
  const changes = frames.flatMap(({ r }, i) => {
    const prev = frames[i - 1]?.r;
    if (!prev || prev.sport !== r.sport || !!prev.canopy !== !!r.canopy) {
      if (prev) assert.equal(sample(frames, i - 0.5).r, prev);
      return [[r.sport, !!r.canopy, r.bags]];
    }
    return [];
  });
  assert.deepEqual(changes, [
    ["board", false, 2],
    ["wing", false, 2],
    ["wing", true, 1],
    ["wing", false, 1],
    ["wing", true, 0],
    ["ski", false, 0],
  ]);
  for (let i = frames.length - 1; i >= 0; i -= 0.5) sample(frames, i);
  assert.deepEqual(r, live);
  setTravel(r, "boots");
  swapGear(r);
  visit(r, "East Cliff");
  tick(r, { launch: true });
  assert.equal(r.sport, "board");
  visit(r, "Summit");
  assert.equal(r.bags, 0);
  assert.ok(board(r, 1));
  advanceLift(r, 30);
  assert.equal(r.bags, 0);
  assert.ok(board(r, 0));
  advanceLift(r, 30);
  assert.equal(r.bags, 2);
});
test("auto-open consumes a bag, the final canopy stays open and overhead gates cannot score", () => {
  const r = newPlayerRun(),
    profile = load();
  tick(r);
  r.speed = 27;
  r.d = finish - 65;
  r.gateIndex = gates.length;
  tick(r, { launch: true });
  tick(r, {}, 250);
  assert.ok(r.canopy && r.bags === 1);
  const before = snapshot(r);
  tick(r, {}, 900);
  assert.ok(r.flightResult.complete);
  assert.equal(r.downhillResult, undefined);
  assert.equal(recordResults(profile, before, r).length, 1);
  assert.equal(profile.skiTime4800, 0);
  assert.equal(profile.boardTime4800, 0);
  visit(r, "West Cliff");
  tick(r, { launch: true });
  for (let i = 0; i < 900 && !r.canopy; i++) tick(r, { push: true });
  assert.ok(r.rescued && r.canopy && !r.bags);
  tick(r, { jump: true });
  assert.ok(r.canopy);
  tick(r, {}, 900);
  assert.equal(r.passed, 0);
  assert.equal(r.gateIndex, gates.filter((g) => g.d <= r.d).length);
});
test("a park jump and an aerial ring have separate scores and cannot create a downhill result", () => {
  const r = newPlayerRun(),
    profile = load();
  visit(r, park.name);
  setTravel(r, "ski");
  r.pending = "back";
  tick(r, {}, 720);
  assert.ok(r.parkScore > 0);
  const before = snapshot(r);
  r.speed = 26;
  tick(r, { launch: true });
  assert.equal(recordResults(profile, before, r).length, 1);
  assert.equal(profile.parkBest, r.parkScore);
  const ring = rings[r.ringIndex];
  assert.ok(ring.d > r.d);
  r.x = ring.x;
  r.d = ring.d - 0.1;
  r.jump = ring.y - surface(r.x, r.d);
  tick(r);
  assert.equal(r.flightScore, 250);
  assert.equal(r.score, profile.parkBest);
  assert.equal(r.parkScore, profile.parkBest);
  const flying = snapshot(r);
  r.d = finish - 0.1;
  tick(r, {}, 900);
  assert.equal(r.lipIndex, lips.length);
  assert.equal(r.downhillResult, undefined);
  assert.equal(recordResults(profile, flying, r).length, 1);
  assert.equal(profile.flightBest, 250);
  assert.equal(profile.skiTime4800, 0);
  assert.deepEqual(recordResults(profile, snapshot(r), r), []);
});

test("the next descent starts a fresh clock and preserves separate ski and board records", () => {
  const r = newPlayerRun(),
    profile = load();
  profile.best = 1;
  const finishRide = () => {
    r.d = finish - 0.01;
    r.x = 0;
    r.speed = 20;
    const before = snapshot(r);
    tick(r);
    return recordResults(profile, before, r);
  };
  tick(r, {}, 90);
  assert.equal(finishRide().length, 1);
  const skiTime = profile.skiTime4800;
  assert.equal(skiTime, r.time);
  assert.equal(profile.best, 1);
  visit(r, "Alpine Village");
  setTravel(r, "ski");
  assert.deepEqual(finishRide(), []);
  assert.equal(profile.skiTime4800, skiTime);
  visit(r, "Slalom");
  swapGear(r);
  tick(r, {}, 450);
  setTravel(r, "ski");
  tick(r, {}, 45);
  assert.equal(finishRide().length, 1);
  assert.ok(Math.abs(profile.boardTime4800 - 46 * dt) < 1e-8);
  assert.equal(profile.skiTime4800, skiTime);
});
