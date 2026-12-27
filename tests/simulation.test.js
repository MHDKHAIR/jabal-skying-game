import test from "node:test";
import assert from "node:assert/strict";
import { step, newRun, recover } from "../src/run.js";
import { line, trees, finish, gates } from "../src/mountain.js";
import { check, xp } from "../src/progress.js";

const dt = 1 / 90;
function advance(run, seconds, keys = {}, snow = 0) {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(run, keys, snow, dt);
}

for (const snow of [0, 1]) {
  test(
    "Full descent through every gate in " + (snow ? "snow" : "clear weather"),
    () => {
      const r = newRun();
      // Follow the centre trail using the same left/right inputs as the keyboard.
      for (let i = 0; !r.downhillResult && i < 260 / dt; i++) {
        const delta =
          line(r.d + r.speed * 0.38) - r.x - r.turn * r.speed * 0.25;
        step(
          r,
          { right: delta > 0.45, left: delta < -0.45, tuck: true },
          snow,
          dt,
        );
      }
      assert.equal(r.d, finish);
      assert.equal(r.hits, 0);
      assert.equal(r.passed, gates.length);
      const result = r.downhillResult;
      assert.equal(result.passed, gates.length);
      assert.equal(r.travel, "boots");
      advance(r, 2, { push: true }, snow);
      assert.ok(r.d < finish);
      assert.equal(r.downhillResult, result);
    },
  );
}
test("Steering, pushing and braking", () => {
  const r = newRun();
  advance(r, 1, { right: true, push: true });
  assert.ok(r.x > 2 && r.speed > 5);
  advance(r, 1, { brake: true });
  assert.equal(r.speed, 0);
  advance(r, 1);
  assert.ok(r.speed > 0);
});
test("Powder adds drag and tracks actual snowy distance", () => {
  const r = newRun(),
    other = newRun();
  advance(r, 6, {}, 1);
  advance(other, 6);
  assert.ok(r.speed < other.speed);
  assert.equal(other.powder, 0);
  const powder = r.powder;
  assert.ok(powder > 0);
  advance(r, 1);
  assert.equal(r.powder, powder);
});
test("Jump, land and award XP just once", () => {
  const r = newRun(),
    profile = { earned: [] };
  step(r, { jump: true }, 0, dt);
  advance(r, 0.5);
  assert.ok(r.jump > 1);
  assert.deepEqual(check(r, profile), []);
  advance(r, 1);
  assert.equal(r.jump, 0);
  assert.equal(check(r, profile).length, 1);
  assert.deepEqual(check(r, profile), []);
  assert.equal(xp(profile), 100);
});
test("Collisions trigger a fall and recovery to a safe trail", () => {
  const r = newRun();
  const t = trees.find((t) => t.d > 1500 && Math.abs(t.x) < 60);
  r.x = t.x;
  r.d = t.d;
  step(r, {}, 0, dt);
  assert.equal(r.hits, 1);
  assert.ok(r.stun > 0);
  advance(r, 1.3);
  assert.equal(r.stun, 0);
  assert.ok(r.speed > 0 && r.invincible > 0);
  recover(r);
  assert.ok([-1, 0, 1].some((n) => r.x === line(r.d, n)));
});
test("Missing a gate leaves later gates available", () => {
  const r = newRun();
  for (const [index, g] of gates.entries()) {
    r.d = g.d - 0.01;
    r.x = g.x + (index === 0 ? 8 : 0);
    step(r, {}, 0, dt);
  }
  assert.equal(r.passed, 23);
});
