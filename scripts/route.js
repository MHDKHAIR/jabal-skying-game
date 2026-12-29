import * as game from "../src/view.js";
import { destinations, travelTo } from "../src/resort.js";
import { line, finish } from "../src/mountain.js";
import { soundscape } from "../src/soundscape.js";
import { presets, activityLevels } from "../src/quality.js";

const nextFrame = () => new Promise(requestAnimationFrame);
const round = (n) => Math.round(n * 10) / 10;

async function benchmark() {
  const params = new URLSearchParams(location.search);
  const quality = params.get("quality") || "auto";
  const riders = Number(params.get("riders") || 225);
  if (
    !Object.hasOwn(presets, quality) ||
    !Object.values(activityLevels).includes(riders)
  )
    throw new Error("Unknown graphics preset or rider count");
  const requested = params.get("renderer") || "webgl2";
  const view = await game.createView(
    document.querySelector("canvas"),
    quality,
    requested,
  );
  const renderer = view.canvas.dataset.renderer;
  const gl = renderer === "webgl2" ? view.canvas.getContext("webgl2") : null;
  const debug = gl?.getExtension("WEBGL_debug_renderer_info");
  const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null;
  const counter = gl ? { triangles: 0 } : null;
  for (const name of gl ? ["drawElements", "drawElementsInstanced"] : []) {
    const draw = gl[name].bind(gl);
    gl[name] = (...args) => {
      if (args[0] === gl.TRIANGLES)
        counter.triangles += (args[1] / 3) * (args[4] ?? 1);
      draw(...args);
    };
  }
  await view.prepare();
  if (params.has("soak"))
    window.repeatRoute = () => route(view, riders, counter, true);
  const first = await route(view, riders, counter);
  if (params.get("warm") === "1")
    first.warm = await route(view, riders, counter, true);
  return { requested, renderer, gpu, quality, riders, ...first };
}

// A repeat uses the same scene, shaders and rider pools with fresh simulation
// and replay state. Keep setup and the offscreen glide out of the samples.
async function route(view, riders, counter, warm = false) {
  view.start(0);
  const r = game.newRun(false, game.skiers[0]);
  const traffic = game.traffic(riders),
    wildlife = game.wildlife(),
    tape = game.recorder();
  function tick(keys = {}) {
    const before = game.snapshot(r);
    r.windTravel += (r.wind * (9 + 2 * Math.sin(r.time * 1.45))) / 90;
    game.step(r, keys, r.snow, 1 / 90);
    r.traffic = traffic(r, before);
    r.wildlife = wildlife(r);
    tape.record(r, keys);
  }
  function render() {
    view.draw(r, 1 / 30, {});
    soundscape(r, view.cameraRight, false);
  }
  tick();
  await view.firstFrame(r, {}, 1 / 30);
  soundscape(r, view.cameraRight, false);
  await nextFrame();
  await nextFrame();
  const loadMs = warm ? undefined : Math.round(performance.now());
  const times = [],
    timing = {},
    stages = {};
  let peak = 0,
    total = 0;
  async function stage(name, frames, draw) {
    let start = await nextFrame();
    const work = [];
    if (counter) counter.triangles = 0;
    for (let i = 0; i < frames; i++) {
      const before = performance.now();
      draw(i);
      work.push(performance.now() - before);
      const end = await nextFrame();
      times.push(end - start);
      start = end;
      peak = Math.max(peak, performance.memory?.usedJSHeapSize ?? 0);
    }
    stages[name] = counter ? Math.round(counter.triangles / frames) : null;
    const intervals = times.slice(-frames);
    timing[name] = {
      slow: intervals.filter((ms) => ms > 33.4).length,
      worstMs: round(Math.max(...intervals)),
      worstFrame: intervals.indexOf(Math.max(...intervals)) + 1,
      maxWorkMs: round(Math.max(...work)),
      workMs: round(work.reduce((a, b) => a + b, 0)),
    };
    if (counter) total += counter.triangles;
  }
  // Use fixed ticks and camera positions so slower hardware sees the same route.
  const ride = () => {
    for (let i = 0; i < 3; i++) tick();
    render();
  };
  function visit(name) {
    if (
      !travelTo(
        r,
        destinations.findIndex((p) => p.name === name),
      )
    )
      throw new Error("Could not visit " + name);
  }
  visit("Summit");
  await stage("station", 24, ride);
  visit("Larch Forest");
  Object.assign(r, {
    travel: "ski",
    stance: 1,
    wind: 1,
    snow: 1,
    speed: 15,
    invincible: 30,
  });
  await stage("forest", 24, ride);
  r.wind = r.snow = 0;
  await stage("descent", 48, (i) => {
    r.d = (i * (finish - 5)) / 47;
    r.x = line(r.d);
    r.resets++;
    ride();
  });
  visit("West Cliff");
  tick({ launch: true });
  if (r.sport !== "wing") throw new Error("Launch failed");
  await stage("flight", 40, ride);
  tick({ jump: true });
  if (!r.canopy) throw new Error("Deployment failed");
  // Skip the middle of the glide without skipping simulation or recording.
  for (let i = 0; i < 1090; i++) tick();
  await stage("landing", 30, ride);
  if (r.sport !== "ski" || !r.flightResult) throw new Error("Landing failed");
  const frames = tape.clip();
  view.beginReplay();
  await stage("seek", 24, (i) =>
    view.playback(frames, (i * 709) % frames.length, 1 / 30),
  );
  view.endReplay();
  times.sort((a, b) => a - b);
  const percentile = (p) => round(times[Math.ceil(times.length * p) - 1]);
  return {
    loadMs,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    framesOver33ms: times.filter((ms) => ms > 33.4).length,
    peakHeapMiB: peak ? round(peak / 2 ** 20) : null,
    triangles: counter ? Math.round(total / times.length) : null,
    stages,
    timing,
  };
}

window.result = benchmark().then((result) => {
  if (!window.repeatRoute)
    document.body.innerText = JSON.stringify(result, null, 2);
  return result;
});
