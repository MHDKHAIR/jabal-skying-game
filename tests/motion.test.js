import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { bend, makeMotion, previewPose, skeleton } from "../src/motion.js";
import { skiers, createSkier } from "../src/skier.js";

function near(actual, wanted) {
  assert.ok(Math.abs(actual - wanted) < 1e-7, actual + " expected " + wanted);
}
function pose(run, controls = {}, style = skiers[0]) {
  return skeleton(style, run, makeMotion()(run, controls, 0));
}

test("unreachable or coincident targets leave both bones intact", () => {
  const base = new Vector3();
  for (const z of [0, 1e-8, 0.2, 25]) {
    const { joint, end } = bend(
      base,
      new Vector3(0, 0, z),
      new Vector3(0, 0, 1),
      0.43,
      0.452,
    );
    near(base.distanceTo(joint), 0.43);
    near(joint.distanceTo(end), 0.452);
  }
});

test("limbs and poles keep their lengths through changing inputs, flight and impact", () => {
  for (const skier of skiers) {
    const sample = makeMotion();
    for (let i = 0; i < 180; i++) {
      const run = previewPose("carve", i / 30);
      if (i >= 50 && i < 100) {
        run.jump = 2 * Math.sin((Math.PI * (i - 50)) / 50);
        run.air = { active: "back", grab: i < 75 ? -1 : 1 };
      }
      if (i === 100) run.impact = 1;
      if (i > 145) run.stun = 0.55;
      const state = sample(run, { push: i < 36, brake: i > 110 }, 1 / 30);
      const joints = skeleton(skier, run, state);
      for (const j of joints.sides) {
        near(j.ankle.distanceTo(j.knee), 0.43);
        near(j.knee.distanceTo(j.hip), 0.452);
        near(j.wrist.distanceTo(j.elbow), 0.326);
        near(j.elbow.distanceTo(j.shoulder), 0.327);
        near(j.wrist.distanceTo(j.tip), 1.177);
        assert.ok(j.tip.y >= -1e-6);
      }
    }
  }
});

test("tucks and landings lower the hips while braking spreads the skis", () => {
  const cruise = { ...previewPose("stand", 0), speed: 22 };
  const normal = pose(cruise);
  for (const run of [{ ...cruise, impact: 1 }, previewPose("tuck", 0)]) {
    const low = pose(run);
    assert.ok(low.hips.y < normal.hips.y - 0.15);
    for (const j of low.sides) near(j.foot.y, 0);
  }
  const brake = pose(cruise, { brake: true });
  for (const [i, j] of brake.sides.entries()) {
    assert.ok(j.s * j.foot.x > Math.abs(normal.sides[i].foot.x));
    assert.ok(j.s * j.orient.y > 0);
  }
  for (const side of [-1, 1]) {
    const turn = pose({ ...cruise, lean: side });
    assert.ok(side * turn.hips.x > 0.28);
    for (const j of turn.sides) assert.ok(j.orient.z * side < 0);
  }
});

test("switch riders open their shoulders and look downhill with the equipment reversed", () => {
  const forward = (rotation) => new Vector3(0, 0, -1).applyQuaternion(rotation);
  for (const sport of ["ski", "board"]) {
    const run = { ...previewPose("carve", 0), sport, switchRide: true };
    const body = pose(run);
    // In switch the local +Z axis points downhill.
    assert.ok(forward(body.boardRotation ?? body.sides[0].orient).z < -0.99);
    const gaze = forward(body.head).applyQuaternion(body.spine);
    assert.ok(gaze.z > 0.9);
    assert.ok(Math.abs(gaze.y) < 0.1);
    assert.ok(forward(body.spine).z > forward(body.pelvis).z + 0.25);
  }
});

test("either glove reaches its ski with or without a simultaneous trick", () => {
  for (const skier of skiers)
    for (const grab of [-1, 1])
      for (const active of [null, "back"])
        for (const speed of [0, 22]) {
          const run = {
            ...previewPose("stand", 0.3),
            speed,
            jump: 1.6,
            air: { active, grab },
          };
          const joints = pose(run, {}, skier);
          const side = joints.sides.find((j) => j.s === grab);
          near(side.wrist.distanceTo(side.grip), 0);
          assert.ok(
            side.foot.y > joints.sides.find((j) => j.s !== grab).foot.y + 0.2,
          );
        }
});

test("control smoothing gives the same pose across frame rates", () => {
  const run = previewPose("stand", 1);
  function sample(hz) {
    const update = makeMotion();
    let state;
    for (let i = 0; i < hz / 5; i++)
      state = update(run, { push: true }, 1 / hz);
    return state;
  }
  const a = sample(30),
    b = sample(120);
  for (const key of Object.keys(a)) near(a[key], b[key]);
  assert.ok(a.drive > 0.7 && a.drive < 1);
});

test("each outfit has finite mesh data and batches its details", () => {
  for (const style of skiers) {
    const rig = createSkier(style);
    rig.pose(previewPose("carve", 0.5), {}, 0);
    rig.root.updateMatrixWorld();
    let draws = 0;
    rig.root.traverse((node) => {
      assert.ok(node.matrixWorld.elements.every(Number.isFinite));
      if (!node.isMesh) return;
      draws++;
      for (const attr of Object.values(node.geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite));
    });
    assert.ok(draws > 0 && draws <= 20);
    const glass = rig.root.getObjectByName("Mirrored snow lens");
    const normals = glass.geometry.attributes.normal;
    assert.ok(normals.getZ(Math.floor(normals.count / 2)) < -0.9);
  }
});
