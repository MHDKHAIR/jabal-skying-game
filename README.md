# JABAL · Alpine Sports

A browser game prototype for skiing, snowboarding and wingsuit flying in Zermatt and the Canadian Rockies. Each region has two connected peaks, five resort trails and a 4.8 km descent. The 24 red gates, 12 park ramps and 12 aerial rings are optional. Change sports on the mountain and keep exploring after each challenge.

See the [release roadmap](ROADMAP.md) for upcoming milestones and the [game design](GAME_DESIGN.md) for the planned v1.0 experience.

## v1.0-alpha.8.dev.3 · Avalanche playtest

For a quick night rescue, choose **Zermatt**, **Blizzard** and **Night**. Start a fresh session, press **M** or tap **Map**, then pick **Kestrel Chute** under **Avalanche danger**. Stay still in boots. Around 0:17 the slab cracks. After the tumble, press **E** or tap **Call patrol**. Watch the air and arrival timers, then look for the rescuer's searchlight. Once you're free, press **1** or tap **Ski** to ride away. Press **V** to replay.

The map uses the same snow and slope measurements as the slide. **Low** means the slab needs more snow. At **Moderate**, crossing the upper slab can trigger a release. At **High**, a slide can start naturally when you approach. **Active** includes the warning and moving snow. **Settling** lasts 12 seconds after the front stops.

| Region | Avalanche zone | First warning in Snowy |
| --- | --- | --- |
| Zermatt | Kestrel Chute | 0:30 |
| Zermatt | Larch Couloir | 0:28 |
| Zermatt | West Shoulder | 0:24 |
| Canadian Rockies | Elk Chute | 0:26 |
| Canadian Rockies | Fir Couloir | 0:29 |
| Canadian Rockies | Bow Shoulder | 0:31 |

These are approximate times from the start of play in a fresh session in that region. Wind changes the timing. Pause, map and replay stop the live clock.

### Escape, trigger and recover

Choose **Snowy**, start a fresh session in Zermatt and use the map to visit **West Shoulder**. Try each route in a new session. Times below use the game clock from the start of play.

1. **Escape a natural slide.** Stay in boots until the snow cracks around 0:24. Hold **S** or **Back** immediately for about three seconds. Watch the snow move downhill. In the Canadian Rockies, try **Bow Shoulder** around 0:31.
2. **Trigger a slide.** At 0:14, walk forward for one second and stop. After the tumble, press **R** or tap **Dig out** to free yourself in three seconds. To try escaping on skis or a snowboard, start riding at 0:14, push straight ahead for about 1.5 seconds, then keep pushing and steer right for three seconds.
3. **Try a full burial.** Stay still through the natural release. Once the tumble stops, you have 20 seconds of air. Press **R** to dig out in 12 seconds or **E** to call patrol. Try calling on one run and digging on another.
4. **Inspect the slide path.** After escaping, switch to **Sunny** in Pause. Follow the fracture down the stripped snow to the debris fan. The loose layer is thinner near the top and thicker at the foot. Visit another region and return to check the same slope. New deposits cover the marks and can make the slope unstable again.

The air countdown starts when you settle. Partial burial gives you 30 seconds. Patrol only leaves when called and takes 6 seconds to arrive, increasing to 9 in a blizzard. Allow another 3 seconds for shoveling. You can dig while patrol travels, and calling while digging keeps your progress. Whichever finishes first frees you in boots with your gear. If your air runs out, press **R** or tap **Return to summit** to keep playing.

The warning lasts 2.5 seconds. Nearby moving snow shakes the camera unless your device requests reduced motion. Sound and visibility fade during burial and return as the snow clears.

## v1.0-alpha.7.dev.3 · Blizzards and weather audio

Choose **Weather → Blizzard** for a storm anywhere on the mountain. Compare it with **Snowy & Windy** at the same spot. Gusts lift loose snow higher, push it into deeper drifts and hide the distant peaks. Visibility changes with each gust. Wingsuit pilots can see farther ahead than riders on the ground.

Turn up **Pause → Sound → Ambience** and rotate the camera to hear which side the wind comes from. Try a gondola or walk into an ice cave to hear the wind and snowfall soften.

For an **Auto** blizzard, start a new session in Zermatt and travel to **Summit**. Wait in boots. At about 1:20, open **Pause** to see the 15-second forecast. Resume and watch for a short blizzard around 1:35. Check the map while it passes. The valley should be clear, and Kestrel Peak gets the blizzard next.

## v1.0-alpha.7.dev.2 · Accumulating snow and wind drifts

