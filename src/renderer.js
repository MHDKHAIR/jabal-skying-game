import { WebGLRenderer } from "three";

// Report loss once per renderer. Three filters deliberate device destruction,
// so also observe the native promise while this renderer belongs to the game.
export function monitorDevice(renderer) {
  const canvas = renderer.domElement;
  const device = renderer.backend?.device;
  let signal,
    stopped = false,
    lost = false;
  const loss = new Promise((resolve) => {
    signal = resolve;
  });
  function report() {
    if (stopped || lost) return;
    lost = true;
    signal();
  }
  if (device) {
    renderer.onDeviceLost = report;
    device.lost.then(report);
  } else {
    canvas.addEventListener("webglcontextlost", report);
  }
  return {
    loss,
    async guard(task) {
      const result = await Promise.race([task, loss]);
      if (lost) throw new Error("Graphics device lost");
      return result;
    },
    get lost() {
      return lost;
    },
    stop() {
      stopped = true;
      canvas.removeEventListener("webglcontextlost", report);
    },
  };
}

// A context can finish submitting its first frame long before it is on
// screen. Poll the startup fence without blocking input or the browser UI.
export async function firstSubmission(renderer) {
  const device = renderer.backend?.device;
  if (device) return device.queue.onSubmittedWorkDone();
  const gl = renderer.getContext();
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  try {
    // Bound the extra loading time on drivers that never signal the fence.
    for (let i = 0; i < 120 && !gl.isContextLost(); i++) {
      if (gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
      await new Promise((resolve) => setTimeout(resolve, 8));
    }
  } finally {
    gl.deleteSync(fence);
  }
}

// A canvas can only bind one context type. Keep the original available for
// the GLSL renderer until Three has initialized a native WebGPU backend.
export async function createRenderer(canvas, requested) {
  const options = { antialias: true, alpha: true };
  if (requested === "webgpu" && navigator.gpu) {
    let renderer;
    try {
      const nodes = await import("./webgpu.js");
      const candidate = canvas.cloneNode(false);
      renderer = new nodes.WebGPURenderer({ ...options, canvas: candidate });
      await renderer.init();
      // Three may have silently chosen its own WebGL backend. In that case
      // use the game's established WebGL materials and renderer instead.
      if (renderer.backend.isWebGPUBackend) {
        canvas.replaceWith(candidate);
        candidate.dataset.renderer = "webgpu";
        return { renderer, nodes };
      }
    } catch (error) {
      console.warn("WebGPU startup failed. Using WebGL 2.", error);
    }
    if (renderer?.initialized) renderer.dispose();
  }
  const renderer = new WebGLRenderer({ ...options, canvas });
  canvas.dataset.renderer = "webgl2";
  return { renderer };
}
