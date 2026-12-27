import test from "node:test";
import assert from "node:assert/strict";
import { newRun, step, recover } from "../src/run.js";
import { grade, flight, rotate } from "../src/freestyle.js";
import { setTravel } from "../src/resort.js";
import { park, lips, surface } from "../src/mountain.js";
import { check } from "../src/progress.js";
const dt = 1 / 90;
function jump(trick, controls = {}) {
  const r = newRun();
  step(r, { jump: true, trick, ...controls }, 0, dt);
  for (let i = 0; r.air && i < 300; i++) step(r, controls, 0, dt);
  return r;
}
for (const [trick, points] of Object.entries({
  front: 550,
  back: 500,
  leftRoll: 600,
  rightRoll: 600,
  leftSpin: 250,
  rightSpin: 250,
})) {
  test("Land " + trick + " on the downhill course", () => {
    const r = jump(trick);
    assert.equal(r.landing.grade, "Perfect");
    assert.equal(r.score, points * 2);
    assert.equal(r.landed, 1);
    assert.equal(r.flips + r.spins, 1);
  });
}
for (const sport of ["ski", "board"]) {
  test(
    sport + " can flip to switch, steer downhill, flip again and switch back",
    () => {
      const r = newRun(false, undefined, sport);
      function land(input, turnAt) {
        step(r, input, 0, dt);
        assert.ok(r.air);
        for (let tick = 1; tick < 200 && r.air; tick++)
          step(r, { switchStance: tick === turnAt }, 0, dt);
        assert.ok(!r.air && !r.fall);
      }
      land({ jump: true, trick: "back" }, 18);
      assert.equal(r.landing.name, "Backflip + 180°");
      assert.equal(r.switchRide, true);
      assert.equal(r.spins, 0); // Full circle requires a 360.
      const d = r.d;
      for (let i = 0; i < 18; i++) step(r, { right: true }, 0, dt);
      assert.ok(r.d > d && r.x > 0 && r.turn > 0);
      land({ jump: true, trick: "front" });
      assert.equal(r.switchRide, true);
      assert.equal(r.flips, 2);
      const score = r.score;
      land({ switchStance: true });
      assert.equal(r.switchRide, false);
      land({ switchStance: true });
      assert.equal(r.switchRide, true);
      assert.equal(r.score, score);
      assert.ok(setTravel(r, "boots"));
      assert.equal(r.switchRide, false);
    },
  );
}

test("a half spin can land either way, a sideways or inverted rider still falls", () => {
  for (const initial of [false, true]) {
    for (const spin of ["leftSpin", "rightSpin"]) {
      const a = flight(initial);
      rotate(a, spin, 0, 0, 0.195);
      assert.equal(grade(a, 5, 0).grade, "Crash");
      rotate(a, null, 0, 0, 0.195);
      const result = grade(a, 5, 0);
      assert.equal(result.switchRide, !initial);
      assert.equal(result.name, "180°");
      assert.equal(grade(a, 16, 0).grade, "Crash");
    }
    const flip = flight(initial);
    rotate(flip, "front", 0, 0, 0.44);
    assert.equal(grade(flip, 5, 0).grade, "Crash");
  }
});

test("World-space vertical acceleration is independent of terrain and steering", () => {
  const r = newRun();
  step(r, { jump: true }, 0, dt);
  const {
    vy,
    air: { y },
  } = r;
  for (let i = 0; i < 36; i++) step(r, { left: true }, 0, dt);
  assert.ok(Math.abs(r.air.y - y - (vy * 0.4 - (9.81 * 0.4 ** 2) / 2)) < 1e-8);
  assert.equal(r.x, 0);
  assert.ok(Math.abs(r.air.y - surface(r.x, r.d) - r.jump) < 1e-8);
});
test("Late rotation crashes without points or an Air time unlock", () => {
  const r = newRun();
  for (let i = 0; i < 140; i++)
    step(r, { jump: i === 0, trick: i === 69 ? "front" : null }, 0, dt);
  assert.equal(r.landing.grade, "Crash");
  assert.equal(r.hits, 1);
  assert.equal(r.bestAir, 0);
  assert.equal(r.score, 0);
  assert.deepEqual(check(r, { earned: [] }), []);
  for (let i = 0; i < 120; i++) step(r, {}, 0, dt);
  assert.equal(r.stun, 0);
  assert.ok(r.speed > 0);
});
test("Held ski grab counts once and combines with a flip", () => {
  const r = jump("front", { grabLeft: true });
  assert.equal(r.score, 1400);
  assert.equal(r.combos, 1);
  const player = { earned: [0, 1] };
  assert.equal(check(r, player).length, 2);
  assert.deepEqual(player.earned, [0, 1, 9, 11]);
  assert.deepEqual(check(r, player), []);
});
test("Landing grade accounts for slope error and hard impacts", () => {
  const a = flight();
  assert.equal(grade(a, 6, 0).grade, "Perfect");
  assert.equal(grade(a, 6, 0.5).grade, "Unstable");
  assert.equal(grade(a, 6, 0.9).grade, "Crash");
  assert.equal(grade(a, 16, 0).grade, "Crash");
});
test("Tucking allows two rotations off the first ramp", () => {
  const r = newRun(true);
  r.pending = "back";
  for (let i = 0; i < 1000 && !r.landing; i++) {
    step(
      r,
      {
        tuck: true,
        trick: r.air && r.airtime > 0.24 && r.airtime < 0.25 ? "back" : null,
      },
      0,
      dt,
    );
  }
  assert.equal(r.landing.name, "Backflip + Backflip");
  assert.equal(r.combos, 1);
  assert.equal(r.flips, 2);
});
for (const snow of [0, 1])
  test(
    "All park jumps are reachable in " +
      (snow ? "snowy" : "clear") +
      " weather",
    () => {
      const r = newRun(true);
      for (let i = 0; i < 190 / dt && !r.parkResult; i++) {
        if (!r.air && lips[r.lipIndex] - r.d < 25) r.pending = "back";
        step(r, {}, snow, dt);
      }
      assert.equal(r.parkResult.score, r.score);
      assert.equal(r.hits, 0);
      assert.equal(r.passed, 0);
      assert.equal(r.launches, 12);
      assert.equal(r.landed, 12);
      assert.equal(r.flips, 12);
      assert.ok(r.score > 0);
    },
  );
test("A missed ramp clears the queue and a reset cancels any current trick", () => {
  const r = newRun(true);
  Object.assign(r, {
    x: park.x + 10,
    d: lips[0] - 0.05,
    speed: 14,
    pending: "back",
  });
  step(r, {}, 0, dt);
  assert.equal(r.pending, null);
  assert.equal(r.launches, 0);
  step(r, { jump: true, trick: "front" }, 0, dt);
  assert.ok(r.air);
  recover(r);
  assert.equal(r.air, null);
  assert.equal(r.score, 0);
  assert.equal(r.x, park.x);
});
