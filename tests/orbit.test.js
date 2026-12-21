import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { surface } from "../src/mountain.js";
import { orbitCamera } from "../src/orbit.js";
import { chalets } from "../src/resort.js";

function setup(x = 0, d = 80, park = true) {
  const camera = new PerspectiveCamera();
  const focus = new Vector3(x, surface(x, d, park) + 1, -d);
  camera.position.copy(focus).add(new Vector3(0, 2, 5));
  const orbit = orbitCamera();
  orbit.apply(camera, focus, park);
  return { camera, focus, orbit };
}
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
    orbit.apply(camera, focus, true);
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
  orbit.apply(camera, focus, true);
  assert.ok(Math.abs(camera.position.distanceTo(focus) - 1.65) < 1e-6);
  orbit.apply(camera, focus, true, true);
  assert.ok(camera.position.distanceTo(focus) > 3);
  orbit.zoom(10000);
  orbit.apply(camera, focus, true);
  assert.ok(Math.abs(camera.position.distanceTo(focus) - 14) < 1e-6);
  orbit.reset();
  camera.position.copy(focus).add(new Vector3(2, 3, 4));
  const original = camera.position.clone();
  orbit.apply(camera, focus, true);
  assert.equal(orbit.active, false);
  assert.ok(original.equals(camera.position));
});
test("a low angle stays above the terrain and stops before chalet walls", () => {
  const { camera, focus, orbit } = setup(0, 45);
  orbit.rotate(0, -1000, 800, 600);
  orbit.zoom(5000);
  orbit.apply(camera, focus, true);
  for (let i = 1; i <= 32; i++) {
    const v = focus.clone().lerp(camera.position, i / 32);
    assert.ok(v.y > surface(v.x, -v.z, true) + 0.3);
  }
  const h = chalets[0];
  const town = setup(h.x, h.d + 7, false);
  town.orbit.zoom(1000);
  town.orbit.apply(town.camera, town.focus, false);
  assert.ok(town.focus.distanceTo(town.camera.position) < 3);
  assert.ok(-town.camera.position.z > h.d + 4.5);
});
