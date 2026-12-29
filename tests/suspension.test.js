import test from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial, Vector3 } from "three";
import { newRun, recover, step } from "../src/run.js";
import { snapshot, interpolate, suspension } from "../src/suspension.js";
import { createSkier, skiers } from "../src/skier.js";
import { streamSnow } from "../src/terrain.js";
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
      // The ski straddles the step, so contact can be ahead of the boot.
      let closest = Infinity;
      for (let z = -0.79; z < 0.675; z += 0.005) {
        for (const x of [-0.045, 0.045]) {
          const p = new Vector3(x, 0, z)
            .applyQuaternion(j.orient)
            .add(j.foot)
            .multiplyScalar(style.scale)
            .applyQuaternion(body.rotation);
          closest = Math.min(
            closest,
            p.y + body.rootY - raised(r.x + p.x, r.d - p.z),
          );
        }
      }
      assert.ok(closest >= 0 && closest < 0.018);
      assert.ok(Math.abs(j.ankle.distanceTo(j.knee) - 0.43) < 1e-7);
      assert.ok(Math.abs(j.knee.distanceTo(j.hip) - 0.452) < 1e-7);
    }
  }
});

function summitSnow() {
  const snow = streamSnow(
    [{ start: -64, chunk: new Group() }],
    new MeshBasicMaterial(),
  );
  snow.update(0, 2, false);
  return snow.height;
}

test("climbing the lookout keeps knees clear and each touring boot hinged at the toe", () => {
  const height = summitSnow();
  const support = suspension();
  for (const style of skiers) {
    for (const travel of ["boots", "tour"]) {
      const r = Object.assign(newRun(), {
        travel,
        x: 34,
        d: -21,
        turn: Math.PI,
        stance: 0,
      });
      for (let i = 0; i < 180; i++) {
        step(r, { push: true }, 1, tick);
        const body = support(r, tick, height);
        const joints = skeleton(style, r, makeMotion()(r, {}, 0), body);
        for (const j of joints.sides) {
          const p = j.knee
            .clone()
            .multiplyScalar(style.scale)
            .applyQuaternion(body.rotation);
          assert.ok(body.rootY + p.y - height(r.x + p.x, r.d - p.z) > 0.2);
          const shin = j.knee.clone().sub(j.ankle);
          const up = new Vector3(0, 1, 0).applyQuaternion(j.orient);
          assert.ok(shin.angleTo(up) < 1.15);
          if (travel === "tour") {
            const toe = new Vector3(0, 0.056, -0.18);
            const binding = toe
              .clone()
              .applyQuaternion(j.boardRotation)
              .add(j.board);
            assert.ok(
              toe.applyQuaternion(j.orient).add(j.foot).distanceTo(binding) <
                1e-7,
            );
          }
        }
      }
    }
  }
});

test("ski and board meshes remain on the snow in deep powder, including turns and gear changes", () => {
  const height = summitSnow();
  const support = suspension();
  const point = new Vector3();
  for (const style of skiers) {
    const rig = createSkier(style);
    for (const sport of ["ski", "board"]) {
      const r = Object.assign(newRun(false, style, sport), {
        x: 34,
        d: -12,
        speed: 15,
        turn: 0.42,
        pitch: -0.77,
        bank: 0.35,
        sink: 0.16,
      });
      for (const lean of [-1, 0, 1]) {
        Object.assign(r, {
          lean,
          stance: lean ? 1 : 0.25,
          switchRide: lean < 0,
          skid: 0.6 * lean,
        });
        const body = support(r, 0, height);
        rig.pose(r, {}, 0, body);
        rig.root.quaternion.copy(body.rotation);
        rig.root.position.set(r.x, body.rootY, -r.d);
        rig.root.updateMatrixWorld();
        const name = sport === "board" ? "Snowboard" : "Ski and binding";
        const gear = rig.root.children.filter(
          (mesh) => mesh.visible && mesh.name === name,
        );
        assert.equal(gear.length, sport === "board" ? 1 : 2);
        for (const mesh of gear) {
          let closest = Infinity;
          const { position } = mesh.geometry.attributes;
          for (let i = 0; i < position.count; i++) {
            point
              .fromBufferAttribute(position, i)
              .applyMatrix4(mesh.matrixWorld);
            closest = Math.min(closest, point.y - height(point.x, -point.z));
          }
          assert.ok(
            closest >= -0.005 && closest < 0.02,
            name + " clearance " + closest,
          );
        }
      }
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