1. Choose **Snowy**, start a session in Zermatt and travel to **Slalom**. Walk a few steps in boots, stop and watch the prints fill in. On the groomed trail, **Fresh** shows the new layer in centimetres. Heavy snowfall adds about 5 cm in ten seconds.
2. Switch to **Sunny** in Pause. The sky clears while the fresh snow stays. Ride on skis or a snowboard to feel the extra drag and slower turns. Off the trails, **Powder** includes the underlying loose snow.
3. Try **Sunny & Windy** for 20 seconds. Open the **Mountain map** to compare fresh snow at different locations as wind moves it into drifts. On **Auto**, the same list also shows local weather.

Each region starts accumulating snow on its first visit and continues while you explore the other region. Fast travel preserves the layer. Pause, the map and replay stop live accumulation. A new session or page reload clears the layer.

### Regional weather

Select **Weather → Auto** on the main menu or in Pause. Wind and fog move up the mountain ahead of the snow. Open the **Mountain map** to compare conditions at unlocked destinations. **Pause** shows the local forecast now and 15 seconds ahead at the same spot.

To follow the first storm in **Zermatt**, start a new session and travel to **Valley**. After about 30 seconds of play, look for snow there and clear skies at **Summit**. At one minute the snow reaches **Midway**. Travel to **Summit** and watch for heavy snow around 1:30, followed by a blizzard. In the **Canadian Rockies**, the storm reaches **Elk Peak** before **Timber Peak**.

Time of day and weather run independently. A fixed weather choice overrides the local conditions. Switch back to **Auto** to rejoin the moving storm. The map, Pause and replay freeze the live storm. Fast travel and region changes preserve its elapsed time. Starting a new session resets it.

## v1.0-alpha.6 · Day and night

Select **Play** for a late afternoon descent. A fresh profile starts at **16:00**. Follow the main run through sunset around 18:00 and look for the illuminated chalets and lift station at Alpine Village or Pine Village. The clock below your speed shows mountain time. The timer beside the gates tracks your run.

Open the **clock beside Weather** on the main menu or choose **Pause → Time of day**. Pick **Dawn**, **Noon**, **Dusk** or **Night**, or use the slider to set a minute. This selects **Fixed time**. Use **Apply time** before starting or **Apply and resume** during a run.

- **Auto** continues from the selected time. One second of play advances the clock by one minute, giving a 24-minute day. **Slow** takes 96 minutes and **Fast** takes 6 minutes.
- The browser saves your last applied time and progression mode for new sessions. Fast travel and region changes during play preserve the current clock. Pause, the map and replay stop the live clock. Scrubbing replay restores the recorded lighting.
- For a short night test, choose **Night**, apply it and travel to **Alpine Village** or **Pine Village**. Walk toward the lift and turn away to see the headlamp follow your heading. Choose **Auto** in Pause to restart the clock.

## v1.0-alpha.5 · 3D mountain map and discoveries

Explore 14 hidden locations across two regions and unlock fast travel by visiting them on the ground. Saved profiles from v0.9.9 remain compatible.

Open **Map** or press **M** while grounded. Drag to rotate and tilt the terrain. Zoom with the wheel or pinch, then pan with Shift-drag or two fingers. With the terrain focused, use the arrows, **+**, **−** and **Home**. The orange dot marks the rider. **Find rider** centres the view there.

Select a pin or the magnifier next to a destination to inspect its elevation and surroundings. Choose **Fast travel** to go there. Selecting a name in the list travels immediately. Both summits and previous destinations are available from the start.

### Walk to the wingsuit cliffs

Start at **Summit** in Zermatt or **Timber Peak** in the Rockies. In boots or on walking skis, turn uphill and follow the orange poles behind the top lift. At the lookout, follow the crest toward West Cliff or East Cliff, then turn downhill along the poles. Stop between the orange flags and press **L** or tap **Wingsuit**. The lookout unlocks as a return point.

### Find the hidden locations

Each region has seven discoveries. The map shows clues until you visit on the ground. Fast travel then unlocks locally for that region. From the eastern summit, follow the open glade downhill and watch for distance and direction hints. You can switch to boots to cross the slope.

| What to find | Zermatt | Canadian Rockies |
| --- | --- | --- |
| High glade | Kestrel Glade | Elk Glade |
| Centre of the frozen lake | Crystal Crossing | Bow Crossing |
| Windsock and landing pad | Ibex Landing | Caribou Landing |
| Timber cabin | Larch Hut | Trapper's Cabin |
| Ice passage | Kestrel Grotto | Lynx Hollow |
| Pair of natural jumps | Serac Doubles | Moraine Doubles |
| Ridge above the top lift | Zermatt Lookout | Canadian Rockies Lookout |

Ride through the ice passage to discover it. Approach the first jump on snow to unlock the pair. Return trips start uphill of these features so you can ride them again. Cabins currently have exteriors only. The landing pads are fast-travel locations ahead of helicopter transport in Alpha.9.

## v1.0-alpha.4 · Connected peaks and the Canadian Rockies

