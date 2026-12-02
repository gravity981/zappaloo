# Game engine integration

The engine in this workspace is shared by the application and the standalone
developer preview. The application loads the active WorldPackage; the preview
loads an uploaded package or a selected local package file. Both paths
validate package data before the Phaser scene consumes it.

## Data flow

1. Author finite isometric maps in the documented Tiled 1.12.2 format.
2. Export maps as Tiled JSON with embedded tilesets and package images under
   `tilesets/`.
3. Validate the complete WorldPackage in `backend/src/world/`; shared Zod
   schemas define its JSON shapes and the backend applies package-level rules.
4. Load validated world data in `game-engine/` and render it with Phaser 4.2.1.
   The frontend and `game-preview/` use this same engine.

The normative authoring and package rules are in
[spec/sw-architecture.md](../spec/sw-architecture.md), section 14. The
generated package-format documentation is derived from
`shared/src/packages/world-v3.ts`.

## Rendering and gameplay contract

- Preserve Tiled layer order. Put visible ground tile layers before one
  top-down `Props` object layer containing static tile objects; put
  foreground/canopy tile layers after it. Phaser renders these layers and
  objects natively. Props sort by their bottom edge and actors by their feet.
  A tile-image `occlusion` polyline lets an actor pass behind or in front of
  that intact prop at the authored edge; foreground tile layers cover both.
- Tile objects use their image's natural size and bottom alignment. Tileset
  offsets must be zero. The validator rejects scaled tile objects, other
  alignments, and non-zero offsets instead of relying on renderer-specific
  transform fallbacks.
- Image-collection tile guides named `collision`, `trigger` and `occlusion`
  remain in the world package. `collision` polygons or rectangles block
  movement; a portal's `trigger` polygon or rectangle defines its activation
  area; an `occlusion` polyline defines the prop's front edge for actor depth.
  No artwork splitting or pixel masks are used.
- The logical position of the player is the visible feet (GAME-02): each frame
  is drawn 3 px left and 10 px down from it. The movement footprint is an
  ellipse centred 2 px left of the feet with radii 0.1 and 0.05 tile widths, so
  it does not extend below the feet. The same point is used for actor depth
  and portal checks.

**Atmosphere** (GAME-31 – GAME-34, world format version 3): per map the engine draws the fog along the `border` polygons (clear inside, thickening over two tile widths outside, then covering everything), faint soft cloud shadows that drift from left to right, and the bird of the world (`ambient/bird/`), which flies past as one flock every 20 to 60 seconds (one sprite, flying through the world at a fixed height, not fixed to the view), above everything. The map properties `clouds`, `birds` and `fog` switch an effect off; with `prefers-reduced-motion` the shadows and the birds are not shown, the fog stays. The rules live in `fog.ts`, `clouds.ts`, `birds.ts` and `atmosphere-plan.ts` (pure, tested); `atmosphere.ts` draws them. The bird's frame lists come with the atlas index (see **Atlases**).

**NPCs** (GAME-36, GAME-38, world format version 3): `npc` point objects with a `figure`, an optional `path` (a `path` polyline of the same map) and the preset properties of a clickable object. `map-model.ts` reads them into `ParsedMap.npcs` (a path starts at its first point); `world-data.ts` loads the figure's `wave` frames (the animation its `figures.json` entry names); `npc-walk.ts` (pure, tested) is the behaviour: walk the path to its end, wait 3 to 8 s, walk back, and while standing wave every 8 to 20 s; `npc-crowd.ts` draws the figures with the shadow and depth of the guest figures and keeps a clickable area for each NPC with an action, which the scene reads for the tap, Enter and arrival like an object's. The NPCs are not in `ParsedMap.clickables`, so they have no sparkles; they glow only while the player walks to them, and the NPC waits meanwhile. The test hook state has `npcs`.

**Labels in sight** (GAME-40, GAME-41): an object, portal or NPC with an edge indicator that is not outside the view carries its label, the indicator's white pill, centred over its top. `object-labels.ts` (pure, tested) places the label and applies the overlap rule (the nearest object's label shows); `object-label-layer.ts` draws them as HTML over the canvas, taps pass through, and they hide while a page is open. The text is `titleOf(action)` of the engine options (the app gives the title of a page; the preview gives none), else the object's label or name. Only the setting `showIndicator` decides whether an object or NPC has an indicator and a label (`indicatorShown`, from `LoadedWorld.showIndicator`; on unless the admin turned it off): an easter egg, an object without an action or one that shows a dialogue follows it like any other, and the game preview, which has no settings, shows all.

