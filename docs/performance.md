# Mountain performance

## Alpha.2 release check

On 29 December 2026, the [eight-pass benchmark](#alpha2-dev3-repeated-routes) repeated the same desktop route on WebGL 2 and WebGPU. No interval exceeded 33.4 ms across 3,040 samples. After warmup, Chrome reported 20.29 MiB of backing storage on WebGL 2 and 21.25 MiB on WebGPU through pass eight.

The valley-to-West Cliff jump used to build hidden snow ahead of the flight on the first frame. A jump over 128 m now loads visible snow first, then resumes prefetching on the next nearby draw. The longest WebGPU flight frame's CPU work in each pass ranged from 28.4 to 30.5 ms, compared with 28.8 to 49.2 ms in dev.3. The earlier slow downhill interval did not recur. Its cause remains uncertain. These results cover one desktop computer.

## Alpha.2 dev.3 repeated routes

Run `npm run benchmark -- --soak` to repeat the 190-frame route eight times in one desktop scene per renderer. Chrome collects garbage between passes before measuring retained JavaScript heap and backing storage. The latter includes array buffers and external strings. It does not measure total GPU memory. The test fails if backing storage grows by more than 4 MiB above pass two, roughly one extra window of snow buffers.

On 29 December 2026, Chrome 158 on Windows with Intel UHD Graphics ran Auto with 225 riders. In dev.2, retiring a strip released its geometry but left the WebGPU render object holding the mesh. Dev.3 disposes of the mesh as well. The figures below compare the same eight-pass workload before and after the change.

| Renderer | Dev.2 backing storage, passes 1 / 8 (MiB) | Dev.3 backing storage, passes 1 / 8 (MiB) | Dev.3 retained JS heap, passes 1 / 8 (MiB) |
| --- | ---: | ---: | ---: |
| WebGL 2 | 20.10 / 20.10 | 20.29 / 20.29 | 9.70 / 10.32 |
| WebGPU | 44.90 / 212.09 | 21.20 / 21.25 | 13.98 / 14.80 |

Replay keeps the live terrain available while the player scrubs through the clip. Changing detail levels copies matching snow rows and recalculates normals. Median total work per stage across passes 2-8 fell for both renderers.

| Renderer | 24 seeks, dev.2 / dev.3 (ms) | 48 downhill steps, dev.2 / dev.3 (ms) |
| --- | ---: | ---: |
| WebGL 2 | 169.4 / 109.1 | 473.4 / 352.5 |
| WebGPU | 208.7 / 141.3 | 558.0 / 423.7 |

Two of 3,040 dev.3 frame intervals exceeded 33.4 ms, both on WebGPU. One measured 34.6 ms during descent and the other 48.6 ms on the first frame after jumping from the valley to West Cliff. No replay seek crossed that threshold. These accelerated desktop passes do not establish sustained phone performance.

## Alpha.2 dev.2 scenery streaming

Run `npm run renderers -- --warm` for a first pass and a repeat in the same scene. On 29 December 2026, Chrome 158 on Windows with Intel UHD Graphics ran Auto with 225 riders. Each pass sampled 190 frames, including 48 large downhill steps and 24 replay seeks. The emulated phone shares the desktop GPU.

| Viewport and renderer | Dev.1 repeat peak heap (MiB) | Dev.2 first / repeat peak heap (MiB) | Dev.2 first / repeat p95 (ms) | Dev.1 / dev.2 repeat seek work (ms) |
| --- | ---: | ---: | ---: | ---: |
| Desktop WebGL 2 | 96.8 | 78.4 / 105.4 | 13.9 / 13.9 | 127.0 / 159.8 |
| Desktop WebGPU | 139.5 | 99.4 / 134.8 | 20.7 / 14.0 | 153.6 / 210.6 |
| Emulated WebGL 2 | 110.1 | 74.6 / 108.6 | 13.9 / 13.9 | 125.7 / 164.8 |
| Emulated WebGPU | 142.7 | 104.6 / 141.2 | 20.8 / 14.0 | 157.7 / 206.3 |

Both builds had zero intervals above 33.4 ms across 1,520 samples each. An intermediate version hit that threshold twice per WebGPU pass. Dev.2 reuses departing scenery buffers and defers hidden rear snow after a large forward-camera jump. The final version still spent more CPU time across the 24 seeks than dev.1. Peak JavaScript heap varies with garbage collection. Two passes cannot establish long-term stability or measure total GPU memory.

Run `npm run materials` to compare both renderers across three presets. The camera crosses the 2,496 m boundary, travels away and returns. All six return comparisons stayed below 0.1 mean absolute RGB channel difference on a 0-255 scale.

## v0.9.9

## Release check · 28 December 2026

The same 18 configurations ran in headless Chrome 158 on Windows with Intel UHD Graphics. Median load time increased from **2.24 s** in dev.6 to **2.66 s**. The median frame interval stayed at **7.0 ms**, while the median of the 95th percentiles rose from **20.8 ms** to **27.65 ms**. Median peak JavaScript heap rose from **108.7 MiB** to **111.25 MiB**. Triangle counts matched [dev.6](#development-baseline) in every configuration.

Of 3,420 sampled intervals, **198 exceeded 33.4 ms**. This threshold allows for rounding at 30 FPS. The emulated viewport on High with 300 riders had 39 slow frames out of 190. For that viewport, try Performance or fewer riders if the game stutters. The first desktop load took 5.03 s. With one sample per configuration, cache state and other work on the computer can affect the comparison. These results do not establish sustained performance on a physical phone.

| Viewport | Graphics    | Riders | Load ms | Median ms | P95 ms | Over 33.4 ms | Heap MiB |
| -------- | ----------- | -----: | ------: | --------: | -----: | -----------: | -------: |
| desktop  | performance |    150 |    5034 |       8.4 |   41.6 |           12 |    111.2 |
| desktop  | performance |    225 |    2665 |         7 |   27.7 |            9 |    114.8 |
| desktop  | performance |    300 |    2638 |       7.2 |   34.8 |           10 |    120.5 |
| desktop  | auto        |    150 |    2765 |         7 |   24.9 |            7 |    106.2 |
| desktop  | auto        |    225 |    2794 |         7 |   28.2 |            9 |    106.8 |
| desktop  | auto        |    300 |    2699 |         7 |   34.7 |           10 |    121.7 |
| desktop  | high        |    150 |    2730 |         7 |   20.8 |            7 |    111.3 |
| desktop  | high        |    225 |    2856 |         7 |   20.9 |            9 |    117.8 |
| desktop  | high        |    300 |    2690 |       8.4 |   35.1 |           19 |    113.2 |
| emulated | performance |    150 |    2305 |         7 |   27.5 |            8 |      112 |
| emulated | performance |    225 |    2487 |       8.7 |   32.3 |            9 |    108.9 |
| emulated | performance |    300 |    2490 |         7 |   20.9 |            9 |    119.8 |
| emulated | auto        |    150 |    2657 |         7 |     21 |            7 |    105.6 |
| emulated | auto        |    225 |    2573 |         7 |   27.6 |            9 |    103.3 |
| emulated | auto        |    300 |    2638 |         7 |   27.6 |            9 |    112.8 |
| emulated | high        |    150 |    2682 |       7.1 |   27.6 |            7 |      107 |
| emulated | high        |    225 |    2611 |         7 |   27.8 |            9 |    106.6 |
| emulated | high        |    300 |    2523 |      20.9 |   69.3 |           39 |    110.5 |

## Development baseline

Across 18 configurations, the renderer submitted **19% fewer indexed triangles per frame** on average. The median of the observed peak JavaScript heap sizes fell from 119.45 to 108.7 MiB. The median load time fell from 2.37 to 2.24 seconds. Performance mode skipped four texture files totaling 6,321,980 bytes on a fresh start.

Frame pacing was mixed. The median across runs stayed at 7.0 ms per frame and the median of the 95th percentiles stayed at 20.8 ms. Desktop High with 300 riders had a slower 95th percentile of 27.5 ms. This exceeds the 16.7 ms budget for steady 60 FPS. Test sustained runs on physical phones and investigate slow frames during changes of scenery before treating these as release targets.

## Repeating the test

With dependencies installed and Chrome available, run `npm run benchmark`. The script builds a separate benchmark under `node_modules/.jabal-benchmark`, starts a temporary local server, and prints one JSON record per configuration. Set `CHROME_CHANNEL=msedge` to use an installed Edge browser. The browser test is separate from the shipped game.

For an individual device, open `/scripts/benchmark.html?quality=performance&riders=300` on a development server reachable by that device. Use `performance`, `auto` or `high` and 150, 225 or 300 riders. Keep the tab visible until the results appear. Browsers without heap reporting return `null` for that measurement.

## What was measured

- One run per configuration and build, using headless Chrome with Intel UHD Graphics on Windows. The desktop viewport was 1280 × 720 at 1×. The emulated viewport was 844 × 390 at 2× with touch enabled on the same computer. Physical phone performance remains unmeasured.
- The route samples 190 frames from the Summit station, windy snowfall in Larch Forest, 48 positions along the Slalom descent, a West Cliff flight, parachute touchdown and replay seeks. The simulation advances through the middle of the canopy glide offscreen. Each frame uses a fixed simulation interval so the scenes match across devices. The benchmark includes sound mix calculations and excludes the menu, HUD and Web Audio playback.
- Load time runs from navigation through the second animation callback after the first scene draw. Frame times use animation callback intervals within each stage. The heap column shows the largest JS heap sample taken during those frames. GPU and total process memory are outside that measurement. Triangles count indexed WebGL submissions, including instancing.
- The table below shows **dev.5 (`82d4cd3`) → dev.6 (`4e947d1`)**. The slow-frame counter was added in v0.9.9.

| Viewport | Graphics    | Riders |     Load ms | Median ms |      P95 ms |      Heap MiB | Triangles/frame |
| -------- | ----------- | -----: | ----------: | --------: | ----------: | ------------: | --------------: |
| desktop  | performance |    150 | 2665 → 2334 |   6.9 → 7 | 14.4 → 14.2 | 117.1 → 107.9 | 334481 → 277012 |
| desktop  | performance |    225 | 2446 → 2165 |     7 → 7 |   14 → 20.8 | 118.6 → 107.7 | 334484 → 277015 |
| desktop  | performance |    300 | 2313 → 2074 |     7 → 7 | 20.8 → 20.8 |   125 → 119.8 | 334608 → 277139 |
| desktop  | auto        |    150 | 2512 → 2510 |     7 → 7 |   14 → 14.1 |   118 → 107.4 | 393886 → 316545 |
| desktop  | auto        |    225 | 2528 → 2345 |     7 → 7 | 27.9 → 20.9 | 118.9 → 118.4 | 393989 → 316647 |
| desktop  | auto        |    300 | 1680 → 2318 |     7 → 7 | 20.8 → 20.9 | 125.1 → 112.1 | 394401 → 317059 |
| desktop  | high        |    150 | 2430 → 2310 |     7 → 7 | 20.8 → 14.1 | 118.8 → 105.6 | 417492 → 333129 |
| desktop  | high        |    225 | 1817 → 2307 |   7 → 7.1 | 27.7 → 20.9 | 119.5 → 107.2 | 417917 → 333553 |
| desktop  | high        |    300 | 2240 → 2414 |     7 → 7 | 20.9 → 27.5 | 126.1 → 129.1 | 418536 → 334172 |
| emulated | performance |    150 | 2358 → 2050 |     7 → 7 | 13.9 → 20.9 | 119.5 → 112.7 | 336650 → 279181 |
| emulated | performance |    225 | 2396 → 1989 |     7 → 7 | 20.8 → 14.2 | 119.4 → 113.6 | 336653 → 279184 |
| emulated | performance |    300 | 2314 → 1978 |     7 → 7 | 20.8 → 20.8 | 128.5 → 117.2 | 336776 → 279308 |
| emulated | auto        |    150 | 2497 → 2226 |  13.9 → 7 |   27.8 → 14 | 107.5 → 105.4 | 396055 → 318713 |
| emulated | auto        |    225 | 2386 → 2181 |     7 → 7 | 20.9 → 20.9 |   113 → 105.4 | 396158 → 318816 |
| emulated | auto        |    300 | 2386 → 2377 |     7 → 7 | 20.7 → 27.7 | 125.8 → 112.9 | 396569 → 319228 |
| emulated | high        |    150 | 2267 → 2244 |   7.1 → 7 |   20.8 → 14 | 110.4 → 106.7 | 419661 → 335298 |
| emulated | high        |    225 | 2142 → 2229 |   7.2 → 7 | 20.8 → 20.8 |   120 → 106.4 | 420085 → 335722 |
| emulated | high        |    300 | 2160 → 2211 |     7 → 7 | 20.9 → 20.9 | 127.5 → 109.5 | 420704 → 336341 |
