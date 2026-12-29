import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import {
  holdLiveWindow,
  streamScenery,
  treeGeometry,
} from "../src/landscape.js";
import { finish } from "../src/mountain.js";
import { streamSnow } from "../src/terrain.js";

test("scenery batches follow snow, refresh bounds on jumps and reconstruct the same strip", () => {
  const chunks = [];
  for (let start = -64; start < finish + 64; start += 128)
    chunks.push({ start, chunk: new Group() });
  const models = ["fir", "pine", "larch"].map((kind) => ({
    kind,
    geometry: treeGeometry(kind),
    distant: treeGeometry(kind, true),
    material: new MeshBasicMaterial(),
  }));
  const scene = new Group();
  const snow = streamSnow(chunks, new MeshBasicMaterial());
  const update = streamScenery(scene, models, new MeshBasicMaterial());
  const live = new Set();
  function visit(d) {
    snow.update(d, 1, false);
    update(chunks, d);
    const current = new Set();
    for (const { start, chunk, props, strip, ridge, snow: mesh } of chunks) {
      assert.equal(!!props, !!strip);
      if (!strip) assert.equal(chunk.children.length, 0);
      if (strip) current.add(mesh);
      if (ridge) {
        assert.equal(
          ridge.visible,
          Math.max(0, start - d, d - start - 128) < 660,
        );
        for (const face of ridge.children) {
          current.add(face);
          current.add(face.geometry);
          if (!face.geometry.boundingSphere)
            face.geometry.computeBoundingSphere();
          assert.ok(
            Math.abs(-face.geometry.boundingSphere.center.z - start - 64) < 1,
          );
        }
      }
      for (const obj of chunk.children.filter((o) => o.isInstancedMesh)) {
        current.add(obj);
        assert.ok(obj.count <= obj.instanceMatrix.count);
        if (!obj.boundingSphere) obj.computeBoundingSphere();
        assert.ok(Math.abs(-obj.boundingSphere.center.z - start - 64) < 90);
      }
    }
    for (const obj of live)
      assert.ok(current.has(obj), "retired buffer missing dispose");
    for (const obj of current)
      if (!live.has(obj)) {
        live.add(obj);
        obj.addEventListener("dispose", () => live.delete(obj));
      }
    assert.ok(
      scene.children.length <= (chunks.some((c) => c.liveRidge) ? 26 : 13),
    );
  }
  visit(2496);
  const slot = chunks.find((c) => c.start === 2496);
  const face = slot.ridge.children[0].geometry;
  const poles = slot.props.poles;
  const positions = face.attributes.position.array.slice();
  const matrices = poles.instanceMatrix.array.slice(0, poles.count * 16);
  const snowMesh = slot.snow;
  holdLiveWindow(chunks, true);
  visit(0);
  const summit = chunks[0].snow;
  visit(finish);
  assert.ok(!live.has(summit));
  assert.equal(slot.snow, snowMesh);
  assert.equal(slot.props.poles, poles);
  assert.equal(slot.ridge.children[0].geometry, face);
  assert.equal(slot.ridge.visible, false);
  holdLiveWindow(chunks, false);
  visit(2496);
  assert.equal(slot.snow, snowMesh);
  visit(3800);
  assert.ok(!live.has(snowMesh));
  assert.ok(!slot.props && !slot.ridge);
  assert.ok(live.has(face));
  assert.ok(face.boundingSphere.center.z < -3000);
  assert.ok(face.attributes.position.version > 0);
  visit(0);
  visit(2496);
  assert.deepEqual(
    slot.ridge.children[0].geometry.attributes.position.array,
    positions,
  );
  assert.deepEqual(
    slot.props.poles.instanceMatrix.array.slice(0, matrices.length),
    matrices,
  );
});
