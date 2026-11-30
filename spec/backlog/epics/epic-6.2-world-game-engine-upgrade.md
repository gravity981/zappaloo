# Epic 6.2 – World and Game Engine Upgrade

| Status | Release | Depends on | Branch |
|---|---|---|---|
| ready | Living-world pilot | 6.1 | `feature/epic-6.2-world-game-engine-upgrade` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-11-29 at the project owner's request. The world project's package for the event cannot be imported today: it uses features that world format version 3 does not have. This epic closes the must-have gaps that the world project listed in its upstream proposals (a document of the world project, in the local `world/` folder, not in the repository). It extends the format, the validator, the engine, the game preview and the app. Numbered 6.2 so that the pilot can run with the event's world and the later epics keep their numbers.

### Analysis (2026-11-29)

The world project checked its package by hand against a copy of the version-3 rules taken from the branch of epic 6.1 (2026-11-20). For this refinement, the package built on 2026-11-29 was checked with the platform's validator (`npm run cli -- validate --json`). Findings by rule:

| Rule | Severity | Count | What | Who fixes it |
|---|---|---|---|---|
| `map.guides` | error | 85 | Tile guides that are individually hidden in Tiled (most are `occlusion` polylines, a few `collision` polygons). Not in the proposals. | Platform (decision 1, story 6.2a) |
| `figure.list` | error | 1 | 51 figures; the limit is 50 (proposal 2.3). | Platform (story 6.2a) |
| `layout.extra` | error | 3 | `collectibles.json` and `collectibles/` are not in the layout (proposal 2.2). | Platform (story 6.2d) |
| `map.objects` | error | 2 | Object type `collectible` (proposal 2.2). | Platform (story 6.2d) |
| `map.objects` | error | 3 | Three ellipses of size 0 × 0 without a type on one map, probably stray clicks in Tiled. | World project |
| `property.unknown` | warning | 25 | `specialAnimation` on decorations (proposal 2.4). | Platform (story 6.2c) |

What the analysis shows beyond the proposals:
- **E1 (sheet-tile animation) is no contradiction on `main`.** Version 3 ignores the animation of a sheet tile (`map.animation`); it does not refuse it. The package is not refused for it, but the river would be still. Proposal 2.1 is therefore a feature, not a fix.
- **C1 (`Props`):** the layer name is only an example. Neither the validator nor the engine reads it; the only layer name that means something is `collision`. The depth-sorted object layer may have any name.
- **C2 (`decoration`):** an object type of version 3 (14.4, object types table). A tile class `decoration` is fine.
- **C3 (clickable `hidden`):** defined in version 3 (14.4: an easter egg that does not sparkle, GAME-08). Nothing to propose.
- **C4 (old copy of the spec):** the world project fetches the format documents again from `main` once this epic is merged.
- **E2, E3, W1, W2** are fixed in the world project, and the validator confirms it.
- **Ring hunt and treasure hunt:** the treasure hunt of epic 8 (HUNT-01 – HUNT-07) uses QR codes hidden at the real venue and items created by the admin. The collectibles of proposal 2.2 are found in the world and come with the package. The two meet in epic 8 (decision 3).

**Decisions** (2026-11-29, with the project owner; the numbers are those of the open questions of the first sketch):
1. **Format version:** the changes go into **world format version 3**, not into a version 4. Version 3 has not been released: the newest tag is `v2.0.0`, which reads version 2 only. Like the `tier` of version 2 before its release (14.4), version 3 is extended until it is released. Version 2 does not change.
2. **Hidden tile guides (Q1):** accepted, and applied like visible ones, as the gameplay data of a hidden leaf layer applies (14.4). The three empty, typeless ellipses stay an error and are fixed in the world project.
3. **Scope (Q2, Q7, Q8):** only the must-haves of chapter 2 of the proposals (animated sheet tiles, collectibles, 100 figures, `specialAnimation`, sound) and the validator findings. Chapter 3 is not part of this epic, falling petals and several NPC greetings included.
4. **Collectibles (Q3, Q4):**
   - Progress is stored on the server per **user account**, keyed by map id and object name, with the time of the find. It survives reloads, devices and a new package while the key exists.
   - An item is picked up by walking onto it or by a tap, which walks the player to it first. It then disappears for this guest for good. The **pickup animation is designed in story 6.2e**.
   - A collectible has **no edge indicator**, no label in sight, and no sparkle or shine; its art makes it stand out (a tile animation or `specialAnimation: ring`).
   - The game shows **no counter** and no leaderboard. ~~The collectibles are joined with the treasure hunt in epic 8 (story 8d), which shows the progress and rewards a complete set with a treasure (achievement) of the hunt.~~ Changed 2026-11-30 (decision 9): a complete set unlocks an achievement in this epic (story 6.2j), and the collectibles stay separate from the treasure hunt.
