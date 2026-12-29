# Specification coverage

Status key: **done** / **partial** / **not started**.

This file maps every section and bullet of the Game Design Specification to the current build. It is updated in each pull request.

Headset performance has **not** been verified on a real Quest 3.

## 1. Primary development instruction

| Bullet | Status |
| --- | --- |
| Complete single-player open-world zombie survival for Quest 3 / WebXR | partial — Phases 1–10 systems are in; remaining gaps are listed below |
| Physical VR immersion, realistic survival, persistent world, standalone performance | partial |
| No desktop toolchain required for the owner | done |
| GitHub Pages over HTTPS | done |
| Functional systems, independently testable | done |

## 2. Technical requirements

| Bullet | Status |
| --- | --- |
| Meta Quest 3, single-player | done |
| Three.js, JavaScript, HTML, CSS, WebXR, WebGL 2 | done |
| GLB/glTF where appropriate | partial — procedural geometry is the current asset path |
| Spatial Web Audio | partial — pooled spatial groans, birds and weather cues |
| IndexedDB persistent world data | done — world slot, backup, export and import |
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
| Bleak, grounded, atmospheric, realistic | partial — village and shamblers are in; full county is Phase 9 |
| No magic, fantasy, mutants | done |
| Open-world freedom plus physical VR | partial |

## 4. Starting world size

| Bullet | Status |
| --- | --- |
| 2 km × 2 km, 4 km² | done — county bounds ±1000 m |
| Seamless expandable architecture | done — 100 m chunks |
| ~400 chunks, nearby detail only | done — nearby chunks stream in and out |
| Async load, unload, persist state, no loading screens | partial |
| Preserve position, structures, stored items, containers, zombie population | partial |
| Expandable beyond original bounds | not started |

## 5. British environment design

| Bullet | Status |
| --- | --- |
| Town, two villages, farms, woodland, 60–80 houses | partial — Ashford, Harrow End, Wold Newton, four farms, three woods; house count adjusted for streaming performance |
| Supermarkets, police, medical, industrial, petrol, pubs, pharmacies, garages, hardware, campsites | done |
| Red-brick terraces, semis, detached houses | done for the prototype |
| Road markings, left-hand traffic, roundabouts, pavements | partial |
| Fences, hedges, stone walls, signs, phone boxes, postboxes, bus stops | partial |
| Abandoned vehicles, overgrown gardens, footpaths, farm gates, ditches, barns, fields | partial — cars, hedges, fences, farm gates and barns |
| Enterable buildings | done for prototype houses |

## 6. Environmental interactions

| Bullet | Status |
| --- | --- |
| Open/close doors | done |
| Drawers, cupboards, wardrobes, search containers | partial — cupboards and drawers |
| Refrigerators, cabinets, windows, climb through windows | partial — fridge station exists; climb-through not started |
| Pick up everyday objects | done |
| Move lightweight furniture | partial — crates and loose props can be carried |
| Light switches, torches | partial — generator lights and a torch item |
| Barricade doors and windows | done |
| Store on shelves, place items on surfaces | partial — physical drop and bench placement |
| Nearby-only interaction, suspend distant physics | partial |

## 7. Graphics style

| Bullet | Status |
| --- | --- |
| Realistic textured low-poly, not cartoon/blocky | partial — shamblers rebuilt; world still flat-shaded |
| Human proportions, weathered materials, subdued colours | partial |
| Atlases, compressed textures, reusable modules | partial |
| Instanced vegetation/props, AO, limited lights, fog, weather | partial |

## 8. Performance requirements

| Bullet | Status |
| --- | --- |
| 40 visible animated zombies, 72 FPS target | partial — desktop budgeted; Quest 3 unverified |
| Do not claim headset targets without testing | done |
| Culling, instancing, shared resources, pooling, LOD, spatial partition, streaming | partial |
| Adaptive settings: resolution, zombie cap, view distance, vegetation, shadows, textures, weather, animation | not started |
| Stress test 10/20/40/60 | done |

