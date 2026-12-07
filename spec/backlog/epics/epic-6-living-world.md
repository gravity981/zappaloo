# Epic 6 – Living World

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Living-world pilot | 5 | `feature/epic-6-living-world` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

The world comes alive: the figures of the attending guests wander the maps and introduce themselves in speech bubbles, the table finder shows where everybody sits, NPCs walk their rounds and call out to the player, fountains splash, cloud shadows and birds pass by, and fog at the border tells the player that here the world ends. Refined further on 2026-11-18 with the findings from the prototype world (stories 6e – 6i).

Stories marked **Tiled world project** need changes in the external project that makes the world package (maps, tilesets, figures). Those changes are made there, built into a world package and checked with `zappaloo validate` and the game preview; the story names what the package must contain so that it can be tested.

**Before the epic starts:**
- Seating plan of the first event, at least as test data.
- For 6e – 6h: a world package of format version 3 from the Tiled world project with a border, a bird, an animated fountain and at least one NPC with a path and a wave animation (can be made while 6e – 6g are built; the test world of the repository covers the tests).

**Status ready (2026-11-18):** the project owner confirmed the preconditions: the seating plan is test data, the world package of format version 3 is confirmed, epic 5 is done.

**Decisions** (2026-11-18, with the project owner):
1. **World format version 3.** World format version 2 is released (v2.0.0). NPCs, the tier `npc`, the wave animation, tile animations, the map switches and the bird change the format, so they come as format version 3. The platform keeps reading version 2 packages unchanged (sw-architecture.md 14.4).
2. **Fog** lies along the map's `border` polygon: inside it the view is clear; outside it the fog thickens over about 2 tiles and then covers everything, foreground layers included. A map without a border has no fog.
3. **Cloud shadows** are soft, translucent dark shapes drawn by the engine over the ground and the objects. They all drift from left to right at random heights; each starts outside the map's boundary and disappears when it has crossed the other side.
4. **Birds:** a small flock crosses the view every 20–60 s, above everything. The first iteration has one kind of bird. It comes from the world package with the same file structure as a figure (PixelLab metadata with standing poses and an animation, played at 8 frames per second); without a bird, there are no birds.
5. **Switches:** map properties `clouds`, `birds` and `fog`, each on by default, so an indoor map turns them off. With `prefers-reduced-motion` no clouds or birds move; the fog stays.
6. **Animated tile objects:** Tiled's tile animation (frames from the same tileset, each with a duration) on image-collection tiles, played on tile objects, e.g. the fountain of the prototype world. Tile-layer animation is not supported.
7. **NPCs in Tiled:** a point object with `type = npc` in the gameplay (Props) object layer, a unique name, `figure` (a figure id), optional `label` and optional `path` (the name of a polyline on the same map). The NPC walks the path point by point at the speed of the guest figures with the walk animation, waits 3–8 s at each end and walks back; without a path it stands. NPCs don't block the player.
8. **NPC figures:** a figure with tier `npc` is used only for NPCs and never offered in the avatar editor. A figure can name an extra animation of its PixelLab metadata as its wave (`wave` in `figures.json`, e.g. `"waving"`), checked in all four directions like the walk. A standing NPC plays it once every 8–20 s.
9. **NPCs in "Erlebniswelt":** each map tab lists its NPCs with a name (the Tiled `label` until the admin changes it), the **short dialog** (one line, at most 120 characters) and the action on tap (page, dialogue, minigame or none, as for clickable objects). Stored per map and NPC name, so they survive a new world package while the names stay.
   **Portrait:** a dialogue can have an optional portrait picture, uploaded by the admin in Erlebniswelt › Dialoge, not part of the world package. It is shown on the left of the dialogue box, whichever NPC or object opens the dialogue (CNT-08).
10. **NPC speech bubble:** NPCs want attention, so an NPC's bubble with its short dialog opens from 3 tiles away, further than a guest figure's (its distance is set in 6b). The NPC stops and turns to the player. An NPC without a short dialog shows no bubble.
   **Several bubbles:** bubbles of NPCs and guest figures can be open at the same time. Of bubbles that would overlap, only the nearest figure's is shown, as with the edge indicators. This changes PRES-10, which allowed only the nearest figure's bubble (reworded 2026-11-18).
   **Game preview:** it has no short dialogs, so NPC bubbles are not shown there and are tested in the app only.
