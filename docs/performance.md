# Mountain performance in v0.9.9-dev.6

Across 18 configurations, the renderer submitted **19% fewer indexed triangles per frame** on average. The median of the observed peak JavaScript heap sizes fell from 119.45 to 108.7 MiB. The median load time fell from 2.37 to 2.24 seconds. Performance mode skipped four texture files totaling 6,321,980 bytes on a fresh start.

Frame pacing was mixed. The median across runs stayed at 7.0 ms per frame and the median of the 95th percentiles stayed at 20.8 ms. Desktop High with 300 riders had a slower 95th percentile of 27.5 ms. This exceeds the 16.7 ms budget for steady 60 FPS. Test sustained runs on physical phones and investigate slow frames during changes of scenery before treating these as release targets.

## Repeating the test

With dependencies installed and Chrome available, run `npm run benchmark`. The script builds a separate benchmark under `node_modules/.jabal-benchmark`, starts a temporary local server, and prints one JSON record per configuration. Set `CHROME_CHANNEL=msedge` to use an installed Edge browser. The browser test is separate from the shipped game.

For an individual device, open `/scripts/benchmark.html?quality=performance&riders=300` on a development server reachable by that device. Use `performance`, `auto` or `high` and 150, 225 or 300 riders. Keep the tab visible until the results appear. Browsers without heap reporting return `null` for that measurement.

## What was measured

- One run per configuration and build, using headless Chrome with Intel UHD Graphics on Windows. The desktop viewport was 1280 × 720 at 1×. The emulated viewport was 844 × 390 at 2× with touch enabled on the same computer. Physical phone performance remains unmeasured.
- The route samples 190 frames from the Summit station, windy snowfall in Larch Forest, 48 positions along the Slalom descent, a West Cliff flight, parachute touchdown and replay seeks. The simulation advances through the middle of the canopy glide offscreen. Each frame uses a fixed simulation interval so the scenes match across devices. The benchmark includes sound mix calculations and excludes the menu, HUD and Web Audio playback.
- Load time runs from navigation through the second animation callback after the first scene draw. Frame times use animation callback intervals within each stage. The heap column shows the largest JS heap sample taken during those frames. GPU and total process memory are outside that measurement. Triangles count indexed WebGL submissions, including instancing.
- Each cell shows **dev.5 (`82d4cd3`) → dev.6**. Browser scheduling, shader caches and garbage collection can affect a single run.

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
