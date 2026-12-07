# Epic 6.4 – Quests and Polish

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Quests (v4.0.0) | 6.3 | `feature/epic-6.4-quests-and-polish` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-02 at the project owner's request. Guests get **quests**: a quest is a series of tasks in the game world (pick up collectibles, talk to NPCs), NPCs say something different as a guest gets further (quest-driven dialogues), and a completed quest unlocks an achievement (3.9). Next to it, the epic polishes the website and the game world, and takes the open follow-ups of the review of epic 6.2.

**Starting point** (2026-12-02). Achievements exist since story 6.2j with one trigger, a complete collectible set (ACH-02, ACH-03); their tables `achievement_unlocks` and `achievement_texts` take ids of any feature. Collectible finds are stored per account (`world_collectible_finds`, GAME-47). Dialogues are admin content (CNT-02, 14.4), and an NPC shows the dialogue of its action (MAP-21, GAME-37, GAME-38); the server does not learn when a guest opens a dialogue. Nothing in the spec defines quests or "special" NPCs. The treasure hunt (3.7, epic 10) is a different feature: QR codes at the venue.

**Before the epic starts:**
- Epic 6.3 is done (it adds migration `0040`; this epic adds migrations of its own, so they are not built in parallel). Done: merged 2026-12-02 (pull request #28).
- The project owner gives the list of the website polish and game-world tweaks (done 2026-12-02: stories 6.4h – 6.4l).
- The project owner confirms the stories below (done 2026-12-02: set to ready).

**Decisions** (2026-12-02, with the project owner):
1. **One epic for quests and polish**, titled "Quests and polish". The first idea, an achievement for talking to all "special" NPCs marked by the admin, became the quest system: such an achievement is a quest whose tasks are talks, and no "special" flag is needed.
2. **Release:** the **Quests** release, v4.0.0, together with epic 6.3, whose removal of world format 2 makes it a major version (decided 2026-12-02; the Living-world pilot was v3.0.0, after epic 6.2). This epic raises the world package to format version 4 (decision 10), so the major version has a second reason.
3. **Quests are defined in the admin area**, in a new tab "Quests" of Erlebniswelt, not in the world package. Tasks name collectibles and NPCs by map id and object name, like the actions of objects and NPCs (MAP-15, MAP-21). No world format version changes.
4. **A quest is a series of stages, each with one or more tasks** (changed 2026-12-02, the project owner: the editor is built like the event schedule, a card per stage with its tasks; the first version had a flat list of tasks and a mark "after the others"). The tasks of a stage count in any order; a stage is done when all its tasks are done, and the next stage becomes current then; the quest is complete when its last stage is done. A quest without a start (decision 11) is active from the beginning: its first stage is current, and a task done before the quest existed counts. A **find** counts whenever it was made (a pickup cannot be repeated, GAME-47); a **talk** counts only when it was made after its stage became current (decision 16; in the first stage of a quest without a start, any talk). The collectibles of a stage are hidden until it is current (decision 11), so a find earlier than its stage can only be one made before the quest existed.
5. **A guest talks to an NPC when its dialogue opens** in the game (by a tap on the NPC or on its greeting bubble). Reaching the end of the dialogue is not needed; coming near (the greeting bubble) does not count.
6. **Quest-driven dialogues are stages of the quest.** Per quest a guest is "not started" (only in a quest with a start), in stage 1 … n, or "complete". Per stage the admin can pick, for an NPC, the dialogue it shows instead of its normal action, or the normal action itself (decision 12); what a guest has done within a stage (the first of two rings) changes nothing. A stage has an **optional name** (decided 2026-12-02, the project owner) that only the admin sees; empty shows "Stufe 1", "Stufe 2", …. A quest may have no stage dialogues at all (e.g. "talk to all the special NPCs"). The groom's quest: "not started" ("I lost the rings!", which starts the quest), stage 1 "Ringe suchen" (ring A and ring B, in any order), stage 2 "Ringe zurückbringen" (talk to the groom), complete.
7. **Several quests with a dialogue for the same NPC:** unfinished quests come first, in the order of the tab "Quests", then the completed ones in that order; without any entry, the NPC runs its normal action. A completed quest's dialogue stays (decision 12) but does not block a later quest with the same NPC. The first quest in this order whose entry is a dialogue decides; an entry "normal action" lets go of the NPC (decision 17).
8. **Guests see nothing of quests outside the dialogues**: no quest log and no progress. The quest's achievement is listed in "Erfolge" like every achievement (ACH-01): locked and greyed out with its hint until the quest is complete.
9. **The 6.2 review's follow-ups** 9 – 12 and 16 (epic 6.2, report) are taken into this epic (story 6.4e).
10. **World format version 4** (decided 2026-12-02, replacing the first idea of an exception that kept tall terrain tiles in format 3): the epic raises the world package to format version 4, which holds the changes of stories 6.4f and 6.4f.2: tall terrain tiles (sheet tiles as wide as the world's tile and a whole multiple of its height; height levels, a plateau a guest walks on, are not part of it) and the flyers (decision 15a). The platform reads **format 4 only**, like the theme package (19.7): a package of version 3 is refused, a migration removes an imported world of version 3 (as 6.3b did for version 2), and no version-3 schema stays attached to the release. v3.0.0 refuses a version-4 package. Because of this, the exception for tall tiles in 14.4 and MAP-32 goes away: the rule that a released format version is not extended in place holds.
11. **A quest can start with a talk, and its items stay hidden until then** (asked by the project owner: a guest who picks up a ring before meeting the groom would break the dialogue). A quest has an optional start: talking to a chosen NPC. The collectibles of a quest with a start are not shown and cannot be picked up until the guest has started it; the map files keep them for every guest, and the server lists them as hidden in the guest's world and refuses a find (worded 2026-12-06 in story 6.4u, as built in 6.4a). When the start talk is stored, they appear **silently**, without an effect, also on the map the guest is on. **The same holds for every stage** (decided 2026-12-02, the project owner): the collectibles of a stage are hidden until it is current, and appear silently when the previous stage is done; the first stage's are shown from the start (or from the beginning). A collectible belongs to at most one quest. The game preview shows every item. Considered and rejected: a dialogue per combination of tasks done (6 or more dialogues per NPC, a matrix in the editor), items that are visible but cannot be picked up before the start (looks like a bug), and items of all stages visible from the start (a guest could be a stage ahead and skip a dialogue).
12. **A stage dialogue stays until a later stage names another one, also after the quest is complete** (asked by the project owner: the groom must not fall back to "I lost the rings!"). An NPC follows the highest stage at or below the guest's stage that has an **entry** for it: a dialogue, or **"normal action"** (the NPC's action of the Objekte tab, whatever it is; a later change there follows at once). A stage without an entry keeps the one before; only an NPC for which no such stage has an entry runs its normal action. So the admin writes the groom's "not started" dialogue as a stage of the quest, not as his normal action, and his "complete" dialogue stays for good; and the priest, who has a dialogue assigned in Objekte, gets "normal action" at the stage "complete" to be himself again (decided 2026-12-02, the project owner; without the entry the assigned dialogue could never be shown again after the quest's first stage dialogue, and re-picking the same dialogue would not follow a change in Objekte). Considered and rejected: naming the assigned dialogue again in the last stage (copies it, and does not work when the normal action is a page or a minigame).
13. **Dialogue portraits get a list of their own** (story 6.4g), like places for pages (CNT-07): a new tab "Porträts" in Erlebniswelt next to "Dialoge", where the admin uploads and names portraits; a dialogue picks one or none, so one portrait serves several dialogues (e.g. the groom's stage dialogues) and can be reassigned. A migration moves the existing portraits into the list, named after the dialogue's figure name, and merges identical pictures into one portrait.
14. **The polish list** (2026-12-02, the project owner's list, stories 6.4h – 6.4l):
    - **Guest dialogue** (6.4h): a tap on a guest's speech bubble opens a dialogue like an NPC's, taller, with a large profile photo; a tap anywhere closes it. It replaces the pinned bubble and its cross (PRES-10 changed).
    - **RSVP:** the title of the wizard's last step becomes "Sonstiges" (6.4i), because it fits whatever the step holds, also when the song wish is off.
    - **Instruction texts** (6.4j): all of them, guest and admin (about 210 `hint` and `muted` texts), each with a shorter proposal, on a private review page where the project owner approves, edits or rejects each one; only then are they changed.
    - **Link preview** (6.4k): the server writes the event's name and the app icon into the page it sends; no description (WEB-16).
    - **App name** (6.4l): a field "App-Name" in Einstellungen, at most 12 characters, empty = the event's name cut to 12 characters as today (PWA-08).
15. **Achievements get an editor of their own, and a trigger links each one to what unlocks it** (2026-12-02, the project owner, stories 6.4d.1 – 6.4d.3). Until now every collectible set was an achievement automatically (ACH-03); the wedding rings should be a quest's reward instead, not a set's, while the tab "Sammelobjekte" stays as it is.
    - **The editor** is its own admin entry "Erfolge" (not a tab of Erlebniswelt, because later triggers come from other features): a list of achievements in an order the admin changes, each with icon, title, text and hint, and **exactly one trigger**: a complete collectible set or a completed quest for now, later more (the first minigame played, treasures of the hunt, the first snapshot or keepsake uploaded; 3.9). A set or a quest is the trigger of at most one achievement. An achievement whose trigger points to nothing (a set the active package no longer has, a deleted quest) is not shown to guests and is marked in the editor. Nothing is an achievement automatically any more.
    - **Migration:** every set that is an achievement today becomes an achievement of the editor linked to that set, with the admin's title, text and hint (or the set's label) and the set's icon copied as its icon; the stored unlocks stay valid. The project owner then deletes the rings' achievement and links a new one to the rings' quest.
    - **Sammelobjekte stays** (MAP-26): every set is listed as today, the rings' set too; a reset of a set's finds there also counts for the quest (its finds are gone) and locks the achievement linked to the set. Its card "Erfolge der Sätze" (the texts of ACH-05) moves into the editor.
    - **Quest progress and reset** (2026-12-02, the project owner). A quest's progress is stored per account like the finds, and a **completed quest stays completed**, also when its collectibles are reset in Sammelobjekte (3.10). A reset of a set's finds (MAP-26) and a reset of a quest (QST-07) are **separate actions**: the quest reset deletes the guest's finds of the quest's items, the stored stage (decision 16) and completion, and the unlock of the achievement linked to it, and stores a reset time for guest and quest, which makes talks before it stop counting for this quest only. **The quest decides the visibility of its collectibles**: a quest with a start hides them until it is started, whatever the set says. Considered and rejected: a quest that is complete again as soon as its items are found again after a set reset, and deleting the guest's talks, which would reset other quests too.
    - Considered and rejected: the editor as a tab of Erlebniswelt; several triggers per achievement; starting with an empty editor; hiding quest items from Sammelobjekte; and, before that the same day, removing set achievements and the tab "Sammelobjekte" altogether.
16. **Progress never goes back, and a talk counts for one stage only** (2026-12-02, the project owner, from the consistency check after story 6.4b). The talks are kept as the time of the first and the last talk per NPC (QST-03), so a new talk to an NPC of an earlier stage moved that stage's done time forward, and a guest could fall back a stage (and its items hide again). The stage a guest has reached is now stored per account with the moment it became current, written whenever a find or a talk moves it on, like the completion; a quest reset deletes it. A talk counts only when it was made **after** its stage became current, so one talk never does the tasks of two stages in a row, and the start talk is no task of the first stage. Considered and rejected: storing every talk (a row per tap), and accepting the fall-back.
17. **"Normal action" lets go of the NPC** (2026-12-02, the project owner): of several quests with an entry for the same NPC (decision 7), the first whose entry is a dialogue decides; a quest whose entry is "normal action" steps aside, so a later quest's dialogue shows, and only without one does the NPC run its normal action. Considered and rejected: "normal action" as an entry that wins like a dialogue.
18. **A quest reset does not lock a set's achievement** (2026-12-02, the project owner): when the reset (QST-07) deletes finds that completed a collectible set, the set's achievement stays unlocked, as a set reset does not undo a completed quest; each reset touches only its own achievement. Considered and rejected: locking it as a set reset (MAP-26) does.
19. **Hold to steer: toward the mouse on desktop, a joystick on touch** (2026-12-02, the project owner, story 6.4m, added after the other stories at the end of the epic). Next to the arrow keys and click or tap-to-move, a held press steers the figure directly. **Mouse:** a click released within about 250 ms stays a click (walk there, or to the object, and run its action); held longer, or moved while pressed, the figure walks toward the mouse pointer and follows it until the button is released. **Touch:** a long tap (about 300 ms) or a drag (the finger moves more than about 10 px) shows a joystick centred where the finger went down; the figure walks in the knob's direction until the finger lifts, and a short tap stays tap-to-move. Both walk at the **normal walking speed in any direction** outside a small dead zone (around the figure, or the joystick's centre), like the arrow keys. A held press steers **wherever it started**, also on an object, an NPC, a collectible or an edge indicator; only a short click or tap activates them. The timings and sizes are confirmed with the mock. Considered and rejected: every press steering at once (click-to-move only on objects), a joystick only after the hold time, a speed that follows the distance to the pointer or the knob, and a held press on an object activating it.
15a. **Flyers instead of one bird** (decided 2026-12-02, the project owner: an airplane with a banner next to the birds; world format 4, story 6.4f.2). Everything that flies through the world lives in `ambient/flyers/` (renamed from `ambient/bird/` on 2026-12-02: the folder is named by what is in it), one **subfolder per flyer** (`ambient/flyers/<name>/`). Every flight picks one flyer at random, with the schedule, speed and fixed world height of the birds today (GAME-32). A flyer is **animated** (a PixelLab `metadata.json` with the animation `flying`, as the bird today) or **still** (a single picture per direction, no metadata). It has a picture **per direction** (`east`, `west`) and flies only the directions it has one for, so a banner's text is never mirrored. The map property that switches them off is renamed from `birds` to `flyers` (default on; the project owner, 2026-12-02: the format speaks of flyers throughout), and with reduced motion nothing flies (GAME-34). Without a flyer there are no birds.
16a. **A figure tells its body and its shadow** (decided 2026-12-02, the project owner; story 6.4f.3; world format 4, which is not released yet, so no new version). `avatar/figures.json` gets two optional fields per figure: `body` (`humanoid`, the default, or `quadruped`) and `shadow` (`offsetX`, `offsetY`: whole map pixels, added to the feet position, the same in every direction). The engine draws the shadow ellipse by the body and moves it by the offset, for the player, the guests and the NPCs. Without `shadow` the global offset of today (−3, 0) applies, so a figure without the fields looks as before.
20. **Flyers along the grid, and larger, animated still flyers** (2026-12-03, from the world project's proposals 3.8 and 3.9; story 6.4o; world format 4, which is not released yet, so no new version, as in decisions 15a and 16a). The wedding plane is drawn from above at 45° and its nose points along the map's grid line, so it must fly along it, and it needs a turning propeller and a picture larger than 256 × 128. Two additive, optional extensions of the flyers: **(a)** an optional `flyer.json` in a flyer's folder, `{ "path": "level" | "grid" }` (default `level`, today's flight); with `grid` a flight follows the map's grid axis that runs downward in its direction at the slope `tileHeight / tileWidth` (`east` right and down, `west` left and down, the mirror of `east`); **(b)** a still flyer's pictures may be up to 256 × 256 px, and a direction may have a folder `east/` or `west/` of frames `0.png`, `1.png`, … (consecutive from 0, 1–16 frames of the picture size, played at 8 frames per second in a loop) in place of `east.png` or `west.png`, not both. Everything else of a still flyer stays: only the directions it has a picture or frames for, nothing mirrored, nothing flies with reduced motion (GAME-34). Considered and not taken: a free angle in degrees (no picture matches an arbitrary angle) and a path derived from the picture (not checkable).
21. **Clouds hide the ends of cliffs, and the empty background becomes mist** (2026-12-03, the project owner, story 6.4p). A cliff of tall tiles (MAP-32) shows its end: the foot of a front cliff (earth below the south edges) and the top of a rear cliff (rock above the north edges). Clouds lie over the cliffs where the end would show: **at the foot of front cliffs and at the top of rear cliffs**, so the player cannot see where a front cliff ends or how high a rear cliff goes. Front and rear cliffs sit in **different tile layers**, and the world maker marks each layer with a Tiled **layer property** `cloudbank` (`foot` or `top`); layer names stay free (decided 2026-11-29). The clouds are static and soft (the mist colour of the fog, drawn once, no per-frame work, the same with reduced motion). Beyond a cliff the map is empty, and **there is no fog there**: a map without a `border` polygon has none (GAME-33), and the maps with cliffs have none; what shows is the camera background (decision 22 makes it mist and removes the fog altogether). Considered and rejected: marking cliffs by a tile property (front and rear are layers, not tiles, in the project owner's terrain), by polylines (hand work in every map) or by the direction of the border's edges (misses cliffs inside the map).
22. **The border can be marked, there is no fog, and the background is mist** (2026-12-03, the project owner, story 6.4q; world format 4, not released, so no new format version). The object type `border` is kept and repurposed: it is the **inverse of a wall**. A wall (a `collision` polygon) cannot be entered; a border is a closed polygon that **cannot be escaped**: its outline blocks, as today, and its inside is walkable. It gets the **marker of marked walls** (MAP-28, GAME-49): an optional boolean property `visible`, and with `true` the red line and the striped band show while the player is near the outline, the band on the side away from the player, which for a border is outside. The **fog goes altogether** (GAME-33 is withdrawn, the map property `fog` is removed from format 4): nothing in the world needs it any more, because cliffs end in cloud banks (decision 21) and a border is a marked edge. What shows beyond a map's edge is the **camera background, which is the mist colour (223, 230, 233) on every map**: it costs nothing (no blending, no raster) and reads as open sky. Considered and rejected: the border as an open polyline (not asked for), renaming it `wall` (it is not a wall), a fog without alpha blending, and keeping the fog as an opt-in. Consequences: a map with a border but no cliffs or marker ends in a hard edge against mist; its world maker marks the border (`visible: true`) or puts cliffs, trees or buildings along it.

23. **Flyers can have a sound** (2026-12-06, the project owner, story 6.4s; world format 4, not released yet, so no new version, as in decisions 15a, 16a and 20). An optional `sound.mp3` in a flyer's folder (animated and still alike; an MP3 as in `audio/`, at most 3 MB) plays in a loop while the flyer is in flight, with the distance fade of the other sound sources (GAME-48: full volume at the flyer, linearly to silence at a radius; the radius is the optional `radius` of the flyer's `flyer.json`, in tiles, 1 to 64 as for a `sound` object, default 10, decided with the project owner on 2026-12-06 after a first version with a fixed radius; both fields of `flyer.json`, `path` and `radius`, are optional now, so `path` is no longer required; and its `volume` is the optional `volume` of the same file, 0 to 1, default 1, as a `sound` object's: the project owner first chose no volume and asked for it later the same day), through the game's sound (speaker button, page over the game); nothing plays with reduced motion (GAME-34). Considered and not taken: a `sound` field in `flyer.json` and a play-once sound at the start of the flight.
24. **Terrain levels are drawn in the order of the layers; only what stands on a level is sorted** (2026-12-06, the project owner, story 6.4t; world format 4, not released yet, so no new version). Replaces the depth band of MAP-37 (committed 2026-12-06 as a chore), which put every tile after the walking layer under every object and moved a figure "behind" a tile into that band. That broke in the world project's cliff map: a figure in front of a building was hidden by it when a mostly transparent rim tile overlapped it, a figure at the foot of a rock face was covered by the face, and a figure in the band vanished under the high ground. A figure behind a tile and in front of an object needs one depth over the object and under the tile, which a band under every object cannot give. Isometric engines with a Y-sort (e.g. Godot's tile map) solve it with one sorted pass per level, where tall tiles are sorted with the objects by their foot, and the levels drawn in the order of the layers. Decided:
    - **The layer order is the draw order**, as Tiled shows it. Each object layer that holds tile objects is a **sort pass** at its place in that order: its objects are sorted among themselves by their guides (GAME-19). Figures are sorted into the **first object layer after the walking layer** (`role` = `ground`). Every tile layer is drawn at its place, over everything before it.
    - **Faces:** a tile layer with the property `role` = `face` holds the faces of cliffs that stand on a level (a rock face whose foot is on the ground in front of it). Its tall tiles are sorted into the pass of the **next object layer** in the order, like objects, by the **foot of their paint**: the lower outline of their opaque pixels, measured once at load, is their occlusion guide (not the bottom corner of their cell, which lies below the foot in the world project's art). Its flat tiles are drawn at the layer's place.
    - **Objects on another level** go into an object layer of their own at that level's place in the order (the project owner moves them in the world project): an object on high ground after the high ground's layers, so it is drawn over them; an object in a gorge before the walking layer, so the ground in front of the gorge covers it.
    - **Figures walk on the walking layer only**; the world's collision keeps them off high and low ground (the project owner's answer: figures do not walk there).
    - **Rule for the world maker:** a face is at least as tall as the tallest figure or object at its foot (otherwise what is drawn after the level covers the part that reaches above the face's top).
    - Considered and not taken: keeping the band with better tests (the contradiction stays); masking each figure by the tiles that cover it (option B of the analysis, a filter per figure); real elevation with 3D boxes; guessing faces or the level of an object from the paint or the cells.

## Stories

### Story 6.4a – Talks and quest progress on the server — Done (2026-12-02)

- The table `world_npc_talks` (event, user, map id, NPC name, time of the first and of the last talk); `POST /api/world/npcs/<map>/<name>/talk` stores a talk of the signed-in guest when the game opens the NPC's dialogue (behind guest access, MAP-19; `404` when the active world has no such NPC). A talk the server has not taken is sent again silently and kept in the tab, as finds are (GAME-47, story 6.2n).
- The tables of the quests (ordered quests with title and optional start NPC; their tasks with kind `collect` or `talk`, map id, object name and the mark "after the others"; the stage dialogues: quest, stage, map id, NPC name, dialogue id) and the migration. (The mark "after the others" was replaced by stages in story 6.4b, migration `0043`.)
- One shared function computes a guest's quests: whether it has started, per task done or not (decision 4; a task marked "after the others" is done when the guest's last talk to that NPC, or the find, is not earlier than the moment the last unmarked task was done; replaced by the stage rules in story 6.4b), the stage, whether the quest is complete, and the collectibles hidden from the guest (decision 11). A task whose object is not in the active world is not done and is not counted against the guest; to decide at the start of the story: whether such a task blocks the quest or is skipped.
- `GET /api/world` leaves the hidden collectibles out for the guest; the answer of a talk that starts a quest lists the collectibles that are now shown. A find of a hidden collectible is refused (`404`, as for an unknown one).
- Unit and integration tests, also for finds and talks made before the quest was created, and for talks before and after the start.

