# Source token report · v0.1.0

This snapshot measures the source delivered in the first playable build. The phase names group files by purpose and do not imply that every roadmap feature shipped.

| Phase | Included work | Source tokens |
| --- | --- | ---: |
| 1 · Foundation | Project setup, menus, styling, input, HUD and ski simulation | 9,316 |
| 2 · Visuals and audio | 3D view, skier animation, weather effects and wind | 5,842 |
| 3 · Mountain | Terrain, trails, trees, gates and markers | 2,414 |
| 4 · Progression | XP, achievements and save logic | 504 |
| 5 · Testing and tools | Simulation tests and source token counter | 1,325 |
| **Total** | | **19,401** |

## Method

After running `npm ci`, run `npm run tokens -- --files` to see the file breakdown. The script encodes each listed UTF-8 file separately using `o200k_base` from the locked version of gpt-tokenizer and sums the lengths. Shared files are assigned once. For example, all menu and HUD code in main.js is in phase 1, including the achievements screen. Documentation, package-lock.json, dependencies, generated builds and raster images are excluded.

Session usage and billing telemetry were unavailable. The counts measure the current source text only. They cannot reconstruct model input, output across revisions, reasoning, tool or image generation usage. To measure future API work by phase, record each response's usage metadata with its phase and sum those records separately.
