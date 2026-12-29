import test from "node:test";
import assert from "node:assert/strict";
import {
  eastLimit,
  finish,
  kestrel,
  line,
  saddleX,
  surface,
} from "../src/mountain.js";
import { destinations, setTravel, travelTo } from "../src/resort.js";
import { newPlayerRun, recover, step } from "../src/run.js";
import { collectGear } from "../src/recovery.js";
import { check } from "../src/progress.js";

function visit(name, sport = "ski") {
  const r = newPlayerRun(false, undefined, sport);
  assert.ok(
    travelTo(
      r,
      destinations.findIndex((p) => p.name === name),
    ),
  );
  return r;
}

const dt = 1 / 90;
test("walking skis can climb from Eagle Ridge to Kestrel Peak in one session", () => {
  const r = visit("Eagle Ridge");
  assert.ok(setTravel(r, "tour"));
  const resets = r.resets;
  const start = surface(r.x, r.d);
  // Turn east, then climb across the saddle without using the map again.
  while (r.turn < Math.PI / 2 && r.time < 2) step(r, { right: true }, 1, dt);
  while (r.x < kestrel.x && r.time < 140)
    step(r, { push: true, tuck: true }, 1, dt);
  assert.ok(Math.hypot(r.x - kestrel.x, r.d - kestrel.d) < 1);
  assert.ok(surface(r.x, r.d) - start > 45);
  assert.equal(r.resets, resets);
});

for (const snow of [0, 1]) {
  const weather = snow ? "snow" : "sun";
  for (const sport of ["ski", "board"]) {
    test(`${sport} traverses from Kestrel onto Eagle Ridge in ${weather}`, () => {
      const r = visit(kestrel.name, sport);
      assert.deepEqual(check(r, { earned: [] }), []);
      assert.ok(setTravel(r, "ski"));
      const resets = r.resets;
      const turnEnd = 12 + (snow ? 16 : 12);
      for (let i = 0; i < (turnEnd + 3) * 90; i++) {
        step(r, { left: i >= 12 * 90 && i < turnEnd * 90 }, snow, dt);
      }
      assert.ok(Math.abs(r.x - line(r.d, 2)) < 10);
      assert.equal(r.depth, 0);
      assert.ok(r.speed > 10);
      assert.equal(r.hits, 0);
      assert.equal(r.resets, resets);
      assert.equal(r.downhillStart, null);
    });
  }
  test(`banking right from East Cliff lands on Kestrel in ${weather}`, () => {
    const r = visit("East Cliff");
    step(r, { launch: true }, snow, dt);
    assert.equal(r.sport, "wing");
    while (r.time < 15 && r.sport === "wing")
      step(r, { right: true }, snow, dt);
    assert.equal(r.landing.grade, "Touchdown");
    assert.equal(r.bags, 1);
    assert.ok(r.x > saddleX + 50 && r.x < kestrel.x);
    const d = r.d;
    for (let i = 0; i < 270; i++) step(r, {}, snow, dt);
    assert.ok(r.d > d + 15 && !r.hits);
  });
}

test("the open Kestrel glade reaches the valley without recording a resort time", () => {
  const r = visit(kestrel.name);
  assert.ok(setTravel(r, "ski"));
  while (r.travel === "ski" && r.time < 450) step(r, {}, 1, dt);
  assert.equal(r.d, finish);
  assert.equal(r.travel, "boots");
  assert.equal(r.hits, 0);
  assert.equal(r.x, kestrel.x);
  assert.ok(!r.downhillResult);
});

test("a missed trick on Kestrel leaves the board within walking distance", () => {
  const r = visit(kestrel.name, "board");
  assert.ok(setTravel(r, "ski"));
  for (let i = 0; i < 250; i++) step(r, {}, 0, dt);
  for (let i = 0; i < 180 && !r.stun; i++)
    step(r, { jump: i === 0, trick: i === 69 ? "front" : null }, 0, dt);
  assert.ok(r.fall);
  recover(r);
  for (let i = 0; i < 450 && r.stun; i++) step(r, {}, 0, dt);
  assert.ok(r.x > saddleX && r.x <= eastLimit);
  assert.ok(r.dropped[0].x > saddleX && r.dropped[0].x <= eastLimit);
  for (let i = 0; i < 900 && !collectGear(r); i++)
    step(r, { push: true }, 0, dt);
  assert.equal(r.dropped, null);
});
