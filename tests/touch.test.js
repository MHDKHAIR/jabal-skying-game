import test from "node:test";
import assert from "node:assert/strict";
import { cameraGesture, padInput, swipeTrick } from "../src/touch.js";
import { newRun, step } from "../src/run.js";
import { destinations, travelTo } from "../src/resort.js";

test("thumb pad has a neutral centre, gentle corrections and full lock at either end", () => {
  assert.deepEqual(padInput(0.12, -1, false), { steer: 0, walk: 0 });
  const half = padInput(0.5, 0, false).steer;
  assert.ok(half > 0 && half < 0.5);
  assert.equal(padInput(-0.5, 0, false).steer, -half);
  assert.equal(padInput(2, 0, false).steer, 1);
  assert.deepEqual(padInput(-1, -1, true), { steer: -1, walk: 1 });
  assert.equal(padInput(0, 1, true).walk, -1);
});

test("partial steering works on both sports, on foot and in the air", () => {
  function turn(sport, keys) {
    const r = newRun();
    if (sport === "wing") {
      travelTo(
        r,
        destinations.findIndex((d) => d.name === "West Cliff"),
      );
      step(r, { launch: true }, 0, 1 / 90);
      assert.equal(r.sport, "wing");
    } else if (sport === "boots") r.travel = "boots";
    else r.sport = sport;
    for (let i = 0; i < 25; i++) step(r, keys, 0, 1 / 90);
    return r.turn;
  }
  for (const sport of ["ski", "board", "boots", "wing"]) {
    const full = turn(sport, { right: true });
    const half = turn(sport, { steer: 0.5 });
    assert.ok(half > 0 && half < full, sport);
    assert.equal(turn(sport, { steer: 1 }), full);
  }
});

test("pinch uses relative distance and ignores the last finger until release", () => {
  const g = cameraGesture();
  assert.ok(g.start(1, 100, 100, true));
  assert.equal(g.move(1, 101, 102), undefined);
  assert.ok(g.start(2, 300, 100, true));
  assert.equal(g.start(3, 400, 100, true), false);
  assert.equal(g.move(3, 390, 100), undefined);
  assert.deepEqual(g.move(2, 200, 100), { factor: 2 });
  assert.deepEqual(g.move(2, 300, 100), { factor: 0.5 });
  g.end(1);
  assert.equal(g.move(2, 200, 150), undefined);
  g.end(2);
  g.start(4, 200, 200, true);
  assert.deepEqual(g.move(4, 220, 201), { dx: 20, dy: 1 });
});

test("small drifts leave Jump alone and intentional swipes choose one trick", () => {
  assert.equal(swipeTrick(11, -8), null);
  assert.equal(swipeTrick(3, -40), "front");
  assert.equal(swipeTrick(-2, 38), "back");
  assert.equal(swipeTrick(-40, 2), "leftSpin");
  assert.equal(swipeTrick(50, -12), "rightSpin");
});
