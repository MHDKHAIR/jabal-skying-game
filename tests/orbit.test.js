import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { surface } from "../src/mountain.js";
import { orbitCamera } from "../src/orbit.js";
import { chalets } from "../src/resort.js";

function setup(x = 0, d = 80) {
  const camera = new PerspectiveCamera();
  const focus = new Vector3(x, surface(x, d) + 1, -d);
  camera.position.copy(focus).add(new Vector3(0, 2, 5));
  const orbit = orbitCamera();
  orbit.apply(camera, focus);
  return { camera, focus, orbit };
}
test("a replacement scene retains chase zoom or a free camera independently", () => {
  for (const free of [false, true]) {
    const old = setup(),
      next = setup();
    old.orbit.zoomBy(1.4);
    if (free) old.orbit.setAngle(0.55, 0.62, 6);
    old.orbit.copyTo(next.orbit);
    for (const { orbit, camera, focus } of [old, next])
      orbit.apply(camera, focus);
    assert.ok(old.camera.position.distanceTo(next.camera.position) < 1e-6);
    old.orbit.reset();
    assert.equal(next.orbit.active, free);
  }
});
test("a full drag orbits the rider once, including both sides and the front", () => {
  const { camera, focus, orbit } = setup();
  const initial = camera.position.clone();
  assert.ok(!orbit.active);
  for (const [x, z] of [
    [-5, 0],
    [0, -5],
    [5, 0],
    [0, 5],
  ]) {
    orbit.rotate(200, 0, 800, 600);
    orbit.apply(camera, focus);
    assert.ok(orbit.active);
    assert.ok(Math.abs(camera.position.x - focus.x - x) < 1e-6);
    assert.ok(Math.abs(camera.position.z - focus.z - z) < 1e-6);
    const toFocus = focus.clone().sub(camera.position).normalize();
    assert.ok(
      camera.getWorldDirection(new Vector3()).distanceTo(toFocus) < 1e-6,
    );
  }
  assert.ok(camera.position.distanceTo(initial) < 1e-6);
});
test("zoom respects limits, follows the skier and resets to the automatic view", () => {
  const { camera, focus, orbit } = setup();
  orbit.zoom(-10000);
  focus.x += 10;
  orbit.apply(camera, focus);
  assert.ok(Math.abs(camera.position.distanceTo(focus) - 1.65) < 1e-6);
  orbit.apply(camera, focus, true);
  assert.ok(camera.position.distanceTo(focus) > 3);
  orbit.zoom(10000);
  orbit.apply(camera, focus);
  assert.ok(Math.abs(camera.position.distanceTo(focus) - 14) < 1e-6);
  orbit.reset();
  camera.position.copy(focus).add(new Vector3(2, 3, 4));
  const original = camera.position.clone();
  orbit.apply(camera, focus);
  assert.equal(orbit.active, false);
  assert.ok(original.equals(camera.position));
});
test("touch zoom follows changes in chase heading and resets to the mobile framing", () => {
  const { camera, focus, orbit } = setup();
  orbit.zoomBy(2);
  camera.position.copy(focus).add(new Vector3(5, 2, 0));
  orbit.apply(camera, focus);
  assert.equal(orbit.active, false);
  assert.ok(Math.abs(camera.position.x - focus.x - 10) < 1e-6);
  orbit.zoomBy(12);
  camera.position.copy(focus).add(new Vector3(5, 2, 0));
  orbit.apply(camera, focus);
  assert.ok(Math.abs(camera.position.distanceTo(focus) - 14) < 1e-6);
  orbit.reset(1.2);
  camera.position.copy(focus).add(new Vector3(0, 2, 5));
  orbit.apply(camera, focus);
  assert.ok(Math.abs(camera.position.z - focus.z - 6) < 1e-6);
});
test("a low angle stays above the terrain and stops before chalet walls", () => {
  const { camera, focus, orbit } = setup(0, 45);
  orbit.rotate(0, -1000, 800, 600);
  orbit.zoom(5000);
  orbit.apply(camera, focus);
  for (let i = 1; i <= 32; i++) {
    const v = focus.clone().lerp(camera.position, i / 32);
    assert.ok(v.y > surface(v.x, -v.z) + 0.3);
  }
  const h = chalets[0];
  const town = setup(h.x, h.d + 7);
  town.orbit.zoom(1000);
  town.orbit.apply(town.camera, town.focus);
  assert.ok(town.focus.distanceTo(town.camera.position) < 3);
  assert.ok(-town.camera.position.z > h.d + 4.5);
});

test("a portrait orbit keeps the gondola windows and roof in frame", () => {
  const { camera, focus, orbit } = setup();
  camera.aspect = 390 / 844;
  camera.fov = 52;
  camera.updateProjectionMatrix();
  orbit.setAngle(-Math.PI / 2, 0.115, 3.65);
  orbit.apply(camera, focus, true);
  camera.updateMatrixWorld();
  for (const x of [-1.2, 1.2])
    for (const y of [-1.22, 1.26])
      for (const z of [-1.06, 1.06]) {
        const edge = focus
          .clone()
          .add(new Vector3(x, y, z))
          .project(camera);
        assert.ok(Math.abs(edge.x) < 0.9 && Math.abs(edge.y) < 0.9);
      }
});
