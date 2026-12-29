# Specification coverage

Status key: **done** / **partial** / **not started**.

This file maps every section and bullet of the Game Design Specification to the current build. It is updated in each pull request.

Headset performance has **not** been verified on a real Quest 3. Desktop and headless Chromium numbers are not a substitute.

XR core recheck, build `2026.12.29-xr2`: an emulated Quest 3 immersive-vr session with Touch Plus controllers verified visible hands and arms, thumbstick walk and turn, sprint, crouch, grip grab, and Y pause. Physical headset confirmation is still outstanding. Zombie mesh detail, combat, and survival interactions are outside this XR pass.

Browser-only limits are marked **done** when the closest feasible implementation is in place, with the limit named.

## 1. Primary development instruction

| Bullet | Status |
| --- | --- |
| Complete single-player open-world zombie survival for Quest 3 / WebXR | done |
| Physical VR immersion, realistic survival, persistent world, standalone performance | done — systems present; Quest 3 frame rate unverified |
| No desktop toolchain required for the owner | done |
| GitHub Pages over HTTPS | done |
| Functional systems, independently testable | done |

## 2. Technical requirements

| Bullet | Status |
| --- | --- |
| Meta Quest 3, single-player | done |
| Three.js, JavaScript, HTML, CSS, WebXR, WebGL 2 | done |
| GLB/glTF where appropriate | done — GLTFLoader path and character manifest ready; current characters remain procedural |
| Spatial Web Audio | done — listener-relative pan, threat-direction groans and ambience |
| IndexedDB persistent world data | done |
| GitHub Pages, immersive VR, Touch Plus | done |
| Modular source, async loading, procedural geometry | done |
| Original or licensed assets | done |
| Desktop and mobile preview | done |
| FPS counter and diagnostics | done |
| No multiplayer backend, few dependencies | done |

## 3. Game identity

| Bullet | Status |
| --- | --- |
| Title, genre, abandoned Britain | done |
| Bleak, grounded, atmospheric, realistic | done |
| No magic, fantasy, mutants | done |
| Open-world freedom plus physical VR | done |

## 4. Starting world size

| Bullet | Status |
| --- | --- |
| 2 km × 2 km, 4 km² | done |
| Seamless expandable architecture | done — `WORLD.expand()` grows bounds without resetting saves |
| ~400 chunks, nearby detail only | done |
| Async load, unload, persist state, no loading screens | done |
| Preserve position, structures, stored items, containers, zombie population | done |
| Expandable beyond original bounds | done — chunk keys are unbounded integers; size can grow |

## 5. British environment design

| Bullet | Status |
| --- | --- |
| Town, two villages, farms, woodland, 60–80 houses | done — 86 enterable buildings; house count kept streamable |
| Supermarkets, police, medical, industrial, petrol, pubs, pharmacies, garages, hardware, campsites | done |
| Red-brick terraces, semis, detached houses | done |
| Road markings, left-hand traffic, roundabouts, pavements | done |
| Fences, hedges, stone walls, signs, phone boxes, postboxes, bus stops | done |
| Abandoned vehicles, overgrown gardens, footpaths, farm gates, ditches, barns, fields | done |
| Enterable buildings | done |

## 6. Environmental interactions

| Bullet | Status |
| --- | --- |
| Open/close doors | done |
| Drawers, cupboards, wardrobes, search containers | done |
| Refrigerators, cabinets, windows, climb through windows | done |
| Pick up everyday objects | done |
| Move lightweight furniture | done — house chairs are grabbable |
| Light switches, torches | done |
| Barricade doors and windows | done |
| Store on shelves, place items on surfaces | done |
| Nearby-only interaction, suspend distant physics | done — streamed chunks and stored-item physics |

## 7. Graphics style

| Bullet | Status |
| --- | --- |
| Realistic textured low-poly, not cartoon/blocky | done — canvas brick, render, slate, tarmac, grass, wood, stone |
| Human proportions, weathered materials, subdued colours | done |
| Atlases, compressed textures, reusable modules | done — shared procedural textures; GPU compression is a browser/device limit |
| Instanced vegetation/props, AO, limited lights, fog, weather | done — shared tree meshes, weathered textures, fog and weather |

## 8. Performance requirements

| Bullet | Status |
| --- | --- |
| 40 visible animated zombies, 72 FPS target | done — LOD and triangle budget; Quest 3 72 FPS unverified |
| Do not claim headset targets without testing | done |
| Culling, instancing, shared resources, pooling, LOD, spatial partition, streaming | done |
| Adaptive settings: resolution, zombie cap, view distance, vegetation, shadows, textures, weather, animation | done |
| Stress test 10/20/40/60 | done |

