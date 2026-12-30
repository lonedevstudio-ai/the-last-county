# Alderwick

The browser build is one self-contained HTML file. The handbook reads the same catalogue as the worker. To regenerate both from this directory, run `npm install` and `npm run bundle`. Serve the parent directory over HTTPS for immersive WebXR or use a local server for a desktop test. The game does not need npm or a network connection after loading.

## Display modes

The default page uses WebGL 2 for 3D and immersive VR. If the browser cannot initialise WebGL, `flat.mjs` projects the same village geometry and moving agents onto a 2D canvas. Open `?map=2d` to force the overhead map. Both modes use the same simulation, menus and local saves. Use the default page on a WebXR headset to enter VR.

## Simulation

- `layout.mjs`, `sim.mjs`, `motion.mjs` and `worker.mjs` drive the road graph, agent simulation, combat, quarantine and save messages. The worker clock advances in 100 ms steps. Sleeping accelerates the same loop, with at most 30 ticks per callback.
- `navigation.mjs` builds a reusable 2 m graph over a 0.5 m collision mask using the rendered village. Roads cost less to traverse. Houses block vision. Routes price exposure to observed threats and cross the river at bridges.
- `behaviour.mjs` controls movement for all survivors, including couriers, builders, idle scouts and patients. Each remembers bases visited or seen within 16 m. Orders give a destination without adding it to personal refuge memory. Sight reaches 34 m and last sightings expire after 3.6 simulation seconds. Exposed perimeter workers check every tick and break off for approaches within 22 m. Other survivors check every 0.4 s and flee from approaches within 17 m. Immediate danger within 6.5 m also triggers flight. Recovery starts after 2.5 s without another alarm. Retreats retain the active job, progress, materials and cargo.
- `economy.mjs` retains the original resource identifiers, difficulty presets, fortification research, time conversion and legacy data. `catalog.mjs` appends specialist definitions. Preserve numeric sector and recipe order when extending an existing save. Add a schema migration if any saved identifier changes.
- `rules.mjs` manages migration, local inventory capacity, job prerequisites and staff skills. `town.mjs` schedules independent site queues, physically moves workers, dispatches cargo and advances upgrades. The town stock summary is derived. Never spend it. Input reservations live on the active job, shipments on a courier or a dropped load.
- `chronicle.mjs` converts the shared clock into continuous game minutes, governs households, reserves beds and computes evolution from each zombie’s original statistics.
- `management.mjs` builds the same menus for the phone, desktop and headset. `board.mjs` handles maps, perimeter meshes, facility interiors and highlighting. `crowd.mjs` handles instanced agents. `controls.mjs`, `xr.mjs`, `hands.mjs`, `laser.mjs`, `hologram.mjs`, `readout.mjs` and `surface.mjs` handle controller input and interaction.

## Audio

Select **Options → Sound** for saved volume levels and an isolated bell test. On the live map A or Ring bell triggers the chapel strike and the existing 18-second lure. Muting the sound does not change zombie behaviour.

Survivor conversations and zombie moans play only at maximum map zoom (260%). Zooming out fades active voices and cancels pending replies. Bell, work, combat and environmental sounds stay available at every scale. The Sound menu can preview each volume independently.

`synth.mjs` generates a bank of short, wordless sounds in a temporary worker after the first gesture. `sound.mjs` handles mixing, the resonant bell, and stereo placement relative to the camera and map. It reads the existing simulation snapshots. It never modifies them or uses the simulation's random number generator. No external sound assets are required.

## Checks

Run `npm test` with Node 24. For a browser smoke test, build both files, run `npx playwright install chromium`, then run `npm run browser`. The browser check uses an isolated origin. It cannot read a player's saves. Automated controller tests use synthetic poses. Device-specific tracking accuracy and frame rate require a physical headset.

The five original browser keys retain their names. Game progress stays in browser storage on that device and origin. The version 5 migration preserves claimed sites, existing inventory, cargo, job reservations, skills, equipment and population. Former shared stock goes to the first claimed building, falling back to the chapel. Existing oversized caches keep enough capacity for their contents. A browser that blocks or clears local storage cannot retain progress.
