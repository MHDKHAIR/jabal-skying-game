# JABAL · Release roadmap

**Last reviewed 28 December 2026** · [Game design](GAME_DESIGN.md) · [Playable build and controls](README.md) · [Benchmark results](docs/performance.md)

**Current build** — v0.9.9-dev.6, in development. The next release is v0.9.9. All alpha and beta work below is planned.

**v1.0 goal** — Deliver a single-player mountain sports game on mobile and desktop. A player can pick a summit, ride an unmarked line, fly across a valley, land on another mountain and reach a village without a loading screen inside the region.

The feature scope reflects the design discussion. Milestone order and completion checks are a working plan. The [open decisions](GAME_DESIGN.md#open-decisions) are outside release commitments until resolved.

## v0.9.9 · Stabilize the current mountain

The current build has one 4.8 km descent with five connected trails, optional challenges, off-piste powder, walking, skiing, snowboarding, wingsuit flight, parachutes and a gondola. Weather, wildlife, AI riders, audio, collision recovery, replay and graphics presets are playable.

Before closing v0.9.9, check the following.

- [ ] Run `npm test` and `npm run build`. Verify the production build on desktop and a physical phone.
- [ ] Ride from summit to valley, change sports, recover dropped equipment, take a lift and review a replay using both keyboard and touch controls.
- [ ] Reload a saved profile and verify settings, achievements and personal bests.
- [ ] Repeat `npm run benchmark` and record slow frames, load time and memory where available. Compare against the [dev.6 baseline](docs/performance.md) and document remaining device limitations.

## v1.0-alpha · Build the open world

### Foundation and exploration

| Milestone    | Deliverable                                                             | Completion check                                                                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0-alpha.1 | Three.js rendering architecture, WebGPU evaluation and WebGL 2 fallback | Run the same route on both renderers where supported. Check snow, sky, foliage, tracks and replay. Force WebGPU initialization to fail and verify WebGL 2 starts. Record the renderer decision by device class. |
| v1.0-alpha.2 | Streamed terrain with multiple levels of detail                         | Cross terrain boundaries on skis and in flight, turn back and revisit unloaded terrain. Check for gaps, collision jumps and memory growth on repeated trips.                                                    |
| v1.0-alpha.3 | Unrestricted skiing and snowboarding on snow-covered terrain            | Descend an unmarked face, traverse a ridge, jump a natural lip and rejoin a groomed run. Verify handling on powder, ice and uneven snow without a forced return to a trail.                                     |
| v1.0-alpha.4 | Multiple regions, each with connected mountains                         | Travel between peaks within one region without a loading screen. Load another region deliberately and return to the first.                                                                                      |
| v1.0-alpha.5 | Interactive 3D map, discovery and fast travel                           | Inspect slopes and select a main summit on a new profile. Visit a hidden location, reload the profile and fast travel back to it.                                                                               |

### Weather, snow and rescue

| Milestone    | Deliverable                                 | Completion check                                                                                                                                                               |
| ------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.0-alpha.6 | Day/night cycle, lighting and time controls | Follow a route through sunset into an illuminated village. Set a fixed time, then resume automatic progression.                                                                |
| v1.0-alpha.7 | Regional weather and snow accumulation      | Follow a storm from valley to summit. Verify changing visibility, tracks filling in and handling changes in fresh snow. Override the weather and restore automatic conditions. |
| v1.0-alpha.8 | Avalanches, burial and rescue               | Exercise natural and rider-triggered slides. Test escape, self-rescue, assisted rescue and skipping recovery. Verify control returns on reachable terrain.                     |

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
