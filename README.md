# JABAL · Alpine Skiing

A browser skiing prototype set on a fictional mountain inspired by Zermatt, Switzerland. Ski down a 2.4 km course with three trails and open terrain between them. The 24 red gates are optional. Head downhill to finish, or explore the forest to collect achievements.

## Run locally

Use Node.js 22.12+ or 24, npm and a WebGL 2 browser with hardware acceleration.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build` and serve `dist/` at the origin root, or run `npm run preview` to check the build locally.

## Play

Choose a character, select Clear or Snowy and press **Start skiing**. Gravity starts the descent. Snowy conditions reduce visibility and increase drag. Change weather mid-run from Pause and resume to see the transition.

| Action                 | Key                   |
| ---------------------- | --------------------- |
| Steer                  | A / D or left / right |
| Push                   | W or up               |
| Brake                  | S or down             |
| Tuck                   | Shift                 |
| Jump                   | Space                 |
| Reset to nearest trail | R                     |
| Pause or resume        | Escape                |

Touch controls cover steering, braking, jumping and pause. On a tree collision the skier automatically recovers. A crash or manual reset forfeits the Clean line achievement for that run.

The browser stores the selected skier, sound, weather, personal best and nine one-time achievements in local storage. XP advances the player one level per 500 points. A reload ends the active run. Saves are local to the same browser and site.

## Scope and implementation

This first build has one bounded downhill area with about 700 metres of vertical drop. Additional mountains, lifts, villages, multiplayer and full-body motion capture remain future work.

- Vanilla JavaScript and Three.js render the scene. The scene loads on demand after opening the character picker or starting a run.
- A fixed-step simulation advances the skier at 90 Hz. The camera, joint poses and snow effects respond to speed and steering. Terrain and tree positions are deterministic.
- The menu art, distant panorama and fir cutout are generated assets. The skier, terrain, markings, particles and wind audio are procedural. Fonts come from Fontsource and icons from Lucide.
- Run `npm test` for physics and progression checks. Run `npm run tokens -- --files` to reproduce the [phase counts](TOKENS.md).
