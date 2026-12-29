# THE LAST COUNTY

Single-player open-world British zombie survival for **Meta Quest 3**, played in the Quest Browser with WebXR, Three.js and plain JavaScript ES modules.

This repository contains the specification systems for Phases 1–10. See `SPEC_COVERAGE.md` for every spec bullet. Headset performance has **not** been verified on a real Quest 3.

**Headset performance has not been verified on a real Quest 3.** Desktop and headless Chromium numbers are not a substitute for standalone headset testing.

## What is built

### Phase 1 — zombie crowd prototype

- Six original procedural shambler appearances sharing one 22-bone skeleton:
  1. Torn-shirt civilian
  2. Construction worker
  3. Office worker
  4. Hooded civilian
  5. Heavyset civilian
  6. Gaunt civilian
- Shared animation resources and all core clips: idle, slow shamble, faster shamble, left swipe, right swipe, stagger, knockdown, recovery, death
- Animation blending, randomised phase/timing, and attack hit windows stored for later combat
- GPU-skinned instanced crowd renderer (shared geometry/materials, bone-matrix texture, no per-zombie lights)
- Geometry LOD and animation throttling by distance
- Crowd test counts: 10 / 20 / 40 / 60
- Performance diagnostics on desktop and as a VR world-space panel: FPS, frame time, draw calls, triangles, zombie count, LOD split

Close-range meshes now sit around 7,400–8,500 triangles, with lofted bodies, faces, hands and clothing layers. Medium LOD is about 3,050–3,370 triangles. Far LOD is about 770–970 triangles.

### Phase 2 — VR player foundation

- Quest Touch Plus controller tracking
- Low-poly hands with finger curl from trigger, grip and thumbstick touch
- Two-bone arm IK
- Per-hand position/rotation calibration and player height, saved in `localStorage`
- Left-stick smooth locomotion, right-stick snap or smooth turn
- Toggle sprint (left stick click) and toggle crouch (right stick click)
- Grip grab / release of courtyard test props, with gravity drop
- Desktop mouse/keyboard preview and mobile touch preview

### Phase 5 — Harrow End village prototype

- Streamed 100 m chunks around the player, with unload beyond the active radius
- Height terrain, a village street, red-brick terraces, semis, a cottage, pub, shop and farmhouse
- Enterable interiors, hinged doors, searchable cupboards and drawers
- Persistent searched-container state in `localStorage`
- British street props: phone box, postbox, bus stop, sign and bench
- Courtyard crowd, hunt and inventory tests remain available

Use **Harrow End** in the HUD, or `?autostart=1&mode=village`. Trigger or **R** opens a nearby door or searches a container.

### Phase 7 — combat and protection

- Velocity melee with weapon mass, two-handed grip, stamina cost, durability, blocking and empty-hand shove
- Stabbing weapons can embed in a shambler and must be pulled back out
- Everyday weapons and tools, plus a scarce fictional pistol and a knife
- Magazine eject, physical magazine insert, chambering, recoil on the weapon, and gunshot noise that pulls nearby shamblers
- Body holsters for the pistol, magazines and long weapons
- Shambler grabs that have to be shoved off, with controller haptics on hits, shots and grabs
- Horde events: roaming packs, surround slots, and bodies piling onto barricades
- Gloves, sleeves, guards, jacket and belt: place on the body to wear, grip to remove
- Armour changes bite chance and severity, and wears through use

### Phase 8 — base building and self-sufficiency

- Claim the courtyard cottage or a Harrow End house with a hammer
- Barricade windows and reinforce doors with a plank and hammer
- Construct foundations, floors, walls, roofs, doors, windows, fences, gates and storage
- Saw timber into planks, align with a snap ghost, fasten with two hammer hits
- Repair with a hammer, dismantle with a crowbar and recover materials
- Workbench recipes, garden plots, rain barrel, water store, stove, generator, lights and fridge

Quest: grip to grab, second grip for a two-handed weapon, trigger to use the held tool, eat or fire. **B** cycles build pieces. Keyboard remains a desktop fallback.

### Phase 9 — Last County

