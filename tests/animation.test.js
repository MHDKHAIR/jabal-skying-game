import test from "node:test";
import assert from "node:assert/strict";
import { makeMotion, previewPose, skeleton } from "../src/motion.js";
import { skiers } from "../src/skier.js";
import { newPlayerRun, step } from "../src/run.js";
import { board, travelTo } from "../src/resort.js";
import { recorder, sample } from "../src/replay.js";
import { traffic } from "../src/traffic.js";

const dt = 1 / 90;
function advance(r, ticks, keys = {}) {
  for (let i = 0; i < ticks; i++) step(r, keys, 0, dt);
}
function pose(r, style = skiers[0]) {
  return skeleton(style, r, makeMotion()(r, {}, 0));
}
function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-7, a + " expected " + b);
}

test("snowboard stance keeps both boots fixed to the deck through edge changes", () => {
  for (const style of skiers) {
    const stand = pose({ ...previewPose("stand", 0), sport: "board" }, style);
    for (const j of stand.sides) {
      assert.ok(j.knee.x > j.ankle.x + 0.1);
      assert.ok(j.wrist.y < stand.hips.y);
    }
    for (const lean of [-1, 0, 1]) {
      const p = pose(
        { ...previewPose("carve", 1), sport: "board", lean, skid: lean * 0.8 },
        style,
      );
      assert.ok(p.hips.y < stand.hips.y - 0.06);
      for (const j of p.sides) {
        const offset = j.foot
          .clone()
          .sub(p.board)
          .applyQuaternion(p.boardRotation.clone().invert());
        near(offset.x, 0);
        near(offset.y, 0.026);
        near(offset.z, j.s * 0.273);
        near(j.ankle.distanceTo(j.knee), 0.43);
        near(j.knee.distanceTo(j.hip), 0.452);
      }
    }
  }
});

test("a supporting boot stays planted while the other lifts and the arms swing in opposition", () => {
  for (const style of skiers) {
    for (const t of [0.05, 0.15, 0.25, 0.35, 0.45]) {
      const r = {
        ...previewPose("boots", t),
        sport: "board",
        stride: 2 * Math.PI * t,
      };
      const [swing, plant] = pose(r, style).sides;
      near(plant.foot.z * style.scale - 1.3 * t, -0.325);
      near(plant.foot.y, -0.056);
      if (t === 0.25) assert.ok(swing.foot.y > plant.foot.y + 0.12);
      if (t === 0.05)
        assert.ok(plant.foot.z < swing.foot.z && plant.wrist.z > swing.wrist.z);
      if (t === 0.45)
        assert.ok(plant.foot.z > swing.foot.z && plant.wrist.z < swing.wrist.z);
    }
  }
});

test("standing in boots warms after 30 seconds and turning resets the wait without adding distance", () => {
  const r = newPlayerRun(false, skiers[0], "board");
  assert.ok(travelTo(r, 4));
  advance(r, 30 * 90);
  near(r.stillTime, 30);
  assert.equal(r.warmBlend, 0);
  const resting = pose(r);
  advance(r, 90);
  near(r.warmPhase, 1);
  const rubbing = pose(r);
  assert.ok(rubbing.sides[0].wrist.distanceTo(rubbing.sides[1].wrist) < 0.17);
  for (const j of rubbing.sides) assert.ok(j.wrist.y > resting.hips.y + 0.2);
  advance(r, 1, { left: true });
  assert.equal(r.stillTime, 0);
  assert.ok(r.warmBlend > 0 && r.warmBlend < 1);
  advance(r, 30, { left: true });
  assert.ok(r.pivotStep > 0.9);
  near(r.walked, 0);
  assert.equal(r.warmBlend, 0);
  advance(r, 29 * 90);
  assert.equal(r.warmBlend, 0);
  advance(r, 1, { push: true });
  assert.equal(r.stillTime, 0);
});

test("braked skiers and boarders breathe, warm their hands and resume riding", () => {
  for (const sport of ["ski", "board"]) {
    const r = newPlayerRun(false, skiers[0], sport);
    const brake = { brake: true };
    advance(r, 90, brake);
    const start = pose(r);
    advance(r, 130, brake);
    const rest = pose(r);
    assert.ok(start.hips.distanceTo(rest.hips) > 0.003);
    assert.ok(start.head.angleTo(rest.head) > 0.01);
    advance(r, 34 * 90 - 220, brake);
    const warm = pose(r);
    for (const j of warm.sides) {
      assert.ok(j.wrist.y > warm.hips.y + 0.37);
      near(j.wrist.distanceTo(j.elbow), 0.326);
      near(j.elbow.distanceTo(j.shoulder), 0.327);
      if (sport === "ski") near(j.wrist.distanceTo(j.tip), 1.177);
    }
    advance(r, 90, { push: true });
    assert.ok(r.speed > 0);
    assert.equal(r.warmBlend, 0);
    assert.equal(r.stillTime, 0);
  }
});

test("replay seeks preserve the warming phase and lift travel clears it", () => {
  const r = newPlayerRun();
  assert.ok(travelTo(r, 0));
  advance(r, 32 * 90);
  const tape = recorder();
  for (let i = 0; i < 200; i++) {
    tape.record(r, {});
    advance(r, 1);
  }
  const frames = tape.clip();
  const before = sample(frames, 8.5);
  near(before.r.warmPhase, 2 + 8.5 * dt);
  assert.ok(sample(frames, 180).r.warmPhase > before.r.warmPhase);
  assert.ok(board(r, 1));
  advance(r, 20 * 90);
  assert.equal(r.stillTime, 0);
  assert.equal(r.warmBlend, 0);
  assert.deepEqual(pose(sample(frames, 8.5).r), pose(before.r));
});

test("a waiting AI rider warms independently then walks out and turns downhill", () => {
  const r = newPlayerRun(),
    move = traffic(20);
  r.x = -15;
  r.d = 16;
  r.invincible = 1;
  let frame = move(r);
  const waiting = () => frame.riders.find((a) => a.id === 5);
  function until(t) {
    for (let i = Math.round(r.time / dt) + 1; i <= t * 90; i++) {
      const time = r.time;
      r.time = i * dt;
      frame = move(r, { time });
    }
  }
  until(30);
  assert.equal(waiting().warmBlend, 0);
  until(32);
  const still = waiting();
  near(still.warmPhase, 2);
  until(41.25);
  assert.ok(waiting().pivotStep > 0.8);
  assert.equal(waiting().stillTime, 0);
  until(43);
  assert.equal(waiting().state, "walkOut");
  assert.ok(waiting().gait > 0.9 && waiting().stride > 0);
  assert.equal(waiting().warmBlend, 0);
  assert.equal(waiting().stillTime, 0);
  near(still.warmPhase, 2);
  until(66);
  assert.equal(waiting().state, "ride");
});