Trees frame the upper slopes from the first turn in both regions. Alpha.5 adds a ridge behind the upper edge of the snow that was visible on sharp turns in Alpha.4.

Select the location at the bottom of the main menu, choose **Canadian Rockies** and press **Play** for a timed run on Timber Run. While grounded, open **Map → Change region** to travel. Choosing another region ends your session and replay and puts you in boots at the new summit. Close the picker to keep your current run.

### Elk Peak and Timber Peak

- **Cross to Wolf Ridge.** Choose **Map → Elk Peak**. Start between the red banners at 3,248 m. Press **G** for a snowboard or keep your skis, then press **1** to ride. Coast for 12 seconds, hold left for about 10 seconds in sun or 12 seconds in snow, then release as you reach the blue markers.
- **Fly back.** Choose **Map → East Cliff**, launch with **L** or **Wingsuit** and hold right through automatic deployment to land on Elk Peak.
- **Explore the glades.** Ride straight down from Elk Peak for an untimed descent between the firs. Visit **Bow Lake** to try the ice. Ride the gondola from **Fir Pass** to **Timber Peak** to refill parachutes.

### Zermatt and Kestrel Peak

Choose **Zermatt** and open **Map → Kestrel Peak** to start between the teal banners at 3,848 m. Both peaks share one continuous snow surface.

- **Cross to Eagle Ridge.** Choose skis or press **G** for a snowboard, then press **1** to ride. Coast for about 12 seconds. Hold **A** or the left arrow for about 12 seconds in sun or 16 seconds in snow. Release as you reach the blue trail markers.
- **Fly the other way.** Choose **Map → East Cliff** with a parachute available. Press **L** or tap **Wingsuit** and hold right through automatic deployment. After about ten seconds you should touch down on Kestrel’s west face.
- **Ride the glade.** From Kestrel Peak, go straight through the banners and keep the trees on either side. This free ride reaches the valley without starting the resort timer.

### West Shoulder

Choose **Snowy**, start playing and open **Map → West Shoulder**. You arrive in boots. Walk with **W** and press **B** to hide the skis for a better look. After about ten seconds, look for snow on your helmet, hood, pack, sleeves and trousers. Switch to **Sunny** in Pause to watch it shed. Drag and scroll to inspect the new boot buckles, tread and raised rims around each print. Try the same walk on Slalom for shallower prints.

For a powder run, return to **West Shoulder**. Press **G** for a snowboard or keep the skis, then press **1**. In snowy weather, coast for about six seconds, hold **D** for about three seconds to cross the ridge and release to head downhill toward **Glacier Drop**. The lip launches you automatically at speed. On touch, use the right arrow for the traverse.

Snow, trees, markers and rock faces load as you move. Nearby snow keeps its full detail, and wingsuit flights prepare extra terrain ahead. Replay keeps your live location ready while you review a different part of the run.

Run `npm run dev` and open the printed URL for WebGL 2. To try WebGPU, append `?renderer=webgpu` to the URL on localhost or HTTPS. Open **Character**, close it and open **Graphics** to see which renderer started. The game uses WebGL 2 if WebGPU is unavailable or fails to initialize. Reload without the query to return to the default.

WebGPU shows groomer seams and snow crystals, scales tree sway with height and reflects the alpine skyline on cracked ice at Crystal Lake. High adds a second layer of fine snow detail.

Losing the graphics device pauses your run or replay. The game rebuilds the scene with WebGL 2 and keeps your position and camera settings. Select **Resume** to continue riding or press **Play** in replay. If graphics are still unavailable, select **Try again** to keep your run. Reloading the page ends the current run.

The game shares rider mesh data and prepares cave and flight shaders before the run clock starts. The loading screen can stay up a little longer, particularly on WebGPU. Run `npm run renderers -- --warm` to compare first visits with a repeat of the same route.

Run `npm run renderers` to compare both paths and simulate WebGPU startup failure. On a WebGPU device, run `npm run materials` to compare the same views across graphics presets. See the [results and limitations](docs/renderers.md).

Enable **Show FPS** in **Graphics** on the main menu or under **Pause → Graphics**. The counter updates twice a second during runs and instant replay. It counts rendered frames, so a still replay settles at 0 FPS. The setting is off by default and saved in this browser.

### Phone controls

For the most room, turn your phone sideways. The chase camera starts 20% farther back on phones.

- **Zoom out** by pinching two fingers together on the scenery or tapping the magnifier with a minus sign. Spread your fingers or tap the plus sign to zoom in. The camera keeps following your turns until you drag one finger to look around. Tap the curved arrow to reset.
- **Steer** with your left thumb. Slide a little from the middle for a gentle turn, hold either arrow for a full turn or release to straighten. Slide up to push on flat snow. In boots or on walking skis, slide up or down to walk while turning.
- **Brake, tuck or jump** with your right thumb while steering. Tap **Jump** for a plain jump. Swipe from **Jump** up for a frontflip, down for a backflip or sideways for a spin. You can also tap tricks in the air or hold a grab.
- **Fly** using the same steering pad to bank. Hold **Dive** to gain speed or **Lift** to pull up. Tap **Open parachute** to slow down.