11. **Tapping an NPC** walks the player to it and runs its action, like a clickable object. An NPC does not sparkle; it glows only while the player walks to it (GAME-25), and it waits instead of walking on.
12. **Edge indicators** also point to NPCs, labelled with the NPC's name (whether an NPC has one follows the setting `showIndicator`, story 6i).
13. **Edge indicator labels** show the title of what the object opens: a page's title (Programm, Rückmeldung, Profil, or the content page's title), a dialogue's NPC name, a minigame's name. Without an action, the Tiled `label`, or the name. The game preview has no actions and keeps the label or name.
14. **Labels on objects in sight:** once an object or portal with an edge indicator comes into view, its indicator goes and its label sticks to the top of the object (the same white pill), so the player still sees what it is. Of labels that would overlap, only the nearest is shown.

## Stories

### Story 6a – Wandering figures – Done (2026-11-18)

**Tiled world project:** wander areas (`type = wander`) on the maps.
Figures of attending guests in the wander areas of one map per guest (picked at random, kept per guest); own avatar instead of own figure; simulated per device.
Decided 2026-11-18 (refinement of 6a):

- **Map pick:** derived, not stored: every device hashes the guest id (`u<user id>`, `c<companion id>`) over the maps that have at least one wander area (sorted by id), so the pick is the same everywhere. No column, no migration; a new world package with other maps may move guests.
- **Behaviour:** a figure walks to a random reachable point inside a wander area with the existing pathfinding and collisions, at a quarter of the player's speed (changed the same day) with the walk animation, waits 3–8 s and repeats. NPCs (6g) walk at the same speed (decision 7: "the speed of the guest figures").
- **Name tag:** the white pill of the edge-indicator labels above the figure's head, with the person's display name.
- **Game preview:** it has no guests, so it shows a few sample figures of the world with made-up names in the wander areas, to check areas and collisions.
- The signed-in user's companions appear as figures; only the user's own figure is replaced by the avatar.
Requirements: PRES-01, PRES-02, PRES-04, PRES-08, AVA-04.

### Story 6b – Profiles – Done (2026-11-18)

Mock screens: `profile`, `onboard-profile`, `admin-settings` (relation list), `admin-users` (profile section, drawn in this story).
Split on 2026-11-18 (with the project owner): the speech bubble in the game is story 6b2.
- Profile photo, greeting and "How I know the couple" (a list option and a free line) per person, the guest and each approved companion; the profile card "So sehen dich andere" with the bubble preview and the step "Sag hallo" of the first entry (GAME-13).
- **Photo:** processed on the server with `sharp` (sw-architecture.md 25): JPEG, PNG and WebP are accepted (HEIC comes with the contribution pipeline of epic 9: sharp's prebuilt binaries cannot decode it, and a phone's browser converts it to JPEG when it is picked), the picture is cropped to a square, shrunk to 256 px, re-encoded as WebP and stripped of EXIF and GPS data. The pipeline is the one epic 9 reuses. The processed picture (a few kilobytes) is stored as a BLOB in the table `profiles`, so account deletion and backups need no file handling.
- **Limits:** greeting 80 characters, the free line 60. The relation list is edited by the admin in Einstellungen and starts with the six wedding defaults of the mock (Familie Braut, Familie Bräutigam, Freunde Braut, Freunde Bräutigam, Freunde beider, Arbeit).
- **Admin removal** (PRES-14): the account panel in Konten gets a section "Profil" per person with the photo, the greeting and the lines, each with a button to remove it, audited with ids only. The mock `admin-users` gets the section in this story.
Requirements: PRES-09, PRES-13, PRES-14, PRES-15.
Re-verified: GAME-13.

### Story 6b2 – Speech bubble – Done (2026-11-18)

Mock screen: `game`.
- The speech bubble of a guest figure opens automatically when the player comes close; the figure stops and turns to the player. Several bubbles can be open at once; of bubbles that would overlap, only the nearest figure's is shown (decision 10). A click or tap pins a bubble until it is closed.
Decided 2026-11-18 (refinement of 6b2):