Requirements: QST-02, QST-03, QST-06.

Decisions made while building it (2026-12-02, with the project owner):
- **A task whose collectible or NPC is not in the active world is skipped**, not counted and not held against the guest. A quest whose start NPC is gone is active from the beginning, so its items do not stay hidden for good; a quest without a counting task is never complete.
- **Hidden items are a list, not stripped maps:** `GET /api/world` carries `hiddenCollectibles`, and the map files stay shared and cacheable (the positions can be read there). A find of a hidden item is refused unless the guest already has it.
- ~~Only a talk can be marked "after the others"~~ (migration `0042`): replaced on 2026-12-02 by stages (decision 4); the mark, its check and its rules are removed in story 6.4b.
- The stage of a quest with a start stays 0 until the start talk is stored; finds made before do not move it.
- **Follow-up of 2026-12-02 (quest progress and reset, decision 15):** the completion of a quest is stored per account (table `quest_progress`: event, user, quest, completion time, reset time) when a find or a talk completes it, and a completed quest stays completed, with its stage "complete". Built in a follow-up commit of this story, before 6.4c, which shows the dialogue of the stage.
- QST-02 and QST-03 are done. **QST-06 stays on the "not yet implemented" list until story 6.4c**: the server hides and refuses, but the engine still draws a hidden item until 6.4c skips it and adds the items a start talk shows. Done in story 6.4c.

### Story 6.4b – Quest editor in Erlebniswelt — Done (2026-12-02)

Mock screens: a new tab "Quests" of Erlebniswelt (admin), added to `spec/mocks/zappaloo-mocks.html` in this story: screen "Game world: import & objects", states "Quests", "Quests: noch keine", "Neue Quest", "Quest bearbeiten: Beginn mit Gespräch", "Quest bearbeiten: sofort aktiv" and "Quest bearbeiten: Objekt fehlt im Paket". Drawn and confirmed by the project owner on 2026-12-02, with questions 72 – 74 (limits, deleting a dialogue in use, the completion count; the reset per guest is decided, QST-07, and drawn).
- A list of the quests, in an order the admin changes (a card per quest with title, start, number of stages and of guests who completed it). A quest has: a title; the **Beginn**, either "Sofort aktiv" or "Mit einem Gespräch" with an NPC of a map (decision 11); and its **stages** in an order the admin changes, built like the program items of Einstellungen: a card per stage with an optional name and the stage's tasks, a button to add a task, and a button to add a stage below. A task picks a collectible or an NPC of the active world (map and object; the list follows the kind), and a collectible already in another quest cannot be picked. Below, per stage the dialogue (or "normal action") of each chosen NPC, with the rows "nicht begonnen" (with a start), the stages by name and "abgeschlossen". The quest's reward is an achievement of the achievements editor linked to its completion (decision 15, story 6.4d); the quest editor has no achievement fields of its own.
- **Rework of 6.4a** (decision 4, 2026-12-02): migration `0043` gives `quest_tasks` a stage (and a stage table with the optional name), drops `after_others` and its check; the shared function computes the current stage, the done tasks of the current stage and the completion by the stage rules, and the hidden collectibles are those of the stages not yet current; the tests of 6.4a move with it.
- **Decided 2026-12-02 (the project owner, mock questions 72 and 73):** at most 20 quests, 10 stages per quest, 10 tasks per stage (changed from 5 on 2026-12-02, story 6.4g) and 20 NPCs with stage dialogues per quest (the last added to row 72 after the consistency check) (the editor says so when a limit is reached); a dialogue that an object or the stage of a quest shows cannot be deleted, the message names the objects and the quests with their stage, and "Verwendet von" of the dialogue lists the quests too (14.4). **Decided 2026-12-02 (the project owner, mock question 74):** the admin sees per quest how many guests completed it, in the list of quests and in the editor's header. **The reset of a quest** (QST-07, decision 15) is part of this story: a hold-button per guest and quest, audited with ids only.
- Audited with ids only. Quests survive a new world package while the map ids and object names stay; tasks of objects a new package no longer has are marked in the editor.

