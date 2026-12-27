import test from "node:test";
import assert from "node:assert/strict";
import { Euler } from "three";
import { newRun, recover, step } from "../src/run.js";
import { snapshot, interpolate, suspension } from "../src/suspension.js";
import { skiers } from "../src/skier.js";
import { skeleton, makeMotion } from "../src/motion.js";
import { park, surface } from "../src/mountain.js";
import { flight } from "../src/freestyle.js";
const tick = 1 / 90;

test("the camera and skier advance together at display rates above and below the physics rate", () => {
  for (const fps of [30, 60, 90, 120, 144]) {
    const r = Object.assign(newRun(true), {
      speed: 25,
      d: park.d + 71,
      lipIndex: 1,
    });
    const support = suspension();
    let acc = 0,
      prior,
      last;
    for (let i = 0; i < fps * 3; i++) {
      acc += 1 / fps;
      while (acc >= tick) {
        prior = snapshot(r);
        step(r, {}, 0, tick);
        acc -= tick;
      }
      const frame = interpolate(prior, r, acc / tick);
      const body = support(frame, 1 / fps, (x, d) => surface(x, d));
      if (last && i > fps) {
        assert.ok(Math.abs((frame.d - last.d) * fps - 25) < 0.02);
        assert.ok(Math.abs(body.cameraY - body.y - last.offset) < 0.0001);
      }
      last = { d: frame.d, offset: body.cameraY - body.y };
    }
  }
});

test("an uphill step under one boot bends its knee without kicking the pelvis", () => {
  const r = Object.assign(newRun(), {
    speed: 18,
    d: 70,
    turn: 0.42,
    pitch: -0.3,
  });
  const pose = makeMotion()(r, {}, 0);
  const support = suspension();
  const flat = (x, d) => surface(r.x, r.d) - 0.31 * (d - r.d);
  const raised = (x, d) => flat(x, d) + (x > 0.04 ? 0.074 : 0);
  for (const style of skiers) {
    const body = support(r, 0, raised);
    const joints = skeleton(style, r, pose, body);
    const normal = skeleton(style, r, pose, support(r, 0, flat));
    assert.ok(normal.hips.equals(joints.hips));
    const right = joints.sides[1];
    assert.ok(
      right.hip.distanceTo(right.ankle) <
        normal.sides[1].hip.distanceTo(normal.sides[1].ankle) - 0.04,
    );
    for (const j of joints.sides) {
      const p = j.foot
        .clone()
        .multiplyScalar(style.scale)
        .applyEuler(new Euler(body.pitch, -r.turn, body.bank, "YXZ"));
      assert.ok(Math.abs(p.y + body.y - raised(r.x + p.x, r.d - p.z)) < 1e-6);
      assert.ok(Math.abs(j.ankle.distanceTo(j.knee) - 0.43) < 1e-7);
      assert.ok(Math.abs(j.knee.distanceTo(j.hip) - 0.452) < 1e-7);
    }
  }
});

test("body tilt is damped and resets never blend through the forest", () => {
  const r = newRun(),
    support = suspension();
  support(r, 0, surface);
  r.pitch = -0.42;
  r.bank = 0.25;
  const tilt = support(r, tick, surface);
  assert.ok(
    tilt.pitch < 0 && tilt.pitch > -0.05 && tilt.bank > 0 && tilt.bank < 0.04,
  );
  const last = snapshot(r);
  recover(r);
  assert.equal(interpolate(last, r, 0.2), r);
  const next = support(r, tick, surface);
  assert.equal(next.pitch, 0);
  assert.equal(next.bank, 0);
});

test("a completed rotation interpolates through zero along the short arc", () => {
  const r = newRun();
  r.air = flight();
  r.air.pitch = 2 * Math.PI - 0.06;
  const old = snapshot(r);
  r.air.pitch = 0;
  const frame = interpolate(old, r, 0.5);
  assert.ok(Math.abs(Math.cos(frame.air.pitch) - Math.cos(0.03)) < 1e-8);
  assert.equal(r.air.pitch, 0);
});

test("landing flexes the legs and settles even in a full tuck", () => {
  const r = newRun(),
    sample = makeMotion(),
    support = suspension();
  r.tuck = 1;
  r.speed = 20;
  const hip = () =>
    skeleton(skiers[0], r, sample(r, {}, tick), support(r, tick, surface)).hips
      .y;
  const before = hip();
  r.impact = 1;
  const heights = [];
  for (let i = 0; i < 110; i++) {
    heights.push(hip());
    r.impact *= Math.exp(-7 * tick);
  }
  assert.ok(Math.min(...heights) < before - 0.07);
  assert.ok(Math.abs(heights.at(-1) - before) < 0.002);
  const min = heights.indexOf(Math.min(...heights));
  for (let i = min + 1; i < heights.length; i++)
    assert.ok(heights[i] >= heights[i - 1]);
});