- **Distance:** a guest figure's bubble opens when the player is within 0.8 tile widths (NPCs: 3, story 6h; changed from 2 to 1.5 and then to 0.8 on 2026-11-18 at the project owner's request) and closes when the player is further than 1.1. A guest who wrote no greeting shows the default "Hallo 🙂", which the host supplies in its language (the engine has no words of its own); the profile's preview shows it too.
- **Pinned:** a click or tap on a bubble pins it; the figure keeps standing and the bubble stays open, wherever the player walks, until its cross closes it; the figure then strolls on.
- **Content:** the bubble shows the picture (or the initials), the name, the chosen relation as a badge, the greeting and the free line. `GET /api/world/guests` carries them (greeting, badge, line, version of the photo); the photo is served at `GET /api/world/guests/:key/photo`, signed in and with world access only, for attending guests only.
- **Drawing:** an HTML layer over the canvas like the edge indicators (crisp text, a real button for the cross), placed above the figure's head and kept inside the view.
- **Game preview:** its sample guests carry a made-up greeting and badge, no photo.
Requirements: PRES-10.

### Story 6c – Seating plan and table finder – Done (2026-11-18)

**Tiled world project:** clickable objects (e.g. the tables) with `action = page`, `page = seating`. The world has no seats.
Mock screens: `admin-seating`, `seating`, `game-table`. Decided 2026-11-18 (refinement of 6c), simplified by the project owner twice: no seat placement and no wayfinding in the game, and no seats or tables in the game world at all.
- **Tables:** made by the admin in the Sitzplan, each with a name and a number of places. Only the table counts, not where at a table somebody sits (that is managed outside Zappaloo). The server refuses more persons than places (`409 table_full`); a deleted table leaves its persons without a table.
- **Seating plan** (Sitzplan, new admin page): persons who attend (guests and approved companions) are placed on tables by drag and drop, or by tapping a person and then a table for touch screens; a companion follows the guest's table until the admin places them elsewhere; the date from which guests see the plan is set on the page (without a date the plan stays hidden).
- **Table finder:** the page `seating` ("Wo sitze ich?"): the guest's table (name, places) and the tablemates with photo, greeting and badge, no seat. It is a built-in page like `programme`, `rsvp` and `profile`: clickable objects can open it (Tiled preset or the admin's assignment) and the website has `/seating` under Mehr and, on the event day, a card on the start page. Before the visibility date it shows a notice with the date.
- The photos of tablemates are served at `GET /api/seating/photo/:key`, only for the viewer's own tablemates.
- The `seat` object type is not used any more: format version 2 still accepts and ignores it, format version 3 drops it (story 6e).
Requirements: PRES-05, PRES-06, PRES-07, PRES-12.

### Story 6d – Dialogues – Done (2026-11-18)