Requirements: QST-01, QST-07.

Decisions made while building it (2026-12-02):
- **Migration `0043`:** the table `quest_stages` (quest, number from 1, optional name); `quest_tasks` belong to a stage and lose the mark "after the others" and its check; `quest_stage_dialogues.stage` counts the states (0 "nicht begonnen", 1 … n the stages, n + 1 "abgeschlossen") and its `dialogue_id` may be null for "normal action"; the table `quest_progress` (event, user, quest, completion time, reset time), the follow-up of story 6.4a. Tasks written by hand before the editor existed go into a stage 1 of their quest.
- **A stage whose tasks all name objects the active world no longer has is passed at once**, like a skipped task (6.4a); a quest whose tasks are all gone, or without a stage, is never complete. A stage needs at least one task when the quest is saved (QST-01: "each with one or more tasks"); a quest without a stage is a draft.
- **What the editor checks** (`QuestService`): every object named is in the active world and of the right kind (an NPC for the start, a talk and a dialogue column; a collectible for a pickup), or the stored quest already named it, so that a task "fehlt im Paket" is kept when the quest is saved unchanged; a collectible is in one stage of one quest at most; a task is not twice in a stage; a stage dialogue names a state of the quest and an existing dialogue; at most 20 NPCs have stage dialogues per quest (columns of the table).
- **The completion is stored when a find or a talk completes the quest**, with the moment its last task was done. A quest completed without a find or a talk (a new package drops the last open task) is stored at the guest's next find or talk.
- **The list of guests** (QST-07) holds the guests with a find of the quest's items, a talk to its start NPC or the NPC of a task since the last reset, or a stored completion; the completed first, then by stage. After a reset it stays shown, also when nobody is left in it, so that its confirmation can be read.
- **Deleting a quest** deletes its stages, stage dialogues and the guests' stored progress of it; finds and talks stay.
- **Audit entries:** `quest.create`, `quest.update`, `quest.delete` (`{ quest }`), `quest.order` (`{ quests }`), `quest.reset` (`{ user, quest }`).
- QST-01 is done. QST-07 is complete since story 6.4d.3 (it locks the achievement linked to the quest).

### Story 6.4c – Quest-driven dialogues in the game — Done (2026-12-02)

- `GET /api/world` carries, per NPC, the dialogue it shows for this guest (decisions 6, 7, 12), or none when a stage entry says "normal action", instead of only its normal action; the greeting bubble follows that dialogue (GAME-37), and so do its name and label (GAME-40).
- After a find or a talk the stage can change: the answer of the find (`POST /api/world/collectibles/…`) and of the talk carries the changed NPC dialogues, so the next tap on the groom shows the new one without a reload. The find's answer also lists the collectibles that are now shown (a find can complete a stage), as the talk's answer does since story 6.4a (`shown`).
- Engine: collectibles that the start talk or a completed stage makes visible are added to the running map silently (decision 11, QST-06); today the engine can only remove a collectible. An offline find or talk shows them once the server has taken it.
- An e2e test with the groom example of decision 6 in the test world: the rings are hidden before the start, the groom's dialogue changes with each stage and stays after completion; a collectible of a later stage appears when the stage before is done.
- **Follow-up of stories 6.4a and 6.4b (decision 16), built first:** a migration gives `quest_progress` the stage reached and the moment it became current; a find or a talk that moves a guest's stage on stores it, the shared function starts from it, and the quest reset deletes it. A talk counts only when it is later than the moment its stage became current (today `talkSince` takes a talk at that very moment). Tests tagged QST-02: a new talk to the NPC of an earlier stage does not move the guest back, one talk does not do two stages with the same NPC, the start talk is no task of stage 1; and QST-07: the reset puts the stage back.
- The precedence of decision 17 ("normal action" lets go of the NPC), with a unit test tagged QST-04.
- **Follow-up of story 6.4b (mock question 72):** when a quest has 20 NPCs with stage dialogues, the quest editor says so next to the disabled choice of a further NPC, as it does for the limits of stages and tasks; a component test tagged QST-01.

Requirements: QST-04, QST-06.
Re-verified: QST-01, QST-02, QST-07.

Decisions made while building it (2026-12-02):
- **The dialogue reaches the game as an assignment, not as a new kind of data.** `GET /api/world` replaces, per guest, the NPC's entry in `actions` by the quest's dialogue and computes `npcs` from the effective action, so the engine's bubbles, labels and indicators (GAME-37, GAME-40) needed no knowledge of quests. The answers of a find and a talk carry `npcs`: per changed NPC the assignment that applies now (null: the map's preset) and its texts (null: none).
- **`LoadedWorld.hidden` and live NPC data:** a hidden collectible is hidden at map build (its picture, shadow and ring effects) and revealed silently (`applyQuestChanges`); the key is removed from the world's set, so a map built later shows it. `NpcCrowd` keeps an area for every NPC and decides each time whether it is tappable (an NPC whose action is "none" is no object), so a quest can make an NPC tappable or take the dialogue away again.
- **Stored stage** (decision 16): migration `0044` adds `stage` and `stage_at` to `quest_progress`. A stored stage beyond the quest's last stage (an edit removed stages) is read as the last stage, so the guest still has to finish it. A talk at the very moment its stage became current does not count (strictly later), so one talk never does two stages; the same strictness applies to the talk after a reset.
- **A find and a talk are one transaction with the quest storage:** the stage and the completion are stored in the same transaction as the find or talk, and the answer is the difference between the views before and after.
- **Fix found on the way (story 6.4b):** the e2e test of the quest editor failed on the clean HEAD too: "back" showed the list loaded before a guest completed the quest. The list is now loaded again when the admin goes back to it.
- **Spawn "eingang" of the church** puts the player at a spot with no path to the sexton, so the e2e tests return to the church by its spawn "start".

### Story 6.4d – Achievements editor and quest achievements

Split on 2026-12-02 into three substories, built in this order (decision 15). 6.4d.1 and 6.4d.2 do not need the quests and can be built before 6.4a – 6.4c are done; 6.4d.3 needs them.

### Story 6.4d.1 – Achievements with a trigger, migrated from the sets — Done (2026-12-02)

No new screen for guests or admins: after this story everything looks as before, but the achievements are stored on their own.
- **Storage:** a table of achievements (event, id, order, icon, title, text, hint, trigger kind and target: `collectibles` with a set id for now), replacing `achievement_texts`; unlocks stay in `achievement_unlocks`, keyed by the achievement.
- **Migration** (decision 15): one achievement per set that is an achievement today, linked to it, with the admin's texts or the set's label, and the set's icon copied into the achievement; the stored unlocks keep pointing to it. A test runs it on a database with set achievements, texts and unlocks.
- **Unlocking by the link** (ACH-03 changed): a complete set unlocks the achievement linked to it, no longer every set automatically; a set without one unlocks nothing. A reset of a set's finds (MAP-26) locks the achievement linked to it. `GET /api/achievements` lists the achievements in their order, without those whose trigger points to nothing (ACH-01). The card after the last item of a set (ACH-04) stays.
- Until story 6.4d.2, the card "Erfolge der Sätze" in Sammelobjekte edits the texts of the achievement linked to the set (ACH-05 keeps working).
- Tests: the migration, unlocking by the link, a set without a linked achievement unlocks nothing, the reset; the existing tests of ACH-01 – ACH-05 and MAP-26 pass unchanged or are ported.

- **As built:** the sets and icons are files of the world package, which an SQL migration cannot read, so migration `0045` only creates the tables `achievements` and `data_steps` and the server runs the one-time step `set-achievements` right after the migrations (decided with the project owner: icon as a blob in the row, copied once). The CLI `migrate` does not run it. The achievement's picture is served by `GET /api/achievements/<id>/icon`. `achievement_texts` stays, unread, until story 6.4d.2 drops it.
- **Interim decision, to veto:** `PUT …/collectibles/<set>/achievement` makes the achievement when the set has none, since nothing is an achievement automatically and there is no editor yet; story 6.4d.2 removes it.
- The e2e global setup links the rings' set the same way.

Requirements: none new.
Re-verified: ACH-01, ACH-02, ACH-03 (changed), ACH-04, ACH-05, MAP-26.

### Story 6.4d.2 – The achievements editor — Done (2026-12-02)

Mock screens: a new admin page "Erfolge" (list and editor) and its entry in the admin navigation, added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before it is built; the tab "Sammelobjekte" without its card "Erfolge der Sätze".
- **Editor** (decision 15, ACH-06): the admin page "Erfolge" lists the achievements in the admin's order; create, edit, reorder, delete. Each has an icon (uploaded), title, text, hint and exactly one trigger, picked from the triggers the platform offers: "Sammelobjekte vollständig: `<set>`" (the sets of the active package) for now; story 6.4d.3 adds the quests. A set already linked cannot be picked again. An achievement whose trigger points to nothing is marked. Audited with ids only.
- The card "Erfolge der Sätze" in Sammelobjekte and `PUT /api/admin/world/collectibles/<set>/achievement` are removed, and ACH-05 is withdrawn (replaced by ACH-06); the rest of Sammelobjekte stays.
- **Decided 2026-12-02 (the project owner):** the icon is **required**: a PNG up to 128 × 128 px, kept as uploaded like a portrait (CNT-08), shown unsmoothed, so no placeholder picture exists; "Erfolge" is an admin navigation entry **after "Erlebniswelt"**.
- **Mock status:** approved by the project owner on 2026-12-02 (committed before the build); drawn on 2026-12-02 (screen "Achievements editor" with the states Liste, Liste: noch keine, Neuer Erfolg, Erfolg bearbeiten, Erfolg bearbeiten: Auslöser fehlt; the card "Erfolge der Sätze" removed from "Sammelobjekte"). Deleting an achievement deletes the guests' unlocks (proposal in the mock, approved with it).
- Tests: the editor's API (validation, one trigger per set, order, audit, access for admins only) and its form; an e2e test that creates an achievement for a set, completes the set and sees the card and the profile entry.

- **As built:** the page `/admin/achievements` with the routes `/api/admin/achievements` (sw-architecture.md 3.9, "Implementation (story 6.4d.2)"); the icon travels as Base64 in the JSON body. **Deviation to veto: the table `achievement_texts` is not dropped**, because an installation updating from v3.0.0 would lose the admin's texts (the step `set-achievements` of 6.4d.1 reads them after both migrations have run); a later story drops it once a release has run the step. ACH-05 is withdrawn, `GET /api/admin/world/collectibles` lost `achievement` and `unlocked`. The e2e global setup makes the rings' achievement through the new API, and the e2e test of this story replaces it by one made on the page and puts the title back afterwards.

Requirements: ACH-06 (the quest trigger came with 6.4d.3).
Re-verified: ACH-01, ACH-03, ACH-04.

### Story 6.4d.3 – Quest achievements — Done (2026-12-02)

Needs stories 6.4a – 6.4c.
- The trigger "Quest abgeschlossen: `<quest>`" in the editor; a quest already linked cannot be picked again, and a deleted quest marks its achievement.
- Completing a quest unlocks the achievement linked to it (QST-05). The card "Erfolg freigeschaltet" (ACH-04) appears after the pickup animation when a find completes the quest, and when the dialogue is closed when a talk completes it.
- An e2e test with a quest without a start and without stage dialogues, whose tasks are talks only ("talk to all the special NPCs"), linked to an achievement: the NPCs keep their normal dialogues, and the card appears when the dialogue of the last one is closed. An e2e test of the rings' quest: its achievement unlocks when the rings are brought back to the groom.

- Follow-up of story 6.4b (QST-07): the reset of a quest per guest also deletes the unlock of the achievement linked to the quest (`QuestService.reset` marks the place); a test tagged QST-07 checks it, and also that the achievement of a set whose items the reset deleted stays unlocked (decision 18).

- **As built:** the trigger kind `quest` and the unlock in the transaction of the find or talk that completes the quest (sw-architecture.md 3.10, "Implementation (story 6.4d.3)"); the answer of a talk carries `unlocked`. The card of a talk waits for the closed dialogue because the game is paused while it is open. The e2e hook after each test also deletes the achievements linked to a quest.

Requirements: QST-05.
Re-verified: ACH-02, ACH-04, ACH-06 (now complete), QST-07 (now complete).

### Story 6.4e – Game robustness after the 6.2 review — Done (2026-12-02)

The follow-ups of the review of epic 6.2 (its report, findings 9 – 12 and 16):
- 9: a page opened in the 250 ms after a portal's white-out leaves the game on the white screen.
- 10: the atlas build decodes every picture at once, with no pixel budget.
- 11: the achievement card is lost when the map restarts during the pickup animation (the unlock is stored).
- 12: the loading veil is not removed when a game is destroyed.
- 16: stale comments and texts, the audit entry of a reset of an unknown user, the missing 403 test for collecting with guest access off, the speaker button's `aria-pressed`, the card without `aria-modal`, mock/code text drift, wall-clock waits in e2e tests, a collectible's collision after pickup.

