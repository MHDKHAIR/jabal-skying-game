# JABAL · Game design

**Last reviewed 30 December 2026** · [Release roadmap](ROADMAP.md) · [Current game](README.md)

JABAL is a single-player mountain sports game for desktop and mobile browsers. The player chooses a line by reading the mountain. A groomed trail offers a predictable descent. A snowfield beyond the markers might lead to a natural jump, a hidden cabin or a flight into the next valley.

This document describes the **v1.0 design**. The [README](README.md) covers the current alpha preview and the v0.9.9 release. Proposed values and open decisions below still need validation.

## Reference journey

1. Open the world map, choose a region and inspect a main summit in 3D.
2. Start on skis. Leave a groomed trail, cross fresh powder and choose a route along a ridge.
3. Launch a wingsuit from a cliff, cross the valley and land under canopy on another mountain.
4. Switch to a snowboard and follow the trees to a cabin. Discover it, step inside and wait out a storm.
5. Ride into a village at dusk. Take a gondola back up or request a helicopter to reach a remote peak.
6. On a later visit, fast travel to the discovered cabin and explore a different route by snowmobile.

The player chooses the order of activities. Gates, timed runs, park scores, aerial rings and achievements remain optional. Free riding requires no career rank, purchase or survival upkeep.

## World and exploration

### Regions and mountains

The world map connects **multiple open-world regions**. Each region contains several mountains, valleys and settlements. Loading screens are acceptable when changing regions. Crossing a ridge, skiing into a valley or flying to another peak within a region should feel continuous.

Use real-world landscapes as inspiration and shape the terrain for play. Combine groomed resorts and lift networks with remote peaks, forests, glaciers, caves, frozen lakes, natural jumps and untouched slopes. Give each region recognizable terrain, vegetation, weather and architecture.

Within the playable region, the player can ski or snowboard on snow-covered faces in any direction the terrain allows. Leaving a marked run never triggers a reset by itself. Cliffs, exposed rock, trees and loss of traction still matter. A distant scenic peak outside the playable region should be distinguishable from a peak the player can reach.

The Alpha.4 prototype connects Eagle Ridge to Kestrel Peak in Zermatt and Wolf Ridge to Elk Peak in the Canadian Rockies. On either mountain a player can climb on walking skis, ride back across the saddle or fly from East Cliff onto the other peak. Starting on Kestrel or Elk leaves the resort timer idle. The “Into the trees” achievement measures 70 m of lateral separation from the nearer summit line. Names and the 604 m playable width are provisional.

Players choose a region from the main menu or the mountain map. Browsing preserves the run. Changing regions ends the session and its replay, loads the new mountain and places the player in boots at the top lift station. The profile remembers the selected region and shares settings, XP and achievements. Downhill times, park scores, best tricks and completed flight records belong to each region. Earlier records belong to Zermatt.

### Map and discovery

- Rotate and zoom the 3D map to inspect slopes, peaks, stations and routes. Support both touch gestures and mouse input.
- Main summits are available on a fresh profile. Players can travel there immediately.
- Hidden locations become fast-travel destinations after the player visits them. Examples include remote drop zones, caves, cabins and natural freestyle areas.
- Save discoveries locally by region and location. Changing regions or starting a new ride preserves discoveries.
- Browsing the map preserves a timed attempt. Travelling to a destination ends the attempt, consistent with the current game.

Alpha.5 keeps all Alpha.4 destinations available. Each region has seven discoveries including an eastern glade, a frozen lake crossing, a cabin, a remote helicopter landing zone, an ice passage, two linked natural jumps and a ridge lookout. A grounded visit within 12 m of the discovery point unlocks that location. Flying over it or passing it on a lift leaves it locked. Fast travel to the passage or jumps places the player uphill of the feature to give them a run-up.

Orange markers lead uphill from the top lift to the lookout. The ridge branches toward the two cliff launches. Walking stops at the rock face and the launch edge. Players can hike in boots or on walking skis, then stop between the flags to launch with a parachute available.

