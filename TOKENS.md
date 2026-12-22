# Source token report · v0.9.1

| Phase                                |     v0.8.0 |     v0.9.1 | Net change |
| ------------------------------------ | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and physics |     35,989 |     36,748 |       +759 |
| 2 · Visuals and audio                |     27,780 |     28,745 |       +965 |
| 3 · Mountain and freestyle terrain   |     10,989 |     13,363 |     +2,374 |
| 4 · Progression                      |        984 |        990 |         +6 |
| 5 · Tests and build tools            |     14,932 |     16,331 |     +1,399 |
| **Total**                            | **90,674** | **96,177** | **+5,503** |

Run `npm run tokens` to reproduce the o200k_base inventory. The changes cover ice handling, graphics settings, sky projection, terrain, materials, map updates and tests. Counts exclude binary textures, documentation and generated builds. Billed and conversation token usage were unavailable.

## Snowboarding and wingsuit flight · v0.8.0

| Phase                                |     v0.7.0 |     v0.8.0 |  Net change |
| ------------------------------------ | ---------: | ---------: | ----------: |
| 1 · Foundation, controls and physics |     31,955 |     35,989 |      +4,034 |
| 2 · Visuals and audio                |     23,378 |     27,780 |      +4,402 |
| 3 · Mountain and freestyle terrain   |     10,931 |     10,989 |         +58 |
| 4 · Progression                      |        754 |        984 |        +230 |
| 5 · Tests and build tools            |     13,129 |     14,932 |      +1,803 |
| **Total**                            | **80,147** | **90,674** | **+10,527** |

Run `npm run tokens` to measure the checked-in source with o200k_base. Phase 1 includes snowboard handling, assisted flight, scoring and menus. Phase 2 includes new equipment, poses, tracks, cameras and rings. The remaining phases cover resort access, records, achievements, regression tests and the source counter. These are net changes in source size. Session and billed token usage were unavailable.

## Crash physics · v0.7.0

| Phase                                    |     v0.6.0 |     v0.7.0 | Net change |
| ---------------------------------------- | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and ski physics |     26,938 |     31,955 |     +5,017 |
| 2 · Visuals and audio                    |     22,741 |     23,378 |       +637 |
| 3 · Mountain and freestyle terrain       |     10,931 |     10,931 |          0 |
| 4 · Progression                          |        754 |        754 |          0 |
| 5 · Tests and build tools                |     11,260 |     13,129 |     +1,869 |
| **Total**                                | **72,624** | **80,147** | **+7,523** |

Phase 1 includes the collision and ragdoll solvers, ski release, recovery and replay controls. Phase 2 includes the camera, recorded pose interpolation, separated ski meshes and snow spray. Phase 5 includes new collision and replay tests. These figures measure source size using o200k_base. Billed usage and conversation token counts were unavailable.

## Instant replay and photos · v0.6.0

| Phase                                    |     v0.5.1 |     v0.6.0 | Net change |
| ---------------------------------------- | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and ski physics |     22,812 |     26,938 |     +4,126 |
| 2 · Visuals and audio                    |     21,120 |     22,741 |     +1,621 |
| 3 · Mountain and freestyle terrain       |     10,931 |     10,931 |          0 |
| 4 · Progression                          |        754 |        754 |          0 |
| 5 · Tests and build tools                |      9,694 |     11,260 |     +1,566 |
| **Total**                                | **65,311** | **72,624** | **+7,313** |

Phase 1 includes the replay controls and timeline. Phase 2 includes motion recording, camera framing, playback effects and photo export. Phase 5 includes replay and portrait camera tests. These figures measure source size using o200k_base. Billed usage and conversation token counts were unavailable.

## Skier motion and camera · v0.5.1

| Phase                                    |     v0.5.0 |     v0.5.1 | Net change |
| ---------------------------------------- | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and ski physics |     21,918 |     22,812 |       +894 |
| 2 · Visuals and audio                    |     19,011 |     21,120 |     +2,109 |
| 3 · Mountain and freestyle terrain       |     10,925 |     10,931 |         +6 |
| 4 · Progression                          |        754 |        754 |          0 |
| 5 · Tests and build tools                |      7,590 |      9,694 |     +2,104 |
| **Total**                                | **60,198** | **65,311** | **+5,113** |

This update smooths skier motion, adds independent ski contact and landing compression, and lets players orbit the camera with a mouse or touchscreen. Run `npm run tokens` to reproduce these source counts with the o200k_base encoding. Conversation and billed token usage were unavailable.

## Resort update · v0.5.0

