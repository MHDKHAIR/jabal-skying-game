import { test } from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, Color, InstancedMesh, PlaneGeometry } from "three";
import { snowGrid, meshHeight, treeGeometry } from "../src/landscape.js";
import { surface } from "../src/mountain.js";
import { uploadInstances } from "../src/instances.js";

test("snow strips reuse indices without changing takeoff triangles or contact heights", () => {
  const cache = new Map(),
    xs = [-51, -48, -43, -38, -35],
    ds = [2441, 2444, 2445, 2446];
  const a = snowGrid(xs, ds, cache);
  const b = snowGrid(
    xs,
    ds.map((d) => d + 128),
    cache,
  );
  const c = snowGrid(xs, ds.slice(1), cache);
  assert.equal(a.index, b.index);
  assert.notEqual(a.index, c.index);
  assert.notEqual(a.attributes.position, b.attributes.position);
  const reference = new PlaneGeometry(1, 1, xs.length - 1, ds.length - 1);
  assert.deepEqual(a.index.array, reference.index.array);
  const { position, normal } = a.attributes;
  for (const x of xs)
    for (const d of ds)
      assert.equal(
        meshHeight({ xs, ds, position }, x, d),
        Math.fround(surface(x, d)),
      );
  for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0);
});

test("distant trees preserve the crown, wind weights and rooted base with fewer triangles", () => {
  for (const kind of ["larch", "pine", "fir"]) {
    const near = treeGeometry(kind),
      far = treeGeometry(kind, true);
    assert.equal(far.index.count * 4, near.index.count);
    for (const key of ["position", "uv", "bend"]) {
      const a = near.attributes[key],
        b = far.attributes[key];
      for (let i = 0; i < b.count; i++) {
        const j = Math.floor(i / 3) * 10 + (i % 3) * 2;
        for (let k = 0; k < b.itemSize; k++)
          assert.equal(b.getComponent(i, k), a.getComponent(j, k));
      }
    }
  }
});

test("instance uploads follow the active count after shrinking, hiding and seeking", () => {
  const mesh = new InstancedMesh(new BoxGeometry(), undefined, 64);
  mesh.setColorAt(0, new Color());
  for (const count of [64, 3, 0, 29]) {
    mesh.count = count;
    uploadInstances(mesh);
    assert.equal(mesh.visible, count > 0);
    if (!count) continue;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
      assert.deepEqual(attribute.updateRanges, [
        { start: 0, count: count * attribute.itemSize },
      ]);
    }
  }
});