**NPC texts, bubbles and indicators** (MAP-21, GAME-37, GAME-39): the admin's name, short dialog and portrait of each NPC come with the public world (`LoadedWorld.npcs`, by `<map>/<name>`; `npc-texts.ts`). The speech bubbles of guests and NPCs are decided together by `bubble-board.ts` (the board): the crowds report their figures as participants once a frame, the board opens a bubble within 0.8 tile widths of a guest and 3 of an NPC (closing beyond 1.1 and 3.5), applies pinning and the cross, lets of two overlapping bubbles only the nearer show, and draws them (`bubble-layer.ts`); a tap on the bubble of an NPC with an action runs the NPC's tap instead of pinning. An NPC with a short dialog stops and turns to the player while its bubble is open. An NPC with an action has an edge indicator labelled with its name that follows it (the scene builds these sources every frame). The game preview has no NPC texts, so no NPC bubbles.

**Special animations** (GAME-46, MAP-24, world format version 3): the object property `specialAnimation` (read from the object, on a `decoration`) is read by `map-model.ts` into `TileDraw.special`; the object stays an ordinary depth-sorted tile object. `special-animation.ts` (pure, tested) holds the bobbing: a `cloud` object moves 2 px up and down and has no shadow; a `ring` hovers and bobs with the constants of the portal arrow. `GameScene.#animateSpecial` gives each ring its shadow on the ground and a glow that follows the bob, and `#startRingEffects` makes its sparkles and shines much more often than those of a clickable object (the sparkle and shine code is shared with GAME-15). With `prefers-reduced-motion` the cloud stands still and the ring stays at its hover, without sparkles and shines. The state of the test hook has `special` with the numbers of clouds and rings, each object's offset from its place and the number of ring sparkles.

**Marked walls** (GAME-49, MAP-28, world format version 3): a collision polygon with the property `visible: true` (an object, or the guide of a tile) is also in `ParsedMap.wallMarks`. Every frame `GameScene.#updateWalls` measures the distance of the player to each marked polygon (skipping the ones whose bounds are far away) and `wall-marker.ts` (pure, tested) builds the marker: the stretch of the outline round the nearest point (going on round corners), the pieces of the red line and the layers of the red and white stripe behind it, each with its own opacity (fading towards the ends and the back), the bands counted from the start of each edge so that they stay in place. The scene draws them on the ground with the opacity by distance (`proximityAlpha`: full within 0.25 tile widths, gone from 1.5). The state of the test hook has `walls`, the opacity of each marked wall.

**Tile animations** (GAME-35, world format version 3): an image-collection tile with a Tiled `animation` plays it on its tile objects, e.g. a fountain. `map-model.ts` reads the frames (the texture key of each frame's tile and its duration) into the tile's `TileImage.animation`; `world-data.ts` loads the frame pictures too; `tile-animation.ts` (pure, tested) decides which frame shows, the same for all objects of a map and looping from the moment the map is entered, and `GameScene` swaps the texture of the drawn picture. With `prefers-reduced-motion` the objects stand on their first frame. The state of the test hook has `tileAnimation` with the number of animated objects and the frame each shows.

**Sound** (GAME-48, MAP-27, world format version 3): `map-model.ts` reads the `sound` points (`file`, `radius`, `loop`, `volume`) and the map properties `music` and `musicVolume` into `ParsedMap.sounds` and `ParsedMap.music`; `world-data.ts` resolves each named MP3 (`LoadedWorld.audio`). `sound-mix.ts` (pure, tested) holds the rules: the distance on the ground in tiles (the `radius` is a number of tiles), the gain falling linearly from the sound's `volume` to 0 at its radius, a sound that does not loop starting on each entry into its range, and music playing on through a change of map when the next map names the same file. A collectible may carry the sound of its pickup (`ClickableArea.collectible.sound`); `GameScene.#collect` calls `GameAudio.playPickup`, which plays it once at its volume. `game-audio.ts` plays them with Web Audio: one `AudioContext` for the page, created when sound is first turned on, and one `GameAudio` per game (it outlives the scene's restarts). The host turns it on and off and hushes it under a page with `setGameSound(game, { on, hushed })`, and calls `unlockGameSound()` inside the click that turns it on (iOS starts a context only there); `@zappaloo/game-engine/sound` exports it without Phaser, for the app's main bundle. The scene calls `enter` when the veil comes down, `leave` when a portal is taken and `update` every frame with the player's feet. Phaser's own sound is off (`audio.noAudio`). Only one music track plays on the page: the newest game owns it. `createGame` wraps `game.destroy` so that the sound stops at once and a loop asleep behind a page wakes for Phaser's teardown (`wakeToFinish`). On a portal the music that plays on dips to `MUSIC_DIP` (10 %) within the white-out and comes back over the flash of the entry. The state of the test hook has `sound`: on, audible, the music, each sound's gain and whether it plays, and the decoded files.

