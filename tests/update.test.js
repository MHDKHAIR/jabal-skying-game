import test from "node:test";
import assert from "node:assert/strict";
import { newRun, step } from "../src/run.js";
import {
  caves,
  cornices,
  region,
  finish,
  powderDepth,
} from "../src/mountain.js";
import {
  blocked,
  destinations,
  setTravel,
  swapGear,
  travelTo,
} from "../src/resort.js";
import { check, load } from "../src/progress.js";
import { recorder, sample } from "../src/replay.js";

const dt = 1 / 90;
for (const sport of ["ski", "board"])
  for (const snow of [0, 1]) {
    test(
      sport +
        " passes both caves and lands both natural jumps in " +
        (snow ? "snow" : "sun"),
      () => {
        for (const feature of [...region.caves, ...region.cornices]) {
          const r = newRun(false, undefined, sport);
          assert.ok(
            travelTo(
              r,
              destinations.findIndex((p) => p.name === feature.name),
            ),
          );
          assert.ok(setTravel(r, "ski"));
          for (let i = 0; i < 90 * 20 && r.d < feature.d + 42; i++)
            step(r, {}, snow, dt);
          assert.ok(r.d >= feature.d + 42, feature.name);
          assert.equal(r.hits, 0);
          assert.equal(r.launches, Number(cornices.includes(feature)));
          if (r.launches) assert.ok(!r.air && r.bestAir > 0.75);
        }
      },
    );
  }
test("cave walls block walkers and cause a collision on a direct approach", () => {
  const { x, d } = caves[0];
  assert.ok(blocked(x + 11, d));
  assert.ok(!blocked(x, d));
  const r = Object.assign(newRun(), { x: x + 11, d: d - 26, speed: 16 });
  for (let i = 0; i < 30 && !r.fall; i++) step(r, {}, 0, dt);
  assert.equal(r.landing.reason, "Cave wall collision");
});
test("deep drifts stay clear of the packed run", () => {
  assert.ok(powderDepth(40, 0, 1) > 0.58);
  assert.equal(powderDepth(0, 0, 1), 0);
});
test("boots allow equipment changes without transferring ski achievements or blending replay gear", () => {
  const r = Object.assign(newRun(), { distance: 400, landed: 1, speed: 20 });
  step(r, { right: true }, 0, dt);
  assert.ok(r.balance > 0);
  assert.equal(swapGear(r), false);
  setTravel(r, "boots");
  step(r, {}, 0, dt);
  assert.ok(r.stance > 0 && r.stance < 1);
  const clip = recorder();
  clip.record(r, {}, 0);
  assert.ok(swapGear(r));
  clip.record(r, {}, 0);
  assert.equal(sample(clip.clip(), 0.5).r.sport, "ski");
  assert.equal(r.sport, "board");
  assert.equal(r.downhillStart, null);
  const p = load();
  check(r, p);
  assert.ok(!p.earned.includes(16) && !p.earned.includes(17));
  assert.equal(setTravel(r, "tour"), false);
  assert.ok(swapGear(r));
  assert.equal(r.sport, "ski");
});
test("cliff launch waits for input and aligns with the first ring", () => {
  const r = newRun();
  travelTo(
    r,
    destinations.findIndex((p) => p.name === "West Cliff"),
  );
  const start = r.d;
  for (let i = 0; i < 90; i++) step(r, {}, 0, dt);
  assert.equal(r.d, start);
  assert.equal(r.sport, "ski");
  step(r, { launch: true }, 0, dt);
  assert.ok(r.sport === "wing" && !r.canopy);
  for (let i = 0; i < 630 && !r.ringIndex; i++) step(r, {}, 0, dt);
  assert.equal(r.precision, 1);
});
test("manual parachute steers, brakes, and only earns completion at the valley", () => {
  for (const early of [true, false]) {
    const r = newRun();
    r.speed = 26;
    step(r, { launch: true }, 0, dt);
    for (let i = 0; i < 320; i++) step(r, {}, 0, dt);
    if (!early) r.d = finish - 20;
    step(r, { jump: true }, 0, dt);
    assert.ok(r.manual && !r.rescued);
    for (let i = 0; i < 180; i++) step(r, { right: true, brake: true }, 0, dt);
    assert.ok(r.x > 1 && r.speed < 4);
    for (let i = 0; i < 1800 && !r.flightResult; i++) step(r, {}, 0, dt);
    assert.ok(r.flightResult && !r.jump);
    assert.equal(r.d === finish, !early);
    const p = load();
    check(r, p);
    assert.equal(p.earned.includes(19), !early);
  }
});