5. **Actions (Q5):** ~~the item's `action` is a preset from the package, and the admin can change it in Erlebniswelt like that of a clickable object (MAP-15).~~ Changed 2026-11-30 (with the project owner, at the start of story 6.2f): **a collectible has no action**, neither from the package nor assigned by the admin; picking it up shows the pickup animation and, for the last item of a set, the achievement card (decision 9). The `action` property built in 6.2d and 6.2e is removed in story 6.2f (version 3 is not released). **A set has no `reward` in the package** (decided 2026-11-29): the reward is an achievement defined in the platform (decision 9), so the format needs no change after its release.
6. **Sound (Q6):** MP3 only (OGG does not play reliably in Safari on iOS), at most 2 MB per file and 15 MB in total. A `sound` is a point object with `file`, `radius` (32 – 2048 pixels) and `loop` (default `true`); the map property `music` loops under the whole map; the volume falls linearly from the point to the radius. Sound is off by default; a speaker button in the game bar turns it on, and the choice is remembered on the device. Sound stops in the background (PWA-07) and while an overlay is open. With `loop: false` a sound plays once each time the guest comes into range.
7. **`specialAnimation` (Q9):** read from the **object** only (the world project's builder copies it from the tile onto each placed object, and 14.2 ignores the properties of tiles). Allowed on `decoration` and `collectible`; on other types, and with an unknown value, it is a warning and the object stands still. **Corrected 2026-11-30** (the first version of story 6.2c drifted `cloud` like a cloud shadow; the project owner clarified that these are tile objects for a special effect, not clouds of the sky):
   - `cloud`: the object bobs smoothly up and down a couple of pixels (2 px each way, 3 s) and casts no shadow. It is an ordinary tile object.
   - `ring`: the object hovers and bobs like a portal's arrow, over a shadow on the ground, with a glow that breathes with the bob and much more sparkle and shine than a clickable object.
   - With `prefers-reduced-motion` the cloud object stands still; the ring stays at its hover without sparkles and shines. A `ring` plays together with a tile animation.
8. **Release (Q10):** epic 6.2 is built before the Living-world pilot, so that the pilot runs with the event's world.
9. **Achievements (decided 2026-11-30, with the project owner, at the start of story 6.2f):** achievements are their own topic (sw-architecture.md 3.9, ACH-01 – ACH-05), separate from the treasure hunt. Every collectible set is an achievement, unlocked when all its items are found. The guest's profile gets a section "Erfolge", with the locked achievements greyed out with a hint; a card "Erfolg freigeschaltet" appears in the game after the pickup of the last item; achievements are private (only the guest sees their own). Title and picture default to the set's label and icon, and the admin can change title, text and hint in Erlebniswelt. A reset of a guest's finds locks the set's achievement again. Later features add their own triggers (first minigame played and treasures of the hunt found in epic 8, first snapshot or keepsake uploaded in epic 7). New story 6.2j.

**Requirements** (decided 2026-11-29). Added to the spec and listed as "not yet implemented": MAP-22 (100 figures, hidden guides), MAP-23 (sheet-tile animation, format), MAP-24 (`specialAnimation`, format), MAP-25 (collectibles, format), MAP-26 (collectibles in the admin area), MAP-27 (sound, format), GAME-45 (sheet-tile animation, playing), GAME-46 (special animations), GAME-47 (picking up collectibles), GAME-48 (sound, playing). Added 2026-11-30 (decision 9): ACH-01 – ACH-05 (achievements).

**Before the epic starts:** the open questions are answered (done 2026-11-29). Preconditions of single stories, which do not block the epic:
- 6.2g: at least one licensed MP3 sound and one piece of music for the check on the device (the test world uses a short generated tone).
- 6.2i: the world project removes the three empty ellipses and builds the package with its collectibles and special animations.
- 6.2b, 6.2c, 6.2g: the iPhone for the checks on the device, as in epic 6.1.

**Status ready (2026-11-29):** the questions are answered, epic 6.1 is done, and the remaining preconditions belong to single stories.

## Stories

Each format story updates the declaration in `shared/src/packages/world-v3.ts`, the validator, the JSON Schemas (`npm run schemas`, MAP-17), section 14.4 and the test world (`npm run build:test-world`), so that spec, schema, validator and test world agree after every commit. The game preview (MAP-18) shows every new feature, since it uses the same engine.

### Story 6.2a – The event's package passes the validator — Done (2026-11-30)

- The figure limit rises from 50 to 100 (version 3 only; version 2 stays at 50). The guests' choice does not grow, since the extra figures are `npc`.
- Hidden tile guides are accepted and apply (decision 2).
- The answers to C1 – C3 go into 14.1 and 14.4 (the layer name `Props` is an example; `collision` is the only reserved layer name).
- Check: the event's package passes `zappaloo validate` except for the findings of the later stories and the empty ellipses.
- Built: the version-3 figure limit is 100 and hidden tile guides apply like visible ones; C1 – C3 are answered in 14.1 and 14.4.
Requirements: MAP-22.

### Story 6.2b – Animated sheet tiles — Done (2026-11-30), iPhone check open

- Version 3 accepts Tiled's `animation` on a sheet tile: 1 to 32 frames, each a tile of the same tileset, 20 to 10 000 ms each, checked by `map.animation` (the rule "the animation of a sheet tile is ignored" is replaced). Version 2 still ignores it.
- The engine plays it in every tile layer where the tile is used, in step, from the moment the map is entered; with `prefers-reduced-motion` the first frame stands.
- Frame rate measured on the iPhone with a map full of animated ground (GAME-27). If swapping tiles in Phaser's layer costs too much, the animated cells get their own sprites; the story reports what it measured.
- Built: `map.animation` checks the animation of a sheet tile in version 3 (frames 1 – 32, 20 – 10 000 ms, every frame a tile of the sheet); Phaser 4's tile layers play it from the tileset data, so no sprites were needed (the fallback was not used). With `prefers-reduced-motion` the engine takes the animation out of the map data (`sheetAnimationSource`). The test world animates the first ground tile of the garden in version 3. Open: the frame rate on the iPhone with a map full of animated ground (GAME-27), and the version-2 case (the engine plays a sheet animation whatever the version; MAP-23 says version 2 ignores it).
Requirements: MAP-23, GAME-45.
Re-verified: GAME-35, GAME-27.

### Story 6.2c – Special animations `cloud` and `ring` — Done (2026-11-30), iPhone check open

- The object property `specialAnimation` with the values `cloud` and `ring` (decision 7); validator rules and warnings.
- The engine's effects for both, in the app and the preview; checked on the iPhone.
- Built (2026-11-30, iPhone check open; corrected the same day after the project owner's description): `specialAnimation` is read from the object of a `decoration` in version 3; the validator warns (`property_unknown`) about another type or an unknown value. A `cloud` object bobs 2 px and casts no shadow; a `ring` hovers and bobs like a portal arrow with a shadow on the ground, a breathing glow, a sparkle about every 0.13 s (up to 16 at a time) and a shine every 1 – 2.5 s. The test world has one of each in the garden. Open: the check on the iPhone, the exact look (sizes, glow colour and strength are first values to be tuned), and the version-2 case (the engine reads the property whatever the version, as with the sheet animation of 6.2b); `collectible` joins in 6.2d.
- Acceptance criterion (added 2026-11-30, changed the same day): a collision polygon that has the property `visible: true` shows a marker when the player is near, even without touching it: a red line on the ground along the wall's outline round the nearest point, going on round a corner so that both edges show, and behind the line a red and white stripe 10 px wide. Line and stripe fade out towards the ends and the back; the marker fades in as the player comes near and out as they leave; the stripes stay fixed to the wall and do not move with the player (decisions with the project owner: all collision polygons, objects and tile guides, only with the property).
- Built (2026-11-30): MAP-28 in the validator (`visible` must be boolean, v3), `ParsedMap.wallMarks`, `wall-marker.ts` and `GameScene.#updateWalls`; the test world has a marked low wall near the church's start and marked house walls. Open: the exact values (visible from 1.5 tiles, full within 0.25, stretch of one tile each side, line width, band size, fade steps are first values to be tuned) and the iPhone check.
Requirements: MAP-24, GAME-46, MAP-28, GAME-49.

### Story 6.2c.1 – Loading animation on map changes — Done (2026-11-30), iPhone check open

Inserted 2026-11-30 at the project owner's request: the maps are getting bigger and the load after a portal longer. The number keeps the letters of 6.2d – 6.2i, which the spec refers to. The contract is in 14.4 ("Loading animation", MAP-29).

- Format: the optional files `loading/loading.gif` (GIF, at most 300 × 300 px, 300 KB, 60 frames) and `loading/still.png` (for `prefers-reduced-motion`, at most 300 × 300 px and 300 KB) in format version 3. The declaration in `world-v3.ts`, the validator (GIF header, logical screen size and frame count read from the bytes; PNG size), the finding codes `loading_animation` and `loading_unused` (in `codes.ts`), `npm run schemas` and the test world (a small GIF and still image) follow the spec.
- Engine: the white loading screen of GAME-30 (no grey veil any more, changed 2026-11-30) shows the GIF, endless, centred above the loading text, at its own pixel size, never scaled; the veil is a DOM element above the canvas, so the scene's restart does not touch it. The files are preloaded with the world's other files. With `prefers-reduced-motion` the still image takes its place; without the files the veil shows the text alone. The preview shows it too.
- The animation must keep moving while the map is built: measured on a large map and on the iPhone; if it freezes, the engine yields a frame before the heavy work.
- Open for the story: the art (the test world's GIF is a placeholder until the project owner delivers one). Decided 2026-11-30: the animation is on the veil from the start and the veil stays at least two seconds, however quickly the map is ready (an earlier one-second delay never showed, because a map is built in one block that stops every timer).
- Built (2026-11-30): `loading/loading.gif` and `loading/still.png` in `world-v3.ts` (layout kind `gif`, rules `loading.animation` and `loading.unused`), `checkLoading` in the validator with a GIF reader (`backend/src/packages/gif.ts`: logical screen and frames from the blocks), the files served by the world file route and named in `GET /api/world` (`loading`), the preview store likewise. The engine preloads the picture with the first scene; `showLoadingOverlay` puts it on the veil at once and `#enterMap` waits for the rest of `MIN_SHOWN_MS` (2000 ms) before the veil comes down and the flash begins; the still image replaces it with `prefers-reduced-motion`. The test world has a two-frame GIF (drawn by a small encoder in `build.ts`, checked to decode in Chromium) and a still image. Open: the check on the iPhone with a large map (does the GIF keep moving while the map is built? If it freezes, the engine has to yield a frame before the heavy work; not needed so far on desktop), the final art, and the size and look of the picture on the veil (max 300 px wide, first values).
Requirements: GAME-50, MAP-29.
Re-verified: GAME-30.

### Story 6.2c.2 – Clickable portals and NPC pauses at every node — Done (2026-11-30), iPhone check open

Inserted 2026-11-30 at the project owner's request. The number keeps the letters of 6.2d – 6.2i. Decided with the project owner (2026-11-30): a portal is clicked like a clickable object (no walking in), its edge indicator keeps the arrow, the change is for format version 3 only, and NPCs wait at every node with the same 3 – 8 s. The contract is in 14.2 ("Portals in format version 3") and 14.4 (NPCs).

- Format (version 3 only; version 2 keeps arrow and trigger): a `portal` needs no `trigger` guide (one that is present is ignored, no finding) and may carry `approach` like a clickable object. The declaration in `world-v3.ts`, the validator, `npm run schemas`, section 14.4 and the test world (`npm run build:test-world`: the portals become a tile like the world project's train, without trigger) follow the spec.
- Engine: a version-3 portal draws without the floating arrow's float, bob and shadow, sparkles and shines like a clickable object, glows while the player walks to it, and is taken only by a click, tap or Enter/Space after the walk to its approach point; walking over it does nothing. The edge indicator keeps its arrow icon and the label of the target map. The portal animation (arrow float and shadow) goes for version 3. In the app and in the preview.
- NPCs: on a path an NPC waits 3 – 8 s (random each time) at every point it reaches, not only at the last one, then walks on; at the last point it turns back as before. Waves while standing stay.
- Loading text (added 2026-11-30 at the project owner's request): the veil of a map change shows one of 14 German words for train noises (`game.mapLoadingSteps`, passed to the engine as `texts.mapLoadingSteps`), picked at random and never the same twice in a row; without the pool `game.mapLoading` shows (GAME-30).
- Check: the world project's train works as a portal; an NPC with a path of several points stops at each.
- Built (2026-11-30): `GET /api/world` and the preview's summary carry the package's `formatVersion` (`PublicWorld`), so the engine reads a version-3 portal in `parseMap` (option `clickablePortals`) as a `ClickableArea` with a `portal` target: the existing sparkle, shine, glow, tap-to-approach, Enter/Space and silhouette code apply, `#activate` takes the portal, and walking over it does nothing (`map.portals`, the arrow and the walk-in stay for version 2). The edge indicator keeps its arrow and the name of the target map. The validator accepts a version-3 portal without `trigger` and with `approach` (a version-2 portal still needs its `trigger`); the test world's portal tile has no guide in version 3. `NpcWalker.#arrive` waits 3 – 8 s at every point. Fixed the same day: the world project's trains (both maps) have a default approach point on blocked ground, so no walk started; `#walkToObject` now falls back to the nearest reachable point (GAME-23) for every object, which the spec records in GAME-16. Open: the check on the iPhone, and whether the shine/sparkle of a portal should differ from a clickable's (none now).
Requirements: GAME-15, GAME-16, GAME-25, GAME-26, GAME-36.
Re-verified: GAME-30.

### Story 6.2d – Collectibles in the package — Done (2026-11-30)

- Format: the object type `collectible` (tile object, unique name among spawns, portals, clickables, NPCs and collectibles, `set`, optional `label`, `approach` and preset `action`), the optional root file `collectibles.json` (sets with `id`, `kind: items`, `label`, `icon`; no `reward`, decision 5) and the folder `collectibles/` (PNG icons). Validator rules: the set exists and has an item; an item is not inside collision; an unused set or icon is a warning; `kind: stamps` is refused.
- The engine draws collectibles without indicator, label, sparkle or shine (decision 4). In the game preview an item can be picked up for the session only (not stored), so that the world maker can test the placement.
- Changed (2026-11-30, with the project owner): the sets file is `collectibles/collectibles.json` and the icons are in a folder for each set (`collectibles/<set>/…`), as the world project's package has them; `icon` is the path of the PNG (at most 64 × 64 px). Whether an item is inside collision is not checked by the validator (tested by hand). A set without an item is a warning, as the story text says (MAP-25 said error before).
- Built (2026-11-30): `world-v3.ts` (layout, rules `collectibles.sets`, `collectibles.icons`, `collectibles.unused`), `worldCollectiblesSchema` and its JSON Schema, `backend/src/world/collectibles.ts`, the `collectible` type in `maps.ts` (set required, label/approach/action like a clickable, names unique with the other named objects), the test world (set `ringe`, two items in the garden). Engine: `ParsedMap.collectibles`, tap, Enter/Space and walking onto an item pick it up (`GameScene.#collect`, `collectibleUnder`), the item vanishes at once and the host gets `onCollect`; the action of the item runs after the pickup. The preview keeps pickups for the running game only. The pickup animation and the storage come in 6.2e. Open: the pickup radius (a third of a tile width) is a first value, and the check on the iPhone.
Requirements: MAP-25 (GAME-47 begun; completed in 6.2e).

### Story 6.2e – Collecting in the game — Done (2026-11-30), iPhone check open

Animation decided with the project owner (2026-11-30): the picture flies to the middle of the screen in 0.6 s and grows to four times its size, stays one second after it has arrived, always above everything, and bursts into sparkles; the action runs after the burst. A find the server does not take is sent again silently.

Mock screens: game (pickup).
- Server: the found items per user account (table and migration, `POST /api/world/collectibles/<map>/<object>`, the guest's finds in `GET /api/world`); finds of objects that are no longer in the active world are kept but not served.
- Game: picking up by walking onto the item or by a tap (decision 4); the item disappears with a pickup animation designed in this story (proposal in the mock first); the item's action runs after the pickup. No counter, no reward.
- Built (2026-11-30): table `world_collectible_finds` and migration 0037, `POST /api/world/collectibles/:map/:object` (idempotent), `collected` in `GET /api/world` (`WorldService.collect`, `#collectedBy`; `MapObjects.collectibles`), `LoadedWorld.collected`, the pickup animation in `GameScene` (`#flyToMiddle`, `#burst`, reduced motion: a fade), `CollectQueue` in the frontend (silent retry every 30 s), the mock text and decision 44a. The preview has no server (`collected: []`). Open: the check on the iPhone (the picture's size and the burst on a small screen).
Requirements: GAME-47.

### Story 6.2f – Collectibles in the admin area — Done (2026-11-30)

Mock screens: admin Erlebniswelt (Sammelobjekte).
- ~~Collectibles are listed like clickable objects, and the admin changes the action of an item (decision 5); stored per map and object name, surviving a new package, audited.~~ Dropped 2026-11-30: collectibles have no action (decision 5).
- A collectible has no action: the preset `action` (`page`, `contentId`, `minigameId`) is removed from the format (`world-v3.ts`, validator, JSON Schema, 14.4), the engine and the test world; on a collectible these properties become unknown (a warning).
- Per guest: the found items of each set, with a reset per guest (audited).
- Decided 2026-11-30 (with the project owner, at the start of the story): a new tab "Sammelobjekte" in Erlebniswelt lists only the guests with at least one find, with the items found of each set; a reset is per guest and set (hold-button).
- Built (2026-11-30): the action is gone from collectibles (`collectible` takes `set`, `label`, `approach`; the action properties are unknown, a warning; the engine neither reads nor runs a preset for it). `GET /api/admin/world/collectibles`, `DELETE /api/admin/world/collectibles/:user/:set` (audit `world.collectibles_reset`, ids only), the tab `AdminWorldCollectibles`, the mock variant `collectibles` and the spec (MAP-26, 14.4). The achievement texts of a set come to the same tab in 6.2j.
Requirements: MAP-26.
Re-verified: MAP-25, GAME-47, ROLE-07.

### Story 6.2f.1 – Walking and findings from the check on the event's world

Inserted 2026-11-30 at the project owner's request, after story 6.2f. The number keeps the letters of 6.2g – 6.2k. Found when the event's world was walked in the dev server and on the iPhone: a tap took up to 30 seconds to start a walk and froze the whole page, and figures could not pass narrow passages. Measured on the dev world (100 × 100 cells, about 600 solids per map, engine code run in Node): the flood fill of the reachable cells (`reachableCells`, run on every tap) took 28 – 31 s and the path search to a far cell 18 – 22 s; the CPU profile puts about 41 of 55 s into `distanceToEllipseOutline`, the polygon test of `blocked()`, which tests the player's ellipse against every polygon of the map for every sample of every step. The substories are built and committed one by one (decided with the project owner, 2026-11-30); each has its own check.

- **6.2f.1a – Tap-to-move without the freeze — Done (2026-11-30), confirmed by the project owner on the event's world.** `blocked()` uses a spatial index of the polygons' bounding boxes, built once per map (a bucket grid), so it tests only the polygons near the ellipse; the flood fill of reachable cells runs only when a tap is blocked or its path search fails, not on every tap; the navigation grid of a map is built behind the loading screen, when the map is entered. Check: a tap on the dev world answers in well under a second (the test bounds it with a map of several hundred polygons), and the existing tests of GAME-10, GAME-22 and GAME-23 pass unchanged. Built (2026-11-30): the index is in `collision.ts` (buckets of 128 px over the bounding boxes, rebuilt when the polygon lists change); the reachable cells are worked out only for a blocked or cut-off tap (`#tapTo`), and `#warmNavigation` does it behind the loading screen. Measured on the dev world, cold: flood fill 28 – 31 s → 0.7 – 0.9 s, path search 18 – 22 s → 0.6 s; the old and the new `blocked()` agree on 200,000 random points of both maps. Open: the first tap before the warm-up has finished costs up to 0.6 s, and the warm-up itself blocks for 0.7 – 0.9 s behind the veil; both matter for the finer grid of 6.2f.1b.
- **6.2f.1b – Narrow passages: a finer navigation grid — Done (2026-12-01), confirmed by the project owner on the event's world.** The planner no longer walks between tile-cell centres but over a finer grid of square cells (first value: 8 – 16 pixels, decided at the start of the substory by measuring on the dev world), so a passage the avatar fits (about 13 px wide) can be walked. The routes are smoothed as before (GAME-22), the nearest reachable point (GAME-23) is searched on the same grid. Spec change: 3.5 "Pathfinding" and "Nearest reachable point" (the grid keeps one cell per tile no longer holds), GAME-10, GAME-22, GAME-23. Decided 2026-12-01 (with the project owner, at the start of the substory): square cells of **8 px**, wander goals on every 4th cell. Measured on both maps of the event's world (100 × 100 tiles), flood fill, cold, with the unchanged search: 8 px 1.5 s / 0.8 s, 12 px 0.7 s / 0.3 s, 16 px 0.4 s / 0.2 s. Built: `navigationGrid` is a pixel grid (`NavigationGrid`: `cellAt`, `centreOf`, typed-array caches of the cells and the steps); `findPath` and `reachableCells` work on cell numbers and typed arrays; `blocked()` reads the tile layer from a bitmap instead of building 17 text keys per call (about twice as fast); the waypoints of a path are cut down to its turns before the smoothing. The steps are checked every 2 px: at 4 px the routes crossed small obstacles (24 of 60 random routes on one map, found by checking every stretch of every route). Measured now, cold, on the event's world: flood fill 0.73 s / 0.37 s, a tap 27 ms / 84 ms on average (worst 0.56 s / 0.28 s), every stretch of 120 random routes clear. Also changed after the first check: the warm-up checks every step of the reachable cells behind the veil (the first tap was slow otherwise), and the loading bar is painted at the end of the build and at full before the reveal (`#afterPaint`; the state reader and `onReady` follow the entry). Tests: the grid's geometry, a passage the avatar fits and one it does not, and the GAME-10, GAME-22, GAME-23 and PRES-02 tests ported to the grid.
- **6.2f.1c – No flipping on arrival — Done (2026-11-30), confirmed by the project owner on the dev world (also when passing a waypoint in the middle of a route).** A waypoint counts as reached within 1 px, but a frame can step 3 px or more (a slow frame, the iPhone), so the figure overshot the waypoint, turned round, overshot again, and moved left and right until a frame landed within 1 px. The step is limited to the distance to the waypoint, so the figure arrives exactly and the direction no longer flips. Built: `walkLength` in `movement.ts` limits the step of the tap-to-move walk to the distance to the waypoint (`GameScene`); the NPC and wander walkers already did. Test: a long frame next to a waypoint ends on the waypoint without a change of direction (GAME-10).
- **6.2f.1d – Size of the pickup burst on the iPhone — Built (2026-12-01), to check on the iPhone.** The sparkles of the burst (GAME-47) sat at 16 – 80 screen pixels from the middle and so did not grow with the picture, which grows with the zoom, while the canvas has the device's pixels (GAME-27): on the iPhone the burst was smaller than the ring. The burst's radius and distances follow the size the picture has when it bursts, on every device. Built: `burstDistance` in `pickup-burst.ts` puts a sparkle 0.7 – 1.5 halves of the picture's larger side from the middle (the picture's displayed size when it bursts, in map pixels); the fixed 16 – 80 screen pixels are gone. Test: the distance is in proportion to the picture and doubles with it (GAME-47). Check on the iPhone.
- **6.2f.1e – Loading animation on the iPhone — Done (2026-12-01), confirmed by the project owner on the iPhone.** Cause found with the project owner (2026-12-01): the GIF stutters in Firefox and heavily on the iPhone but not in the VS Code browser (Chromium on a fast CPU), so it is the one-block map build that stops the main thread, which advances a GIF. Decided: the compositor draws the animation. Format 3 is not released, so the contract changed in place (MAP-29, GAME-50, 14.4): the GIF is replaced by `loading/animation.json` (frames and durations) and PNG frames in `loading/frames/`; the still image stays. Built: schema and limits in `shared/src/world.ts` (`worldLoadingAnimationSchema`, `loadingSummary`), layout, rules and JSON Schema `world-loading-animation.v3.schema.json`, `backend/src/world/loading.ts` (frames exist, one size, limits; unnamed frame and orphan still are warnings), the public world and the preview store list the frames, the engine stacks the frames and animates the opacity of each with `element.animate` (hard steps, endless), the test world has two PNG frames; the GIF reader (`gif.ts`) is gone. The world maker's contract note is in the art workspace (`loading-animation-contract-change.md`). The first version (`steps()` easing per keyframe) still stuttered on the iPhone: a probe page on the device (five techniques, a 3 s block of the main thread) showed that Safari on iOS leaves the compositor for a `steps()` easing, and only opacity keyframes with equal offsets and the default easing kept moving. The engine uses those; the unit test pins the keyframes and that no keyframe has an easing. Confirmed: the animation moves while a large map is built (the build itself is still one block; slicing it stays for 6.2k). Original description follows. The GIF of the veil (GAME-50) does not move on the iPhone. Open cause (to find at the start of the substory): the map is built in one block of the main thread that stops the browser from advancing the GIF (the question left open in 6.2c.1), or the device's own settings (Reduce Motion shows the still image; Safari's "Auto-Play Animated Images"). The check starts on the device with those settings; if it is the block, the build yields frames (story 6.2k loads less in one go) or the animation is drawn from the page's frames.
- **6.2f.1f – Battery and heat on the iPhone.** Found on the iPhone (2026-11-30): the battery drains quickly while the game runs and the phone becomes very hot. Suspected causes, read from the code and not yet measured: (1) the glow filters of the tappable objects, NPCs, portal arrows and rings stay enabled while idle (`enableFilters()` and `addGlow` in `GameScene`; the strength is only set to 0), and a filtered sprite is drawn through its own padded offscreen buffer every frame; (2) the canvas is drawn at the device's pixel ratio of 3 (GAME-27, `MAX_PIXEL_RATIO`), 2.25 times the pixels of a ratio of 2; (3) the game loop runs at the full frame rate even when nothing moves (the tile animations, clouds, birds and fog keep running); (4) minor: the per-frame silhouette checks and guide graphics. Plan, one change at a time, each checked on the iPhone: first measure with the diagnostics overlay (`?debug=frames`), with the glows off and with ratio 2, to see which cause dominates; then (a) a glow filter is on only while its object glows (strength above 0), if Phaser 4 allows it; (b) a frame limit of 30 fps while nothing walks or glows, if the atmosphere does not visibly suffer; (c) only if still needed, a lower pixel ratio on touch devices, which is a spec change to GAME-27 (softer pixel art) to decide with the project owner first. The measured values and the decision go into the substory when it is done.
Requirements: GAME-10, GAME-22, GAME-23, GAME-27, GAME-47, GAME-50 (changed in 6.2f.1b, 6.2f.1d and 6.2f.1e as above; GAME-27 only if 6.2f.1f lowers the pixel ratio).
Re-verified: GAME-16, GAME-30.

### Story 6.2g – Ambient sound and music

Mock screens: game (sound button in the game bar).
- Format: folder `audio/` (MP3), object type `sound` (point, `file`, `radius`, `loop`), map property `music`; validator rules (the file exists and is an MP3, the radius is in range, a sound has a unique name within its map, an unused file is a warning) and the limits of decision 6.
- Engine: volume by distance, music per map, off by default, the speaker button, the choice remembered on the device, stopped in the background and under overlays (decision 6). The preview has its own sound switch.
- Check on the iPhone: the first sound plays after the tap on the button (autoplay rules), and nothing plays when the app goes to the background.
Requirements: MAP-27, GAME-48.
Re-verified: PWA-07.

### Story 6.2h – Falling petals (dropped)

Dropped in the refinement (2026-11-29, decision 3): chapter 3 of the proposals is not part of this epic.
Requirements: none.

### Story 6.2i – The event's world in the platform

- The event's package (with collectibles, special animations and, if there is one, sound) passes `zappaloo validate` without errors and is imported on staging; checked on the iPhone.
- Hand-over to the world project: the answers to C1 – C4, the empty ellipses, and the format documents to fetch again from `main`.
Requirements: none new.
Re-verified: MAP-06, MAP-16, MAP-20.

### Story 6.2j – Achievements for collectible sets

Added 2026-11-30 at the project owner's request (decision 9). Built right after 6.2f, which brings the admin's reset of a guest's finds, and before 6.2i, so that the event's world is checked with its achievements.

Mock screens: profile (section "Erfolge"), game (card "Erfolg freigeschaltet" after the pickup), admin Erlebniswelt (Sammelobjekte: title, text and hint of a set's achievement).
- Server: the achievements of the active world (one per collectible set), the guest's unlocked achievements with the time they were unlocked, the admin's texts per set id (surviving a new package, audited); a reset of the finds locks the set's achievement again.
- Profile: the section "Erfolge" with unlocked and locked (greyed, with hint) achievements, only for the guest themselves.
- Game: the card after the burst animation of the last item of a set (GAME-47), closed with a tap, with a link to the profile section.
- To decide at the start of the story: whether an unlocked set achievement stays unlocked when a new package adds items to the set; the standard hint text; whether the unlock is stored or derived from the finds.
Requirements: ACH-01, ACH-02, ACH-03, ACH-04, ACH-05.
Re-verified: GAME-47, MAP-26.

### Story 6.2k – Figure frames load on demand

Added 2026-11-30 at the project owner's request. The dev world (51 figures, about 1,800 PNG files, 1,350 of them walking frames) needs about five minutes to load: the engine fetches every frame of every figure as its own request before the first map shows (`prepareWorld` and `GameScene.preload`). The server answers each request in a few milliseconds; the time goes into the number of requests (HTTP/1.1 in the dev server, six connections per host, port forwarding of the dev container). Built before 6.2i, so that the event's world is checked with a load that is fast.

- Engine: the first map shows once its tiles, objects and the frames of the figures that stand in it are loaded: the player's own figure, the NPCs and the guest figures that are placed at the start. The frames of every other figure load in the background after the map is drawn (second loader pass, a limited number of requests at a time), and a figure whose frames have not arrived yet is not drawn: it appears when they are there, without an error and without a gap in its wander cycle.
- A change of map keeps the frames already loaded; the standing frames of a figure load before its walking frames, so a figure is seen early even if it does not move yet.
- The start-screen bar (GAME-43) follows the first pass only; it does not wait for the background pass.
- Check: the first load of the dev world with 51 figures shows the map after the first pass and the guests appear one after the other; a second load with a warm cache is fast (the files are served `immutable`, MAP-10). To decide at the start of the story: the size of the first pass and the number of parallel requests of the background pass, and whether one atlas per figure, built at import (one request per figure, a change of the format contract in 14.4), is still needed after that; measure on the iPhone over mobile data first.
- Open from the report: whether the dev server, not the engine, should get a faster path (HTTP/2) as well.
Requirements: none new (the game's loading is not a requirement of its own; a requirement for the time to the first map can be proposed at the start of the story).
Re-verified: GAME-30, GAME-43, MAP-10.

## Report

<Added when the epic is complete, from the template in README.md.>