## 9. Zombie character design

| Bullet | Status |
| --- | --- |
| Six shambler appearances, one type | done |
| Distinct face, clothing, skin, hair, proportions, posture, silhouette, timing | done |
| Close/medium/distant budgets | partial — owner asked for higher close detail than the original 1.5–2k proposal |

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
| Navigate roads/buildings/doors, avoid walls and overlap | partial |
| Local navigation, spread AI updates | partial |

## 12. Dynamic zombie population

| Bullet | Status |
| --- | --- |
| Persistent migration, inhabit all region types | partial — courtyard/village population only |
| Dormant indoors, wanderers, regional migration | partial |
| Persistent identities, simulation distances, no visible spawn in front of player | partial |

## 13. VR player character

| Bullet | Status |
| --- | --- |
| Visible arms/hands, tracked both hands, fingers, IK | done |
| Elbow/shoulder, wrist, grip poses, hand collision | partial |
| Height, seated/standing | partial — height calibration; seated toggle not started |
| Finger mapping and smoothing | done |
| Per-hand calibration saved | done |

## 14. Controller layout

| Bullet | Status |
| --- | --- |
| Left stick move + sprint click; right stick turn + crouch click | done |
| Toggle sprint/crouch rules, stamina, noise | done |
| Grip grab, trigger context use, Y pause | partial — pause is still a stub |
| Adjustable speeds, smooth/snap turn, comfort | partial |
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
| Sleep | partial — bed rest reduces fatigue |
| Food spoilage, equipment deterioration | partial — weapons and armour wear; food spoilage timer not started |
| Configurable rates, physical eat/drink | partial — eat/drink by bringing food to the mouth |

## 17. Physical medical system

| Bullet | Status |
| --- | --- |
| Arms only, independent left/right | done |
| Cuts, deep wounds, bruising, fractures, bites | partial — severity, bleed, bruise, fracture, bite flags |
| Grip/combat consequences | partial |
| Opposite-hand bandage, visible wrap, recovery | partial — physical bandage use; visible wrap mesh not started |
| Fictional, not real-world instruction | done |

## 18. Infection

| Bullet | Status |
| --- | --- |
| Treatable default, four stages, rare treatment | partial |
| Disabled / Treatable / Fatal settings | partial — mode field exists; menu is Phase 10 |
| Avoid VR-discomfort effects | done |

## 19. Survival wristwatch

| Bullet | Status |
| --- | --- |
| Raise wrist to inspect | done in VR; T remains desktop fallback |
| Health, stamina, hunger, thirst, infection, time of day | partial — time of day waits for Phase 9 |
| Readable in VR, avoid floating HUD | partial |

## 20. Death system

| Bullet | Status |
| --- | --- |
| Configurable death, persist world, drop kit, new survivor | done |
| Alternative death settings and difficulty presets | done — Casual, Survivor, Hardcore, Custom |

## 21. Full survival combat

| Bullet | Status |
| --- | --- |
| Melee, firearms, improvised, defensive, environmental | done |
| Physical swings, velocity impact, weapon weight | done |
| Two-handed grip | done — second grip on the shaft |
| Durability, stagger, knockdown | done |
| Physical blocking and pushing | done |
| Bats, hammers, crowbars, shovels, axes, planks, pans, tools | done |
| Fictional firearm handling | done |
| Ammo, reload interaction, recoil, sound, condition, storage | done — magazine insert is physical; R is debug reload |
| Scarce firearms | done — one pistol and limited magazines in the courtyard kit |
| VR responsiveness over heavy physics | done |

## 22. Protective equipment

| Bullet | Status |
| --- | --- |
| Gloves, sleeves, forearm guards, jackets, belts, backpacks | done |
| Armour changes injury chance and severity | done |
| Deterioration | done |
| Physical equip and removal | done — release onto the body, grip to take off |

