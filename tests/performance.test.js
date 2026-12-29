import { test } from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, Color, Group, InstancedMesh, PlaneGeometry } from "three";
import { snowGrid, meshHeight } from "../src/terrain.js";
import { treeGeometry } from "../src/landscape.js";
import { surface } from "../src/mountain.js";
import { uploadInstances } from "../src/instances.js";
import { createSkier, skiers } from "../src/skier.js";
import { riderProfile } from "../src/traffic.js";
import { previewPose } from "../src/motion.js";
import { effects } from "../src/effects.js";
import { newRun } from "../src/run.js";

test("replay seeks rebuild powder once per visible frame and rewind deterministically", (t) => {
  // Only the radial sprite texture needs a canvas during setup.
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        translate() {},
        scale() {},
        fillRect() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  };
  t.after(() => {
    delete globalThis.document;
  });
  const scene = new Group();
  const update = effects(scene, surface, 1);
  const spray = scene.children.find(
    (o) => o.isPoints && o.geometry.attributes.position.count === 480,
  );
  const pos = spray.geometry.attributes.position;
  const r = Object.assign(newRun(), { speed: 15, lean: 0.6 });
  function seek() {
    update.reset();
    const version = pos.version;
    for (let i = 1; i <= 90; i++) {
      r.d = i * 0.5;
      r.time = i / 30;
      update(r, 1 / 30, 0, false, true);
    }
    assert.equal(pos.version, version);
    update(r, 0, 0, false);
    assert.equal(pos.version, version + 1);
    const count = spray.geometry.drawRange.count;
    assert.ok(count > 0 && count <= pos.count);
    return pos.array.slice(0, count * 3);
  }
  assert.deepEqual(seek(), seek());
});

test("rider meshes reuse the same cut without sharing colors, handedness or poses", () => {
  const first = createSkier(skiers[0]);
  const second = createSkier({ ...skiers[0], coat: "#098761" });
  const other = createSkier(skiers[1]);
  const jacket = (rig) => rig.root.getObjectByName("Storm shell").geometry;
  const a = jacket(first);
  const b = jacket(second);
  assert.equal(a.index, b.index);
  assert.equal(a.attributes.position, b.attributes.position);
  assert.equal(a.attributes.normal, b.attributes.normal);
  assert.notDeepEqual(a.attributes.color.array, b.attributes.color.array);
  assert.notEqual(a.attributes.position, jacket(other).attributes.position);
  for (const name of [
    "Thigh",
    "Gaiter",
    "Ski boot",
    "Pole and glove",
    "Upper sleeve",
    "Lower sleeve",
  ]) {
    const [left, right] = first.root.children.filter((o) => o.name === name);
    assert.notEqual(
      left.geometry.attributes.position,
      right.geometry.attributes.position,
    );
    assert.equal(
      left.geometry.attributes.position,
      other.root.getObjectByName(name).geometry.attributes.position,
    );
  }
  const head = second.root.getObjectByName("Head");
  const initial = head.quaternion.clone();
  first.pose(previewPose("carve", 0.7), {}, 0);
  assert.ok(head.quaternion.equals(initial));
  assert.ok(!first.root.getObjectByName("Head").quaternion.equals(initial));
});

test("eight equipped riders keep their unique mesh buffers below 10 MiB", () => {
  const buffers = new Set();
  for (let id = 0; id < 8; id++) {
    const rig = createSkier(riderProfile(id).style);
    for (const sport of ["ski", "board", "wing"]) {
      const pose = previewPose(sport === "wing" ? "stand" : "boots", 1);
      rig.pose({ ...pose, sport, canopy: 1 }, {}, 0);
    }
    rig.root.traverse(({ geometry }) => {
      if (!geometry) return;
      if (geometry.index) buffers.add(geometry.index.array.buffer);
      for (const attr of Object.values(geometry.attributes))
        buffers.add(attr.array.buffer);
    });
  }
  const bytes = [...buffers].reduce(
    (sum, buffer) => sum + buffer.byteLength,
    0,
  );
  assert.ok(bytes < 10 * 2 ** 20, bytes + " bytes");
});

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