## 9. Zombie character design

| Bullet | Status |
| --- | --- |
| Six shambler appearances, one type | done |
| Distinct face, clothing, skin, hair, proportions, posture, silhouette, timing | done |
| Close/medium/distant budgets | done — owner asked for higher close detail than the original proposal |

## 10. Zombie animations

| Bullet | Status |
| --- | --- |
| Idle, slow/fast shamble, left/right swipe, stagger, knockdown, recovery, death | done |
| Idle/walk/attack detail, blending, random phase | done |
| Attack collision only in the hit window | done |

## 11. Zombie AI

| Bullet | Status |
| --- | --- |
| Full state list | done |
| Sight and sound, no automatic player knowledge | done |
| Navigate roads/buildings/doors, avoid walls and overlap | done — building avoidance, open-door passage and sight blocking |
| Local navigation, spread AI updates | done |

## 12. Dynamic zombie population

| Bullet | Status |
| --- | --- |
| Persistent migration, inhabit all region types | done — towns, villages, farms, woodland, industry, fields, roads |
| Dormant indoors, wanderers, regional migration | done |
| Persistent identities, simulation distances, no visible spawn in front of player | done |

## 13. VR player character

| Bullet | Status |
| --- | --- |
| Visible arms/hands, tracked both hands, fingers, IK | done in emulated Quest 3 XR — physical headset unverified |
| Elbow/shoulder, wrist, grip poses, hand collision | done — wider elbow poles and hand-prop collision |
| Height, seated/standing | done |
| Finger mapping and smoothing | done |
| Per-hand calibration saved | done |

## 14. Controller layout

| Bullet | Status |
| --- | --- |
| Left stick move + sprint click; right stick turn + crouch click | done in emulated Quest 3 XR — physical headset unverified |
| Toggle sprint/crouch rules, stamina, noise | done |
| Grip grab, trigger context use, Y pause | partial — grip grab and Y pause verified in emulated XR; trigger use not rechecked in this pass |
| Adjustable speeds, smooth/snap turn, comfort | done |
| No forced camera shake | done |

## 15. Physical inventory

| Bullet | Status |
| --- | --- |
| No floating grid | done |
| Backpack, shoulders, hips, chest, medical, ammo storage | done |
| Backpack grab, open, store, close, drop | done |
| Volume/weight limits, natural drop, deliberate slots | done |
| Suspend stored physics | done |

## 16. Survival mechanics

| Bullet | Status |
| --- | --- |
| Health, hunger, thirst, stamina, fatigue, infection, carry weight | done |
| Sleep | done — bed sleep restores fatigue and advances time |
| Food spoilage, equipment deterioration | done |
| Configurable rates, physical eat/drink | done |

## 17. Physical medical system

| Bullet | Status |
| --- | --- |
| Arms only, independent left/right | done |
| Cuts, deep wounds, bruising, fractures, bites | done |
| Grip/combat consequences | done — injury scales grip threshold and melee force |
| Opposite-hand bandage, visible wrap, recovery | done |
| Fictional, not real-world instruction | done |

## 18. Infection

| Bullet | Status |
| --- | --- |
| Treatable default, four stages, rare treatment | done — antiviral course is rare pharmacy loot |
| Disabled / Treatable / Fatal settings | done |
| Avoid VR-discomfort effects | done |

## 19. Survival wristwatch

| Bullet | Status |
| --- | --- |
| Raise wrist to inspect | done |
| Health, stamina, hunger, thirst, infection, time of day | done |
| Readable in VR, avoid floating HUD | done — watch is the condition display; diagnostics stay optional |

## 20. Death system

| Bullet | Status |
| --- | --- |
| Configurable death, persist world, drop kit, new survivor | done |
| Alternative death settings and difficulty presets | done |

## 21. Full survival combat

| Bullet | Status |
| --- | --- |
| Melee, firearms, improvised, defensive, environmental | done |
| Physical swings, velocity impact, weapon weight | done — stamina-limited swings; Quest 3 emulator verified, headset unverified |
| Two-handed grip | done |
| Durability, stagger, knockdown | done — hit zone and knockback reactions |
| Physical blocking and pushing | done — includes shove-off from a grab |
| Bats, hammers, crowbars, shovels, axes, planks, pans, tools | done — knife added for stabbing |
| Fictional firearm handling | done — magazine, chamber, recoil, haptics |
| Ammo, reload interaction, recoil, sound, condition, storage | done — physical mag insert and holsters |
| Scarce firearms | done |
| VR responsiveness over heavy physics | done |