Mock screen: `admin-world` (variant "Dialoge"). Moved here from 5g on 2026-11-17. Decided 2026-11-18 (refinement of 6d):
- **Data:** a dialogue has an id (`a–z 0–9 -`, 1–40 characters, the `contentId` of Tiled presets), the NPC's name (1–60 characters), 1–30 lines in Markdown (each 1–500 characters) and an optional portrait. It is stored in the database, not in the world package.
- **Admin:** Erlebniswelt gets the tab "Dialoge" (admins only): the list (name, id, number of lines, "nicht verwendet" or the objects that show it), the editor (name, id, lines that can be moved and removed, a preview, "Verwendet von", the portrait upload, "Speichern", "Dialog löschen" held for four seconds). Deleting is refused while an object shows the dialogue and names the objects (`409 dialogue_in_use`); changing the id keeps the assignments (the admin's assignments follow; presets in Tiled files that name the old id point to nothing and warn, MAP-08). Audited with ids only.
- **The action `dialog`:** a dialogue box at the bottom of the game, over the paused game: the portrait on the left, the NPC's name, the line, "n / m · Tippen für weiter". A tap, Enter or Space goes on, the last one closes it; a cross or Escape closes it at once; the game goes on at the same spot. The lines are Markdown, sanitised as on the website. The dialogues the admin can pick for a clickable object and the `preset_missing` warning start working with real data.
- **Portrait (CNT-08):** JPEG, PNG or WebP, at most 1 MB and 512 pixels per side, checked by content and kept as uploaded, so pixel art stays crisp; shown in a fixed square box, small pictures scaled without smoothing. Not part of the world package; it is shown whichever NPC or object opens the dialogue.
Requirements: CNT-02 (the dialogue and NPC text part; albums follow in story 9d), CNT-03 (completing it), CNT-08.

### Story 6e – World format version 3 and atmosphere – Done (2026-11-18)

**Tiled world project:** `formatVersion: 3`; `border` polygons where the fog shall lie (the outer border of the map is the edge of the world); the map properties `clouds`, `birds`, `fog` where an effect is off; one bird in `ambient/bird/`.
Mock screen: `game` (atmosphere only as a note). Decided 2026-11-18 (refinement of 6e):
- **Format reading:** the platform reads versions 2 and 3 (as decision 1, unlike the theme format which reads its newest version only); each package is checked against the layout and the rules of its own version; the definitions of both versions are kept (`world-v2.ts`, `world-v3.ts`), with their own JSON Schemas (`schemas/world-*.v3.schema.json`) and format documents. Version 3 drops the type `seat`. 14.4 and 19.7 say so.
- **Bird:** `ambient/bird/metadata.json` is a PixelLab metadata file like a figure's; the animation `flying` is needed for `east` and `west` (`south` and `north` are checked when there), 1–16 frames per direction, played at 8 frames per second; frames of 8–256 pixels; every file of `ambient/` must be named. Without it there are no birds. A flock flies to the left or to the right (random), 3–5 birds, every 20–60 s, at a random height of the view.
- **Cloud shadows:** faint (at most 13 % dark) and soft, squashed to the 2 : 1 of the ground plane, drawn over the ground, the objects and the figures, below the fog. The project owner doubted how a flat shadow looks over buildings; it was decided to keep faint, soft shadows and to check them on the real world.
- **Reduced motion:** cloud shadows and birds are not shown at all; the fog stays.
- **Fog colour:** a light mist (223, 230, 233), the same on every map.
- **In the app and in the game preview:** the engine draws the atmosphere; the preview loads the bird from the local package.
- World format version 3 (`shared/src/packages/world-v3.ts`, JSON Schemas, format document, `zappaloo validate`, test world in both versions); version 2 stays readable. Its fields come with this story and 6f – 6g. Version 3 drops the object type `seat` (the seating plan lives in Zappaloo, story 6c).
- Fog along the border, cloud shadows, birds, the map switches, reduced motion; in the app and the game preview.
Requirements: MAP-20, GAME-31, GAME-32, GAME-34 (the fog requirement was withdrawn in story 6.4q).

### Story 6f – Animated tile objects – Done (2026-11-18)

**Tiled world project:** the animation of the fountain (and other animated props) in its image-collection tileset.
- The validator reads tile animations of image-collection tiles in format version 3 (frames are tiles of the same tileset, each with a duration); the engine plays them on tile objects, in step for all objects on a map. Format version 2 keeps refusing them.
- **Decided 2026-11-18 (with the project owner):** every frame has the size of the animated tile's own picture (an error otherwise), so the object does not jump and its guides stay valid; with `prefers-reduced-motion` the object stands on its first frame; the guides, sparkles and glow follow the first frame. A tile animation is 1 to 32 frames of 20 to 10 000 ms each.
Requirements: GAME-35.

### Story 6g – NPCs in the world – Done (2026-11-19)

**Tiled world project:** `npc` objects with `figure`, `label` and `path` polylines; NPC figures with tier `npc` and a wave animation.
Mock screen: `game`.
- Object type `npc`, polylines as paths, tier `npc`, `wave`; NPCs walk their paths, stand and wave, in the app and the game preview; tapping walks to them with the glow, no sparkle.
- **Decided 2026-11-18 (with the project owner):**
  - **Paths:** a path is a polyline object with `type = path` and a unique name; the NPC's `path` names it. The NPC starts at the polyline's first point, so its own point matters only for an NPC without a path. A name that is no path, a polyline of fewer than 2 points, or an unknown `figure` is an error; a path no NPC names is a warning.
  - **Figures:** an NPC may use any figure of the world, not only those with tier `npc`; the tier `npc` only keeps a figure out of the avatar editor and out of the guests' figures. The tier `npc` and `wave` exist in format version 3 only.
  - **Action:** an NPC takes the optional preset properties of a clickable object (`action`, `page`, `contentId`, `minigameId`) and the same assignment by `<map>/<name>`, so 6h only adds the short dialog and the admin list. An NPC without an action is not tappable: a tap on it is a tap on the ground. NPC names share the namespace of the spawn points, portals and clickable objects.
  - **Facing:** a standing NPC without a path faces south, one on a path the way it last walked; the wave plays in that direction. A figure without `wave` just stands, no error.
Requirements: GAME-36, GAME-38.
Re-verified: GAME-25, AVA-01.

### Story 6h – NPCs in Erlebniswelt: name, short dialog, action – Done (2026-11-19)

Mock screens: `admin-world` (NPC list), `game` (NPC bubble).
- The NPC list per map in Erlebniswelt with name, short dialog and action, audited; the NPC bubble from 3 tiles, several bubbles with the overlap rule; edge indicators for NPCs with an action.
- **Decided 2026-11-18 (with the project owner):**
  - **Tap on a bubble:** a tap or click on an NPC's open bubble does what a tap on the NPC does: the player walks to it and its action runs. An NPC without an action behaves like a guest figure: the tap pins the bubble until its cross is used.
  - **Picture:** the circle of the bubble shows the portrait of the NPC's dialogue when its effective action is a dialogue that has a portrait (CNT-08), otherwise the initials of the NPC's name.
  - **Admin:** each map's card "NPCs" lies below its objects in the tab Objekte & Portale: one block per NPC with name, short dialog (counter, 120 characters), the action select (live at once, like an object's) and a button "Speichern" for the two texts. The UX mock `admin-world` gets the card in the same story.
  - **Details I settled:** the name is the admin's, else the Tiled `label`, else the object name; it labels the bubble and the edge indicator. An NPC's bubble opens within 3 tiles and closes beyond 3.5. The edge indicator of an NPC follows it and a tap on it walks to the NPC. The NPC's texts are stored per map and NPC name in the table `world_npcs` and the audit entry names the map and the NPC only; the action is the one of `world_object_actions`.