- Streamed 2 km × 2 km world on 100 m chunks
- Ashford town, Harrow End and Wold Newton, four farms, three woods and an industrial estate
- Location loot tables that spawn physical items and remember searched containers
- Day/night cycle, weather states, rain particles, wristwatch clock
- Spatial zombie groans and weather cues

Use **Last County** in the HUD, or `?autostart=1&mode=county`.

### Phase 10 — persistence and menus

- IndexedDB world saves with backup recovery, autosave, export and import
- Death: persistent world, dropped kit, new survivor; checkpoint and permanent options
- Difficulty presets: Casual, Survivor, Hardcore, Custom
- Main menu: New game, Continue, Load, Difficulty, Controls, Credits, Enter VR
- Pause on Y: save, load, export, import, settings

### Completion pass

- Adaptive quality: resolution, zombie cap, view distance, vegetation, shadows, textures, weather, animation
- County-wide zombie records across towns, villages, farms, woods, industry, fields and roads
- Procedural brick, render, slate, tarmac, grass, wood and stone textures
- VR world-space pause/settings, seated mode, visible bandages, food spoilage
- Window climb, light switches, shelves, loot replenish, road markings, roundabout and rural dressing
- New game starts inside an abandoned Harrow End house

### Polish pass

- Chunk streaming now drops stale queue entries and loads several nearby chunks per tick
- Spatial threat audio, skill bonuses, injury grip/combat scaling, rare antiviral treatment
- House cabinets, wardrobes and movable chairs
- Zombie avoidance around buildings and open doors
- GLB character manifest path for later assets

### Architecture

The `src/` tree follows the modular layout in the specification so later systems can slot in: core, XR, world, zombies, inventory, survival, combat, building, loot, audio, UI and save. Later-phase modules exist as stubs and are not gameplay-complete.

Three.js r188 is vendored in `vendor/three/` (MIT). There is no build step and no CDN.

## Play on Meta Quest 3

1. Open the Quest Browser.
2. Go to `https://lonedevstudio-ai.github.io/the-last-county/`
3. Tap **Enter courtyard**, then **Enter VR**.
4. Allow the immersive VR session if the browser asks.

GitHub Pages publishes from `main`. Until this work is merged, use the pull-request branch locally or wait for the Pages deploy.

### Quest controls

| Input | Action |
| --- | --- |
| Left stick | Move |
| Left stick click | Toggle sprint |
| Right stick left/right | Snap turn (default 30°) or smooth turn |
| Right stick click | Toggle crouch |
| Grip | Grab / release a nearby prop |
| Trigger | Finger curl; reserved for later item use |
| Y | Pause (stub) |

Sprint cancels crouch. Crouch cancels sprint. A simple stamina pool stops sprint when empty; full survival meters are Phase 6.

Settings, including hand calibration, are on the **Settings** panel. In VR the same diagnostics appear on a panel in front of the headset.

**Hunt mode** turns on Phase 3 AI: sight cones, hearing, pursuit, search, swipe attacks, stagger/knockdown reactions, and local crowd separation. Crowd-count buttons return to the Phase 1 performance test. Desktop debug: **F** stagger the nearest shambler, **G** knockdown.

**Inventory:** grab a courtyard item and release it near a hip, shoulder, chest or medical slot to attach it. Grab the backpack on your back, pull it forward, use trigger to open or close it, and release items into the open pack. Carry mass slows movement. Dropped items still fall under gravity.

## Desktop and mobile preview

No install is required if the files are already served over HTTPS. For a local check, any static server is enough; the game itself does not need Node.

Desktop:

- WASD move, mouse look (click the view to lock the pointer)
- Shift toggle sprint, C toggle crouch, E grab
- Z / X snap turn

Mobile preview shows two touch sticks plus Sprint, Crouch and Grab.

Useful URLs:

- `?debug=1&autostart=1&mode=courtyard&count=40` — courtyard crowd test
- `?debug=1&autostart=1&mode=lineup` — six appearances
- `tests/xr-session.html` — Quest 3 emulator page for `node tests/xr-emulation.mjs`
- `node tests/xr-zombie-closeups.mjs` — Quest 3 VR close-ups of shambler LOD and animations

## Testing checklist (specification section 36, Phases 1–2)

