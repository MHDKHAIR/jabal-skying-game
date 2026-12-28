# v1.0-alpha.1 · Renderer evaluation

**28 December 2026** · [Run the game](../README.md) · [Roadmap](../ROADMAP.md)

WebGL 2 remains the default. The first WebGPU run had a shorter median frame interval in the emulated touch viewport, but both viewports showed more intervals over 33.4 ms and higher peak JavaScript heap use with WebGPU. A single pass on one GPU is insufficient to choose defaults for other devices.

## Repeat the comparison

Run `npm run renderers` with Chrome installed, or set `CHROME_CHANNEL=msedge` for Edge. The [runner](../scripts/benchmark.js) builds a separate local benchmark. Each viewport runs the [190-frame route](../scripts/route.js) three times with Auto graphics and 225 riders. It visits Summit, Larch Forest in windy snow, the descent, West Cliff flight, parachute landing and replay.

The third pass makes the browser reject the adapter request. The check fails unless that request occurred and the route completed in WebGL 2. Read the `renderer` field for the actual backend. The WebGPU request may fall back on machines without support. The WebGL-specific GPU string and indexed triangle counters are null for WebGPU.

## First run

Headless Chrome 158 on Windows, Intel UHD Graphics. Desktop used 1280 × 720 at 1×. Emulated touch used 844 × 390 at 2× on the same computer. [Measurement definitions](performance.md#what-was-measured) match the release benchmark. Load time includes the initial scene draw. Cache state, shader compilation and system load can change these results.

| Viewport       | Actual renderer       | Load ms | Median ms | P95 ms | Over 33.4 ms | Peak JS heap MiB |
| -------------- | --------------------- | ------: | --------: | -----: | -----------: | ---------------: |
| Desktop        | WebGL 2               |    6721 |      16.8 |   83.3 |           14 |            113.6 |
| Desktop        | WebGPU                |    2488 |      16.3 |  114.7 |           26 |            126.3 |
| Desktop        | WebGL 2 after failure |    4593 |      17.1 |   90.3 |           15 |            107.1 |
| Emulated touch | WebGL 2               |    3298 |      16.6 |   57.8 |           13 |            105.9 |
| Emulated touch | WebGPU                |    2413 |       8.7 |   91.2 |           22 |            125.4 |
| Emulated touch | WebGL 2 after failure |    4663 |      16.6 |   90.7 |           14 |            106.2 |

## What remains

- **Integrated desktop graphics** — Keep WebGL 2 as the default. Repeat with warm caches and examine long frames when entering a scene or seeking replay.
- **Dedicated desktop graphics and physical phones** — Keep the existing default pending tests on those devices. Phone emulation uses the desktop GPU.
- **Visual checks** — The character preview, summit, sky, snow, trees, tracks and replay were visible in Chrome. WebGPU uses simplified tree movement, snow relief and lake reflections. Compare close-ups in all graphics presets, including a change from Performance to High during play.
- **Recovery** — The [startup path](../src/renderer.js) tries WebGPU on a separate canvas so initialization failure leaves the original canvas free for WebGL 2. Recovering from device loss during a run remains open.
