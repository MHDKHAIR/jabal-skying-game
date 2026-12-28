import test from "node:test";
import assert from "node:assert/strict";
import { firstSubmission, monitorDevice } from "../src/renderer.js";

test("loss interrupts startup even if the driver never finishes the frame", async () => {
  const canvas = new EventTarget();
  const monitor = monitorDevice({ domElement: canvas });
  assert.equal(await monitor.guard(Promise.resolve(42)), 42);
  const loading = monitor.guard(new Promise(() => {}));
  canvas.dispatchEvent(new Event("webglcontextlost"));
  await assert.rejects(loading, /Graphics device lost/);
  await assert.rejects(
    monitor.guard(Promise.resolve()),
    /Graphics device lost/,
  );
});

test("WebGL startup polls the first frame without blocking and releases the fence", async () => {
  const sync = {};
  const calls = [];
  let polls = 0;
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    TIMEOUT_EXPIRED: 2,
    fenceSync: (type, flags) => {
      assert.deepEqual([type, flags], [1, 0]);
      return sync;
    },
    flush: () => calls.push("flush"),
    isContextLost: () => false,
    clientWaitSync(fence, flags, timeout) {
      assert.equal(fence, sync);
      assert.deepEqual([flags, timeout], [0, 0]);
      calls.push("poll");
      return ++polls === 1 ? this.TIMEOUT_EXPIRED : 3;
    },
    deleteSync(fence) {
      assert.equal(fence, sync);
      calls.push("delete");
    },
  };
  await firstSubmission({ getContext: () => gl });
  assert.deepEqual(calls, ["flush", "poll", "poll", "delete"]);
});

test("WebGPU loss is reported once across the renderer and native callbacks", async () => {
  const { promise, resolve } = Promise.withResolvers();
  const renderer = {
    domElement: new EventTarget(),
    backend: { device: { lost: promise } },
  };
  const monitor = monitorDevice(renderer);
  let count = 0;
  monitor.loss.then(() => count++);
  renderer.onDeviceLost({ reason: "unknown" });
  resolve({ reason: "unknown" });
  await monitor.loss;
  assert.ok(monitor.lost);
  assert.equal(count, 1);
});

test("retiring a renderer ignores delayed loss events and explicit destruction", async () => {
  const { promise, resolve } = Promise.withResolvers();
  const canvas = new EventTarget();
  const gpu = monitorDevice({
    domElement: canvas,
    backend: { device: { lost: promise } },
  });
  const gl = monitorDevice({ domElement: canvas });
  gpu.stop();
  gl.stop();
  resolve({ reason: "destroyed" });
  canvas.dispatchEvent(new Event("webglcontextlost"));
  await promise;
  assert.equal(gpu.lost, false);
  assert.equal(gl.lost, false);
});

test("a replacement WebGL context has its own loss signal", async () => {
  const first = new EventTarget();
  const second = new EventTarget();
  const a = monitorDevice({ domElement: first });
  const b = monitorDevice({ domElement: second });
  first.dispatchEvent(new Event("webglcontextlost"));
  await a.loss;
  assert.equal(a.lost, true);
  assert.equal(b.lost, false);
  second.dispatchEvent(new Event("webglcontextlost"));
  await b.loss;
  assert.equal(b.lost, true);
});