## Movement and snow

Keep skiing, snowboarding, switch riding, walking, tricks, wingsuit flight and parachuting connected in one session. Preserve momentum through launches and use landing speed, orientation and surface conditions to determine whether the player rides away or falls. Keep the existing equipment recovery and replay features.

| Terrain                      | What the player should feel                                       |
| ---------------------------- | ----------------------------------------------------------------- |
| Groomed snow                 | Predictable edge grip, fast turns and a compact track             |
| Fresh powder                 | Softer turns, visible spray and deeper tracks                     |
| Deep drifts                  | More resistance and sinking, especially at low speed              |
| Ice                          | Reduced grip and longer braking distances                         |
| Steep faces                  | Faster acceleration and less time to correct a turn               |
| Uneven snow and natural lips | Suspension movement, changing contact and opportunities for jumps |
| Trees and exposed rock       | Obstacles that affect route choice and can cause a fall           |

In Alpha.3, holding a turn lets skiers and snowboarders traverse across the slope. Releasing the turn steers back downhill. West Shoulder opens onto an unmarked powder face above Glacier Drop. Bootprints show tread and a raised rim that grows with snow depth. Ice takes no prints. Snow settles on the rider's outerwear during snowfall and gradually sheds in clear weather, caves and gondolas. Replay preserves the amount on the rider.

Alpha.7 Dev.2 adds changing surface conditions. Falling and windblown snow fill ski tracks, board tracks and bootprints. Local cover affects edge grip, drag and walking speed. Future work includes compaction by repeated traffic, snowmobile traction and visible accumulation on trees, roofs and parked vehicles.

## Transport and flight

| Travel option      | Player choices                                                    | Expected result                                                                             |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Gondola            | Board at a station, choose a connected destination, watch or skip | Reach another station in boots. Expand routes across villages and mountains.                |
| Helicopter landing | Select an accessible destination on the map                       | The helicopter handles approach, takeoff, navigation and landing. Disembark with equipment. |
| Skydive            | Choose a drop location and altitude, then jump                    | Control freefall, rotation and dive speed. Deploy and steer a parachute before landing.     |
| Wingsuit drop      | Choose an aerial exit over the region                             | Leave the helicopter in a wingsuit, glide across terrain and land under canopy.             |
| Snowmobile         | Collect one from a station or request helicopter delivery         | Ride, climb, reverse, drift, jump, park and dismount with gear available.                   |

**Helicopters are automatic.** The player may watch or skip the flight. Skipping an aerial trip should bring the player to the exit point with the chosen activity ready. Manual piloting is outside v1.0.

**Skydiving** uses body position, wind and air resistance to shape freefall. A belly-to-earth position slows descent relative to a head-down dive. The player can rotate, flip and transition to a controllable canopy. Landing on a suitable slope allows a return to skis or snowboard.

**Snowmobile delivery** requires accessible ground with space for the vehicle. If the selected point is unsuitable, explain why and let the player select another. Show the helicopter lowering the vehicle by sling. Snowmobiles leave tracks, respond to uneven ground and lose traction on steep slopes. Mark a parked vehicle on the map so the player can return to it during the session.

## Time, weather and hazards

### Automatic conditions and manual controls

Alpha.6 starts at 16:00 with automatic time progression in both regions. A day lasts 24 minutes of play on Auto, 96 minutes on Slow or 6 minutes on Fast. Selecting a time holds it until the player chooses a speed. The last applied time and mode become the starting settings for new sessions.

Mountain time advances while riding, walking, flying and using lifts. Map travel preserves it. Menus and replay pause the live clock. A recording keeps the light at each moment, including manual time changes. Time settings leave scoring, run timing, movement and the weather cycle independent. Weather still starts sunny on a new profile and has its own Auto setting.

