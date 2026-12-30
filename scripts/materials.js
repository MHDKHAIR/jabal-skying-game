import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";

// Decode the captured PNGs in Chrome. Compare RGB only, in 8-bit channel units.
async function difference(page, a, b) {
  return page.evaluate(
    async (images) => {
      const [left, right] = await Promise.all(
        images.map(async (data) => {
          const image = new Image();
          image.src = "data:image/png;base64," + data;
          await image.decode();
          const { width, height } = image;
          const ctx = new OffscreenCanvas(width, height).getContext("2d");
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, width, height).data;
        }),
      );
      let total = 0;
      for (let i = 0; i < left.length; i++) {
        if (i % 4 !== 3) total += Math.abs(left[i] - right[i]);
      }
      return total / (left.length * 0.75);
    },
    [a, b],
  );
}

// Hold the camera and simulation clock still across backends and preset changes.
// The screenshots stay outside the production build.
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  console.log("Chrome", browser.version());
  const reference = new Map();
  for (const renderer of ["webgl2", "webgpu"]) {
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (
        msg.type() === "error" ||
        /Keeping simplified|GPUValidationError/.test(msg.text())
      )
        errors.push(msg.text());
    });
    await page.route("**/materials.html", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><link rel="icon" href="/peak.svg"><body style="margin:0"><canvas style="width:100vw;height:100vh;display:block"></canvas>',
      }),
    );
    await page.goto(
      new URL("materials.html", server.resolvedUrls.local[0]).href,
    );
    const actual = await page.evaluate(async (requested) => {
      const game = await import("/src/view.js");
      const { snowSeason } = await import("/src/snowpack.js");
      const drifted = snowSeason()("snowyWind", 35);
      const { lake, line } = await import("/src/mountain.js");
      const view = await game.createView(
        document.querySelector("canvas"),
        "performance",
        requested,
      );
      await view.prepare();
      view.start(0);
      const r = game.newRun(false, game.skiers[0]);
      await view.firstFrame(r, {});
      const shots = {
        approach: [line(2495.9), 2495.9, 0, 0.25, 6],
        crossing: [line(2496.1), 2496.1, 0, 0.25, 6],
        revisit: [line(2496.1), 2496.1, 0, 0.25, 6],
        piste: [line(180) + 8, 180, 0, 0.94, 4.5],
        covered: [line(180) + 8, 180, 0, 0.94, 4.5],
        forest: [-84, 162, 0, -0.12, 4],
        lake: [lake.x, lake.d - 10, 0, 0.14, 5],
        frost: [lake.x, lake.d - 10, 0, 1.1, 5],
        sunset: [0, 0, 0.28, 0.04, 5],
        village: [36, 3558, 0, 0.19, 6],
        midnight: [36, 3558, 0, 0.19, 6],
        moon: [0, 0, 0.28, -0.2, 4],
        nightSnow: [line(180) + 8, 180, 0, 0.45, 5],
      };
      window.setQuality = view.setQuality;
      window.drawShot = async (name) => {
        const forest = [
          "forest",
          "gust",
          "storm",
          "heavy",
          "blizzard",
        ].includes(name);
        const heavy = name === "heavy" || name === "blizzard";
        const [x, d, ...angle] = shots[forest ? "forest" : name];
        Object.assign(r, {
          x,
          d,
          time: name === "gust" ? 4 : 2,
          minute:
            { sunset: 1040, midnight: 0, moon: 280, nightSnow: 1320 }[name] ??
            840,
          wind: forest ? 1 : 0,
          snow: heavy
            ? 1
            : ["frost", "storm", "nightSnow"].includes(name)
              ? 0.7
              : 0,
          blizzard: name === "blizzard" ? 1 : 0,
          pack: name === "covered" ? drifted : null,
        });
        view.orbit.setAngle(...angle);
        view.draw(r, 0, {});
        await new Promise(requestAnimationFrame);
        view.draw(r, 0, {});
      };
      return view.canvas.dataset.renderer;
    }, renderer);
    assert.equal(actual, renderer, "Comparison requires native " + renderer);
    let previousPiste;
    for (const preset of ["performance", "high", "auto"]) {
      await page.evaluate((key) => window.setQuality(key), preset);
      const shots = {};
      const differences = {};
      for (const name of [
        "approach",
        "crossing",
        "piste",
        "covered",
        "forest",
        "gust",
        "storm",
        "heavy",
        "blizzard",
        "lake",
        "frost",
        "sunset",
        "village",
        "midnight",
        "moon",
        "nightSnow",
        "revisit",
      ]) {
        await page.evaluate((name) => window.drawShot(name), name);
        const key = preset + "-" + name;
        const path = `node_modules/.jabal-materials/${renderer}-${key}.png`;
        const frame = (await page.screenshot({ path })).toString("base64");
        assert.deepEqual(errors, []);
        shots[name] = frame;
        if (renderer === "webgl2") reference.set(key, frame);
        else {
          const error = await difference(page, reference.get(key), frame);
          differences[name] = error.toFixed(2);
          // Allow some variation in anti-aliasing and distant fog. The
          // close-up snow shot is sensitive to missing fine relief.
          const limit = name === "piste" ? 1 : name === "lake" ? 3 : 2;
          assert.ok(error < limit, key + " mean RGB difference " + error);
        }
      }
      assert.ok(
        (await difference(page, shots.piste, shots.covered)) > 1,
        "Missing accumulated snow on the clear piste",
      );
      assert.ok(
        (await difference(page, shots.heavy, shots.blizzard)) > 1,
        "Blizzard looks identical to ordinary heavy snow",
      );
      assert.ok(
        (await difference(page, shots.forest, shots.gust)) > 1,
        "Missing wind movement",
      );
      assert.ok(
        (await difference(page, shots.village, shots.midnight)) > 35,
        "Missing change from day to night",
      );
      assert.ok(
        (await difference(page, shots.crossing, shots.revisit)) < 0.1,
        "Scenery changed after returning to the same strip",
      );
      if (previousPiste)
        assert.ok(
          (await difference(page, previousPiste, shots.piste)) > 0.25,
          "Missing snow detail change",
        );
      previousPiste = shots.piste;
      console.log(renderer, preset, differences);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
