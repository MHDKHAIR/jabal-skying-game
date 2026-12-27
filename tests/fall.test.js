import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { newRun, newPlayerRun, step, recover, crash } from "../src/run.js";
import { risePose } from "../src/rise.js";
import { riseSeconds } from "../src/recovery.js";
import { suspension } from "../src/suspension.js";
import { fallPose } from "../src/fall.js";
import { skiers, createSkier } from "../src/skier.js";
import { obstacle } from "../src/collision.js";
import { surface } from "../src/mountain.js";
import { recorder, impacts, sample } from "../src/replay.js";
import { setTravel, travelTo } from "../src/resort.js";
import { check } from "../src/progress.js";

const dt = 1 / 90;
function strike(x, d, speed = 18, snow = 0) {
  const r = Object.assign(newRun(), { x, d, speed });
  step(r, {}, snow, dt);
  return r;
}
function miss(style, trick = "front") {
  const r = newRun(false, style);
  for (let i = 0; i < 150 && !r.stun; i++)
    step(r, { jump: i === 0, trick: i === 69 ? trick : null }, 0, dt);
  assert.ok(r.fall);
  return r;
}

test("shallow contact deflects away on either side without dropping gear", () => {
  for (const side of [-1, 1]) {
    const r = strike(16 + side * 0.9, 22.54);
    assert.equal(r.landing.grade, "Glancing hit");
    assert.ok(r.turn * side > 0 && r.speed > 0 && r.speed < 18);
    assert.equal(r.fall, null);
    assert.equal(r.hits, 0);
    const first = r.landing;
    for (let i = 0; i < 20; i++) step(r, {}, 0, dt);
    assert.equal(r.landing, first);
  }
});

test("a thin graze between two exterior samples is detected by the swept contact", () => {
  const r = Object.assign(newRun(), { x: 16.95, d: 23.2 });
  const hit = obstacle(r, r.x, 22.8);
  assert.equal(hit.name, "Tree");
  assert.ok(Math.abs(Math.hypot(hit.nx, hit.nd) - 1) < 1e-6);
  assert.ok(hit.nx > 0.98 && hit.nd < 0);
});

for (const [name, x, d] of [
  ["Tree", 16, 21.85],
  ["Chalet", 24, 20.85],
  ["Lift tower", 36, 16.95],
]) {
  test(
    name +
      " impact rebounds and recovers once without awarding a second run of points",
    () => {
      const r = strike(x, d);
      assert.equal(r.landing.reason, name + " collision");
      assert.ok(r.fall.velocities.hips.z > 0);
      const start = r.fall.points.hips;
      const initial = {
        distance: r.distance,
        score: r.score,
        passed: r.passed,
      };
      assert.equal(setTravel(r, "boots"), false);
      assert.equal(travelTo(r, 1), false);
      for (let i = 0; i < 45; i++) step(r, { jump: true }, 0, dt);
      assert.ok(start.distanceTo(r.fall.points.hips) > 0.25);
      for (let i = 0; i < 240 && r.fall; i++) step(r, {}, 0, dt);
      assert.equal(r.fall, null);
      assert.equal(r.stun, 0);
      assert.equal(r.hits, 1);
      assert.equal(r.resets, 1);
      assert.deepEqual(
        { distance: r.distance, score: r.score, passed: r.passed },
        initial,
      );
      assert.ok(r.invincible > 0 && r.speed > 0);
    },
  );
}

test("a harder head-on impact produces a stronger reaction and longer recovery", () => {
  const slow = strike(16, 22.02, 6),
    fast = strike(16, 21.85, 30);
  assert.ok(fast.stun > slow.stun);
  assert.ok(fast.fall.intensity > slow.fall.intensity);
  assert.ok(fast.fall.velocities.hips.z > slow.fall.velocities.hips.z);
});

test("the moving limbs stay linked, knees bend forward and detached skis clear the snow on all outfits", () => {
  for (const style of skiers) {
    for (const trick of ["front", "leftRoll", "back"]) {
      const r = miss(style, trick);
      for (let frame = 0; frame < 90; frame++) {
        step(r, {}, 0, dt);
        const { points, nodes, links } = r.fall;
        const pose = fallPose(r.fall, style.scale);
        const forward = new Vector3(0, 0, -1).applyQuaternion(pose.spine);
        for (const { key, radius } of nodes) {
          const p = points[key];
          assert.ok(p.y >= surface(p.x, -p.z) + radius - 1e-6, key);
        }
        if (frame < 9) continue;
        for (const { a, b, length, minimum } of links) {
          if (!minimum)
            assert.ok(
              Math.abs(points[a].distanceTo(points[b]) - length) < 0.035,
              a + " " + b,
            );
        }
        for (const { hip, knee, ankle, boardRotation } of pose.sides) {
          const axis = ankle.clone().sub(hip).normalize();
          const bend = knee.clone().sub(hip).projectOnPlane(axis).dot(forward);
          assert.ok(bend > -0.015);
          assert.ok(Math.abs(boardRotation.length() - 1) < 1e-5);
        }
      }
      assert.ok(r.fall.points.nose0.distanceTo(r.fall.points.nose1) > 0.6);
      assert.equal(r.landing.score, 0);
      assert.deepEqual(check(r, { earned: [] }), []);
    }
  }
});