**Tall terrain tiles** (MAP-32, world format version 4): a tile taller than the map's tile (a sheet tile of up to 8 times the height, or a tall image-collection tile) is drawn bottom-aligned on its grid cell, as Tiled does. Phaser draws a tile from the top of its cell minus the tileset's `tileOffset.y`, so `tall-tiles.ts` (`alignTallTiles`) sets that offset to the extra height when the layers are built; the silhouettes of figures behind Foreground layers read the same offset, and `isoCullWithTallTiles` (`iso-cull.ts`) keeps a tile until its picture, which reaches up above its cell, leaves the view. Tile layers are still not sorted with figures: within one layer the cells are drawn from far to near, a layer above covers one below, and a cliff in a Ground layer lies under the figures. `getGameTallTiles` reports the pictures' bounds for the e2e test.

**Atlases** (MAP-30): the host passes `prepareWorld` the public world, the maps and the atlas index (`atlas`, the file `atlas/v<n>/index.json` of the import, which the server or the preview builds), and `resolveAsset` for every path. The index replaces the figures' and the bird's metadata files: it holds their frame lists and the rectangle of every packed picture. `LoadedWorld.atlases` lists the pages a picture of the world uses; `pictures.ts` registers each packed picture as a frame of its page's texture (`atlas:<file>`) under its own texture key, so the figures, NPCs, guests, the bird, collection tiles in tile layers, tile objects and tile animations draw from the pages, and a picture that is not packed (a sheet tileset, one larger than a page) stays a texture of its own.

**Collectibles** (GAME-47, MAP-25, ACH-04, world format version 3): `collectible` tile objects are read into `ParsedMap.collectibles`; the host passes the items already found as `collected` (`map/object`), which are not drawn. A tap or Enter walks to an item, walking onto it picks it up (`collectibleUnder`); the scene removes it, plays its pickup sound, flies a copy to the middle of the view and bursts it (`pickup-burst.ts`), and calls the host's `onCollect` at once (the app stores the find) and `onCollectEnd` when the burst's last sparkle has faded (the app shows an achievement's card then). `setGamePlayerHeld(game, held)` keeps the figure from walking while the host shows such a card. The game preview keeps pickups for the running game only.

**Quests** (QST-04, QST-06): the host passes `hidden` (`map/object`), the collectibles of quests the guest has not reached; they are not drawn and cannot be picked up, and their ring effects wait. `applyQuestChanges(game, { shown, npcs })` takes what the server's answer to a find or a talk lists: the `shown` items appear on the running map without an effect (and are removed from `hidden`, so a map built later has them), and for each changed NPC the world's `actions` and `npcs` entries are replaced or removed. NPCs read both from the world each time (`NpcCrowd`), so an NPC becomes tappable, named and greeting by its new dialogue at once. The game preview has no quests: its `hidden` is empty.

**Loading animation** (GAME-50, MAP-29): the veil of a map change is a DOM element over the canvas (`loading-overlay.ts`), so a scene restart does not touch it; it shows the world's PNG frames, animated by the compositor with opacity keyframes (they keep moving while the map is built in one block), or the still image with `prefers-reduced-motion`, and stays at least two seconds.

**Frame rate** (GAME-27, GAME-51): the canvas has a pixel ratio of 1 (`MAX_PIXEL_RATIO`); the game runs at most `FULL_FPS` (50) while the player acts and `IDLE_FPS` (20) otherwise (`frame-pacing.ts`, through Phaser's frame limit, changed in a microtask after a frame), and every step gets the real time since the last one (`frame-clock.ts`, which wraps `game.step`), so the figures move at the same speed at every rate. Tweens keep Phaser's own wall clock. The ground layers, pictures and glows outside the view are culled (`iso-cull.ts`, `view-culling.ts`, `glow-culling.ts`). With `?debug=frames` on the dev server, the diagnostics overlay and the switches of `debug-switches.ts` (`&off=…`, `&ratio=…`) help to measure on a device.

**Guest figures** (PRES-01, PRES-02): the host gives the engine `guests` (id, name, figure id). Each guest walks on the map that the hash of its id picks among the maps with a wander area (`guestMapOf`), to random reachable points of the wander areas, at a quarter of the player's speed (`GUEST_SPEED_FACTOR`), and waits 3–8 s between walks. The name tag is drawn above the figure. A guest within 0.8 tile widths of the player stands still, turns to them and opens a speech bubble (HTML over the canvas, like the edge indicators; PRES-10): picture or initials, name, badge, greeting and line (`greeting`, `badge`, `line`, `photo` of the guest, and `guestPhoto` for the picture's address). Of bubbles that would overlap only the nearest figure's is shown; a click or tap pins a bubble, which keeps its figure standing until the cross closes it. The preview passes `sampleGuests(world)`.

The preview's **Collision**, **Border**, **Spawn**, and **Portal** guides
visualize gameplay geometry. Renderer geometry and package constraints are
covered by independent engine and validator tests; no Tiled executable is
required in Zappaloo.
