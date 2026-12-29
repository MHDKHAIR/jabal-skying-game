import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import {
  finish,
  surface,
  park,
  lips,
  eastLimit,
  kestrel,
  saddleX,
  shadeWidth,
} from "../src/mountain.js";
import { snowGrid, streamSnow } from "../src/terrain.js";

function mountain() {
  const chunks = [];
  for (let start = -64; start < finish + 64; start += 128)
    chunks.push({ start, chunk: new Group() });
  const snow = streamSnow(chunks, new MeshBasicMaterial());
  return { chunks, ...snow };
}

test("all strip borders match vertex for vertex across mixed detail and rider crossings", () => {
  const { chunks, update, height } = mountain();
  const pairs = new Set();
  for (let i = 1; i < chunks.length; i++) {
    const d = chunks[i].start;
    for (const offset of [-240, -180, -90, -0.001, 0.001]) {
      update(d + offset, 0, false);
      const a = chunks[i - 1].strip,
        b = chunks[i].strip;
      pairs.add(a.stride + "/" + b.stride);
      const width = a.xs.length * 3;
      assert.deepEqual(
        a.position.array.subarray(0, width),
        b.position.array.subarray(-width),
      );
      if (Math.abs(offset) < 1) {
        assert.equal(a.stride, 1);
        assert.equal(b.stride, 1);
        for (const x of [-153, park.x, 0, 61, saddleX, kestrel.x, eastLimit]) {
          assert.ok(
            Math.abs(height(x, d - 0.001) - height(x, d + 0.001)) < 0.01,
          );
          assert.equal(height(0, d), Math.fround(surface(0, d)));
        }
      }
    }
  }
  assert.ok(pairs.has("1/2") && pairs.has("2/4"));
});

test("the eastern face has continuous snow, shadows and close ground contacts", () => {
  const { chunks, update, height } = mountain();
  for (const chunk of chunks) {
    const d = chunk.start + 64;
    update(d, 0, false);
    const { xs, geometry } = chunk.strip;
    assert.ok(xs.at(-1) > eastLimit);
    for (const [i, x] of xs.entries()) {
      const u = geometry.attributes.uv.getX(i);
      assert.ok(u >= 0 && u <= 1);
      assert.ok(Math.abs(u * shadeWidth - 256 - x) < 0.0001);
    }
    for (let x = saddleX; x <= eastLimit; x += 2)
      assert.ok(Math.abs(height(x, d) - surface(x, d)) < 0.12);
  }
});

test("flight prefetch, seek and return preserve takeoffs and release old buffers", () => {
  const { chunks, update, height } = mountain();
  const d = lips[0];
  update(d, 2, false);
  const original = height(park.x, d);
  const count = () => chunks.filter((c) => c.strip).length;
  const ground = count();
  update(d, 2, true);
  assert.equal(count(), ground + 1);
  assert.ok(chunks.some((c) => c.strip?.stride === 4 && c.start > d + 430));
  let disposed = 0;
  const resident = count();
  for (const { strip } of chunks)
    strip?.geometry.addEventListener("dispose", () => disposed++);
  update(0, 0, false);
  assert.equal(disposed, resident);
  assert.equal(height(park.x, d), surface(park.x, d));
  update(d, 0, false);
  assert.equal(height(park.x, d), original);
  assert.ok(
    chunks.find((c) => c.start <= d && c.start + 128 > d).strip.ds.includes(d),
  );
});

test("repeated downhill and uphill trips keep a bounded set of live snow buffers", () => {
  const { chunks, update } = mountain();
  const live = new Set();
  let peak = 0;
  const trips = [];
  for (let pass = 0; pass < 2; pass++) {
    const samples = [];
    for (let i = 0; i <= finish * 2; i += 64) {
      update(Math.min(i, finish * 2 - i), 2, true);
      let bytes = 0;
      for (const { strip, chunk } of chunks) {
        assert.equal(chunk.children.length, strip ? 1 : 0);
        if (!strip) continue;
        const g = strip.geometry;
        if (!live.has(g)) {
          live.add(g);
          g.addEventListener("dispose", () => live.delete(g));
        }
        for (const attr of [g.index, ...Object.values(g.attributes)])
          bytes += attr.array.byteLength;
      }
      assert.equal(live.size, chunks.filter((c) => c.strip).length);
      peak = Math.max(peak, live.size);
      samples.push(bytes);
    }
    trips.push(samples);
  }
  assert.ok(peak <= 11);
  assert.ok(Math.max(...trips[0]) < 4 * 1024 ** 2);
  assert.deepEqual(trips[0], trips[1]);
});

test("a forward seek defers only hidden rear strips and an orbit immediately fills them", () => {
  const { chunks, update } = mountain();
  update(0, 1, false);
  const d = 2497;
  update(d, 1, false, { forward: true });
  for (const { start, strip } of chunks)
    if (start + 128 > d - 12 && start < d + 370) assert.ok(strip);
  const rear = chunks.find((c) => c.start === 2240);
  assert.ok(!rear.strip);
  update(d, 1, false);
  assert.ok(rear.strip);
});

test("refining and simplifying snow reproduces freshly sampled takeoff geometry", () => {
  const { chunks, update } = mountain();
  const slot = chunks.find(
    (c) => c.start <= lips[0] && c.start + 128 > lips[0],
  );
  for (const [offset, stride] of [
    [260, 4],
    [150, 2],
    [0, 1],
    [150, 2],
    [260, 4],
  ]) {
    update(slot.start - offset, 0, false);
    const strip = slot.strip;
    assert.equal(strip.stride, stride);
    const fresh = snowGrid(strip.xs, strip.ds, new Map());
    for (const name of ["position", "uv", "normal"])
      assert.deepEqual(
        strip.geometry.attributes[name].array,
        fresh.attributes[name].array,
      );
  }
});

test("a jump to West Cliff loads visible snow before flight prefetch at every preset", () => {
  for (const [detail, reach] of [280, 370, 430].entries()) {
    const { chunks, update } = mountain();
    update(finish, detail, false);
    update(12, detail, true, { forward: true });
    for (const { start, strip } of chunks)
      assert.equal(!!strip, start < 12 + reach);
    update(13, detail, true);
    assert.ok(
      chunks.some(({ start, strip }) => strip && start >= 13 + reach + 64),
    );
    update(2496, detail, true, { forward: false });
    for (const { start, strip } of chunks)
      assert.equal(!!strip, start + 128 > 2496 - reach && start < 2496 + reach);
  }
});