| Item | Status |
| --- | --- |
| JavaScript syntax | Pass — `node tests/check-syntax.mjs` |
| Duplicate declarations / missing imports | Pass in desktop preview load |
| Missing asset paths | Pass — procedural assets; vendored Three.js; favicon inlined |
| Browser console errors | Pass in headless Chromium desktop preview |
| Asset loading | Pass — no external runtime assets required |
| Menu buttons | Pass — courtyard, crowd counts, lineup, animations, settings, Enter VR |
| VR session entry | Emulated Quest 3 immersive-vr session starts and enters the county. **Not confirmed on a physical Quest 3** |
| Controller input | Emulated Touch Plus walk, turn, sprint, crouch, grip and Y pause passed. **Not confirmed on a physical Quest 3** |
| Both hand animations | Implemented for desktop preview and XR grips |
| Finger animations | Implemented from trigger / grip / thumbstick touch |
| Hand calibration | Implemented and persisted |
| Sprint toggle | Implemented |
| Crouch toggle | Implemented |
| Smooth turning | Implemented as a settings option |
| Snap turning | Implemented, default 30° |
| Physical grabbing | Implemented for test props |
| Natural item dropping | Implemented with gravity and simple floor bounce |
| Inventory placement | Pass for courtyard slots and backpack store. Full loot containers wait for later phases |
| Zombie walking animations | Implemented (slow shamble) |
| Faster shambling animations | Implemented |
| Both arm attacks | Implemented as clips; combat damage is Phase 3/7 |
| Attack damage timing | Pass in hunt mode — one hit per swipe during the swing window |
| Zombie navigation | Pass for courtyard bounds, steering and separation. Building/door navigation waits for later world phases |
| Zombie crowd performance | 10/20/40/60 run in desktop preview. **Quest 3 frame rate not verified** |
| World streaming / terrain / buildings / doors / containers | Pass for the Harrow End prototype: chunks load/unload, doors toggle, containers persist searched state |
| Arm injuries / medical / infection | Not in this milestone |
| Base building / saving / loading / death | Not in this milestone |
| Settings persistence | Calibration and movement settings persist locally |
| Memory / long-session stability | Not verified on headset |
| GitHub Pages deployment | Workflow added; live URL is valid only after merge to `main` and a successful Pages deploy |

### Desktop preview measurements

Headless Chromium on this development machine, courtyard test, software/ANGLE GL:

After the shambler detail pass, courtyard test, headless Chromium / ANGLE:

| Count | Previous FPS | New FPS | New triangles |
| --- | --- | --- | --- |
| 10 | ~60 | ~38 | ~79k |
| 20 | ~58 | ~26 | ~156k |
| 40 | ~40 | ~15 | ~311k |
| 60 | ~31 | ~11 | ~466k |

Draw calls are now 20. These figures are **not** Quest 3 results.

These figures are **not** Quest 3 results. The 72 FPS headset target remains unverified.

## Deploy

The owner authorised GitHub Pages. `.github/workflows/pages.yml` deploys the static site from `main` with `actions/deploy-pages`.

Expected URL after a successful `main` deploy:

`https://lonedevstudio-ai.github.io/the-last-county/`

If Pages has never been enabled on the repository, set the Pages source to **GitHub Actions**. All game paths are relative, so the project site subdirectory works.

The owner works from an iPhone: open that URL in the Quest Browser. No Unity, Unreal, Blender or desktop toolchain is required to play.

A source ZIP is available from GitHub: `https://github.com/lonedevstudio-ai/the-last-county/archive/refs/heads/main.zip`

## Licence notes

- Game source: original work for this project
- Three.js: MIT, see `vendor/three/LICENSE`

## Next specification phases

3. Zombie gameplay — courtyard implementation present; world-scale migration waits for the streamed map
4. Physical inventory — courtyard slots, backpack and carry mass present; loot containers wait for the world phases
5. World prototype — Harrow End streamed village present; the full 2 km county is Phase 9
6. Survival and medical
7. Combat — physical melee, firearm, defence and armour
8. Base building — fortify, construct, craft and farm
9. Complete initial world — 2 km county, loot, weather, audio and day/night
10. Persistence and polish — IndexedDB saves, death, difficulty and menus