- **Light** — Sunrise, sunset, moving shadows, moonlight and stars change how terrain reads. Chalet windows and gondola stations light up at dusk. An automatic headlamp follows the player's heading on skis, on a board and on foot. Snowmobile headlights are planned with the vehicles.
- **Regional weather** — Auto moves storms uphill. Wind arrives first, followed by fog and snowfall. Conditions depend on position and elevation, including height in flight. Kestrel Peak gets the storm after Summit, while Elk Peak gets it before Timber Peak. The cycle lasts 150 seconds in Zermatt and 136 seconds in the Rockies. A manual override leaves the cycle running. Fast travel and region changes preserve elapsed weather time. Pause, the map and replay freeze it.
- **Blizzards** — In Alpha.7 Dev.3 the strongest part of an Auto storm brings a short blizzard to the high peaks. Players can also choose Blizzard at any elevation. Gusts lift powder and reduce visibility to roughly 42–57 m on the ground or 88–111 m in flight at full intensity. Wind moves more snow into drifts while the snowfall rate stays capped. The wind sound follows the camera and softens in caves and gondolas. Instant replay restores visibility and blowing snow with audio muted.
- **Surface response** — Snow builds at up to 5 mm per second of play. The fresh layer settles at 16 cm, and wind can build drifts up to 26 cm on top of the original powder. Ice, cave interiors and cliff launch points stay clear. Sunny weather preserves the layer. Each region begins accumulating on its first visit and keeps its own layer until a new session or reload. The underlying terrain stays fixed. Fresh snow on a groomed trail does not count towards the off-piste achievement.

### Avalanches and rescue

Avalanches can start naturally or when a rider crosses unstable snow. Slope shape and accumulated snow influence where a slide starts and how it travels.

**Alpha.8 Dev.3** has three release zones in each region. Zermatt has Kestrel Chute, Larch Couloir and West Shoulder. The Canadian Rockies have Elk Chute, Fir Couloir and Bow Shoulder. The map shows Low, Moderate, High, Active or Settling for each zone.

From 6.5 cm of new deposits, crossing the upper slab on foot, on skis or on a board can trigger a slide. Steeper slopes release naturally with less snow. The warning gives 2.5 seconds to move clear. Snow depth and terrain determine the speed, width and distance of the front, up to 180 m. After the front stops, loose snow moves from the upper path into the debris fan. The underlying terrain stays fixed. The face settles for 12 seconds. Spent snow stays excluded from the next trigger across fast travel and region changes. New deposits cover the fracture and debris.

The centre of a deep slide can fully bury a rider. An avalanche impact counts as one crash and ends the timed descent. Once the tumble stops, full burial gives the rider 20 seconds of air and takes 12 seconds to dig out. Partial burial gives 30 seconds of air and takes 3 seconds to dig out.

Players can call patrol at either depth. Travel takes 6 to 9 seconds depending on blizzard intensity at impact. The HUD shows the estimate before a call, counts down to arrival and then counts down 3 seconds of shoveling. Digging and patrol can overlap. Neither action replenishes air. The first rescue completed by the deadline returns the rider to reachable snow in boots with all equipment. If time runs out, the player can return to the summit with their gear.

1. **Warning** — Cracking snow, fractures and rumbling signal a release. Nearby AI riders react and try to escape.
2. **Movement** — Snow follows the terrain, with a moving debris front, powder cloud and a scoured path. The player retains control while clear of the slide.
3. **Impact** — A caught rider can tumble through the existing ragdoll system and become partially or fully buried.
4. **Recovery** — Offer self-rescue and a call for ski patrol. Show remaining air throughout the rescue.

Avalanches and rescue exist in standard play. Optional survival settings can increase the consequences of exposure and the difficulty of recovery.

## Villages, interiors and survival

Players can enter buildings, use doors and furniture, interact with NPCs and change equipment. Windows, interior lighting, working fireplaces and muffled outdoor sounds connect the interior to current conditions.

