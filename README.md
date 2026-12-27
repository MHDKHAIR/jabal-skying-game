# JABAL · Alpine Sports

A browser game prototype for skiing, snowboarding and wingsuit flying set on a fictional mountain inspired by Zermatt, Switzerland. Ride down a 2.4 km course with five trails and open terrain between them. The 24 red gates are optional. Head downhill to finish, or explore the forest to collect achievements.

## v0.9 release plan

| Version   | Scope                                                                                                                                                                 | Status                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **0.9.1** | World-anchored skyline, panoramic clouds, snow and rock materials, cliffs, banks, Crystal Lake and graphics presets                                                   | Ready to play             |
| **0.9.5** | Character transitions and balance, deeper powder and longer-lasting tracks, caves and natural jumps, equipment switching, cliff launches and manual parachute control | Ready to play             |
| **0.9.9** | Weather, wildlife, AI riders, environmental sound, a larger shared mountain, seamless sport changes and performance tuning                                            | In development            |

### Upcoming builds

The current playable build is **v0.9.9-dev.4**. The controls and map described under “Try” and “Play” apply to that build.

| Build | Planned work |
| --- | --- |
| **v0.9.9-dev.5** | Double the playable area, bring all sports onto one mountain, increase traffic to 150–300 AI riders and connect riding, flight and landing. |
| **v0.9.9-dev.6** | Measure and optimize performance on the expanded mountain with the new sound, traffic and sport transitions active. |

#### dev.5 · One continuous mountain

Choose **Play** once. Ride the gondola to the new summit, jump from a cliff in a wingsuit, open a parachute and land on the snow. Keep skiing, ride into the freestyle park or head back up on the lift. The whole trip stays in one session.

- **Terrain.** Extend the resort uphill by 2.4 km at its current width for a 4.8 km descent and twice the playable area. Keep the existing five trails, caves, lake and village accessible from the new upper slopes. Extend the gondola and add the new summit and cliff launches to the mountain map.
- **Activities.** Remove the separate sport and mode choices from the start menu. Switch between skis, snowboard, boots and wingsuit on the mountain. Make downhill gates, park jumps and aerial rings optional challenges along the route. Finishing a challenge shows the result and lets the player keep moving. Track each challenge separately so a flight shortcut cannot set a downhill record.
- **Traffic.** Spread 150–300 AI skiers and snowboarders across both halves of the resort. Proposed settings are Quiet (150), Normal (225) and Busy (300). Keep launch points and park landing zones clear.
- **Takeoff.** Allow a standing launch from a summit cliff. On snow, offer a separate wingsuit action while skiing or snowboarding **above 80 km/h**. The player chooses when to launch and keeps their direction and momentum. Preserve the ordinary jump control. Give the rider time to climb clear of the snow before low-altitude automatic deployment can trigger.
- **Flight and landing.** Carry two parachute bags. Each deployment, including an automatic one, uses one bag. Show the remaining count in flight. The player can release the first canopy, return to wingsuit flight and deploy the second. A normal landing restores skis or snowboard at the touchdown point. Use skis by default after a launch from boots.

Proposed resupply rule for playtesting — the last canopy stays open through landing. Landing and switching gear do not refill bags. A summit lift arrival or a fresh session restores both bags. With no bags left, show where to resupply before the next flight.

Check the full trip on keyboard and touch. Test ground launches just below, at and above 80 km/h. Replay a cliff launch, both deployments and a landing, then verify the live position, gear, bag count and scores are unchanged by replay.