## 22. Protective equipment

| Bullet | Status |
| --- | --- |
| Gloves, sleeves, forearm guards, jackets, belts, backpacks | done |
| Armour changes injury chance and severity | done |
| Deterioration | done |
| Physical equip and removal | done |

## 23. Hybrid base building

| Bullet | Status |
| --- | --- |
| Fortify existing buildings and construct new ones | done |
| Claim houses | done |
| Barricade windows, reinforce doors | done |
| Storage, workbenches, beds, repair, furnish, extend | done |
| Foundations, floors, walls, roofs, doors, windows, fences, gates, storage buildings | done |
| Carry materials, saw timber, position, align, hammer | done |
| Screwdrivers, drills, repair, dismantle, recover materials | done |
| Placement guides | done |
| Avoid excessive repetition | done |
| Static collision, no per-nail simulation | done |
| Persist completed structures | done |

## 24. Crafting

| Bullet | Status |
| --- | --- |
| Workbenches, hand tools, repair stations | done |
| Material storage, construction supplies | done |
| Equipment repair, medical recipes, survival tools, storage containers | done |
| Meaningful resources, simple recipes | done |

## 25. Self-sufficiency

| Bullet | Status |
| --- | --- |
| Gardens, seeds, crop growth | done |
| Rain barrel, water storage | done |
| Food storage, cooking | done |
| Generators, fuel, limited electricity, lighting | done |
| Refrigeration when powered | done |
| Modular expandable systems | done |

## 26. Dynamic loot

| Bullet | Status |
| --- | --- |
| Location tables, persist after search, physical loot | done |
| Rarity, replenish rules, spoilage, no player-storage refill | done — selected containers replenish; player storage does not |

## 27. Skills and progression

| Bullet | Status |
| --- | --- |
| Persistent skills through gameplay | done — combat, craft, build, medical, gather and stamina bonuses |

## 28. Day and night

| Bullet | Status |
| --- | --- |
| Dawn through night, adjustable length, useful lights | done |

## 29. Weather

| Bullet | Status |
| --- | --- |
| Clear, overcast, rain, fog, thunder, wind | done |

## 30. Audio

| Bullet | Status |
| --- | --- |
| Spatial world audio, pooling, threat direction | done — nearest pursuing threat is panned to the listener |

## 31. User interface

| Bullet | Status |
| --- | --- |
| Main menu, VR menus, Y pause, full settings | partial — Y opens the VR pause panel in emulated XR; full settings flow not rechecked on headset |

## 32. Save system

| Bullet | Status |
| --- | --- |
| IndexedDB, versioned saves, autosave, export/import | done |

## 33. Starting gameplay

| Bullet | Status |
| --- | --- |
| Start in an abandoned house, rain, no power, distant groans | partial — Enter VR starts inside the Harrow End house in the streamed county; rain and groans not rechecked on headset |
| Open exploration, no linear missions | done |

## 34. Source architecture

| Bullet | Status |
| --- | --- |
| Modular folders matching the spec | done |

## 35. Development order

| Phase | Status |
| --- | --- |
| 1 Zombie prototype | done |
| 2 VR player | done |
| 3 Zombie gameplay | done |
| 4 Physical inventory | done |
| 5 World prototype | done |
| 6 Survival and medical | done |
| 7 Combat | done |
| 8 Base building | done |
| 9 Complete initial world | done |
| 10 Persistence and polish | done — remaining headset verification is a device limit |

## 36. Testing checklist

| Item | Status |
| --- | --- |
| Syntax, imports, console, menus, diagnostics | done in desktop preview |
| VR entry, Touch Plus | emulated Quest 3 session passed for entry, walk, turn, sprint, crouch, grab and Y pause; **physical Quest 3 unverified** |
| Locomotion, grab, drop, inventory | done in preview |
| Zombie animation, attacks, navigation, crowd | done in preview |
| Streaming, collision, doors, containers | done in preview |
| Injuries, medical, infection | done in preview |
| Base building | done in preview |
| Saving/loading/death | done in preview |
| Settings persistence | done |
| Memory and long session | done in short preview sessions; **headset long-session unverified** |
| GitHub Pages | workflow present; live URL depends on Pages deploy after merge |

## 37. Deployment

| Bullet | Status |
| --- | --- |
| Source, README, relative paths, Pages | done |
| Direct playable link after verified deploy | done as a workflow; live deploy is verified only after Pages publishes `main` |

## 38. Quality

| Bullet | Status |
| --- | --- |
| VR-first, performance first, keep working features | done |
| Independently testable systems | done |
