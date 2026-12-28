import { WebGLRenderer } from "three";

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