## v0.9 releases

| Version   | Scope                                                                                                                                                                 | Status        |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| **0.9.1** | World-anchored skyline, panoramic clouds, snow and rock materials, cliffs, banks, Crystal Lake and graphics presets                                                   | Ready to play |
| **0.9.5** | Character transitions and balance, deeper powder and longer-lasting tracks, caves and natural jumps, equipment switching, cliff launches and manual parachute control | Ready to play |
| **0.9.9** | Weather, wildlife, AI riders, environmental sound, a larger shared mountain, seamless sport changes and performance tuning                                            | Ready to play |

### Try v0.9.9

Select **Play** to start on skis. Weather, traffic, achievements and the replay buffer continue across gear changes, flights and lift trips. In landscape touch mode, tap the gear buttons at the bottom of the screen.

#### Mountain performance

- Select **Graphics → Performance** before starting to skip 6.32 MB of snow and rock textures. Switching to Auto or High loads them during the session. The simplified surfaces stay visible while the files download.
- Distant trees use fewer triangles. Nearby trees keep their original shape and wind animation. The graphics preset leaves snow contact, tree collisions and the selected rider population unchanged.
- AI riders check their own trail for passing opportunities. The renderer uploads only the active parts of rider, wildlife and track batches.
- High graphics with 300 riders produced the most slow frames in the emulated phone view. The v0.9.9 physical phone check is complete. See the [benchmark results and instructions](docs/performance.md) to compare presets or repeat the route.

#### Riding and recovery

- **AI riders** now spread out their breaks along the trail and resume riding when their rest ends. Companions wait once until their partner catches up.
- **Fall recovery** now starts from the position where the rider landed. The rider braces with a hand, plants one boot and steps up with the other. The camera follows the turn toward the nearest piece of gear.
- **Switch skiing and snowboarding** let you ride backward while looking downhill over one shoulder. Press **T** or tap **Switch** to turn around. Steering stays the same.
- **Backward landings** work after a half spin or a flip combined with a 180°. Press **T** early in the flip. Landing sideways, upside down or too hard can still cause a crash.

#### Try the mountain

1. Press **M** or tap the map. Choose **High Pass**, board the gondola to **Summit** and enjoy the ride or skip to arrival.
2. Choose **West Cliff** on the map. Stand still and press **L** or tap **Wingsuit**. Fly straight toward the first orange ring. **East Cliff** offers a second launch point.
3. Press **Space** or tap **Open parachute**. Use the same control to release the first canopy, then deploy again to land. Each opening uses one of two bags. The last canopy stays open until touchdown.
4. Ride on from the landing point. To try the park, head left of Slalom near **Midway** or use **Map → Freestyle Park**. In boots, choose **Get board** or press **G**, then **1** to ride. Queue a backflip with **F** or tap **Backflip** before the blue arrows.
5. Ride the lift back to **Summit** to refill. Hold **Shift** or **Tuck** on a groomed slope. **Above 80 km/h**, press **L** or tap **Wingsuit** to launch from snow. **Space** or **Jump** still makes an ordinary jump.

A result appears as you finish each challenge. A timed descent starts on skis or snowboard at the resort summit. Gates are optional. Walking, swapping equipment, recovering to a trail, fast travel, taking a lift or launching a wingsuit ends that timed attempt. Return to a summit trailhead to start another. Park points count tricks off the marked ramps. A mixed-gear park attempt displays a score without setting a sport record. Flight points are tracked separately and a valley landing qualifies for a flight best. The new 4.8 km times have their own save fields so earlier 2.4 km times stay separate.