test("standing up braces a hand, plants a boot and keeps the limbs connected", () => {
  for (const sport of ["ski", "board"]) {
    for (const style of skiers) {
      const r = Object.assign(newPlayerRun(false, style, sport), {
        d: 36,
        speed: 13,
      });
      crash(r, "Hard landing", 12);
      recover(r);
      for (let n = 0; n < 240 && !r.rising; n++) step(r, {}, 0, dt);
      assert.ok(r.rising);
      const support = suspension();
      let prior, plant;
      while (r.rising) {
        const t = (r.time - r.rising.start) / riseSeconds;
        const body = support(r, dt, surface);
        const pose = risePose(style, r, {}, body);
        const [left, right] = pose.sides;
        assert.ok(left.knee.distanceTo(right.knee) > 0.12);
        assert.ok(left.ankle.distanceTo(right.ankle) > 0.12);
        for (const [i, j] of pose.sides.entries()) {
          for (const [a, b, length] of [
            ["shoulder", "elbow", 0.327],
            ["elbow", "wrist", 0.326],
            ["hip", "knee", 0.452],
            ["knee", "ankle", 0.43],
          ]) {
            assert.ok(Math.abs(j[a].distanceTo(j[b]) - length) < 1e-6);
            if (prior) assert.ok(j[b].distanceTo(prior.sides[i][b]) < 0.15);
          }
        }
        if (t > 0.42 && t < 0.49) {
          assert.ok(
            pose.sides.some(
              ({ wrist: p }) =>
                Math.abs(p.y - body.walkFloor(p.x, p.z, style.scale) - 0.075) <
                0.01,
            ),
          );
          plant = pose.sides.findIndex((j) => Math.abs(j.foot.z) < 0.01);
          assert.ok(plant >= 0);
          assert.ok(pose.sides[1 - plant].foot.z > 0.3);
        }
        if (t > 0.5) assert.ok(Math.abs(pose.sides[plant].foot.z) < 1e-6);
        prior = pose;
        step(r, {}, 0, dt);
      }
      assert.ok(prior.hips.y > 0.85);
      assert.equal(r.travel, "boots");
    }
  }
});

test("manual recovery restores both bindings to the boots and clears the crash state", () => {
  const r = miss(skiers[0]),
    skier = createSkier(skiers[0]);
  for (let i = 0; i < 48; i++) step(r, {}, 0, dt);
  const positions = (name) =>
    skier.root.children
      .filter((part) => part.name === name)
      .map((part) => part.position);
  const offset = () => {
    skier.pose(r, {}, 0);
    const boots = positions("Ski boot"),
      boards = positions("Ski and binding");
    assert.equal(boots.length, 2);
    assert.equal(boards.length, 2);
    return boards.map((board, i) => board.distanceTo(boots[i]));
  };
  assert.ok(offset().every((n) => n > 0.4));
  recover(r);
  assert.equal(r.fall, null);
  assert.deepEqual(offset(), [0, 0]);
});

test("replaying a crash interpolates each loose ski and preserves the recorded pose through recovery", () => {
  const r = miss(skiers[1]),
    tape = recorder();
  const start = r.fall.points.hips.clone();
  for (let i = 0; i < 160; i++) {
    tape.record(r, {}, false);
    step(r, {}, 0, dt);
  }
  const clip = tape.clip();
  assert.deepEqual(impacts(clip), [0]);
  assert.deepEqual(clip[0].r.fall.points.hips, start);
  const point = (n, k) => sample(clip, n).r.fall.points[k];
  for (const k of ["hips", "knee0", "nose0", "nose1", "tail0", "tail1"]) {
    assert.deepEqual(
      point(16.5, k),
      point(16, k).clone().lerp(point(17, k), 0.5),
    );
  }
  assert.equal(clip.at(-1).r.fall, null);
  assert.equal(r.hits, 1);
  assert.equal(r.score, 0);
});