## 23. Hybrid base building

| Bullet | Status |
| --- | --- |
| Fortify existing buildings and construct new ones | done |
| Claim houses | done |
| Barricade windows, reinforce doors | done |
| Storage, workbenches, beds, repair, furnish, extend | done |
| Foundations, floors, walls, roofs, doors, windows, fences, gates, storage buildings | done |
| Carry materials, saw timber, position, align, hammer | done — two fasten hits, not per-nail |
| Screwdrivers, drills, repair, dismantle, recover materials | done |
| Placement guides | done — snap ghost |
| Avoid excessive repetition | done |
| Static collision, no per-nail simulation | done |
| Persist completed structures | done — localStorage now; IndexedDB in Phase 10 |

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
| Location tables, persist after search, physical loot | done — location tables spawn physical items |
| Rarity, replenish rules, spoilage, no player-storage refill | partial — rarity multiplier exists; gradual replenish not started |

## 27. Skills and progression

| Bullet | Status |
| --- | --- |
| Persistent skills through gameplay | partial — skill XP and levels persist; balance still open |

## 28. Day and night

| Bullet | Status |
| --- | --- |
| Dawn through night, adjustable length, useful lights | done — cycle, clock on the watch, generator lights |

## 29. Weather

| Bullet | Status |
| --- | --- |
| Clear, overcast, rain, fog, thunder, wind | done — cycling states, rain particles, fog and storm cues |

## 30. Audio

| Bullet | Status |
| --- | --- |
| Spatial world audio, pooling, threat direction | partial — pooled spatial groans and birds; full ambience still thin |

## 31. User interface

| Bullet | Status |
| --- | --- |
| Main menu, VR menus, Y pause, full settings | partial — new/continue/load, pause save/export, difficulty and death settings; VR world-space menus still thin |

## 32. Save system

| Bullet | Status |
| --- | --- |
| IndexedDB, versioned saves, autosave, export/import | done |

## 33. Starting gameplay

| Bullet | Status |
| --- | --- |
| Start in an abandoned house, rain, no power, distant groans | partial — county starts in rain at Harrow End with distant groans |
| Open exploration, no linear missions | partial |

## 34. Source architecture

| Bullet | Status |
| --- | --- |
| Modular folders matching the spec | done |

## 35. Development order

| Phase | Status |
| --- | --- |
| 1 Zombie prototype | done |
| 2 VR player | done |
| 3 Zombie gameplay | partial — courtyard/village AI; world migration waits for Phase 9 |
| 4 Physical inventory | done |
| 5 World prototype | done |
| 6 Survival and medical | partial — core meters and treatment; spoilage and visible wraps remain |
| 7 Combat | done |
| 8 Base building | done |
| 9 Complete initial world | partial — 2 km county, loot, weather, day/night and spatial cues; finer road dressing remains |
| 10 Persistence and polish | partial — saves, death, difficulty and menus; headset polish and texture pass remain |

## 36. Testing checklist

| Item | Status |
| --- | --- |
| Syntax, imports, console, menus, diagnostics | done in desktop preview |
| VR entry, Touch Plus | implemented, not tested on headset |
| Locomotion, grab, drop, inventory | done in preview |
| Zombie animation, attacks, navigation, crowd | done in preview |
| Streaming, collision, doors, containers | done for the village prototype |
| Injuries, medical, infection | done in preview |
| Base building | done in preview |
| Saving/loading/death | partial / not started |
| Settings persistence | done |
| Memory and long session | not verified |
| GitHub Pages | workflow present; live after merge |

## 37. Deployment

| Bullet | Status |
| --- | --- |
| Source, README, relative paths, Pages | done |
| Direct playable link after verified deploy | pending merge |

## 38. Quality

| Bullet | Status |
| --- | --- |
| VR-first, performance first, keep working features | done for current phases |
| Independently testable systems | done |