Design reference — [Ubisoft’s overview of Steep](https://www.ubisoft.com/en-us/games/steep) describes free route choice across several sports and optional challenges. The speed threshold and two-bag flight rules are specific to JABAL.

#### Environmental sound

Open **Pause → Sound** to adjust **Ambience** (weather, wildlife, passing riders and lifts) and **Effects** (your equipment, footsteps, landings, avalanches and parachute). Resume to hear the mix. The speaker button in Pause or on the main menu mutes both channels without changing either level. Your browser saves the settings. The map, menus and instant replay stay silent.

- Choose **Map → Larch Forest** and **Snowy & Windy**. Listen to the trees as gusts pass. Stand still for the visiting eagle, then approach a clearing to hear startled animals.
- Ride from a groomed trail into deep powder, then try carving across **Crystal Lake**. Compare the soft rush of snow with the sharper scrape on ice. Jump to hear the edges lift clear of the ground.
- Set **Mountain activity** to **Busy** and turn the camera as riders pass. At a station, listen for the motor, board a gondola and hear the rollers as you pass each tower.
- In **Wingsuit**, deploy the parachute to hear it open and the fabric flutter as you slow down.

#### Mountain activity and character movement

Select the people icon on the main menu or **Mountain activity** in Pause. Choose **Private** (0), **Quiet** (150), **Normal** (225) or **Busy** (300). The setting is saved locally. Changing it during a run repopulates the main mountain. The freestyle park stays clear of traffic.

Look for beginners making wide turns, companions waiting for each other and faster riders jumping or overtaking. Riders slow down in snow, leave their own tracks and can startle nearby animals.

Open **Character** to compare **Stand**, **Carve**, **Tuck** and **Boots**. Watch the rider shift weight between the bindings and flex their knees through turns. On foot, the arms swing opposite the legs and the boots lift as you turn in place.

Stand still for **30 seconds** in boots or leave the character preview on **Stand**. The rider rubs their gloves, raises them toward their face and shrugs against the cold. Walking or turning restarts the wait. You can also watch a rider warming up near the Summit lift.

**A collision with another rider knocks both of you down.** Use **Stand up** or press **R**. Follow the arrow to your gear in boots. Tap **Pick up** or press **E** for each ski or for the snowboard. Choose your sport or press **1** once you have everything. You may keep walking instead. Try **V** to replay the impact and recovery.

#### Wildlife

The main mountain has **100 animals** across five species, including 24 red deer, 16 Alpine ibex, 18 red foxes, 36 mountain hares and 6 golden eagles. The freestyle park stays clear of wildlife.

- Choose **Map → Larch Forest**. Stand still in boots for two seconds to attract the nearest golden eagle. Give it time to fly in. Look downhill or drag the camera upward to watch it circle about 14 m away. Start walking and it returns to its patrol.
- From the same trailhead, look left for a mountain hare and right for a red fox. Walk diagonally downhill toward either clearing. Follow the prints to a dark entrance under snow-covered rocks. Each fox and hare has its own den. Back away about 25 m and wait for it to come out.
- Look for deer near the first downhill turn and ibex along the outer slopes. Approaching quickly startles animals from farther away. Snowfall covers their prints faster. Wildlife leaves the player's movement, score, achievements and track limits unchanged.
- Press **V** to review an encounter or save a photo. Scrubbing the replay rewinds the animals and their tracks. Returning to the run resumes the live encounter.

#### Weather and forests

Choose **Weather** on the main menu or in **Pause**. Pick **Sunny**, **Sunny & Windy**, **Snowy**, **Snowy & Windy** or **Blizzard** to hold those conditions. **Auto** follows the regional storm. A new profile starts on **Sunny**. Your choice is saved.

Try **Sunny & Windy** beside the first turn to see gusts lift snow across your path and bend the treetops. Switch to **Snowy & Windy** to add falling flakes, fog and softer lighting. Changes take about six seconds. Scrub **Instant replay** to see the blowing snow, trees and clouds rewind together.

Choose **Map → Larch Forest** to see winter larches with bare, snow-lined branches. The resort now has over 18,000 trees, including broad Swiss stone pines and the original firs. Wind bends the larches more than the firs and pines. Trunks and collision points stay fixed. Nearby shadows turn with the sun and moon.

### Try v0.9.5

- Open the map and pick **Blue Ice Cave** or **Eagle Cave**. Press **1** to ride through the passage. Stay near the centre to clear the rock walls.
- Choose **Eagle Drop** or **Glacier Drop** and ride straight from the map stop. Cross the crest above 7 m/s (about 25 km/h) to take off automatically. The usual airborne trick controls apply.
- Press **3** for boots, **G** to swap skis and snowboard, then **1** to ride. Touch players can tap **Get board** or **Get skis**. Start a fresh session to return to skis at the summit.
- Head away from the blue markers for drifts up to 24 cm deeper than before. The rider shifts their weight across the slope and eases into a new stance when changing travel modes. The game keeps the latest 2,048 track segments and 384 bootprints.
- Select **Map → West Cliff** and press **L** or tap **Wingsuit** to leave the summit. Press **Space** again or tap **Open parachute** to descend.

### Mountain and camera

- Open **Map → Crystal Lake**. You start on the approach in boots. Press **1** or tap the equipment button and ride straight ahead. Brake early on the ice. If you stop on the flat section, hold **W** to push or walk to the other bank.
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

### Release checks

- Run `npm test` for the simulation, rendering and progression checks.
- Run `npm run materials` to compare WebGL 2 and WebGPU on all three presets. The 51 comparisons include heavy snow, blizzards, drifts, sunset, moonlight, night snow and the village in the afternoon and at midnight.
- Run `npm run playtest -- --avalanche` for natural and rider-triggered slides, escape, burial, patrol, replay, region changes, map danger and a night blizzard. Add `--webgpu` to repeat on WebGPU.
- Run `npm run playtest -- --weather` for regional storms, the summit forecast, snow accumulation, travel and saved weather choices. Add `--webgpu` to repeat on WebGPU.
- Run `npm run playtest -- --map` for rotation, zoom, discovery, travel after a reload and changing regions. Add `--webgpu` to run with WebGPU gameplay. The map uses a separate WebGL 2 canvas. The destination list remains available if the map renderer cannot start.
- Run `npm run playtest` with Chrome installed to build and play through the production game using keyboard and emulated touch controls. Each run uses a fresh browser profile, Performance graphics and Private activity. It checks the full descent, gondola, flight, gear changes, recovery, replay and saved progress. Snowy runs cover West Shoulder, Kestrel Peak and Elk Peak. The test travels back to Zermatt and checks the saved region after a reload. It controls the game clock for repeatable inputs.
- Run `npm run playtest -- --webgpu` to repeat the production playtest with native WebGPU. The check fails if the browser falls back to WebGL 2.
- Run `npm run playtest -- --loss` and `npm run playtest -- --webgpu --loss` to interrupt graphics while offline and verify that play and replay recover on WebGL 2.
- Run `npm run benchmark` for [frame pacing, load time and memory measurements](docs/performance.md). Set `CHROME_CHANNEL=msedge` to use Edge for either browser check.

## Play

Select **Play** on the main menu. Open **Character** to see Luca, Nora, Felix or Mia on skis. Drag or use the left and right arrow keys to rotate the preview. Use the magnifier for a closer look. Preview **Stand**, **Carve**, **Tuck** and **Boots**. Select the character to save. All four share the same handling.

Gravity starts a downhill run. Snowy conditions reduce visibility and increase drag. Wind carries loose powder across the slope without changing your steering.

### Snowboarding

Press **3 → G → 1** or tap **Boots → Get board → Snowboard**. Steer with **A / D**, brake sideways with **S** and jump with **Space**. In the park, press **F** before the blue arrows to queue a backflip. The board cuts a single track and both feet stay attached during a fall. Press **3** to walk in boots, **B** to show or hide the board on your back and **1** to ride again. Earn **Sideways** for riding 300 m in one run and **Board style** for landing a trick.

### Wingsuit

Stand at either summit cliff or ride above 80 km/h. Press **L** or tap **Wingsuit** to launch. A moving launch keeps your heading and speed and gives you a short climb before low-altitude deployment can trigger. Let go of the controls to glide. Bank with **A / D**, dive with **W** to build speed and pull up with **S** to trade speed for height. On touchscreens use the steering pad, **Dive** and **Lift**. Bank briefly and release early to level out. Use the height indicator to stay clear of the snow.

The orange ring is the current target. Blue marks the next one. Each ring earns 100 points, or 250 through its centre, for up to 3,000 points across 12 rings. Earn **Air corridor** for five rings, **Pinpoint** for six centres and **Safe descent** for finishing. Open the parachute manually with **Space** near the finish. Steer with **A / D**, dive with **W** or brake with **S**. Ring scoring pauses under canopy and resumes on release. Automatic deployment at the finish or at 16 m above snow uses a bag too. Landing restores your riding gear, with skis as the default from boots. Landing, changing gear and fast travel within a region leave the bag count unchanged. Refill by taking **High Pass → Summit** in Zermatt or **Fir Pass → Timber Peak** in the Rockies. A new session also restores both bags.

### Camera

Drag with the left or right mouse button to look all the way around your character. Drag vertically to tilt and scroll the wheel to zoom. On a touchscreen, drag one finger on the scenery to look around or pinch two fingers together to zoom out. The camera follows your character or gondola and holds the direction you choose, even as you turn. Steering stays the same.

Press **C**, double-click the scene or select **Reset view** to return to the chase camera.

### Instant replay and photos

Press **V** during a run or choose **Instant replay** in Pause. The game freezes while you review up to the last 20 seconds. Replay opens in a side view, starting one second before the most recent crash or jump at half speed when possible. If neither occurred it plays the last five seconds at normal speed. Drag the timeline to review earlier moments.

For a first action shot, queue a backflip in the freestyle park with **F**, land it, then press **V**. Select the diamond under the timeline to freeze the jump at its highest point above the snow. Drag to frame the skier and choose **Save photo**. The browser downloads a JPEG with a 1,920-pixel long edge and no interface.

| Replay action              | Control                                         |
| -------------------------- | ----------------------------------------------- |
| Play or pause              | Space or the play button                        |
| Step one frame             | Left or right arrow, or the buttons beside Play |
| Go to the beginning or end | Home or End                                     |
| Freeze at a jump peak      | Select its diamond                              |
| Freeze at impact           | Select a red × or press I for the last crash    |
| Change speed               | 0.25×, 0.5× or 1×                               |
| Frame a shot               | Chase, Side, Front or Above, then drag or zoom  |
| Download the current photo | P or Save photo                                 |
| Return to the run or Pause | V, Escape or the top-right button               |

Replay is silent. It uses a separate camera and leaves live time, scores and achievements unchanged. The clip stays in memory for the current run only. Save photos before restarting, leaving the run or reloading. Replay reconstructs the spray and recent tracks, so individual snow particles can differ from live play.

### Walking and exploration

Open the map with **M** or the map button while grounded. Choose a lift station, trailhead or landmark to arrive in boots. The orange dot marks your position. Opening and closing the map preserves the current attempt. Choosing a destination resets gate and park progress.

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

On touchscreens, use the mode buttons and slide the steering pad to walk and turn. Change equipment while grounded. In boots, two straps hold the skis horizontally across the lower back. **Hide skis** removes them from view and **Carry skis** brings them back. Equipment dropped in a crash must be collected first. You can turn all the way around to walk uphill and leave bootprints. Walking 40 m earns **First hike**.

The Zermatt gondola connects Summit, High Pass, Midway, Alpine Village and Valley. In the Rockies it connects Timber Peak, Fir Pass, Switchback, Pine Village and Valley. Approach within 16 m of a station and choose a red destination button. Each leg takes 30 seconds and can be skipped. The first trip earns **Above the pines**. The skier stops in boots at the bottom and can keep walking. Walking and lifts do not add ski distance or gate points.

### Powder and trails

Stay between the blue markers for fast, packed snow. Outside the trails, drifts slow the skis, soften landings and produce wider tracks and spray. The speed display shows powder depth from 10 cm. **Fresh lines** awards 250 XP for 150 m in that snow in one run, in either weather mode. Airborne distance does not count. Press **R** or choose **Recover to trail** in Pause to get back.

For a first trick, choose **Map → Freestyle Park** and press **1** to ride. Stay straight and press **F** or tap **Backflip** before the first ramp. The skier launches automatically off the blue arrows. Ride the 12 ramps for points, or jump anywhere on the mountain.

| Action                                                     | Key                   |
| ---------------------------------------------------------- | --------------------- |
| Steer                                                      | A / D or left / right |
| Push                                                       | W or up               |
| Brake                                                      | S or down             |
| Tuck                                                       | Shift                 |
| Jump                                                       | Space                 |
| Ride switch or turn forward again                          | T                     |
| Stand up after a crash or reset to the trail when equipped | R                     |
| Dig out or return to the summit after running out of air   | R                     |
| Call ski patrol while buried                               | E                     |
| Pick up a nearby ski or snowboard                          | E                     |
| Pause or resume                                            | Escape                |

### Freestyle controls

| Action                                                | Key                   |
| ----------------------------------------------------- | --------------------- |
| Queue or cancel a backflip within 55 m of a park ramp | F                     |
| Frontflip or backflip in flight                       | W / S or up / down    |
| Turn 180° during a jump or flip                       | T                     |
| Left or right 360° spin                               | A / D or left / right |
| Left or right side flip                               | Q / E                 |
| Left or right ski grab                                | Hold Z / X for 0.2 s  |
| Tuck to rotate faster                                 | Hold Shift            |

Tap a direction once per rotation. A second tap queues another trick. On a longer jump try a double flip or a spin with a grab. A grab scores once per ski per jump. Touch controls change to tricks during flight. You can also tap Backflip while approaching a park ramp.

Press **T** or tap **Switch** on snow for a short hop into a backward stance. The rider looks downhill over one shoulder and steering stays the same. Press **T** again or tap **Forward** to turn back. To land a backflip riding switch, jump with **Space**, tap **S** and press **T** early in the flip. Allow about half a second for the 180°. A half turn during a jump scores 125 base points. The short stance change on snow earns no points.

Landing quality depends on orientation relative to the snow and impact speed. Multipliers range from 0.5× for unstable to 2× for perfect. A crash forfeits that jump's points. The personal best time is for downhill only. Park runs compete on total points.

### Crashes and recovery

Brush a tree, chalet or lift tower at a shallow angle and the skier deflects and loses speed. The skis stay attached and the **Clean line** achievement remains available. A direct collision, hard landing or incomplete trick can cause a full fall. On skis, both bindings release and each ski continues down the slope independently. The board stays attached during the tumble and comes off when you start to stand.

The red bar counts down the tumble. Press **R** or tap **Stand up** at any point to stand once the slide ends. Without input you stay down. The rider gets up near the landing spot and faces the nearest loose item. Turn with **A / D** until the orange arrow points up. Walk with **W** and press **E** within 1.55 m of each item. Each ski goes onto your pack individually. Until you collect everything you stay in boots, with riding, swapping gear, fast travel and lifts unavailable. Other riders cannot knock you down again while you retrieve equipment.

A crash or manual reset forfeits **Clean line**. Sliding during a fall earns no gate credit, ski distance or points. Run time continues during recovery.

To try a crash replay, press **Space** on the downhill course, wait about three quarters of a second and then tap **W** for a late frontflip. After the fall, press **V**, then **I**. Select **0.25×** and press **Space** to see the bindings release in slow motion.

The browser remembers your region. Character, settings and 21 one-time achievements are shared across regions. **Achievements** shows the selected region’s best trick, completed flight, downhill times and park scores. Ski and snowboard times and park records are separate. Existing records stay with Zermatt. XP advances the player one level per 500 points. A reload ends the active run. Saves are local to the same browser and site.

## Scope and implementation

The game has two regions with about 1,400 metres of vertical drop each. All sports share the same terrain. The 3D map compresses the length of the descent to separate the trails and exaggerates local relief. The chalet buildings have exteriors only. Travel and gear changes are simplified.

- Vanilla JavaScript and Three.js render the scene. The scene loads on demand after opening the character picker or starting a run.
- The custom articulated skier uses two-bone inverse kinematics to position knees and elbows. Pole strokes, edging, braking, grab reach and landing compression respond to the simulation. The character viewer runs the same pose solver. Each outfit combines shaped fabric panels, a curved reflective visor, ski boots and bindings into 20 meshes, with a separate strap mesh when carrying skis. The visor shader approximates a mountain reflection.
- A fixed-step simulation advances the skier at 90 Hz. The custom contact model samples both skis and weights them during turns. Airborne motion follows gravity in world space with horizontal drag. Rotations use assisted timing with a tuck modifier. Terrain and tree positions are deterministic.
- A position-based ragdoll uses linked joints, knee limits, snow contact, friction and the original obstacle to model the tumble. Each released ski has separate tip and tail contact points. The solver approximates limbs and obstacles and can show occasional clipping. The get-up animation blends the last recorded pose through a crouch into a boot stance. Pickup locations are adjusted to keep equipment within walking reach.
- AI riders steer relative to trail centres and nearby traffic. Player contact uses a swept test at 90 Hz. Replay stores nearby rider poses at 30 Hz and on impact. Nearby characters use the articulated player rig. More distant models, tracks and spray share instanced geometry. Lift return trips are simulated off-screen.
- The camera and skier share an interpolated position between simulation steps. Each ski follows the snow mesh independently. As the knees flex over uneven ground, damped springs smooth the upper body's motion. Landing impacts briefly deepen the crouch. These changes affect the animation and leave scoring and ski physics unchanged.
- A circular buffer keeps 1,801 samples at 90 Hz including both endpoints. Replay interpolates recorded motion and suspension, reconstructs joint positions on the snow and cuts across fast travel and recovery. Replaying a jump never calls the scoring logic.
- Wildlife updates every sixth physics tick (15 Hz). Replay frames share immutable poses and up to 1,024 recent animal track events. Graphics settings limit the number of nearby ground animals and prints drawn. The population is the same on every preset.
- The snow shader combines scanned color, normal and roughness maps and a procedural relief texture with curved grooming grooves, fixed contact shade and a local shadow mask for trees, towers and chalets. Tree crowns use curved, crossed image planes. Branches between the skier and camera fade out. Tracks follow the visible terrain triangles, retaining up to 2,048 recent player track segments and 384 bootprints. They are visual and do not permanently deform the surface.
- The snow model uses local drift depth, edge load and speed. Each visited region updates a 39 × 153 grid every half second. The ground material, handling and track burial use the same recorded layers. The underlying collision mesh stays fixed.
- Web Audio synthesizes the sounds locally from filtered noise and oscillators. The mix follows the live simulation and uses the camera orientation for stereo placement. The closest audible wildlife and the strongest passing rider on each side share a fixed sound budget.
- The menu art, distant [mountain panoramas](docs/mountain-panoramas.md) and [tree cutouts](docs/tree-textures.md) are generated assets. The downhill and uphill views meet on a fixed sphere with a 14 km radius. Clouds move independently above the peaks. The skier, terrain, markings and particles are procedural. Fonts come from Fontsource and icons from Lucide.
- Run `npm run tokens -- --files` to reproduce the [phase counts](TOKENS.md).

## Texture credits

The following assets are bundled locally under [Poly Haven’s CC0 license](https://polyhaven.com/license).

| Asset                                                                                                 | Files in public/                                   |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| [Snow 02](https://polyhaven.com/a/snow_02)                                                            | snow-color.jpg, snow-normal.jpg (2K), snow-arm.jpg |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03)                                                  | rock-color.jpg, rock-normal.jpg                    |
| [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | clouds.jpg (4K tone-mapped panorama)               |
