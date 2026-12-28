import { build, preview } from "vite";
import { chromium } from "playwright-core";

const config = {
  build: {
    outDir: "node_modules/.jabal-benchmark",
    rollupOptions: { input: "scripts/benchmark.html" },
  },
  logLevel: "error",
  preview: { host: "127.0.0.1", port: 0 },
};
await build(config);
const server = await preview(config);
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    args: ["--enable-precise-memory-info"],
  });
  const profiles = {
    desktop: { viewport: { width: 1280, height: 720 } },
    emulated: {
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
  };
  const compare = process.argv.includes("--renderers");
  const warm = process.argv.includes("--warm");
  const scenarios = compare
    ? ["webgl2", "webgpu", "fallback"].map((test) => ({
        test,
        quality: "auto",
        riders: 225,
      }))
    : ["performance", "auto", "high"].flatMap((quality) =>
        [150, 225, 300].map((riders) => ({ test: "webgl2", quality, riders })),
      );
  for (const [profile, options] of Object.entries(profiles)) {
    for (const { test, quality, riders } of scenarios) {
      const page = await browser.newPage(options);
      if (test === "fallback") {
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "gpu", {
            value: {
              requestAdapter: async () => {
                window.forcedFailure = true;
                throw new Error("Simulated WebGPU initialization failure");
              },
            },
          });
        });
      }
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      const url = new URL(
        "scripts/benchmark.html",
        server.resolvedUrls.local[0],
      );
      const renderer = test === "fallback" ? "webgpu" : test;
      url.search = new URLSearchParams({ quality, riders, renderer });
      if (warm && test !== "fallback") url.searchParams.set("warm", "1");
      await page.goto(url.href);
      const result = await page.evaluate(() => window.result);
      if (!result || errors.length)
        throw new Error(errors.join("\n") || "No results");
      if (
        test === "fallback" &&
        (!(await page.evaluate(() => window.forcedFailure)) ||
          result.renderer !== "webgl2")
      )
        throw new Error("Forced WebGPU failure did not start WebGL 2");
      if (test === "webgpu" && result.renderer !== "webgpu")
        console.warn(
          "Native WebGPU unavailable on " +
            profile +
            ". The following measurements are for WebGL 2.",
        );
      console.log(JSON.stringify({ profile, test, ...result }));
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