Requirements: MAP-21, GAME-37, GAME-39.
Re-verified: PRES-10, CNT-03, GAME-26.

### Story 6i – Labels: title of the action, on objects in sight – Done (2026-11-19)

Mock screen: `game`.
- The app gives the engine the title of what each object opens; the preview keeps the label or name.
- Once an object or portal with an indicator is in view, its label sticks to the top of the object; the overlap rule of the indicators applies.
- **Decided 2026-11-18 (with the project owner):**
  - **NPCs** with an action get the label too, but not while their speech bubble is open (the bubble names them). NPCs keep their indicator (GAME-39) whatever their action is.
  - **Titles:** the dialogue part of GAME-40 dropped: the title is that of a page; a minigame has no name yet (stage 7), and an object without a title keeps its label or name.
  - **Taps go through** the in-sight label to what lies beneath; the label of an edge indicator stays part of its touch area.
  - **`showIndicator`:** whether a clickable object or NPC has an edge indicator and a label depends only on this setting (decided 2026-11-19), on by default, also for an easter egg, an object without an action, an object that shows a dialogue and an NPC without an action. The admin turns it off per object and NPC in Objekte & Portale (a checkbox per object and per NPC block) for less important information or surprises. Stored as the objects where it is off in `world_hidden_indicators` (migration `0034`), public as `indicators` in `GET /api/world`. This replaces the earlier rule that dialogue objects, easter eggs and objects without an action have none.
Requirements: GAME-40, GAME-41.
Re-verified: GAME-26.

## Report

### Epic report (2026-11-19)

**Summary:** the game world is alive: the figures of the attending guests wander the maps and introduce themselves in speech bubbles, guests find their table and tablemates (the admin makes the tables in the backend; the world has no seats), NPCs walk their paths, wave, talk and open pages, and the world has fog at its border, cloud shadows, birds and animated props such as fountains. Admins write dialogues with portraits, give NPCs a name, a short dialog and an action, and can turn the edge indicator and label of any object or NPC off. Objects and NPCs in sight carry a label named by the page they open, and the admin decides per object and NPC whether it shows an indicator and label.

**Stories:**
- 6a Wandering figures – done.
- 6b Profiles – done (split: 6b, and 6b2 the speech bubble).
- 6b2 Speech bubble – done.
- 6c Seating plan and table finder – changed: the seating plan is made entirely in the backend (tables with a name and places, persons placed on a table), the world has no seats, and the table finder shows the guest's table and tablemates.
- 6d Dialogues – done.
- 6e World format version 3 and atmosphere – done (fog, cloud shadows, birds, map switches).
- 6f Animated tile objects – done.
- 6g NPCs in the world – done.
- 6h NPCs in Erlebniswelt: name, short dialog, action – done, with the bubble, several bubbles and the NPC edge indicators.
- 6i Labels: title of the action, on objects in sight – changed: the setting `showIndicator` (on by default) alone decides whether an object or NPC has an edge indicator and a label, and the admin sets it per object and NPC (new, asked for during the story).

