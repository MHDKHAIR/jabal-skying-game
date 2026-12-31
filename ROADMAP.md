# JABAL · Release roadmap

**Last reviewed 30 December 2026** · [Game design](GAME_DESIGN.md) · [Playable build and controls](README.md) · [Benchmark results](docs/performance.md)

**Current build** — v1.0-alpha.8.dev.3 (`1.0.0-alpha.8.dev.3`) is ready for [avalanche playtesting](README.md#v10-alpha8dev3--avalanche-playtest) across six faces. The latest accepted release is v1.0-alpha.6.

**v1.0 goal** — Deliver a single-player mountain sports game on mobile and desktop. A player can pick a summit, ride an unmarked line, fly across a valley, land on another mountain and reach a village without a loading screen inside the region.

The feature scope reflects the design discussion. Milestone order and completion checks are a working plan. The [open decisions](GAME_DESIGN.md#open-decisions) are outside release commitments until resolved.

## v0.9.9 · Stabilize the current mountain

The current build has one 4.8 km descent with five connected trails, optional challenges, off-piste powder, walking, skiing, snowboarding, wingsuit flight, parachutes and a gondola. Weather, wildlife, AI riders, audio, collision recovery, replay and graphics presets are playable.

### Release checks · 28 December 2026

- [x] All 153 tests passed and `npm run build` produced the production build. Vite reported a 703 kB minified scene chunk loaded on demand.
- [x] The [production playtest](scripts/playtest.js) cleared 24 gates over 4.8 km with desktop keyboard controls and again with emulated touch. Both runs took the High Pass gondola to Summit, launched from West Cliff, landed by parachute, switched to a snowboard, recovered it after a fall and reviewed the impact in replay.
- [x] Reloading each profile preserved Performance graphics, Private activity, seven achievements and a 3:26 ski best.
- [x] All 18 configurations completed `npm run benchmark`. See the [slow frames, load times, memory and dev.6 comparison](docs/performance.md).
- [x] Physical phone check completed for the v0.9.9 production build. The device, browser and sustained performance figures are not recorded here.

## v1.0-alpha · Build the open world

### Foundation and exploration

**v1.0-alpha.1 complete** — In dev.3, WebGPU passed [18 visual comparisons](docs/renderers.md#dev3-material-checks) against WebGL 2 for snow, wind in the trees and Crystal Lake across all three graphics presets. Both renderers and forced startup fallback completed the desktop and emulated touch routes. WebGL 2 remains the default.

**Dev.4** — Sharing rider geometry, preparing shaders during loading and skipping hidden particle updates reduced the [first-pass slow frame count](docs/renderers.md#dev4-frame-pacing) from 44 to 10 across 760 sampled frames. The four repeat passes had no frames over 33.4 ms. WebGPU took about one second longer to start on this machine. All 161 tests passed.

**Dev.5** — All 167 tests passed. The [graphics recovery checks](docs/renderers.md#dev5-graphics-recovery) interrupted skiing, flight and replay while offline. The game kept the run paused, recovered on WebGL 2 and preserved the selected replay frame. Both keyboard and emulated touch routes cleared 24 gates and retained saved progress.

**Renderer decision** - The project owner accepted the phone controls, sustained performance and dedicated desktop graphics checks for dev.5. WebGL 2 remains the default on phones and desktops, with WebGPU available by opt-in. See the [renderer notes](docs/renderers.md).

**v1.0-alpha.2 complete** — Dev.1 streams 128 m snow sections at three levels of detail and prepares an extra section ahead in flight. Physics continues to sample the same mountain surface.

The [terrain tests](tests/terrain.test.js) check all 38 shared borders, takeoffs after a seek and two round trips sampled every 64 m on High with flight prefetch. Both trips had identical active geometry sizes at corresponding samples. Peak residency was 10 of 39 snow meshes and 3.54 MiB of vertex and index buffers. These figures exclude cached index patterns, browser heap overhead and other scene objects.

**Dev.2** — Trees and course markers now stream with the snow. Rocky ridges load farther out to preserve their silhouettes. The [scenery test](tests/scenery.test.js) checks reuse, disposal and reconstruction. The [browser comparison](docs/performance.md#alpha2-dev2-scenery-streaming) covers repeated routes and replay seeks on both renderers.

**Dev.3** — Fixed WebGPU retention of retired snow and ridge meshes. Replay keeps the live window available, and terrain detail changes reuse matching snow rows. The [eight-pass comparison](docs/performance.md#alpha2-dev3-repeated-routes) recorded stable backing storage after warmup and lower replay seek times on both renderers.

**Release check** — All 174 tests, 27 visual comparisons and the production build passed. The [repeated routes](docs/performance.md#alpha2-release-check) recorded no intervals above 33.4 ms in 3,040 samples. The four [graphics recovery playtests](scripts/playtest.js) cleared all 24 gates with keyboard or emulated touch and preserved replay and profile progress.

**v1.0-alpha.3 complete** — West Shoulder opens a powder face above Glacier Drop. Holding a turn allows a full traverse. The [terrain checks](tests/alpine.test.js) cover crossing the ridge, taking the lip and landing on Glacier without a reset on skis and snowboard in sun and snow. They also check grip and braking on Crystal Lake. The current resort still has a 412 m playable width.

The rider now has shaped boots, revised outerwear and [snow accumulation that rewinds in replay](tests/weather.test.js). [Bootprints](tests/resort.test.js) have tread and a raised rim that grows in loose snow.

**Release check** — All 180 tests, 27 [visual comparisons](scripts/materials.js) and the production build passed. The [Chrome playtest](scripts/playtest.js) cleared all 24 gates and completed a separate snowy West Shoulder run on WebGL 2 and WebGPU, using keyboard for skis and emulated touch for the board. Four additional runs recovered from graphics interruptions on WebGL 2 and preserved replay and saved progress.

The project owner approved Alpha.3 after playing it. The playtest device was unspecified, and physical phone performance remains unverified for this release.

**v1.0-alpha.4 complete** — Dev.1 connects Kestrel Peak to Eagle Ridge in the Zermatt region. The playable width expands from 412 m to 604 m. The [crossing tests](tests/kestrel.test.js) cover the climb, ski and snowboard traverses, landing from East Cliff, board recovery and an untimed 4.8 km descent. The [terrain tests](tests/terrain.test.js) check the eastern snow surface and keep active snow geometry below 4 MiB on repeated trips.

All 190 tests and the production build passed. The [Chrome playtest](scripts/playtest.js) completed both crossings and the existing resort route on WebGL 2 and WebGPU with keyboard and emulated touch. Physical phone performance remains unverified.

**Dev.2** — The Canadian Rockies connect Timber Peak to Elk Peak via Wolf Ridge. Players can choose a region from the menu or change regions from the mountain map. The [region tests](tests/regions.test.js) cover the climb, ski and snowboard crossings, flight back, the Elk glade, all 24 Timber Run gates and separate records on a legacy profile.

All 201 tests and the production build passed. The [Chrome playtest](scripts/playtest.js) crossed from Elk Peak to Wolf Ridge, returned to Zermatt with settings and records intact and verified region selection after reload. WebGL 2 and WebGPU passed with keyboard and emulated touch. Physical phone performance remains unverified.

**Release check** — The upper slopes gained 1,248 trees across the two regions. All 203 tests and the production build passed. Both summit crossings were checked in Chromium and the project owner accepted the playtest. The uphill edge of the snow can show during sharp turns in both regions. Physical phone performance remains unmeasured.

**v1.0-alpha.5 complete** — Dev.1 replaces the schematic with a rotatable 3D model of each region. Players can inspect summits and trails, find their rider and unlock two new fast-travel locations per region. The [map tests](tests/map.test.js) check terrain projection, ground visits, persistence and regional isolation.

All 208 tests and the production build passed. The [map playtest](scripts/playtest.js) in Chromium checked desktop and emulated touch controls, preserving the run timer, discovering Crystal Crossing, travelling back after a reload and switching to the Rockies. Both WebGL 2 and WebGPU gameplay passed. The map uses WebGL 2 in both cases. Physical phone interaction and memory use with the additional map canvas remain unverified.

**Dev.2** — The exploration work originally planned for Dev.3 shipped in Dev.2, bringing both regions to seven discoveries each. New cabins, ice passages, landing zones, paired jumps and lookouts unlock on a ground visit. A marked path connects each top lift to both cliff launches. The [route tests](tests/map.test.js) check reaching the sites, skiing the passages and jumps, and walking to both launches in sun and snow.

All 216 tests and the production build passed. The map playtest passed in Chromium with WebGL 2 and WebGPU gameplay using keyboard and emulated touch. The cliff hikes used simulated movement controls.

**Playtest accepted** — The project owner accepted the Alpha.5 playtest and reported two visual issues. The fixes keep the boot cuffs aligned with the shins on steep climbs and the skis and snowboard visible in powder. The [slope tests](tests/suspension.test.js) cover all four riders.

All 218 tests and the production build passed. The [Chrome playtest](scripts/playtest.js) verified the map, fast travel after reload, all 24 gates and both regional crossings with keyboard and emulated touch on WebGL 2 and WebGPU. The owner's playtest device was unspecified. Physical phone memory and sustained performance remain unmeasured.

| Milestone    | Deliverable                                                             | Completion check                                                                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0-alpha.1 | Three.js rendering architecture, WebGPU evaluation and WebGL 2 fallback | Run the same route on both renderers where supported. Check snow, sky, foliage, tracks and replay. Force WebGPU initialization to fail and verify WebGL 2 starts. Record the renderer decision by device class. |
| v1.0-alpha.2 | Streamed terrain with multiple levels of detail                         | Cross terrain boundaries on skis and in flight, turn back and revisit unloaded terrain. Check for gaps, collision jumps and memory growth on repeated trips.                                                    |
| v1.0-alpha.3 | Unrestricted skiing and snowboarding on snow-covered terrain            | Descend an unmarked face, traverse a ridge, jump a natural lip and rejoin a groomed run. Verify handling on powder, ice and uneven snow without a forced return to a trail.                                     |
| v1.0-alpha.4 | Multiple regions, each with connected mountains                         | Travel between peaks within one region without a loading screen. Load another region deliberately and return to the first.                                                                                      |
| v1.0-alpha.5 | Interactive 3D map, discovery and fast travel                           | Inspect slopes and select a main summit on a new profile. Visit a hidden location, reload the profile and fast travel back to it.                                                                               |

### Weather, snow and rescue

**v1.0-alpha.6 complete** — Dev.1 introduced mountain time on simulation ticks, independently of race timing and weather. It follows the player across regions and fast travel. The [clock tests](tests/daylight.test.js) cover progression rates, midnight, lift travel, replay seeks, fixed time and older profiles.

**Dev.2** — Sunrise, sunset, moonlight and stars change the sky, snow, ice, fog and scenery. Nearby shadows move with the light. The rider's headlamp, illuminated windows and lit gondola platforms support night travel in both regions. The [renderer comparisons](scripts/materials.js) cover all three graphics presets.

**Dev.3** — The main menu clock and **Pause → Time of day** offer four presets, a minute slider and Auto, Slow, Fast and Fixed time. The [playtest guide](README.md#v10-alpha6--day-and-night) includes a sunset descent and a short fixed-night check.

All 223 tests, 42 visual comparisons and the production build passed. The [Chrome playtest](scripts/playtest.js) held 22:00 across a reload and travel to Alpine Village, resumed Auto and completed a separate 24-gate descent from 16:00 through sunset. WebGL 2 and WebGPU passed with keyboard and emulated touch, including replay and both regional crossings.

**Playtest accepted** — The project owner considers Alpha.6 playtested. The device was unspecified. Sustained performance on a physical phone remains unmeasured.

**v1.0-alpha.7 · Dev.1** — Auto moves wind, fog and snow from valley to summit at different rates in each region. Pause shows a 15-second local forecast. The map lists conditions at unlocked destinations. The [weather tests](tests/weather.test.js) cover elevation, regional timing, lift travel, manual overrides and replay.

All 227 tests and the production build passed. The [Chrome weather playtest](scripts/playtest.js) verified valley snow with a clear summit, a Sunny override, heavy summit snow after returning to Auto and storm timing across a region change. WebGL 2 and WebGPU passed on desktop and emulated touch. Run `npm run playtest -- --weather` and add `--webgpu` for the second renderer. Physical phone performance remains unmeasured.

**Dev.2** — Fresh snow persists through weather changes and travel. Wind moves snow across the mountain, tracks fill in and the local layer changes traction. The [snow tests](tests/snowpack.test.js) check storm deposits, drift limits, conservation during wind, regional travel, replay, handling and track burial. See the [playtest guide](README.md#v10-alpha7dev2--accumulating-snow-and-wind-drifts).

All 234 tests, 45 [visual comparisons](scripts/materials.js) and the production build passed. Simulated Auto descents cleared all 24 gates without collisions on skis and a snowboard in both regions. The [Chrome playtests](scripts/playtest.js) covered the full route and the separate weather route with desktop and emulated touch controls on WebGL 2 and WebGPU. Physical phone performance remains unmeasured.

**Dev.3** — Auto brings brief blizzards to the upper peaks. A saved Blizzard preset works at any elevation. Gusts change visibility, lift blowing powder and strengthen the wind sound. Caves and gondolas muffle the weather. See the [blizzard playtest guide](README.md#v10-alpha7dev3--blizzards-and-weather-audio).

All 238 tests, 51 visual comparisons and the production build passed. The Chrome weather route passed on WebGL 2 and WebGPU with keyboard and emulated touch. A separate Chrome audio check verified that storms sound louder than heavy snow, shelter reduces volume and muting ambience silences the weather. Physical phone performance remains unmeasured.

**v1.0-alpha.8 · Dev.1** — West Shoulder and Bow Shoulder now support natural and rider-triggered slides. Fractures, sound and a countdown warn the player. A moving debris front can cause a tumble and partial or full burial. Recovery includes digging out, waiting for ski patrol and skipping the wait. See the [avalanche playtest guide](README.md#v10-alpha8dev3--avalanche-playtest).

All 248 tests and the production build passed. The [avalanche tests](tests/avalanche.test.js) check both regions, ski and board escape, reachable recovery, replay, sound and nearby riders. The [Chrome playtest](scripts/playtest.js) passed on WebGL 2 and WebGPU with keyboard and emulated touch. It covered both triggers, escape, patrol, skipping rescue, digging out, replay and returning to a spent slope after changing regions. Physical phone performance and player feedback on warning and rescue timing remain open.

**Dev.2** — Kestrel Chute, Larch Couloir, Elk Chute and Fir Couloir join the two shoulders. The map shows local avalanche danger. Deeper slabs spread and travel farther. Each slide leaves a fracture, a scoured path and a debris fan. The loose layer changes underfoot and persists through travel. Patrol shovels the rider out as visibility and sound return.

**Dev.3** — The warning shows seconds remaining. A rider in boots can start backing away 1.5 seconds into the 2.5-second warning at all six starting points in Snowy. Camera shake respects reduced motion. Both burial depths offer timed digging and a call for patrol. The HUD shows remaining air, the weather-dependent patrol arrival time and shoveling time. A searchlight illuminates night rescues. Running out of air offers a return to the summit.

All 260 tests and the production build passed. The [avalanche tests](tests/avalanche.test.js) check escape timing, slide boundaries, rescue deadlines, overlapping self-rescue and patrol calls, conservation of displaced snow and regional history. The [Chrome avalanche route](scripts/playtest.js) passed on WebGL 2 and WebGPU with keyboard and emulated touch, including a night rescue in a blizzard and a return to the summit after timeout. Earlier Dev.3 checks covered the full resort route on WebGL 2 with both inputs and verified that burial muffles the storm and recovery restores it. Physical phone performance and player feedback on timing remain open.

| Milestone    | Deliverable                                 | Completion check                                                                                                                                                               |
| ------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.0-alpha.6 | Day/night cycle, lighting and time controls | Follow a route through sunset into an illuminated village. Set a fixed time, then resume automatic progression.                                                                |
| v1.0-alpha.7 | Regional weather and snow accumulation      | Follow a storm from valley to summit. Verify changing visibility, tracks filling in and handling changes in fresh snow. Override the weather and restore automatic conditions. |
| v1.0-alpha.8 | Avalanches, burial and rescue               | Exercise natural and rider-triggered slides. Test escape, timed self-rescue, patrol calls and returning to the summit after timeout. Verify control returns on reachable terrain. |

### Travel and life on the mountain

| Milestone     | Deliverable                                    | Completion check                                                                                                                                                               |
| ------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.0-alpha.9  | Automatic helicopter transport and skydiving   | Complete a landing, a freefall jump and a wingsuit exit. Test watching and skipping the flight, deploying a parachute and riding away.                                         |
| v1.0-alpha.10 | Snowmobiles and helicopter delivery            | Collect a vehicle at a station, park it and find it again. Request a delivery on accessible snow and verify the response to an unsuitable location.                            |
| v1.0-alpha.11 | Villages, gondola networks, interiors and NPCs | Take or skip a gondola ride, enter a building, interact with an NPC, change gear, sleep and return outside at the updated time.                                                |
| v1.0-alpha.12 | Optional survival mode                         | Compare the same cold route with survival off and on. With it enabled, verify exposure, fatigue, shelter and rest. With it disabled, confirm free riding remains unrestricted. |

## v1.0-beta · Verify the complete journey

- [ ] Complete the [reference journey](GAME_DESIGN.md#reference-journey) on desktop and physical mobile hardware using the supported renderers.
- [ ] Test a long session with storms, crowds, repeated region changes, vehicle delivery, indoor transitions and replay. Check frame pacing, memory and sustained phone performance.
- [ ] Verify recovery from crashes, burial, blocked delivery sites and interrupted travel. Check that no activity leaves the player stranded.
- [ ] Upgrade a v0.9.9 profile, discover locations in two regions and reload. Verify existing records and settings survive.
- [ ] Check touch targets, camera controls, menus, readable night scenes and gameplay parity across graphics settings.

## v1.0 · Single-player release

Publish the tested production build with updated controls, supported device and browser guidance, benchmark evidence and known limitations. Verify the release build starts with a fresh profile and an upgraded profile.

## After v1.0

- **Multiplayer** — Shared regions, friends, races and ghost runs are ideas for a future release.
- **Career and economy** — Competitions, sponsorships, currency, paid equipment, rentals and property ownership belong to a later expansion.

Neither expansion has a committed version or delivery date.

## Keeping the plan current

Update the current build and milestone status when work ships. Link the relevant tests, benchmark notes or playtest results alongside completed milestones. Record changes to player-facing rules in [GAME_DESIGN.md](GAME_DESIGN.md) and keep [README.md](README.md) focused on what people can play today.