Design reference — [Ubisoft’s overview of Steep](https://www.ubisoft.com/en-us/games/steep) describes free route choice across several sports and optional challenges. The speed threshold and two-bag flight rules are specific to JABAL.

#### dev.6 · Performance on the expanded mountain

Use dev.5 as the baseline. Repeat the same summit-to-valley route on desktop and mobile at 150, 225 and 300 riders across the graphics presets. Include a crowded lift station, windy snowfall in the forest, a wingsuit flight, a parachute landing and replay scrubbing.

Compare load time, median and 95th-percentile frame times, and peak memory before and after tuning. Use the measurements to prioritize terrain and tree rendering, distant rider simulation, audio and replay storage. Verify that graphics settings preserve the selected population, nearby collisions and flight behavior.

### Try v0.9.9-dev.4

Open **Pause → Sound** to adjust **Ambience** (weather, wildlife, passing riders and lifts) and **Effects** (your equipment, footsteps, landings and parachute). Resume to hear the mix. The speaker button in Pause or on the main menu mutes both channels without changing either level. Your browser saves the settings. The map, menus and instant replay stay silent.

- Choose **Explore mountain → Larch Forest** and **Snowy & Windy**. Listen to the trees as gusts pass. Stand still for the visiting eagle, then approach a clearing to hear startled animals.
- Ride from a groomed trail into deep powder, then try carving across **Crystal Lake**. Compare the soft rush of snow with the sharper scrape on ice. Jump to hear the edges lift clear of the ground.
- Set **Mountain activity** to **Busy** and turn the camera as riders pass. At a station, listen for the motor, board a gondola and hear the rollers as you pass each tower.
- In **Wingsuit**, deploy the parachute to hear it open and the fabric flutter as you slow down.

### Try v0.9.9-dev.3

Select the people icon on the main menu or **Mountain activity** in Pause. Choose **Private** (0), **Quiet** (20), **Normal** (60) or **Busy** (100). The setting is saved locally. Changing it during a run repopulates the main mountain. The freestyle park stays clear of traffic.

Normal includes 34 skiers and 26 snowboarders. Look for beginners making wide turns, companions waiting for each other and faster riders jumping or overtaking. Riders slow down in snow, leave their own tracks and can startle nearby animals.

Choose **Snowboard** and open **Character** to compare **Stand**, **Carve**, **Tuck** and **Boots**. Watch the rider shift weight between the bindings and flex their knees through turns. On foot, the arms swing opposite the legs and the boots lift as you turn in place.

Stand still for **30 seconds** in **Explore mountain** or leave the character preview on **Stand**. The rider rubs their gloves, raises them toward their face and shrugs against the cold. Walking or turning restarts the wait. You can also watch a rider warming up near the Summit lift.

**A collision with another rider knocks both of you down.** Use **Stand up** or press **R**. Follow the arrow to your gear in boots. Tap **Pick up** or press **E** for each ski or for the snowboard. Choose your sport or press **1** once you have everything. You may keep walking instead. Try **V** to replay the impact and recovery.

### Try v0.9.9-dev.2

The main mountain has **100 animals** across five species, including 24 red deer, 16 Alpine ibex, 18 red foxes, 36 mountain hares and 6 golden eagles. The freestyle park stays clear of wildlife.

- Choose **Explore mountain → Larch Forest**. Stand still in boots for two seconds to attract the nearest golden eagle. Give it time to fly in. Look downhill or drag the camera upward to watch it circle about 14 m away. Start walking and it returns to its patrol.
- From the same trailhead, look left for a mountain hare and right for a red fox. Walk diagonally downhill toward either clearing. Follow the prints to a dark entrance under snow-covered rocks. Each fox and hare has its own den. Back away about 25 m and wait for it to come out.
- Look for deer near the first downhill turn and ibex along the outer slopes. Approaching quickly startles animals from farther away. Snowfall covers their prints faster. Wildlife leaves the player's movement, score, achievements and track limits unchanged.
- Press **V** to review an encounter or save a photo. Scrubbing the replay rewinds the animals and their tracks. Returning to the run resumes the live encounter.

### Try v0.9.9-dev.1

Choose **Weather** on the main menu or in **Pause**. Pick **Sunny**, **Sunny & Windy**, **Snowy**, or **Snowy & Windy** to hold those conditions. **Auto** starts sunny and cycles through those four settings every 25 seconds of run time. Your choice is saved.

Try **Sunny & Windy** beside the first turn to see gusts lift snow across your path and bend the treetops. Switch to **Snowy & Windy** to add falling flakes, fog and softer lighting. Changes take about six seconds. Scrub **Instant replay** to see the blowing snow, trees and clouds rewind together.

Choose **Explore mountain → Larch Forest** to see winter larches with bare, snow-lined branches. The resort now has 9,735 trees, including broad Swiss stone pines and the original firs. Wind bends the larches more than the firs and pines. Trunks, collision points and baked shadows stay fixed.

### Try v0.9.5

- Select **Explore mountain** and pick **Blue Ice Cave** or **Eagle Cave**. Press **1** to ride through the passage. Stay near the centre to clear the rock walls.
- Choose **Eagle Drop** or **Glacier Drop** and ride straight from the map stop. Cross the crest above 7 m/s (about 25 km/h) to take off automatically. The usual airborne trick controls apply.
- Press **3** for boots, **G** to swap skis and snowboard, then **1** to ride. Touch players can tap **Get board** or **Get skis**. Swapping makes that run ineligible for ski and snowboard personal bests. The main menu keeps your original sport.
- Head away from the blue markers for drifts up to 24 cm deeper than before. The rider shifts their weight across the slope and eases into a new stance when changing travel modes. The game keeps the latest 2,048 track segments and 384 bootprints.
- Select **Wingsuit → Cliff launch** and press **Space** or tap **Launch** to leave the summit. Press **Space** again or tap **Open parachute** to descend.

### Mountain and camera

- Choose **Ski** or **Snowboard** and open **Explore mountain → Crystal Lake**. You start on the approach in boots. Press **1** or tap the equipment button and ride straight ahead. Brake early on the ice. If you stop on the flat section, hold **W** to push or walk to the other bank.
- Drag across the scene to pan, tilt and orbit. The mountains stay in the world as you turn. Press **C** to reset. Try banking in the wingsuit to see the horizon roll.
- Use the monitor icon on the main menu or the **Graphics** row in Pause. **Auto** adapts resolution. **Performance** reduces detail, draw distance and shadow resolution. **High** keeps full detail with a pixel ratio cap of 2. Your choice is saved locally.
- The alpine cliffs frame the outer trails and lie beyond the rideable boundary. The lake reflects the distant mountain panorama. Nearby riders and trees do not appear in the reflection.

## Run locally

Use Node.js 22.12+ or 24, npm and a WebGL 2 browser with hardware acceleration.

On Windows, stop any running JABAL server with **Ctrl+C** in its terminal before running `npm ci`. Vite keeps native files open, which can cause an `EPERM` error during installation.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build` and serve `dist/` at the origin root, or run `npm run preview` to check the build locally.

## Play

Select **Ski**, **Snowboard** or **Wingsuit** on the main menu. Open **Character** to see Luca, Nora, Felix or Mia in the selected gear. Drag or use the left and right arrow keys to rotate the preview. Use the magnifier for a closer look. Skiers and snowboarders can preview **Stand**, **Carve**, **Tuck** and **Boots**. Select the character to save. All four share the same handling.

Gravity starts a downhill run. Snowy conditions reduce visibility and increase drag. Wind carries loose powder across the slope without changing your steering.

### Snowboarding

Choose **Start riding**, **Explore mountain** or **Freestyle park**. Steer with **A / D**, brake sideways with **S** and jump with **Space**. In the park, press **F** before the blue arrows to queue a backflip. The board cuts a single track and both feet stay attached during a fall. Press **3** to walk in boots, **B** to show or hide the board on your back and **1** to ride again. Earn **Sideways** for riding 300 m in one run and **Board style** for landing a trick.

### Wingsuit

Choose **Start flying** for a 2.4 km aerial course. You begin in the air. Let go of the controls to glide. Bank with **A / D**, dive with **W** to build speed and pull up with **S** to trade speed for height. On touchscreens use the arrows, **Dive** and **Lift**. Bank briefly and release early to level out. Use the height indicator to stay clear of the snow.

The orange ring is the current target. Blue marks the next one. Each ring earns 100 points, or 250 through its centre, for up to 3,000 points across 12 rings. Earn **Air corridor** for five rings, **Pinpoint** for six centres and **Safe descent** for finishing. Open the parachute manually with **Space** near the finish. Steer with **A / D**, dive with **W** or brake with **S**. Once deployed, the canopy stays open and ring scoring stops. Cross the valley finish before touchdown to earn a best score. The parachute opens automatically at the finish or if you drop to 16 m above the snow while flying. An early landing ends the flight without a personal best.

### Camera

Drag with the left or right mouse button to look all the way around your character. Drag vertically to tilt and scroll the wheel to zoom. On a touchscreen, drag anywhere on the scene away from the controls. The camera follows your character or gondola and holds the direction you choose, even as you turn. Steering stays the same.

Press **C**, double-click the scene or select **Reset view** to return to the chase camera.

### Instant replay and photos

Press **V** during a run or choose **Instant replay** in Pause or on the results screen. The game freezes while you review up to the last 20 seconds. Replay opens in a side view, starting one second before the most recent crash or jump at half speed when possible. If neither occurred it plays the last five seconds at normal speed. Drag the timeline to review earlier moments.

For a first action shot, queue a backflip in the freestyle park with **F**, land it, then press **V**. Select the diamond under the timeline to freeze the jump at its highest point above the snow. Drag to frame the skier and choose **Save photo**. The browser downloads a JPEG with a 1,920-pixel long edge and no interface.

| Replay action                       | Control                                         |
| ----------------------------------- | ----------------------------------------------- |
| Play or pause                       | Space or the play button                        |
| Step one frame                      | Left or right arrow, or the buttons beside Play |
| Go to the beginning or end          | Home or End                                     |
| Freeze at a jump peak               | Select its diamond                              |
| Freeze at impact                    | Select a red × or press I for the last crash    |
| Change speed                        | 0.25×, 0.5× or 1×                               |
| Frame a shot                        | Chase, Side, Front or Above, then drag or zoom  |
| Download the current photo          | P or Save photo                                 |
| Return to the run, Pause or results | V, Escape or the top-right button               |

Replay is silent. It uses a separate camera and leaves live time, scores and achievements unchanged. The clip stays in memory for the current run only. Save photos before restarting, leaving the run or reloading. Replay reconstructs the spray and recent tracks, so individual snow particles can differ from live play.

### Walking and exploration

Select **Explore mountain** and choose a lift station, trailhead or landmark. You arrive in boots. Open the map again with **M** or the map button. The orange dot marks your position. Choosing a destination during a timed run switches to free exploration. Opening and closing the map alone preserves the run. The map and lifts are on the main mountain. Both walking modes also work in the freestyle park.

| Action                                  | Key                   |
| --------------------------------------- | --------------------- |
| Ski downhill                            | 1                     |
| Walk on skis                            | 2                     |
| Walk in boots                           | 3                     |
| Swap skis and snowboard in boots        | G                     |
| Show or hide gear on your pack in boots | B                     |
| Walk forward or backward                | W / S or up / down    |
| Turn in either walking mode             | A / D or left / right |
| Walk faster                             | Shift                 |
| Open or close the mountain map          | M                     |

On touchscreens, use the mode buttons and direction arrows. Change equipment while grounded. In boots, two straps hold the skis horizontally across the lower back. **Hide skis** removes them from view and **Carry skis** brings them back. Equipment dropped in a crash must be collected first. You can turn all the way around to walk uphill and leave bootprints. Walking 40 m earns **First hike**.

The gondola connects Summit, Alpine Village and Valley. Approach within 16 m of a station and choose a red destination button. Each leg takes 30 seconds and can be skipped. The first trip earns **Above the pines**. Boarding switches to exploration, where the skier stops at the bottom and can continue walking. Walking and lifts do not add ski distance or gate points.

### Powder and trails

Stay between the blue markers for fast, packed snow. Outside the trails, drifts slow the skis, soften landings and produce wider tracks and spray. The speed display shows powder depth from 10 cm. **Fresh lines** awards 250 XP for 150 m in that snow in one run, in either weather mode. Airborne distance does not count. Press **R** or choose **Recover to trail** in Pause to get back.

For a first trick, choose **Freestyle park**. Stay straight and press **F** or tap **Backflip** before the first ramp. The skier launches automatically off the blue arrows. Ride the 12 ramps for points, or jump anywhere on either course.

| Action                 | Key                   |
| ---------------------- | --------------------- |
| Steer                  | A / D or left / right |
| Push                   | W or up               |
| Brake                  | S or down             |
| Tuck                   | Shift                 |
| Jump                   | Space                 |
| Stand up after a crash or reset to the trail when equipped | R |
| Pick up a nearby ski or snowboard | E |
| Pause or resume        | Escape                |

### Freestyle controls

| Action                                                | Key                   |
| ----------------------------------------------------- | --------------------- |
| Queue or cancel a backflip within 55 m of a park ramp | F                     |
| Frontflip or backflip in flight                       | W / S or up / down    |
| Left or right 360° spin                               | A / D or left / right |
| Left or right side flip                               | Q / E                 |
| Left or right ski grab                                | Hold Z / X for 0.2 s  |
| Tuck to rotate faster                                 | Hold Shift            |

Tap a direction once per rotation. A second tap queues another trick. On a longer jump try a double flip or a spin with a grab. A grab scores once per ski per jump. Touch controls change to tricks during flight. You can also tap Backflip while approaching a park ramp.

Landing quality depends on orientation relative to the snow and impact speed. Multipliers range from 0.5× for unstable to 2× for perfect. A crash forfeits that jump's points. The personal best time is for downhill only. Park runs compete on total points.

### Crashes and recovery

Brush a tree, chalet or lift tower at a shallow angle and the skier deflects and loses speed. The skis stay attached and the **Clean line** achievement remains available. A direct collision, hard landing or incomplete trick can cause a full fall. On skis, both bindings release and each ski continues down the slope independently. The board stays attached during the tumble and comes off when you start to stand.

The red bar counts down the tumble. Press **R** or tap **Stand up** at any point to stand once the slide ends. Without input you stay down. The rider gets up near the landing spot and faces the nearest loose item. Turn with **A / D** until the orange arrow points up. Walk with **W** and press **E** within 1.55 m of each item. Each ski goes onto your pack individually. Until you collect everything you stay in boots, with riding, swapping gear, fast travel and lifts unavailable. Other riders cannot knock you down again while you retrieve equipment.

A crash or manual reset forfeits **Clean line**. Sliding during a fall earns no gate credit, ski distance or points. Run time continues during recovery.

To try a crash replay, press **Space** on the downhill course, wait about three quarters of a second and then tap **W** for a late frontflip. After the fall, press **V**, then **I**. Select **0.25×** and press **Space** to see the bindings release in slow motion.

The browser stores the selected sport, character, sound, weather, best trick, best completed flight and 21 one-time achievements in local storage. Skis and snowboards have separate downhill times and park records. Existing ski saves keep their original achievement IDs. XP advances the player one level per 500 points. A reload ends the active run. Saves are local to the same browser and site.

## Scope and implementation

Version 0.9.5 has one bounded alpine resort with about 700 metres of vertical drop and a separate freestyle park. The aerial course follows the same valley. The map uses a wider cross-slope scale for readability. The chalet buildings have exteriors only. Travel and gear changes are simplified. Additional mountains, multiplayer and full-body motion capture remain future work.

- Vanilla JavaScript and Three.js render the scene. The scene loads on demand after opening the character picker or starting a run.
- The custom articulated skier uses two-bone inverse kinematics to position knees and elbows. Pole strokes, edging, braking, grab reach and landing compression respond to the simulation. The character viewer runs the same pose solver. Each outfit combines shaped fabric panels, a curved reflective visor, ski boots and bindings into 20 meshes, with a separate strap mesh when carrying skis. The visor shader approximates a mountain reflection.
- A fixed-step simulation advances the skier at 90 Hz. The custom contact model samples both skis and weights them during turns. Airborne motion follows gravity in world space with horizontal drag. Rotations use assisted timing with a tuck modifier. Terrain and tree positions are deterministic.
- A position-based ragdoll uses linked joints, knee limits, snow contact, friction and the original obstacle to model the tumble. Each released ski has separate tip and tail contact points. The solver approximates limbs and obstacles and can show occasional clipping. The get-up animation blends the last recorded pose through a crouch into a boot stance. Pickup locations are adjusted to keep equipment within walking reach.
- AI riders steer relative to trail centres and nearby traffic. Player contact uses a swept test at 90 Hz. Replay stores nearby rider poses at 30 Hz and on impact. Nearby characters use the articulated player rig. More distant models, tracks and spray share instanced geometry. Lift return trips are simulated off-screen.
- The camera and skier share an interpolated position between simulation steps. Each ski follows the snow mesh independently. As the knees flex over uneven ground, damped springs smooth the upper body's motion. Landing impacts briefly deepen the crouch. These changes affect the animation and leave scoring and ski physics unchanged.
- A circular buffer keeps 1,801 samples at 90 Hz including both endpoints. Replay interpolates recorded motion and suspension, reconstructs joint positions on the snow and cuts across fast travel and recovery. Replaying a jump never calls the scoring logic.
- Wildlife updates every sixth physics tick (15 Hz). Replay frames share immutable poses and up to 1,024 recent animal track events. Graphics settings limit the number of nearby ground animals and prints drawn. The population is the same on every preset.
- The snow shader combines scanned color, normal and roughness maps and a procedural relief texture with curved grooming grooves and a baked shadow mask. Tree crowns use curved, crossed image planes. Branches between the skier and camera fade out. Tracks follow the visible terrain triangles, retaining up to 2,048 recent player track segments. They are visual and do not permanently deform the surface.
- The snow model approximates flotation and resistance using local drift depth, edge load and speed. It is tuned for accessible play. Powder depth is simulated, independent of actual conditions at Zermatt.
- Web Audio synthesizes the sounds locally from filtered noise and oscillators. The mix follows the live simulation and uses the camera orientation for stereo placement. The closest audible wildlife and the strongest passing rider on each side share a fixed sound budget.
- The menu art, distant alpine panorama and tree cutouts are generated assets. See the [pine and larch texture prompts](docs/tree-textures.md). The panorama is projected on a fixed 6.2 km radius sphere, with a separate cloud layer sampled by world direction. The skier, terrain, markings and particles are procedural. Fonts come from Fontsource and icons from Lucide.
- Run `npm test` for rig, physics and progression checks. Run `npm run tokens -- --files` to reproduce the [phase counts](TOKENS.md).

## Texture credits

The following assets are bundled locally under [Poly Haven’s CC0 license](https://polyhaven.com/license).

| Asset                                                                                                 | Files in public/                                   |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| [Snow 02](https://polyhaven.com/a/snow_02)                                                            | snow-color.jpg, snow-normal.jpg (2K), snow-arm.jpg |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03)                                                  | rock-color.jpg, rock-normal.jpg                    |
| [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | clouds.jpg (4K tone-mapped panorama)               |