- **As built:**
  - 9: a restart that comes due while the scene is paused waits for the resume (`#restartOnResume`). In the app a sleeping loop never applies the queued pause, so the case only arises when the game keeps stepping (the e2e test plays the game by hand); the fix is cheap and covers it.
  - 10: the atlas build packs from the sizes in the PNG headers and decodes the pictures of one page at a time, so memory is bounded by a page (2048 × 2048 px), not by the package; a picture that stays a single file is decoded once and freed, so broken pixels are still refused.
  - 11: the end of a pickup animation is told at the latest when the scene shuts down.
  - 12: the veil and the white layer are taken down when the game is destroyed (no dedicated test).
  - 16: done: the comments and test title (3 MB audio, PNG frames, 2 px samples), a reset of an unknown guest is `404 user_not_found` and not audited, the 403 test for collecting with guest access off, the speaker button without `aria-pressed` (its label names the action), `aria-modal` on the achievement card, the settling wait of the reduced-motion test is a poll. **Decided 2026-12-02:** a collectible's collision shapes stay as they are (they also stay after a pickup and while a quest hides the item); written into 14.4 "Collectibles". **Not found / left:** the "tween clock" comment of 6.2f.1f and the "mock/code text drift" could not be located from the review's wording (the card's texts agree); the waits that assert nothing happens (1 s of one music track, the player's figure holding still) need the time.

Requirements: none new.
Re-verified: GAME-30, GAME-47, GAME-48, GAME-50, MAP-26, MAP-30, ACH-04 (tests tagged GAME-11, GAME-30, GAME-47, MAP-19, MAP-26, ACH-04).

### Story 6.4f – World format 4: tall terrain tiles, flyers and figure shadows

Split on 2026-12-02 into four substories (decisions 10, 15a and 16a): the world package becomes format version 4, which holds the first three, and the platform reads it alone. 6.4f.1 brings the version and the tall tiles; 6.4f.2 and 6.4f.3 extend the format before it is released (v4.0.0); 6.4f.4 hands the result over to the world project and is the last one, after the format is complete.

### Story 6.4f.1 – World format 4 with tall terrain tiles (vertical terrain without height levels) — Done (2026-12-02)

The world package becomes format version 4 (decision 10); this story brings the version and the tall tiles, story 6.4f.2 the flyers. For cliffs and other vertical terrain painted in tile layers, e.g. with Tiled's terrain brush.
- **Format 4 only:** `formatVersion` is `4`; version 3 is refused at import, in `zappaloo validate` and in the game preview (as MAP-31 did for version 2); a migration removes imported worlds of version 3 (as `0040`); the JSON Schemas are `world-manifest.v4` and `map.v4`, the version-3 schemas and format documents are no longer produced; the test world is built as version 4. The spec's "Format version 3" paragraphs, the exception paragraph for tall tiles, MAP-20, MAP-31 and MAP-32 are changed accordingly.
- **Validator:** a sheet tileset may have tiles as wide as the world's tile and a whole multiple of its height, e.g. 64 × 64, 64 × 96, 64 × 128 in a 64 × 32 world (today `sizeMatches` in `backend/src/world/maps.ts` requires the world's size). The limit is **8 world tiles** of height (64 × 256 in a 64 × 32 world; decided 2026-12-02). Wider tiles stay refused. 14.4 ("`tileWidth`, `tileHeight`": "every tileset uses them") and the JSON Schema of the map are changed.
- **Engine and game preview:** a tile taller than the world's tile is drawn bottom-aligned on its grid cell, as Tiled draws it: Phaser places it from the top of the cell (`Tile.updatePixelXY`), so it lies lower by the extra height today. The same applies to tall image-collection tiles in tile layers. Culling (`iso-cull.ts`, which knows the base tile height only) keeps a tall tile until its picture leaves the view, and the silhouettes of figures behind Foreground layers (GAME-42, `silhouette-layer.ts`) use the corrected position.
- **Depth and collision, as today:** tile layers are not sorted with figures. Within one layer the cells are drawn from far to near, so a tall tile covers the cells behind it and a tile in front of it covers its foot; a layer above covers a layer below. A cliff in a Ground layer lies under the figures, which is right while guests walk only in front of it; its top and footprint are painted into the `collision` layer, and parts that must cover figures go into a Foreground layer. A sheet tile carries no guides. The rules for the world maker are written into 14.4.
- **Tests:** validator tests for the version, the new sizes and the limit; engine tests for the position, culling and silhouettes; a cliff of tall tiles in the test world with a gap and a flat tile in front of it, checked in the game preview against Tiled, and a manual check on the iPhone.
- Release notes: a world package must be converted to version 4 (the version number and the layout of the bird from story 6.4f.2); packages of version 3 are refused.

Requirements: MAP-33 (new: the platform reads format 4 only); MAP-20, MAP-31 and MAP-32 (changed).
Re-verified: MAP-02, GAME-19, GAME-42.

### Story 6.4f.2 – Flyers: an airplane with a banner next to the birds — Done (2026-12-02)

