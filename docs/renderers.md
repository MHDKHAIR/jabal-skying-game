# v1.0-alpha.1 · Renderer evaluation

**28 December 2026** · [Run the game](../README.md) · [Roadmap](../ROADMAP.md)

WebGL 2 remains the default. WebGPU is available with `?renderer=webgpu` on localhost or HTTPS. In dev.5, WebGL 2 used less JavaScript heap in both viewports. The results cover one Windows machine. Phone emulation uses its desktop GPU.

## Dev.5 graphics recovery

The [renderer](../src/renderer.js) tries WebGPU on a separate canvas so initialization failure leaves the original canvas available for WebGL 2. If the graphics device is lost during play, the game pauses, releases the old renderer and rebuilds the scene on a fresh WebGL 2 canvas. WebGL 2 stays active until reload. If the replacement fails, **Try again** retains the run and **Main menu** ends it.

The [production playtest](../scripts/playtest.js) took Chrome offline during each interruption. It checked the run clock and saved profile before and after each reset. All four routes cleared 24 gates, completed the flight and gear changes, stepped back one frame from the selected replay position and retained progress after reload.

| Command                               | Desktop keyboard                                | Emulated touch                                                                            |
| ------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run playtest -- --loss`          | Lost WebGL 2 during skiing and replay           | Lost WebGL 2 during flight, retried a failed replacement and lost WebGL 2 again in replay |
| `npm run playtest -- --webgpu --loss` | Lost WebGPU during skiing and WebGL 2 in replay | Lost WebGPU in replay                                                                     |

Recovery reuses downloaded images and reconstructs the last three seconds of live tracks from the recording. Older marks can disappear. The run lives in the current page, so a browser reload or a tab closed by the operating system still ends it.

### First frame and repeat visits

WebGL 2 now checks a GPU fence during loading, with a bounded wait before play. WebGPU waits for submitted work as in dev.4. The 18 material comparisons passed again. The table shows one `npm run renderers -- --warm` run on Chrome 158 with Intel UHD Graphics. Each pass covers 190 intervals.

| Viewport       | Renderer | Load ms | P95 ms | Over 33.4 ms | Peak JS heap MiB | Repeat over 33.4 ms |
| -------------- | -------- | ------: | -----: | -----------: | ---------------: | ------------------: |
| Desktop        | WebGL 2  |    3369 |   27.8 |            1 |             67.5 |                   0 |
| Desktop        | WebGPU   |    2480 |   21.0 |            1 |             82.7 |                   0 |
| Emulated touch | WebGL 2  |    2195 |    7.8 |            0 |             72.1 |                   0 |
| Emulated touch | WebGPU   |    2602 |   20.8 |            1 |             81.8 |                   0 |

The four first passes recorded 3 slow intervals out of 760, compared with 10 in dev.4. Both forced startup failures also completed on WebGL 2. Each had one 48.7 ms interval at the station. These two fallback passes are separate from the table. Cache state and system load vary between runs, so a single comparison cannot isolate the effect of the fence.

## Dev.4 frame pacing

Run `npm run renderers -- --warm` to repeat each native route with the same renderer, terrain, shaders and rider pools. Each repeat starts a fresh simulation and replay recording. The forced fallback runs once per viewport. The JSON `timing` section reports slow frames, the longest interval and its one-based frame number for each stage. The work times measure elapsed time in the simulation and draw calls, including any blocking by the driver. They do not measure GPU execution time.

On Chrome 158 with Intel UHD Graphics, 36 of the 44 slow frames in the dev.3 baseline came during the first descent. In dev.4 the descent accounted for 4 of 10. Each first-pass row below covers 190 intervals with Auto graphics and 225 riders. The arrows compare a new dev.3 baseline using the stage timer with dev.4. One sample per configuration limits precision.

| Viewport       | Renderer |     Load ms |      P95 ms | Over 33.4 ms | Peak JS heap MiB | Dev.4 repeat P95 ms |
| -------------- | -------- | ----------: | ----------: | -----------: | ---------------: | ------------------: |
| Desktop        | WebGL 2  | 3425 → 3773 | 34.7 → 21.0 |       10 → 2 |     108.7 → 66.9 |                 8.6 |
| Desktop        | WebGPU   | 2420 → 3318 | 42.1 → 27.6 |       12 → 5 |     132.2 → 82.1 |                 8.8 |
| Emulated touch | WebGL 2  | 2731 → 2736 | 34.6 → 13.8 |       11 → 1 |     118.7 → 76.9 |                 8.9 |
| Emulated touch | WebGPU   | 2354 → 3461 | 41.7 → 21.1 |       11 → 2 |     127.1 → 92.3 |                 8.2 |

Both builds had zero slow frames in the four repeat passes of this comparison. Dev.4 repeat peak heap ranged from 84.9 to 97.5 MiB. Both forced failures completed in WebGL 2. Those runs are excluded from the comparison, and the emulated fallback still recorded a 200 ms interval at the station.

- **Startup** — The loading screen stays up while the game prepares cave and flight shaders and waits for the first WebGPU frame. This moved work into loading. WebGPU startup took about one second longer in this comparison.
- **Riders** — The [geometry test](../tests/performance.test.js) counts unique vertex and index buffers for eight outfits with all gear. They fell from 46.4 to 8.5 MiB. Expanding the meshes produced identical vertex data across all 463,296 triangles. The WebGL counter now includes previously unindexed clothing, so its indexed triangle totals cannot be compared directly with older builds.
- **Replay** — A seek now advances particle ages without rewriting the spray vertices for each hidden sample. Neither build showed a slow replay frame during this comparison.

## Dev.3 material checks

Run `npm run materials` with Chrome and native WebGPU. The [comparison script](../scripts/materials.js) saves 960 × 540 PNGs in `node_modules/.jabal-materials/`. Each renderer starts in Performance, switches to High during play and then switches to Auto. The check waits for deferred textures, verifies a visible change in snow detail at each switch and compares two moments of the same gust. A WebGL 2 fallback fails this check.

All 18 pairs passed on Chrome 158. Each value is the mean absolute difference between matching WebGPU and WebGL 2 pixels across the three color channels on a 0–255 scale. Lower values mean a closer match.

| Preset      | Trail edge | Forest | Gust | Snowstorm | Lake | Frost |
| ----------- | ---------: | -----: | ---: | --------: | ---: | ----: |
| Performance |       0.14 |   0.60 | 0.61 |      0.50 | 1.35 |  0.20 |
| High        |       0.15 |   0.73 | 0.74 |      0.62 | 1.34 |  0.20 |
| Auto        |       0.15 |   0.73 | 0.74 |      0.64 | 1.34 |  0.20 |

Before the shader changes, the High trail edge measured 2.49 and the lake measured 6.06. The script flags differences of 1 or more at the trail edge, 3 or more at the lake and 2 or more elsewhere. These tolerances allow for small differences in filtering and fog. A full-frame average can miss small local defects, so inspect the saved images when reviewing material changes.

## Dev.3 route check

The same six passes as the first run completed on Chrome 158 with Intel UHD Graphics. Both forced failures started WebGL 2. The table shows one run per configuration. Cache and system load varied between runs.

| Viewport       | Actual renderer | Median ms | P95 ms | Over 33.4 ms | Peak JS heap MiB |
| -------------- | --------------- | --------: | -----: | -----------: | ---------------: |
| Desktop        | WebGL 2         |       7.0 |   40.7 |           12 |            117.7 |
| Desktop        | WebGPU          |       7.2 |   42.5 |           16 |            124.5 |
| Emulated touch | WebGL 2         |       7.0 |   34.5 |           10 |            106.8 |
| Emulated touch | WebGPU          |       7.0 |   41.6 |           12 |            123.8 |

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

## Alpha.1 release decision

The project owner accepted the landscape phone controls, sustained phone performance and dedicated desktop comparison for dev.5. Device details and measurements were not supplied. Keep WebGL 2 as the default on phones, integrated graphics and dedicated graphics. WebGPU remains opt-in.

## Future hardware checks

- **Integrated desktop graphics** — Keep WebGL 2 as the default. Check longer sessions for memory growth and occasional stalls, including fallback startup.
- **Visual checks** — Repeat the material comparisons on other GPUs. Check moving scenes, tracks and replay on device.
- **Recovery on hardware** — Check switching apps and returning to the game during a run. Browser tests simulate device loss and cannot predict whether a phone will discard the whole tab.