**Requirements:** 28 of 28 planned for this epic implemented, all with passing tests (requirement report). Overall: 233 of 292 active requirements implemented (223 pass in the report; the rest are requirements whose only tests are the deploy tests, which run on CI only and show stale results here), 59 not yet implemented.

**Tests:** Vitest 1655 passed, 0 failed (159 files). Playwright 103 passed, 0 failed, 105 skipped (tests that restrict themselves to one project) over desktop and mobile, Chromium and WebKit. The deployment test (`npm run test:deploy`) runs on CI only and was not run; the requirement report therefore still shows the old deploy results as errors (OPS-02, OPS-05, OPS-13, OPS-15, OPS-16, ACC-05, ACC-11, ACC-14, CFG-02, CFG-07, SEC-01), as in earlier epics. Lint, typecheck and the migration check are clean. No manual checks were done on real art: the fog, cloud shadows (overlay variant, the owner tests on the real world), birds, fountain and NPCs were seen only with the generated test world.

**Spec changes and deviations:**
- World format version 3 is read together with version 2 (decision 1): it adds the map switches, the bird, tile animations, NPCs with paths, the figure tier `npc` and the wave, and drops the type `seat`. The theme format keeps reading the newest version only.
- The seating plan lives in the backend only; the world has no seats and the exact seat is not managed in Zappaloo (decided 2026-11-18).
- Whether an object or NPC has an edge indicator and a label depends only on its setting `showIndicator` (on by default; GAME-26, GAME-39, GAME-41). The earlier exclusions (easter eggs, objects without an action) are gone, so they show both unless the admin turns them off. The dialogue part of GAME-40 dropped; the title is a page's.
- New setting `showIndicator` for the indicator and label of an object or NPC (GAME-26, GAME-39, GAME-41): table `world_hidden_indicators`. It alone decides, so easter eggs and objects without an action now show them unless turned off (this replaces the earlier exclusions).
- New tables and migrations 0028 – 0034: profiles and relation options, seating, dialogues with portraits, NPC texts (`world_npcs`), hidden indicators.
- The edge indicators and the speech bubbles were not actually hidden while a page is open (their inline `display` beat the `hidden` attribute); fixed in 6h (GAME-11).
- Older e2e tests were repaired along the way: the first-entry test after the profile step, the dialogue and bubble tests whose retry loops clicked again after the target had opened, GAME-09, which no longer asserts a distance that depends on the machine's frame rate but the direction and that the player moved, and the DATA-02 table list.
- Mock and UX decisions: `spec/mocks/` has the NPC card, the indicator column and the notes for NPC bubbles and labels.

**Remaining requirements by epic:** epic 1 → 1, epic 7 → 30, epic 8 → 22, epic 9 → 2, epic 10 → 4 (from the requirement report; the others have 0). Requirements of unplanned groups on the list: SEC-04, which has passing tests but is still on the "not yet implemented" list (a leftover of an earlier epic, not changed here).

**Waiting on the project owner:**
- The release point "Living-world pilot" (first planned as "Opening", renamed 2026-11-19) follows epic 6.1, which was inserted after this epic. This release carries world format 3, eleven new migrations (0024 – 0034 since v2.0.0) and the new admin screens; the world package of the Tiled project needs `formatVersion: 3`, borders at the world's edge, an optional bird in `ambient/bird/`, NPCs with figures and paths, a figure of the tier `npc` with a `wave`, and a fountain animation, to see the epic's effects on the real world.
- Tell me whether the cloud shadows should stay an overlay or lie on the ground only (they are an overlay today); the real-world screenshots comparing the two were offered, not made.
- Art and content for the real world: the NPCs' names, short dialogs and dialogues with portraits, and the programme/table plan data.

**Risks and notes:**
- The e2e test PRES-10 (guest bubble) failed now and then in whole-file runs and passed alone and on re-runs; its cause is not found. It is not tagged `@flaky`, because it depends on the world that the first test of its serial group imports and so cannot run apart. GAME-09 failed under load because the engine caps the step of a frame, which makes the walk shorter than the wall-clock hold; it now asserts direction and movement only.
- NPCs follow their polyline without searching a way round collisions; the world maker draws paths where it is free.
- NPC bubbles and short dialogs are not in the game preview.
- Edge indicators and labels are resolved by distance, so a nearer NPC can hide the indicator of an object in a small view (as seen in the GAME-26 test). Since `showIndicator` is on by default, a world with many objects shows more indicators than before; the admin turns the unimportant ones off.