| Place                                  | Purpose in v1.0                                                 |
| -------------------------------------- | --------------------------------------------------------------- |
| Mountain cabins                        | Shelter, warm up, rest and change equipment                     |
| Hotels                                 | Sleep and advance time                                          |
| Cafés and restaurants                  | Meet NPCs and take a break                                      |
| Equipment shops                        | Browse and change available gear without a currency requirement |
| Gondola stations, garages and helipads | Access transport and collect vehicles                           |
| Abandoned cabins                       | Discover secluded locations while exploring                     |

**Survival is optional and can be switched off.** Standard play keeps weather, terrain hazards and rescue active without temperature or fatigue management. With survival enabled, cold and prolonged exposure affect body temperature and exertion increases fatigue. Shelter, warmth, rest and sleep help the player recover. Hunger and thirst remain open design questions.

## Technical direction

### Rendering and device support

Keep the browser game on **Three.js**. The [renderer selection](src/renderer.js) defaults to WebGL 2. The first alpha preview adds opt-in WebGPU with [node materials](src/webgpu.js) for the same mountain, character preview and replay. Compare [snow](src/snow.js), [trees](src/landscape.js), [sky](src/sky.js) and [tracks](src/tracks.js) across both renderers. Use [measured performance, stability and visual checks](docs/renderers.md) before changing the default for any device class.

Desktop uses keyboard and mouse. Mobile uses responsive touch controls. Both support the same activities, travel options, discovery and recovery. Adapt resolution, shadows, view distance, effects and distant simulation detail to the device. Preserve nearby terrain contacts, hazard cues and player handling at every quality level. Keep automatic quality adjustment and manual presets.

### World simulation and saves

- **Terrain** — Combine generated terrain with handcrafted landmarks. Stream nearby sections, simplify distant geometry and prepare terrain ahead of fast flights. Rendering and collision need consistent surface heights at section boundaries.
- **Simulation** — Keep gameplay independent of rendering speed. The [current loop](src/main.js) uses a fixed 90 Hz step. Update distant traffic and wildlife less often while preserving nearby interactions.
- **Replay** — Keep playback isolated from live scoring, weather and discovery. Revisit terrain needed by a clip without changing the live session.
- **Local profiles** — Extend the existing [profile storage](src/progress.js) under `jabal-v1`. Preserve settings, achievements and records when adding regional discoveries. Use stable location identifiers so renaming a summit does not lose progress.

### Proposed performance targets

| Device class        | Target frame rate |
| ------------------- | ----------------: |
| High-end desktop    |        60–120 FPS |
| Standard desktop    |            60 FPS |
| Entry-level desktop |         30–60 FPS |
| High-end mobile     |            60 FPS |
| Standard mobile     |         30–60 FPS |
| Entry-level mobile  |            30 FPS |

These are targets for testing. The [v0.9.9 measurements](docs/performance.md) used desktop hardware for both the desktop and emulated mobile viewports. Compare sustained frame times, slow frames, load time and memory on physical phones and desktops before committing to device support claims.

## Open decisions

| Topic                   | Proposal or question                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Region content          | Swiss Alps, Canadian Rockies and Japanese Alps are inspirations. Final names, counts and launch locations remain open.                  |
| Scale                   | Prototype 3–5 mountains per region, 64–100 km² and 8–12 km descents only if traversal and device tests support that scale.              |
| Time presets            | Try a 60-minute normal day, a 30-minute fast day, real time and custom speeds.                                                          |
| Map and vehicles        | Decide whether to save custom waypoints, route history and parked vehicles across sessions.                                             |
| Flight resources        | Decide how helicopter drops interact with the existing two-parachute supply and lift refill rules.                                      |
| Survival                | Decide on hunger, thirst and rescue difficulty after playtesting exposure and fatigue.                                                  |
| Character and equipment | Expanded customization, equipment variants and handling differences are undecided. Keep current character selection and gear switching. |
| Input                   | Gamepad support is a proposal. Keyboard, mouse and touch are the agreed controls.                                                       |

**Later expansions** cover multiplayer, career progression and an economy. Purchasing gear, sponsorships and property ownership are deferred. See the [release roadmap](ROADMAP.md) for milestone order and verification.