World format 4 (decision 15a). Depends on 6.4f.1.
- **Package:** the map property `birds` becomes `flyers` (the switch, default on); `ambient/flyers/<name>/` per flyer, animated (PixelLab `metadata.json`, animation `flying`) or still (`east.png` and/or `west.png`, no metadata); the old folder `ambient/bird/` is no longer read. A still flyer's pictures need not be square: at most 256 × 128 px per picture, all pictures of one flyer the same size (decided 2026-12-02; the animated bird's canvas stays square as today).
- **Validator, atlases, server:** one check per flyer (the bird's checks for animated ones, the sizes for still ones); the atlas index lists the flyers; `GET /api/world` still says whether there are any; the format documents and schemas change.
- **Engine and game preview:** a flight picks one flyer and one of its directions at random, then flies as the bird does (GAME-32); a still flyer has no frame animation.
- **Tests:** validator tests (animated, still, one direction only, missing pictures); engine tests for the pick and the directions; the test world gets a still airplane with a banner next to the bird.

Requirements: GAME-32 and MAP-20 (changed).

### Story 6.4f.3 – Figure shadows by body and offset — Done (2026-12-02)

World format 4 (decision 16a). Independent of 6.4f.2. Some figures are four-legged, and accessories (a tail, a big hat) shift a figure's visual centre, so one round shadow at a fixed place does not fit them all.
- **Package:** `avatar/figures.json`: `body` (optional, `humanoid` or `quadruped`, default `humanoid`) and `shadow` (optional, `{ "offsetX": n, "offsetY": n }`, whole numbers of map pixels, limits to decide at the start: e.g. −32 to 32). Another value or an unknown field of `shadow` is refused (`figure_list`). 14.4 (the table of the figure's fields), the JSON Schema of the figures and the format document change.
- **Engine:** `figure-shadow.ts` gets the body and the offset. A humanoid keeps today's ellipse (0.26 tile widths wide, 2 : 1). A quadruped has a longer ellipse along its body: about 0.5 tile widths wide when it faces east or west, about 0.32 when it faces south or north (the values are tuned against a figure in the game preview); the shadow follows the figure's four directions. The centre is the feet plus `(offsetX, offsetY)`, and without `shadow` the global offset (−3, 0) applies. The same shadow is used for the player, the wandering guests and the NPCs (GAME-28), snapped to the pixel grid as today.
- **Preview and test world:** the game preview shows the same; the test world gets a quadruped figure (an NPC) and a humanoid with a shadow offset.
- **Tests:** validator tests (values, defaults, unknown field, offset limits); engine tests for the size by body and direction and for the offset (with and without `shadow`); an e2e check that the quadruped's shadow is wider than a humanoid's.

Requirements: MAP-34 (new: figures' `body` and `shadow`), GAME-28 (changed).
Re-verified: GAME-28, GAME-27.

### Story 6.4f.4 – Handover for the world project (6.2, 6.3 and 6.4 in one document) — Done (2026-12-02)

The people who build the event's world (the Tiled maps and the PixelLab figures) need one document that says what changed in the platform and what they have to do, from format version 2 to the final format 4. The folder `world/` is gitignored and its content is the event's own: this story writes a file there, and nothing of it enters the repository, a commit or an outside service.
- **One file instead of two:** the existing handover of epic 6.2 (`world/zappaloo-6.2-handover`) and this one become **one markdown file that covers epics 6.2, 6.3 and 6.4**. To decide at the start of the story: the file name (suggestion: `zappaloo-6.4-handover.md`, with the 6.2 file's content merged in and the old file removed once the project owner has read the new one) and the language (the existing file's).
- **Content, from the spec and the epic reports, not from the world:** per epic what the world maker has to do or may now do, in the order of a conversion — the format version (2 → 3 → 4: the version number, `ambient/flyers/` in its final layout from 6.4f.2 (it was `ambient/bird/`), the map properties `clouds`, `flyers`, `fog`; `flyers` was `birds`), figures (`tier` `npc`, the wave, `body` and `shadow` from 6.4f.3), NPCs and paths, collectibles with sets and sounds, the loading animation, sound and music, marked walls, special animations, tile animations, atlases (what the server packs), tall terrain tiles with the layer rules (6.4f.1), flyers (6.4f.2), portal and NPC indicators (6.4n), and the quests' pieces that sit in the world (NPCs and collectibles named by a quest). Each item names the requirement, the limit that matters and the finding code a wrong package gets, and links to the format document `world-v4.md` (generated into `dist/formats/`) for the exact rules instead of repeating them.
- **A conversion checklist** at the top: what to change in a package of format 3 to make it valid in format 4, and how to check it (`zappaloo validate`, the game preview).
- **Written last,** when 6.4f.1 – 6.4f.3 are done, so it describes the final format. The document is checked against the validator by converting the test world's version-3 files by hand, not the event's world.
- **Tests:** none (a document outside the repository); the checklist is tried once on a copy of a package of format 3 by the project owner or on the test world.

Requirements: none.

### Story 6.4g – Portrait library — Done (2026-12-02)

Mock screens: a new tab "Porträts" of Erlebniswelt and the portrait picker in the dialogue editor, added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before they are built.
- The table `portraits` (event, id, name of 1–60 characters, the picture as a BLOB with its media type, the time of the last change); `dialogues` gets a `portrait_id` instead of its own picture. The picture is checked as today (CNT-08: JPEG, PNG or WebP, at most 1 MB and 512 pixels per side, by content, kept as uploaded).
- The migration (decision 13) makes one portrait per distinct picture of each event (identical bytes are one picture), named after the figure name of the first dialogue that has it, and points the dialogues to it; the old columns are dropped. A test runs it on a database with shared and distinct portraits.
- The tab "Porträts": list (picture and name, which dialogues use it), upload, rename, replace the picture, delete. A portrait in use cannot be deleted; the message names the dialogues (as for places, CNT-07). The dialogue editor's upload becomes a picker (a portrait or none). Audited with ids only.
- The game and `GET /api/world` serve the portrait by its id; a replaced picture shows at the next load of the game. Spec: 6.2 ("Dialogues and NPC texts") and 14.4 ("Dialogues").
- Decided 2026-12-02 (project owner): the dialogue editor **only picks** a portrait or none; uploading, naming and replacing happen in the tab "Porträts".

Requirements: CNT-11.
Re-verified: CNT-08.

### Story 6.4h – Guest dialogue instead of a pinned bubble — Done (2026-12-02)

Mock screens: the game's speech bubble and dialogue (the guest dialogue is added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before it is built).
- A click or tap on a guest's speech bubble (or on the guest's figure while its bubble is open) opens the **guest dialogue** in the box and place of an NPC dialogue, taller: the profile photo large (about 160 px, the guest's initials without one), the name, the "How I know the couple" badge and line, the greeting ("Hallo 🙂" without one). The guest’s speech bubble disappears while it is open (decided 2026-12-02, the project owner) and comes back when it closes. The figure keeps standing and the player waits while it is open (as with `setGamePlayerHeld`); the game is not paused and the sound goes on, as with an NPC dialogue. A tap anywhere, Enter, Space or Escape closes it; then the bubble behaves as usual.
- The pinned state, its cross and the "pinned" rule of GAME-37 ("a bubble the player pinned stays until its cross is used") are removed, in the engine (`bubble*.ts`, `guest-crowd.ts`) and the spec (3.6, 14.4 "In the game"). A screen reader hears the dialogue as a dialog with the guest's name.
- Tests: the engine's and the app's tests of the pinned bubble are changed to the dialogue; an e2e test opens and closes the guest dialogue on a phone and on desktop.
- Built: the engine reports the tap (`onGuestTalk`), the app shows the dialogue (`GuestDialogue`) and tells the engine (`setGameGuestDialogue`); the guest's bubble is gone while it is open (decided 2026-12-02, the project owner); a tap on the bubble of an NPC without an action does nothing. The e2e test runs in the `game` project, which is desktop Chromium only, so the phone layout is not covered by an e2e test.

Requirements: none new.
Re-verified: PRES-10 (changed), PRES-13, PRES-15, GAME-37.

### Story 6.4i – RSVP: "Sonstiges" as the title of the last step — Done (2026-12-02)

- The title of the wizard's third step (`stepTitle`, "Begleitpersonen & Musik" in `frontend/src/i18n/locales/de/common.json`) becomes "Sonstiges", whatever the step holds (accompanying persons, song wish, remarks); the mock (`zappaloo-mocks.html`, the two screens of the step) and the tests that look for the heading follow. Spec: 7.4 ("Form", the third step's name).

- **Also in this story** (asked by the project owner, 2026-12-02): the remarks field moves from the main invitee's card in step 2 to its own card in step 3, below the song wish, and is called "Anmerkungen (optional)" (it was "Sonstiges/Anmerkungen"). It keeps the hint (500 characters) and the lock line, and is still shown only while the guest attends something. Spec: RSVP-20, 7.4, SEC-11; mock: both screens of step 2 and of step 3; the tests of RSVP-20 look for it in step 3.

Requirements: none new.
Re-verified: RSVP-06, RSVP-20, SEC-11.

### Story 6.4j – Instruction texts reviewed by the project owner — Done (2026-12-03)

- Inventory of every instruction text shown as `hint` or `muted` in the frontend (about 210, most in the admin area), grouped by screen, each with its key, the current text and a shorter, less technical proposal.
- Published as a **private review page** for the project owner, who approves, edits or rejects each text there; the agent reads the answers back and changes only what was approved or edited, in the locale files and the mocks. No text is changed without the project owner's answer (CLAUDE.md, "Ask, don't assume").
- A text that carries a rule of a requirement (e.g. a limit, a deadline) keeps the rule's facts; a proposal that drops one is marked.
- Tests: the tests that look for a changed text follow it; LANG-01 (no literals) stays green.

Requirements: none new.

### Story 6.4k – Link preview with the event's name and icon — Done (2026-12-03)

- The server sends `index.html` with the event's name in `<title>` and `og:title` (escaped), `og:type` `website`, and `og:image` the absolute address of `/app-icons/icon-512.png` (built from the request's host, as the public address of the installation), for every page navigation (`backend/src/app.ts`), so that a messenger, which does not run scripts, sees them. Without an event, "Zappaloo" stays. `AppTitle.tsx` keeps setting the title in the running app.
- No description and no other data; the name and the icon are already public (manifest, PWA-01), and the noindex rules stay (SEC-10). The page is not cached across a change of the event's name (the same rule as the manifest).
- **Decided (2026-12-03):** `og:image:width` and `og:image:height` (512) are sent, so a messenger can lay out the large card before it loads the image; they cost nothing and carry no data. The manual check in WhatsApp (staging, iPhone) confirms the preview; if it shows no large picture, the next step is to look at the image, not at the tags.
- Tests: an integration test of the served page (name, escaping, no event); a manual check in WhatsApp on the iPhone.

Requirements: WEB-16.
Re-verified: SEC-10, PWA-03.

### Story 6.4l – App name for the home screen — Done (2026-12-03)

Mock screens: Einstellungen (the field "App-Name" next to the event's name).
- The setting `appName` (at most 12 characters counted as letters, trimmed, empty = none; a nullable column `events.app_name`, migration `0048`, not a row of `event_settings`, which holds booleans) in the "Veranstaltung" card of Einstellungen (not in the one-time setup form), audited like the name (`event.set`). The manifest's `short_name` (`backend/src/pwa/app-icons.ts`, `shortName`) and the `apple-mobile-web-app-title` (in the page the server sends, story 6.4k, and in `AppTitle.tsx`) use it; without it, the event's name cut to 12 characters as today.
- The field's hint says that the name is what the phone proposes when the site is added to the home screen, and that an app already added keeps its old name.
- Tests: manifest and page with and without the setting, the limit; the settings form.

Requirements: PWA-08.
Re-verified: PWA-01, PWA-03.

### Story 6.4m – Hold to steer: mouse and touch joystick — Done (2026-12-03)

Built as refined: the mock (state «Steuern mit der Maus» and «Joystick», UX decision 75) was confirmed by the project owner first. The press logic is `game-engine/src/steering.ts` (pure), the joystick `joystick-layer.ts`; `GameScene` follows a press from the window (capture phase, so the edge indicators take part and a steer's release does not click one) and times it by game time, so the e2e tests play it by hand. **Open:** the manual check on the iPhone (no callout, smooth walk) is waiting on the project owner; no row in the manual test protocol before it is done.

Mock screens: the game world with a held mouse button (desktop) and with the joystick (phone), added to `spec/mocks/zappaloo-mocks.html` and confirmed by the project owner **before anything is built** (decision 19).
- **Mock first:** the screen `game` gets two states: "Steuern mit der Maus" (desktop: the pointer held away from the figure, the figure walking toward it, no target marker) and "Joystick" (phone: the ring centred where the finger went down, the knob pushed toward the finger, the figure walking that way). To propose in the mock: the joystick's look in the family of the game's boxes (GAME-14: a translucent dark ring with a white border, a lighter knob), its size (about 120 px ring, 48 px knob), whether it fades in and out (not with reduced motion), and the timings (250 ms click, 300 ms long tap, 10 px drag, the dead zones). A new row in `spec/mocks/README.md`, "UX decisions for epic 6.4".
- **Which kind of steering** follows the kind of pointer, not the viewport: a mouse steers toward the pointer, a finger or a pen gets the joystick (GAME-52, GAME-53).
- **Mouse:** a press released within 250 ms (and moved less than 10 px) is a click as today (GAME-16, GAME-23, GAME-24). Held longer, or moved further, it steers: the figure walks at its normal speed in the direction from its feet on the screen to the pointer, recomputed every frame while the camera follows, and stands while the pointer is within the dead zone around the figure. Release, the pointer leaving the game, `pointercancel` or a lost window focus stop it.
- **Touch:** a long tap of 300 ms, or a drag of more than 10 px, shows the joystick centred where the finger went down; the knob follows the finger within the ring (beyond it, the knob stays on the ring in the finger's direction), and the figure walks in the knob's direction while the knob is outside the dead zone. Lifting the finger hides the joystick and stops the figure. Only the first finger steers; further fingers are ignored. The page shows no callout, selection or magnifier on the long tap (iOS Safari and the installed app).
- **With the rest of the game:** steering ends a running tap walk, its target marker and the glow of the object it was going to (GAME-24, GAME-25); arrow keys and a hold use the same movement and collision (GAME-02), and the last input wins. Walking onto a collectible picks it up (GAME-47), greetings show by nearness (GAME-37), and the game draws at 50 frames per second while steering (GAME-51). A press does not steer while a dialogue, an overlay or a card is open, or on the boxes over the game (GAME-14) and the speech bubbles (story 6.4h). Portals of format 3 are still taken only by a click, a tap or Enter/Space (GAME-16).
- **Spec:** GAME-52 and GAME-53 (added with this story's refinement), GAME-24 reworded (the marker also disappears when a hold takes over), the controls in 3.5 (sw-architecture.md, "Desktop" and "Smartphone and tablet") and the overview tables that list the movement.
- **Tests:** engine unit tests of the input (click versus hold by time and distance, direction, dead zone, the knob held on the ring, stop on release, cancel and blur, the first finger only); an e2e test on desktop (press and hold away from the figure moves it, release stops it, a short click still walks to the point) and on a phone project (a long tap shows the joystick, a drag moves the figure, lifting hides it); a manual check on the iPhone (no callout, smooth walk).

Requirements: GAME-52, GAME-53.
Re-verified: GAME-02, GAME-07, GAME-09, GAME-10, GAME-16, GAME-24 (changed), GAME-47, GAME-51.

### Story 6.4n – Indicators of portals can be turned off, and objects, NPCs and portals in sections of their own — Done (2026-12-03)

Mock screens: the tab "Objekte, NPCs & Portale" of Erlebniswelt (renamed from "Objekte & Portale", 2026-12-03), changed in `spec/mocks/zappaloo-mocks.html` and confirmed by the project owner before it is built.
- **Mock first:** the table of the tab, which lists clickable objects and NPCs together (NPCs marked "NPC", MAP-21), is split into **three sections per map**, each a card with its own title and count, in this order: **Anklickbare Objekte** (the clickable objects), **NPCs** and **Portale**. The columns of the first two stay (name, action select, preset, the checkbox for indicator and label); the mark "NPC" goes, as the section says it. The portals, a read-only list today, become a table of their own: name, target (read-only, it stays in Tiled) and the same checkbox. A section without entries is not shown, or says so in one line (to decide with the mock).
- **The setting for portals:** a portal has `showIndicator` like an object or NPC, on by default. Off, it has neither its edge indicator (the arrow) nor its label in sight (GAME-26, GAME-41). The table `world_hidden_indicators` (migration `0034`) already holds a name per event and map, and the names of portals are unique among the objects, so no migration is needed; the setting survives a new import as for the others. A portal without a target has no indicator anyway.
- **Server:** `PUT /api/admin/world/objects/:map/:object/indicator` takes a portal (today `404 object_not_found`); `GET /api/admin/world/objects` carries `showIndicator` per portal; `GET /api/world` lists the portals whose setting the admin changed in `indicators`; the audit entry `world.indicator` names the map and the portal only.
- **Engine and game preview:** an edge indicator and a label in sight of a portal follow its setting; the portal itself stays clickable and keeps its glow and sparkle. The game preview has no admin settings and shows all of them.
- **Spec:** GAME-26 and GAME-41 (a portal's indicator also depends on `showIndicator`), the admin part of 14.4 ("NPC settings", "The setting `showIndicator`", "Portals"), the UX decision on objects and NPCs in `spec/mocks/README.md`.
- **Tests:** API tests (a portal's setting, `404` for an unknown object, `GET /api/world`); engine tests (no indicator, no label in sight for a portal that is off, the others unchanged); component tests of the three sections and the checkbox of a portal; an e2e test that turns a portal's indicator off and shows that the game has none.

Requirements: none new.
Re-verified: GAME-26 (changed), GAME-41 (changed), MAP-21, CNT-09.

### Story 6.4o – Flyers along the grid, and larger, animated still flyers — Done (2026-12-03)

Decided at the start (2026-12-03): all five recommendations taken; the horizontal speed stays for a grid flight.

World format 4 (decision 20). Extends 6.4f.2 before v4.0.0 is released; independent of the other open stories. Needed for the wedding plane of the world project (proposals 3.8 and 3.9 of its `upstream-proposals.md`, in `world/`, which is gitignored: nothing of its content enters the repository).
- **To decide at the start of the story** (recommendation first):
  1. *One story or two.* One: the two changes touch the same files (`flyers.ts` of the backend, the flyer rules in `world-v4.ts`, `flyers.ts` and `atmosphere.ts` of the engine) and are meant together; split into 6.4o.1 (path) and 6.4o.2 (size and frames) only if the review would get too long.
  2. *Finding code for a wrong `flyer.json`.* A new code `flyer_path` (as proposed), added to `shared/src/packages/codes.ts`, rather than reusing `flyer_metadata` or `flyer_still`.
  3. *Where a grid flight ends.* On a downward slope a flight can leave the view at the bottom before the far side. Recommendation: a flight is gone when it is outside the view on the far side or below it, and the start height of a grid flight is drawn from the part of `FLIGHT_HEIGHT` that still lets it cross the view's width (the drop over the view's width is taken off the range, never below its minimum), so a flight is not cut short on small views.
  4. *Frame limit.* 1–16 frames per direction as proposed (an animated flyer's `flying` has its own limit, `WORLD_LIMITS.flyFrames`; the still limit is a new `WORLD_LIMITS` entry next to `stillFlyer`).
  5. *Requirements.* No new IDs: MAP-20 and GAME-32 are changed, as in 6.4f.2.
- **Package:** `ambient/flyers/<name>/flyer.json` (animated and still flyers alike) with exactly the field `path` and the value `level` or `grid`; `ambient/flyers/<name>/east/{frame}.png` and `west/{frame}.png` for a still flyer. A direction has either its picture or its folder; all pictures and frames of one flyer have one size, at most 256 × 256 px (`stillFlyer` changes from 256 × 128). A flyer without `flyer.json` flies level, so every package of format 4 keeps its behaviour.
- **Validator:** `flyer_path` (not valid JSON, another field, another value); `flyer.still` takes the new size and the frame folders (consecutive numbers from 0, at least one, at most the limit, a picture and a folder for one direction refused, all the same size, finding `flyer_still`); `figure.unreferenced` accepts `flyer.json` and `east/<n>.png`, `west/<n>.png` of a still flyer; the layout table of the format document lists the new paths.
- **Schemas and documents:** a JSON Schema `world-flyer.v4.schema.json` like the other JSON files (`npm run schemas`; the format document `world-v4.md` and `schemas/` are regenerated and committed); the format 4 paragraph of the conversion notes and 14.4 (the flyer, the file layout, "Format version 4") change accordingly, as does the world-format part of `game-engine/README.md` if it names the still flyer's size.
- **Atlases (MAP-30):** the frames of a still flyer's folder are packed with the flyer's other pictures; the atlas index tells the engine the frames of each direction and the flyer's path.
- **Engine and game preview:** a `grid` flight starts outside the view at its random height and moves along the line with the slope `tileHeight / tileWidth` of the world (`east`: right and down, `west`: left and down), at the speed it has today (speed is along the path or along x: to decide with the first test, recommendation: the horizontal speed stays, so schedule and crossing time are unchanged); the sprite's frame animation of a still flyer with frames runs at 8 frames per second like an animated flyer's; the margin outside the view follows the larger picture. Nothing flies with reduced motion (GAME-34), and a flyer's flight is still one sprite. The game preview shows the same.
- **Test world:** the airplane with a banner gets `flyer.json` with `grid`, a folder `east/` of frames and a size above 256 × 128 (`npm run build:test-world`), next to the animated bird.
- **Handover:** the section on flyers in the world project's handover (`world/zappaloo-6.4-handover.md`, outside the repository) is brought up to date by the project owner or on request: `flyer.json`, the frame folders and the new size. Nothing of the event's world is copied into the repository.
- **Tests:** validator tests (a valid `flyer.json`, each wrong form, on an animated and on a still flyer; frames: valid, gap in the numbers, picture and folder together, size mismatch, too many, too large; unreferenced files); engine unit tests of the flight (the line and its slope in both directions, the start height rule, the end of a flight at the bottom, level flights unchanged) and of the frame choice by time; atlas tests for a flyer with frames; an e2e check that the test world's plane shows and moves along the grid, in the game preview or the game.

Requirements: none new.
Re-verified: GAME-32 (changed), MAP-20 (changed), MAP-30, GAME-34.

### Story 6.4p – Cloud banks at the ends of cliffs — Done (2026-12-03)

World format 4 (decision 21). Extends 6.4f.1 before v4.0.0 is released; independent of 6.4o. Needed so that the cliffs of the world project (front cliffs below the south edges, rear cliffs above the north edges) end in clouds instead of showing their ends.
- **To decide at the start of the story** (recommendation first):
  1. *Which tiles of a layer get a bank.* A tile is at the **foot** when the cells right below it on screen (its two south neighbours in the isometric grid) hold no tile of the same layer, and at the **top** when its two north neighbours hold none; so a bank follows the outline of the painted cliff and not its inside. The exact rule is tuned on `church-hill-prototype.tmx` in the game preview.
  2. *Finding for a wrong `cloudbank`.* The code of the existing layer rule (`map.layers`) for a value other than `foot` or `top`; a `cloudbank` on an object layer or on the `collision` layer is a warning (unknown property), as other misplaced properties are.
  3. *Size of a bank.* The clouds are densest and opaque at the hidden end (the bottom edge of a foot tile, the top of a top tile's picture) and fade over about one tile width towards the open side; the number of puffs is capped per map (a limit chosen with the preview, e.g. 600).
- **Package:** the optional layer property `cloudbank` on a **tile layer**: `foot` (the layer holds front cliffs) or `top` (it holds rear cliffs). Any number of layers per map; a layer without it has no bank. The validator checks the value and the layer type; the JSON Schema of the map (`map.v4`), the format document and 14.4 ("Format version 4: tall terrain tiles" and the layer rules) change; `tiled/README.md` of the world project is not part of this repository.
- **Engine and game preview:** at load the scene finds the tiles of every `cloudbank` layer, puts puffs along the outline (the positions are fixed by the map id and the cell, so a bank looks the same at every load), and **bakes them into one smoothed image per map at a coarse resolution, as the fog was** (one draw call per frame, no per-frame update). Depth: above the tile layers, the foreground layers, the silhouettes of figures and the cloud shadows (1 700 000), below the flyers (1 900 000); the number is chosen at the start. A figure never reaches a bank (the foot of a front cliff lies outside the walkable area, the top of a rear cliff is up to 8 tiles above it). Reduced motion changes nothing (the banks are static). The background beyond a cliff is the mist colour of story 6.4q, which the banks fade into. A map's switch `clouds` (GAME-34) does not apply: the banks are part of the cliffs' look. The game preview shows the same.
- **Test world:** a cliff of tall tiles (the one of 6.4f.1) gets a front layer with `cloudbank` = `foot` and a rear layer with `top`, checked in the preview against `church-hill-prototype.tmx` by the project owner.
- **Tests:** validator tests (`foot`, `top`, another value, an object layer, the `collision` layer, no property); engine unit tests of the outline (foot and top tiles of a block, a single tile, a gap, tiles of two layers) and of the stable puff positions; an e2e check in the game that a map with a bank layer shows the bank at the cliff; a manual check on the iPhone (frame rate with the bank on screen, compared with the same map without it).
- **Spec:** GAME-54 (new: cloud banks at the ends of cliffs) and MAP-35 (new: the layer property `cloudbank`) are in the requirement tables and on the "not yet implemented" list until the story is built; the paragraph "Atmosphere" (3.5 / 14.2) lists the banks.

**Corrected 2026-12-05 (found in the game preview, measured on the world project's cliff sheet):** a foot tile's face ends on the north edges of its cell, not the south edges, so the first build's banks lay a tile height too low. A foot tile now gets its north-east edge when the cell above and to the right holds no tile of the layer and its north-west edge when the cell above and to the left holds none, along the cell's diamond; a top tile is unchanged (north side of its picture's top face).

**Built as decided (the rule per edge as first built; the foot edges are the ones corrected above):** the rule per edge (a foot tile gets its south-east edge when the cell to the right and below holds no tile of the layer, its south-west edge when the cell to the left and below holds none; a top tile likewise on the north side of its picture's top face), which equals the rule above for a single tile and follows a diagonal outline better; three puffs per edge, radius 0.6 tile width, at most 600 puffs per map, depth 1 850 000 (over the fog, which goes in 6.4q), baked at 8 map pixels per cell. The numbers are first values to tune in the game preview against `church-hill-prototype.tmx` and on the iPhone (open for the project owner). The test world's garden has a front cliff (`fels`, `foot`) and a rear cliff (`fels-hinten`, `top`).

Requirements: GAME-54 and MAP-35 (implemented in this story; removed from the "not yet implemented" list).
Re-verified: GAME-34, GAME-42, MAP-32.

### Story 6.4q – The border is marked, the fog goes, the background is mist — Done (2026-12-03)

World format 4 (decision 22). Extends 6.4f.1 and 6.4p before v4.0.0 is released; best built before or with 6.4p, which relies on the mist background. The world project's maps `brig` and `haselmattenstrasse` have a border and now have fog; after this story they end in a marked edge against mist.
- **The border is the inverse of a wall:** its behaviour stays (the outline blocks in both directions, the inside is walkable, collision unchanged, GAME-02). New: the optional boolean property `visible` on a `border` object, as on a `collision` object (MAP-28); `true` shows the marker of GAME-49 while the player is near the outline: the red line along a stretch of one tile width to each side of the nearest point and, behind it on the side away from the player, the striped band. For a border, the player is inside, so the band lies **outside** the polygon. To check in the preview with the first test (the marker code takes the side from the player's position, not from the polygon being solid): the band on the wrong side of a border is a bug of this story.
- **Fog removed:** `fog.ts`, the fog image of `atmosphere.ts`, `atmosphere-plan.ts`, the test hook's `fog` flag, `FOG_DEPTH` and the debug switch `fog` go; the mist colour stays as a constant for the banks and the background. The map property `fog` is removed from format 4: a package that sets it gets the warning for an unknown map property (`property_unknown`), as `birds` does since 6.4f.2; the validator, the JSON Schema of the map (`map.v4`), the format document, 14.4, MAP-20 and GAME-34 change. GAME-33 is withdrawn (struck through in the table and listed in the withdrawn requirements of `spec/test-strategy.md` section 5; the world project's earlier packages with `fog` set keep working with a warning).
- **Mist background:** the camera background of every map is the mist colour (223, 230, 233) instead of green; in the game preview's "artwork only" mode it stays transparent, as today. It costs nothing at run time.
- **Package and validator:** `visible` on `border`: a boolean, otherwise the same finding as on `collision` (`property_unknown` or the type finding of MAP-28, whichever the rule uses); on other object types it stays unknown. The table of object types in 14.4 and the schema change.
- **Test world:** the border of the test world's maps gets `visible: true` on one map and not on the other, so that both can be checked; the test world's `fog` property is removed.
- **Tests:** validator tests (`visible` on a border true, false, not a boolean; `fog` now unknown); engine unit tests of the marker for a border (red line near it from the inside, the band outside, no marker without `visible`, none when the player is far); atmosphere tests without a fog (`fog` removed from the plan and the state); an e2e test that a map's edge shows the marker when the player walks to it and that the background is mist; a manual check on the iPhone.
- **Spec:** GAME-33 withdrawn when the story is built; GAME-55 (new: the mist background of every map) and MAP-36 (new: `visible` on a border) are in the requirement tables and on the "not yet implemented" list until then; MAP-28 and GAME-49 (changed: also for a border), MAP-20 and GAME-34 (changed: no `fog`), the fog paragraph of "Atmosphere" removed, the object type table, 14.2 ("Border: …").

Requirements: GAME-55 and MAP-36 (new, built and off the "not yet implemented" list); the fog requirement (withdrawn); MAP-28, GAME-49, MAP-20 and GAME-34 (changed).
Re-verified: GAME-02, GAME-42.

**Built as decided.** The marker code needed no change: it takes the stripe side from the player's position, so a border (the player inside) gets its band outside. Test world: the church's border is marked, the garden's is not. The test hook gained `background` (the camera colour). Open for the project owner: the check on the iPhone, and marking the borders of `brig` and `haselmattenstrasse` in the world project.

### Story 6.4r – Cells kept free of cloud banks — Done (2026-12-06)

World format 4 (decision 21, extended). Extends 6.4p before v4.0.0 is released. Found in the game preview: where ground or another cliff lies in front of a cliff with a bank, the mist lay over it, because the baked bank is drawn above everything.
- **Decided with the project owner (2026-12-06):** a mask layer, not a change of depth. A tile layer marked `cloudbank` = `clear` keeps the cells that hold one of its tiles free of the mist of cliffs **behind** them; the layer may be hidden (a hidden one counts). The engine bakes the bank in **painter's order** (column + row): puffs and cuts are interleaved, a cut (the cell's diamond and the drawn pixels of its tile's picture, `destination-out`) removes only the puffs of cells behind it, and the cells of a cliff never cut their own mist. The tiles of a `foot` layer cut too (a front cliff in front of another cliff, also in the same layer), those of a `top` layer do not. Changed the same day after the first builds were tried in the game preview with the world project's map `brig` (where the whole `Ground` layer is `clear`): a mask that cuts everywhere also cut the mist at the cliff's own foot, because ground lies under the cliff, and the diamond alone did not follow a tall cliff. One bake, once at load; the bank stays one image, no per-frame work.
- **Package:** the validator accepts `clear` (the finding for another value now names three values); the property on an object layer or the `collision` layer is unchanged. The JSON Schema, the format document, 14.4, GAME-54 and MAP-35 change.
- **Tests:** validator (`clear`, drawn and hidden); engine unit tests of the cells of a clear layer (also hidden, no bank of its own) and of the diamond.
- **Not done:** the test world's garden has no `clear` layer, and no e2e check; to check in the game preview against the world project's cliffs by the project owner.

- **Depth changed (found in the game preview: a tree in front of a cliff was covered by the mist):** the bank lies at depth -500 000, over the ground layers and under every object, figure and foreground layer, instead of over everything (1 850 000). Cliffs are ground tile layers, so their foot is still covered; objects (trees, props) and figures in front of a cliff are not. Objects standing on a rear cliff's top show through its mist. Considered: a per-layer bank at each layer's depth (ground in lower layers would still be covered).
- **Seams:** a picture is shrunk to the raster once and its alpha raised fourfold, and every shape cut out (a diamond or a picture) is drawn half a raster cell larger on each side, so the anti-aliased edges of neighbouring tiles overlap and no thin line of mist is left at their seams (white stripes over cliffs and ground).

- **Foot edge:** a puff has a solid core (opacity 1 up to 40% of its radius, then fading), so the foot of a cliff is hidden, not seen through the mist.
- **Development switch:** `&off=banks` (with `?debug=frames`) leaves the cloud banks out, to tell effects of the banks from the tile layers' own.

Requirements: none new (GAME-54 and MAP-35 changed).
Re-verified: GAME-54, MAP-35.

### Story 6.4s – Flyers can have a sound — Done (2026-12-06)

World format 4 (decision 23). Extends 6.4f.2 and 6.4o before v4.0.0 is released. Birds and aircraft make a sound when the world provides one.
- **Decided with the project owner (2026-12-06):** the sound is an optional `sound.*` in the flyer's folder (it is `sound.mp3`: MP3 like every sound of the format, because OGG does not play reliably on iOS); the distance fade is that of the existing sound sources; silent with reduced motion; the game's mute and volume apply. Then (same day, the project owner): the radius is an optional `radius` of `flyer.json` (tiles, 1 to 64, default 10) and `volume` (0 to 1, default 1); `path` becomes optional there.
- **Package:** `ambient/flyers/<name>/sound.mp3`, any flyer; `flyer_sound` (new finding code: not an MP3, larger than 3 MB); `figure.unreferenced` accepts the file; the file is not counted in the 15 MB of `audio/`. JSON Schemas and the format document are regenerated.
- **`flyer.json`:** gets the optional `radius` (a number from 1 to 64, decimals allowed) and `volume` (0 to 1); wrong values and other fields are `flyer_path`; `path` is optional now (default `level`), so an empty `{}` or a file with a radius only is valid.
- **Atlas index:** each flyer has `sound` (boolean, default false) and `soundRadius` (default 10) and `soundVolume` (default 1).
- **Engine and game preview:** `GameAudio.setFlyerSounds` loads the files with the map's; `updateFlyer` is called each frame by the atmosphere with the flight's place: a looping source starts with the flight, its gain follows `flyerSoundGain` (`sound-mix.ts`, with the flyer's radius and volume), and it dies away within 0.8 s when the flight ends or the scene is torn down. The sound state of the test hook has `flyer: { gain, playing }`.
- **Test world:** the airplane has a silent `sound.mp3`; the bird has none.
- **Tests:** validator (accepted on a still and an animated flyer, not an MP3, over 3 MB, a sound beside the flyers' folders); atlas index (`sound`); world data (the key and URL of a flyer's sound); `flyerSoundGain`.
- **Not done:** no unit test of the Web Audio part of `updateFlyer` and no e2e check; to listen to in the game preview with a real sound by the project owner.

Requirements: none new (GAME-32 and MAP-20 changed).
Re-verified: GAME-32, MAP-20, GAME-48, GAME-34.

### Story 6.4t – Terrain levels in the order of the layers: faces sorted with the objects — Done (2026-12-06)

World format 4 (decision 24). Replaces the depth band of MAP-37 before v4.0.0 is released. Found in the world project's cliff map, which has every situation: a walking level with buildings and forest, a raised ridge with rock faces on its two visible sides and rims on its back, a gorge cut into the walking level (a rock face on its far side, a rim on its near side), front cliffs at the map's edges and a back wall along the north edge.

- **Analysis of the cliff map (2026-12-06):** 9 tile layers in three levels (low, walking, high) and one decoration layer after all of them; tall tiles of two kinds, faces (paint down to 17 px above the cell's bottom corner) and rims (paint only in the top 21 rows, floating about 100 px above their cell); 429 of 449 objects stand on the walking level, 5 small ones on the high ground, 7 small ones in the gorge; 139 of 143 high-ground cells and 63 of 67 gorge cells are walkable today; 10 objects at the ridge's foot reach a few pixels above the face's top. A scan with the band put 560 of 573 spots in front of a cliff cell under every object.
- **Engine (`map-model.ts`, `draw-order.ts`, `GameScene.ts`), maps with a walking layer only:** the layers are drawn in the order of the file; each object layer with tile objects is a sort pass at its place, the figures sort into the first one after the walking layer; the tall tiles of a `face` layer join the pass of the next object layer as occluders with a guide from their paint (the lower outline of their opaque pixels, alpha 32 or more, measured once per picture at load, as the silhouettes read pixels) and the guide's lowest point as their depth; flat tiles of a `face` layer and every other tile layer are drawn at their place. The depth band (`RAISED_TILE_BAND`), the `tile` occluders and the figure's move into the band go; so do the uncommitted experiments of the analysis (paint per row, cell front, slot among tiles), except the paint measurement, which gives the guide. A `top` cloud bank lies over the pass its face layer joins and under the layers after it; a `foot` bank stays at -500 000. Maps without a walking layer keep GAME-19's standard stack.
- **Silhouettes (GAME-42):** face tiles cover figures like objects; every tile layer and object layer drawn after a figure's pass covers it where it is painted.
- **Development guides (MAP-18):** the occlusion guides show the guides of the face tiles.
- **Package:** the validator accepts `role` = `face` on a tile layer after the walking layer with an object layer after it; on a layer before the walking layer, on a map without a walking layer or with no object layer after it, it is a finding (`map_layer`); another value of `role` stays an error. JSON Schemas and the format document are regenerated; 14.4 gets the rules for the world maker (the order of the layers, faces, objects on other levels, faces at least as tall as what stands at their foot, collision keeps figures on the walking layer).
- **Test world:** the garden gets levels: a walking layer, a high ground with a face layer in front of it and a rim behind it, an object on the high ground in an object layer after it, a gorge with an object in an object layer before the walking layer.
- **Tests:** engine unit tests of the passes (order, the figures' pass, faces joining the next pass, flat tiles of a face layer), of the guide from the paint and of the cloud banks' depth; validator tests of `face`; e2e (game project) in the garden: the player in front of the face is drawn over it, behind the high ground its silhouette shows, the object on the high ground is drawn over the high ground.
- **World project (the project owner):** set `role` = `face` on the cliff map's rear-cliff layer and back-wall layer; move the decoration layer before the high-ground layers (after the faces); put the 5 objects on the high ground into an object layer after the high-ground layers and the 7 objects in the gorge into an object layer before the walking layer; extend the collision over the high ground and the gorge. Checked in the game preview against Tiled.
- **Downstream document for the world project:** a markdown file under `world/` (gitignored, the event's own: nothing of it enters the repository, a commit or an outside service), in the language of the existing handover. It tells the world maker what to do, in the order of the work: the rule (the layer order is the draw order; the walking layer's object layer holds the figures; `face` layers join the next object layer; objects on another level in an object layer at that level's place; faces at least as tall as what stands at their foot; collision keeps figures on the walking layer); then, for each map of the world, the layers by name with the role they get, the new order of the layers, the objects to move (by id and position, from the analysis), and the cells the collision must cover; then how to check it (`zappaloo validate`, the game preview beside Tiled, the occlusion guides with `?debug=frames`); and the finding codes a wrong map gets. It links to the format document `world-v4.md` for the exact rules instead of repeating them. To decide at the start of the story: the file name (suggestion: `zappaloo-6.4t-terrain-levels.md`, or a chapter in the handover of story 6.4f.4). Written last, when the engine and the validator are done, so it describes what was built; it is checked by validating a copy of the world package with its instructions applied.
- Release notes: cliffs, high ground and gorges hide figures and objects as they are drawn in Tiled; a face layer is marked with `role` = `face`.

- **Done as built:** `map-model.ts` plans the depths (`levelPlan`: a layer's place decides, a stride apart; the layers before the figures' pass below the foot clouds), `applyFaceGuides` gives each face its depth and, in the figures' pass, its guide; `face-guide.ts` measures the lower outline; the band, the `tile` occluders and the figure's move into the band are gone. `ParsedMap` gained `faces`, `faceCells`, `figureBase`, `figureLayer`, `layerDepths` and `topBankDepth`; the test hook state has `drawOrder`. The validator checks `role` (`ground`, `face`; another value is an error: decided 2026-12-06, the story had assumed it was already one) in `checkLayerRoles`.
- **Test world:** the garden's `boden` is the walking layer, `fels` and `fels-hinten` are face layers, `Schlucht` (object 50) lies before the walking layer, `hoehe` (flat high ground) and `Hoehe-Objekte` (object 51) after the figures' pass; spawns `hinter-fels` and `vor-fels`. No rim layer: a rim is a face layer without paint at the foot, which the guide's unit tests cover.
- **Tests:** `face-guide.test.ts`, `map-model.test.ts`, `draw-order.test.ts`, `validate.test.ts`, e2e `[MAP-37][GAME-42]` in the garden; the game e2e project ran fully (50 passed). Also the helper `gameState` of the e2e tests reads again while the scene changes its map (a flaky CI failure of the quest test).
- **Downstream document:** `world/zappaloo-6.4t-terrain-levels.md` (gitignored). Checked by validating a copy of the world package with the face roles, the new object layers and the moved layer applied (accepted); the roles of `ground border` and `ground high border` are left to the world maker's decision by the rule, and the object and collision lists come from the object's feet, to be confirmed in the preview.

Requirements: none new (MAP-37 changed, its decision paragraph in 14.4 rewritten).
Re-verified: GAME-19, GAME-42, GAME-54, MAP-18, MAP-35.

### Story 6.4u – Fixes from the review of epic 6.4 — Done (2026-12-07)

Added 2026-12-06 at the project owner's request, from the review of the epic on the same day (read-only; three reviewers for quests and achievements, world format 4 and the engine, and the website polish; the high and the main medium findings were checked in the code). The finding codes (W1, Q1, …) are the review's.

- **To decide at the start of the story** (recommendation first):
  1. *Q1, hidden quest items and QST-06.* QST-06, 3.10 ("Start") and decision 11 say the hidden collectibles "are not in the data the guest's game loads"; as built in 6.4a (decided then, written only in this file) the map files keep them and `GET /api/world` lists them in `hiddenCollectibles`; a find is refused. Recommendation: reword QST-06, 3.10 and decision 11 to what was built ("not shown and cannot be picked up; their positions stay in the shared map files"), rather than stripping the maps per guest.
  2. *Q4, a talk the game can never record.* The quest editor accepts an NPC whose action at that state is a page or "none" as a talk task or as the start, but the game stores a talk only when a dialogue opens (decision 5), so such a quest never starts or never ends. Recommendation: a warning in the editor next to the task or the start ("zeigt in dieser Stufe keinen Dialog"), not a refusal, because the admin may assign the dialogue afterwards.
  3. *W2, a face layer with a foot bank.* The faces of a `face` layer are drawn in the figures' pass, over a `foot` bank at -500 000, so the foot of such a cliff shows again; the test world's `fels` has both. Recommendation: the validator refuses `cloudbank` = `foot` on a `face` layer (`map_layer`: a front cliff does not stand on a level), and the test world's `fels` loses `role` = `face`.
  4. *W1, the figures' pass.* Recommendation: the code follows decision 24 as written: the sort passes and the figures' pass are the **visible object layers with tile objects**; an object layer with points or shapes only, or a hidden one, is no pass. MAP-37 and 14.4 say so.
- **W1 (high):** `levelPlan` (`game-engine/src/map-model.ts`) takes the first object layer after the walking layer as the figures' pass, whatever it holds, so a layer with only points (spawns, paths) or a hidden layer before the props puts every prop over the figures and drops their guides. Fix by decision 4 above; a unit test with a points-only and a hidden object layer before the props; the native draw path uses each object's own pass depth.
- **Q2:** restore the test of the step `set-achievements` (removed in story 6.4d.2): a database with set achievements, the admin's texts in `achievement_texts` and unlocks; the step makes one achievement per set with the texts (or the label) and the icon, keeps the unlocks, and runs once.
- **Q3:** a new quest gets `max(position) + 1` (`QuestService.create`), as an achievement does, not the number of quests; a test that deletes a quest and creates one.
- **Q1, Q4, W2:** as decided above, with tests (QST-01 for the editor warning, MAP-35/MAP-37 for the validator).
- **P2:** the field "App-Name" checks the 12 characters by graphemes with the shared schema, not by `maxLength` (an emoji counts as one, as on the server); a component test tagged PWA-08.
- **Spec and mocks, text only:** 14.4 "Format version 4: tall terrain tiles" (the rules for maps without a walking layer only, W4); the depths of top banks and 999 000 on maps without a walking layer (W5); the silhouette paragraph without the fog and with faces and later layers as covers (W6); GAME-34 "flyers are not shown and no flyer sound plays" (W14); the origin note of MAP-37 (W13); the pinned bubble in 3.6 as history (P4); step 3 of the RSVP with the remarks (7.4); portals with `showIndicator` in `GET /api/admin/world/objects` (14.4); "object, NPC or portal" in `spec/mocks/README.md` and the mock's notes (P5); ACH-06 "the unlocked ones first" (Q5, the order as built); the MAP-20 note in `spec/test-strategy.md` 5 (format 4); ACH-05 in the prose list of withdrawn requirements; the second decisions 15 and 16 of this file become 15a and 16a, with their references.
- **Not yet tested** (`spec/test-strategy.md` 5): entries for the manual checks of this epic: GAME-52/GAME-53 (iPhone: no callout, smooth walk), GAME-54/GAME-55 (iPhone: frame rate with banks, the marked border), WEB-16 (WhatsApp preview on staging), PWA-08 (the name proposed by "Zum Home-Bildschirm").
- **Small code fixes:** QST-07's list of guests uses strictly later (`>`) like the stage rules; the collect queue deletes an entry after sending only if it is still the one sent (a second talk is not lost); `role` on a group layer is reported like `cloudbank`; `pointercancel` ends steering only for the steering pointer; a portrait without `?v=` is sent with `no-cache`; `publicWorld` computes the quest view once; stale comments (the removed band in `map-model.ts`, `walkLayerOrder`, `flyers.ts` "exactly the field `path`", `bubble-layer.ts`, `schema.ts` on `achievement_texts`, `shared/src/achievements.ts`) and `#raisedPictures` renamed `#facePictures`.
- **Tests, quality:** the `[SEC-10]` tag of the link preview test asserts the noindex rules or goes; a 403 test for a portrait with guest access off; the MAP-37 e2e test checks every front face, not `some`; the title "shows portals read-only" follows its assertion; the 600 ms wait of the GAME-30 test is explained or replaced by a poll.
- **Backlog:** a follow-up to drop `achievement_texts` once a release has run `set-achievements` (at the earliest after v4.0.0), in the roadmap's notes or the next epic that touches achievements.
- **Not in this story** (recorded as accepted or for later, to confirm with the project owner): og:image from the request's host instead of `PUBLIC_URL` (correct behind Caddy); any guest with world access can fetch a portrait by its id; the talk endpoint stores a talk to any NPC of the world (the same trust as finds); the depth plan has no bound for very many layers; flyer sounds are not counted in the 15 MB of `audio/` (decision 23); the guest dialogue keeps the guest as opened; migrated set icons are not checked against the 128 px limit; `GameScene.ts` (3 257 lines) is not split.

Requirements: none new (QST-06, ACH-06, MAP-37 and GAME-34 reworded as decided).
Re-verified: QST-01, QST-06, QST-07, ACH-03, MAP-35, MAP-37, GAME-19, GAME-52, PWA-08, CNT-11.

## Report

### Epic report (2026-12-06, before story 6.4u)

Written at the project owner's request before the fix story 6.4u is built. The epic stays **in progress** until 6.4u is done; then the final verification (`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run req-report`) fills in "Tests", the requirement numbers are checked again, and the status becomes done.

**Summary:** Guests get quests: series of stages with tasks in the game world (pick up collectibles, talk to NPCs), NPCs whose dialogue follows the guest's stage, hidden items that appear as the quest goes on, and an achievement as reward from a new achievements editor. The world package is format version 4 only: tall terrain tiles for cliffs, terrain levels drawn in the order of the layers with faces sorted among the objects, cloud banks at the ends of cliffs, a marked border and a mist background instead of the fog, flyers (an airplane with a banner next to the birds, along the grid, with frames and a sound) and figure shadows by body. Next to it: hold-to-steer with the mouse and a touch joystick, a portrait library, a guest dialogue instead of the pinned bubble, the event's name in link previews, an app name for the home screen, reviewed instruction texts, and portal indicators that can be turned off. The release that contains the epic is v4.0.0 (Quests).

**Stories:**

- 6.4a Talks and quest progress on the server – changed (the mark "after the others" was replaced by stages in 6.4b; stored completion added as a follow-up).
- 6.4b Quest editor in Erlebniswelt – done (with the reset per guest, QST-07).
- 6.4c Quest-driven dialogues in the game – done (with the stored stage, decision 16, and the precedence of decision 17).
- 6.4d Achievements editor and quest achievements – split into 6.4d.1 – 6.4d.3.
- 6.4d.1 Achievements with a trigger, migrated from the sets – done (a data step `set-achievements` instead of an SQL migration).
- 6.4d.2 The achievements editor – changed (`achievement_texts` is kept, not dropped, so an update from v3.0.0 keeps the admin's texts).
- 6.4d.3 Quest achievements – done.
- 6.4e Game robustness after the 6.2 review – done (the "tween clock" comment and the "mock/code text drift" could not be located).
- 6.4f World format 4 – split into 6.4f.1 – 6.4f.4.
- 6.4f.1 Format 4 with tall terrain tiles – done.
- 6.4f.2 Flyers – done.
- 6.4f.3 Figure shadows by body and offset – done.
- 6.4f.4 Handover for the world project – done (outside the repository).
- 6.4g Portrait library – done.
- 6.4h Guest dialogue instead of a pinned bubble – done (no phone e2e test: the `game` project is desktop Chromium).
- 6.4i RSVP "Sonstiges" – done (the remarks moved into step 3, asked by the project owner).
- 6.4j Instruction texts reviewed by the project owner – done.
- 6.4k Link preview – done.
- 6.4l App name for the home screen – done.
- 6.4m Hold to steer – done (added after the other stories, decision 19).
- 6.4n Portal indicators and sections – done (added).
- 6.4o Flyers along the grid, larger animated still flyers – done (added).
- 6.4p Cloud banks at the ends of cliffs – done (added; foot edges corrected 2026-12-05).
- 6.4q Marked border, no fog, mist background – done (added).
- 6.4r Cells kept free of cloud banks – done (added; bank depth moved to -500 000).
- 6.4s Flyers can have a sound – done (added).
- 6.4t Terrain levels in the order of the layers – done (added; replaces the depth band of MAP-37).
- 6.4u Fixes from the review of epic 6.4 – open.

**Requirements:** 21 of 21 planned for this epic implemented (requirement report of 2026-12-06): QST-01 – QST-07, ACH-06, CNT-11, WEB-16, PWA-08, MAP-33 – MAP-37, GAME-52 – GAME-55. Withdrawn: ACH-05 (replaced by ACH-06) and GAME-33 (no fog). Changed: ACH-03, MAP-20, MAP-28, MAP-31, MAP-32, GAME-24, GAME-26, GAME-28, GAME-32, GAME-34, GAME-41, GAME-49, PRES-10, RSVP-20. Overall: 286 of 345 active requirements implemented, 59 not yet implemented (69 before the epic). Whether all of them have passing tests is confirmed by the final verification after story 6.4u; the report of 2026-12-06 ran on the results of targeted runs only.

**Tests:** to be filled in by the final verification after story 6.4u. Known so far: each story ran its targeted tests (recorded in the stories); the game e2e project ran fully in story 6.4t (50 passed). The schemas generated from the format definitions equal the committed ones (checked in the review). Not run: the deployment test (CI only). Manual checks still open: see "Waiting on the project owner".

**Spec changes and deviations:**

- New requirements: QST-01 – QST-07, ACH-06, CNT-11, WEB-16, PWA-08, MAP-33 – MAP-37, GAME-52 – GAME-55 (WEB-16 and PWA-08 were planned, the others added with the epic's refinement and its late stories).
- sw-architecture.md 3.9, 3.10 (quests), 3.5 and 14.2 (controls, atmosphere: no fog, mist background, cloud banks), 14.4 (format version 4, tall tiles, flyers, figures, layer order and the walking layer, border), 6.2 (portraits), 7.4 (RSVP step 3), the PWA and WEB parts; 19.7 and migration `0046` (format 3 removed).
- Migrations `0041` – `0048`; the data step `set-achievements` after the migrations (not run by the CLI `migrate`).
- World format 4 was extended in place several times before its release (6.4f.2, 6.4f.3, 6.4o – 6.4t), each recorded as a decision; no version of format 4 has been released.
- Deviations recorded in the stories: hidden quest items are a list, not stripped maps (6.4a; the wording of QST-06 follows in 6.4u); `achievement_texts` kept (6.4d.2); the depth band of MAP-37 replaced by terrain levels (6.4t).
- The review of 2026-12-06 found 1 high, 8 medium and about 20 low findings; they are story 6.4u.

**Remaining requirements by epic:** 1 → 1, 7 → 14, 8 → 2, 9 → 31, 10 → 7, 11 → 1, 12 → 3. All other epics: 0.

**Waiting on the project owner:**

- The decisions at the start of story 6.4u (Q1, Q4, W2, W1), then the story itself.
- Manual checks: the iPhone for 6.4m (no callout, smooth walk), 6.4p (frame rate with the cloud banks) and 6.4q (the marked border); WhatsApp on staging for WEB-16; "Zum Home-Bildschirm" for PWA-08; in the game preview, the `clear` banks against the world project's cliffs (6.4r), the flyer sound with a real sound (6.4s) and the cliff map after the changes of 6.4t.
- The world project: convert the package to format 4 (handover of 6.4f.4), mark the borders of the maps that have one (6.4q), and apply the terrain levels (`world/zappaloo-6.4t-terrain-levels.md`).
- **Release notes of v4.0.0** (OPS-19): three commit subjects of the branch, which is pushed already, would read wrong: `97431bf` "2" (listed under Changed as "2"), `872066b` "fix: Figure shadows …" (a fix of unreleased code, listed under Fixed), and `c5b32c6` "chore: Game robustness …" (fixes of v3.0.0, left out). Recommendation: correct the generated notes by hand at the release, rather than rewriting the pushed branch.
- The pull request after story 6.4u, and the release v4.0.0 (Quests) with epic 6.3. After the update, each environment imports a world of format version 4.

**Risks and notes:**

- Upgrading from v3.0.0 runs migrations `0040` – `0048` and the step `set-achievements` in one go; its test is restored in 6.4u (Q2). A staging run on a restore of prod is the real check.
- The terrain levels (6.4t) are the newest and largest engine change, checked on the test world only; the world project's maps need the layer changes before the release.
- `achievement_texts` must be dropped by a later story once a release has run the step (tracked by 6.4u).
- Nothing refined depends on 6.4 alone: epic 8 also needs epic 7 (open), so no epic becomes ready.

### Epic report (2026-12-07)

**Summary:** Guests get quests: series of stages with tasks in the game world (pick up collectibles, talk to NPCs), NPCs whose dialogue follows the guest's stage, hidden items that appear as the quest goes on, and an achievement as reward from a new achievements editor. The world package is format version 4 only: tall terrain tiles for cliffs, terrain levels drawn in the order of the layers, flyers along the grid with an optional sound, figure shadows by body, and cloud banks at the ends of cliffs. The review fixes of story 6.4u are in: the sort passes, the front-cliff rule, the editor warning for talks that show no dialogue, the pointer cancel of the steering, and the test fixes.

**Stories:**

- 6.4a Talks and quest progress on the server – changed (the mark "after the others" was replaced by stages in 6.4b; stored completion added as a follow-up).
- 6.4b Quest editor in Erlebniswelt – done (with the reset per guest, QST-07).
- 6.4c Quest-driven dialogues in the game – done (with the stored stage, decision 16, and the precedence of decision 17).
- 6.4d Achievements editor and quest achievements – split into 6.4d.1 – 6.4d.3.
- 6.4d.1 Achievements with a trigger, migrated from the sets – done (a data step set-achievements instead of an SQL migration).
- 6.4d.2 The achievements editor – changed (achievement_texts is kept, not dropped, so an update from v3.0.0 keeps the admin's texts; a later release drops it, see the roadmap notes).
- 6.4d.3 Quest achievements – done.
- 6.4e Game robustness after the 6.2 review – done.
- 6.4f World format 4 – split into 6.4f.1 – 6.4f.4.
- 6.4f.1 Format 4 with tall terrain tiles – done.
- 6.4f.2 Flyers – done.
- 6.4f.3 Figure shadows by body and offset – done.
- 6.4f.4 Handover for the world project – done (outside the repository).
- 6.4g Portrait library – done.
- 6.4h Guest dialogue instead of a pinned bubble – done.
- 6.4i RSVP "Sonstiges" – done (the remarks moved into step 3, asked by the project owner).
- 6.4j Instruction texts reviewed by the project owner – done.
- 6.4k Link preview – done.
- 6.4l App name for the home screen – done.
- 6.4m Hold to steer – done.
- 6.4n Portal indicators and sections – done.
- 6.4o Flyers along the grid, larger animated still flyers – done.
- 6.4p Cloud banks at the ends of cliffs – done.
- 6.4q Border marked, fog removed, mist background – done.
- 6.4r Cells kept free of cloud banks – done.
- 6.4s Flyers can have a sound – done.
- 6.4t Terrain levels in the order of the layers – done.
- 6.4u Fixes from the review of epic 6.4 – done (2026-12-07): the findings of the review as listed in the story, each as its own commit.

**Requirements:** the 21 requirements of this epic are implemented, all with passing tests (requirement report). Overall: 286 of 345 active requirements implemented; 59 not yet implemented (listed in test-strategy.md 5). Eleven implemented requirements show an error in the report, all from the deployment results (see Tests).

**Tests:**

- Unit and integration (Vitest, full run on 2026-12-07 after the last fix): 2195 tests in 211 files, all passed.
- End-to-end (Playwright, full run without the @flaky tests): 100 passed, 33 skipped (the flaky ones, below), 0 failed.
- End-to-end, @flaky tests (npm run test:e2e:flaky): 37 results, all passed. Nine tests carry the tag, each with a row in test-strategy 8.8: GAME-10/03/30 (game), ACC-14 (accounts, desktop-webkit) and ROLE-07 (admin, mobile-ios). The last two were added in 6.4u: they failed once in a full run under load and passed alone.
- npm run lint and npm run typecheck: passed. Lint needs a larger Node heap on this machine (NODE_OPTIONS=--max-old-space-size=6144); the default heap ran out on the whole repository.
- npm run req-report: 11 errors, all from reports/vitest-deploy.json (17 Nov 2026). That file is only produced on CI (npm run test:deploy does not run in the devcontainer), so the errors are the known stale results, not failures of this epic.
- Manual checks: none run in this story. Open (see 5 of test-strategy): GAME-52/GAME-53 and GAME-54/GAME-55 on an iPhone, WEB-16 in WhatsApp on staging, PWA-08 "Zum Home-Bildschirm".

**Spec changes and deviations:**

- Q1 (story 6.4u): QST-06, 3.10 and decision 11 describe what was built: the map files keep hidden collectibles, the server lists them as hidden and refuses a find.
- Q4: a talk task to an NPC that shows no dialogue at its stage is marked in the editor (not refused); the server says which NPCs show a dialogue (the dialogue flag of the quest choices).
- W2: a face layer has no foot cloud bank; the validator refuses it (MAP-37). The test world's front cliff is no longer a face (the rear cliff fels-hinten gives the faces); the garden e2e test of MAP-37 is adapted.
- W4, W5, W6, W13, W14: 14.4, the layer-order paragraph, the silhouette paragraph (no fog, GAME-33 withdrawn), the origin note of MAP-37 and GAME-34 (no flyers and no flyer sound with reduced motion).
- Decision numbering: the second decisions 15 and 16 of this file (flyers, figure body) are 15a and 16a; their references follow.
- MAP-20 in test-strategy: the platform reads format 4 only. ACH-05 and GAME-33 are on the withdrawn list. ACH-06: unlocked achievements first, then the locked ones in the admin's order.
- Portals in GET /api/admin/world/objects carry showIndicator; RSVP step 3 holds the Anmerkungen (RSVP-20).

**Remaining requirements by epic** (requirement report): epic 1 – 1; epic 7 – 14; epic 8 – 2; epic 9 – 31; epic 10 – 7; epic 11 – 1; epic 12 – 3. Total 59.

**Waiting on the project owner:** the release of format 4 as v4.0.0 (the epic's release point); the four device or staging checks above; the decision to drop achievement_texts in a later release (roadmap note), after a release has run set-achievements.

**Risks and notes:**

- Epic 7 is still open; epic 8 depends on 6.4 and 7, so nothing becomes ready from this epic.
- Commit d41ad2c is titled test: but also holds spec edits (the withdrawn list and the flaky row in test-strategy); the message does not show that.
- The deployment results file is from 17 Nov 2026; the deploy test must run on CI before the release.
