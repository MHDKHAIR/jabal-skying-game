# JABAL · Alpine Skiing

A browser skiing prototype set on a fictional mountain inspired by Zermatt, Switzerland. Ski down a 2.4 km course with three trails and open terrain between them. The 24 red gates are optional. Head downhill to finish, or explore the forest to collect achievements.

## Run locally

Use Node.js 22.12+ or 24, npm and a WebGL 2 browser with hardware acceleration.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build` and serve `dist/` at the origin root, or run `npm run preview` to check the build locally.

Run `npm run offline` to package a single `JABAL.html` with textures, fonts and JavaScript embedded. Open the file in a WebGL 2 browser. Local file storage policies vary between browsers.

## Play

Open **Character** to try Luca, Nora, Felix or Mia. Drag or use the left and right arrow keys to rotate the preview. Use the magnifier for a closer look. Switch between **Stand**, **Carve** and **Tuck** to see how each skier moves. Press **Select skier** to save. All four share the same handling.

Select Clear or Snowy and press **Start skiing**. Gravity starts the descent. Snowy conditions reduce visibility and increase drag. Change weather mid-run from Pause and resume to see the transition.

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
| Reset to nearest trail | R                     |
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

On a tree collision the skier automatically recovers. A crash or manual reset forfeits the Clean line achievement for that run.

The browser stores the selected skier, sound, weather, downhill time, best trick, best complete park score and 14 one-time achievements in local storage. XP advances the player one level per 500 points. A reload ends the active run. Saves are local to the same browser and site.

## Scope and implementation

Version 0.4 has two bounded courses with about 700 metres of vertical drop. Additional mountains, lifts, villages, multiplayer and full-body motion capture remain future work.

- Vanilla JavaScript and Three.js render the scene. The scene loads on demand after opening the character picker or starting a run.
- The custom articulated skier uses two-bone inverse kinematics to position knees and elbows. Pole strokes, edging, braking, grab reach and landing compression respond to the simulation. The character viewer runs the same pose solver. Each outfit combines shaped fabric panels, a curved reflective visor, ski boots and bindings into 18 meshes. The visor shader approximates a mountain reflection.
- A fixed-step simulation advances the skier at 90 Hz. The custom contact model samples both skis and weights them during turns. Airborne motion follows gravity in world space with horizontal drag. Rotations use assisted timing with a tuck modifier. Rigged ragdolls and independently simulated ski bodies remain future work. Terrain and tree positions are deterministic.
- The snow shader combines a procedural relief texture with curved grooming grooves and a baked shadow mask. Tree crowns use curved, crossed image planes. Branches between the skier and camera fade out. Tracks follow the visible terrain triangles, retaining up to 240 recent paired segments. They are visual and do not permanently deform the surface.
- The snow model approximates flotation and resistance using local drift depth, edge load and speed. It is tuned for accessible play. Powder depth is simulated, independent of actual conditions at Zermatt.
- The menu art, distant panorama and fir cutout are generated assets. The skier, terrain, markings, particles and wind audio are procedural. Fonts come from Fontsource and icons from Lucide.
- Run `npm test` for rig, physics and progression checks. Run `npm run tokens -- --files` to reproduce the [phase counts](TOKENS.md).
