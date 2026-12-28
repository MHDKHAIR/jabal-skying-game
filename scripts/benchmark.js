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
  for (const [profile, options] of Object.entries(profiles)) {
    for (const quality of ["performance", "auto", "high"]) {
      for (const riders of [150, 225, 300]) {
        const page = await browser.newPage(options);
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });
        const url = new URL(
          "scripts/benchmark.html",
          server.resolvedUrls.local[0],
        );
        url.search = new URLSearchParams({ quality, riders });
        await page.goto(url.href);
        const result = await page.evaluate(() => window.result);
        if (!result || errors.length)
          throw new Error(errors.join("\n") || "No results");
        console.log(JSON.stringify({ profile, ...result }));
        await page.close();
      }
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