| Phase                                    |     v0.4.0 |     v0.5.0 |  Net change |
| ---------------------------------------- | ---------: | ---------: | ----------: |
| 1 · Foundation, controls and ski physics |     17,406 |     21,918 |      +4,512 |
| 2 · Visuals and audio                    |     16,768 |     19,011 |      +2,243 |
| 3 · Mountain and freestyle terrain       |      6,032 |     10,925 |      +4,893 |
| 4 · Progression                          |        688 |        754 |         +66 |
| 5 · Tests and build tools                |      5,733 |      7,590 |      +1,857 |
| **Total**                                | **46,627** | **60,198** | **+13,571** |

This release added walking on skis and in boots, a horizontal ski carrier, bootprints, two runs, gondolas, villages, the interactive map and two achievements. Phase 1 includes the map controls. Phase 3 includes resort travel and walking logic. Counts measure source size. Billed usage and conversation token counts were unavailable.

## Snow and forests · v0.4.0

| Phase                                    |     v0.3.0 |     v0.4.0 | Net change |
| ---------------------------------------- | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and ski physics |     16,972 |     17,406 |       +434 |
| 2 · Visuals and audio                    |     15,528 |     16,768 |     +1,240 |
| 3 · Mountain and freestyle terrain       |      3,567 |      6,032 |     +2,465 |
| 4 · Progression                          |        648 |        688 |        +40 |
| 5 · Tests and build tools                |      4,384 |      5,733 |     +1,349 |
| **Total**                                | **41,099** | **46,627** | **+5,528** |

This release added snow shading, ski tracks, forest detail, a powder model and the Fresh lines achievement. The counts measure source size by phase. Billed usage and conversation token counts were unavailable.

## Character update · v0.3.0

| Phase                                    |     v0.2.0 |     v0.3.0 |  Net change |
| ---------------------------------------- | ---------: | ---------: | ----------: |
| 1 · Foundation, controls and ski physics |     14,842 |     16,972 |      +2,130 |
| 2 · Visuals and audio                    |      6,723 |     15,528 |      +8,805 |
| 3 · Mountain and freestyle terrain       |      3,567 |      3,567 |           0 |
| 4 · Progression                          |        648 |        648 |           0 |
| 5 · Tests and build tools                |      3,115 |      4,384 |      +1,269 |
| **Total**                                | **28,895** | **41,099** | **+12,204** |

This release added a rotatable character preview, new outfits and equipment, a two-bone pose solver and animation tests. Net changes measure the size of the source tree. Billed usage and conversation token counts were unavailable.

## Freestyle update · v0.2.0

| Phase                                    |     v0.1.0 |     v0.2.0 | Net change |
| ---------------------------------------- | ---------: | ---------: | ---------: |
| 1 · Foundation, controls and ski physics |      9,316 |     14,842 |     +5,526 |
| 2 · Visuals and audio                    |      5,842 |      6,723 |       +881 |
| 3 · Mountain and freestyle terrain       |      2,414 |      3,567 |     +1,153 |
| 4 · Progression                          |        504 |        648 |       +144 |
| 5 · Tests and build tools                |      1,325 |      3,115 |     +1,790 |
| **Total**                                | **19,401** | **28,895** | **+9,494** |

This version introduced the freestyle simulation, tests and offline packager.

## Initial snapshot · v0.1.0

This snapshot measures the source delivered in the first playable build. The phase names group files by purpose and do not imply that every roadmap feature shipped.

| Phase                 | Included work                                                | Source tokens |
| --------------------- | ------------------------------------------------------------ | ------------: |
| 1 · Foundation        | Project setup, menus, styling, input, HUD and ski simulation |         9,316 |
| 2 · Visuals and audio | 3D view, skier animation, weather effects and wind           |         5,842 |
| 3 · Mountain          | Terrain, trails, trees, gates and markers                    |         2,414 |
| 4 · Progression       | XP, achievements and save logic                              |           504 |
| 5 · Testing and tools | Simulation tests and source token counter                    |         1,325 |
| **Total**             |                                                              |    **19,401** |

## Method

After running `npm ci`, run `npm run tokens -- --files` to see the file breakdown. The script encodes each listed UTF-8 file separately using `o200k_base` from the locked version of gpt-tokenizer and sums the lengths. Shared files are assigned once. For example, all menu and HUD code in main.js is in phase 1, including the achievements screen. Documentation, package-lock.json, dependencies, generated builds and raster images are excluded.

Session usage and billing telemetry were unavailable. The counts measure the current source text only. They cannot reconstruct model input, output across revisions, reasoning, tool or image generation usage. To measure future API work by phase, record each response's usage metadata with its phase and sum those records separately.
