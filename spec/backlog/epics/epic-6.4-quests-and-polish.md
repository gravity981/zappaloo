# Epic 6.4 – Quests and Polish

| Status | Release | Depends on | Branch |
|---|---|---|---|
| in progress | Quests (v4.0.0) | 6.3 | `feature/epic-6.4-quests-and-polish` |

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
2. **Release:** the **Quests** release, v4.0.0, together with epic 6.3, whose removal of world format 2 makes it a major version (decided 2026-12-02; the Living-world pilot was v3.0.0, after epic 6.2). This epic itself changes no package format.
3. **Quests are defined in the admin area**, in a new tab "Quests" of Erlebniswelt, not in the world package. Tasks name collectibles and NPCs by map id and object name, like the actions of objects and NPCs (MAP-15, MAP-21). No world format version changes.
4. **Tasks count in any order.** A quest without a start (decision 11) is active from the beginning, and its tasks count whenever they were done, also before the quest existed. In a quest with a start, a talk counts only from the start on; a find counts whenever it was made, because the quest's items are hidden before the start (decision 11), so an earlier find can only be one made before the quest existed, and the quest must stay possible (a pickup cannot be repeated, GAME-47). A task can be marked **"after the others"** (e.g. "bring the rings back to the groom"): it counts only when it is done while every task without the mark is done.
5. **A guest talks to an NPC when its dialogue opens** in the game (by a tap on the NPC or on its greeting bubble). Reaching the end of the dialogue is not needed; coming near (the greeting bubble) does not count.
6. **Quest-driven dialogues are stages of the quest.** A quest's stage for a guest is the number of its tasks the guest has done: 0, 1, …, n (complete); in a quest with a start, the start talk is its first task, so stage 0 means "not started". Per stage the admin can pick the dialogue that an NPC shows instead of its normal action. A quest may have no stage dialogues at all (e.g. "talk to all the special NPCs"). Whether ring A or ring B is found first gives the same stage. Together with the start (decision 11), every stage of the groom's quest has one meaning: not started ("I lost the rings!", which starts the quest), started, 1 ring, 2 rings, complete.
7. **Several quests with a dialogue for the same NPC:** unfinished quests come first, in the order of the tab "Quests", then the completed ones in that order; without any, the NPC runs its normal action. A completed quest's dialogue stays (decision 12) but does not block a later quest with the same NPC.
8. **Guests see nothing of quests outside the dialogues**: no quest log and no progress. The quest's achievement is listed in "Erfolge" like every achievement (ACH-01): locked and greyed out with its hint until the quest is complete.
9. **The 6.2 review's follow-ups** 9 – 12 and 16 (epic 6.2, report) are taken into this epic (story 6.4e).
10. **Tall terrain tiles stay in world format version 3** (story 6.4f), as an exception to the rule that a released format version is not extended in place (14.4, 19.7). The engine already accepts image-collection tiles of any size in tile layers but draws a tall one in a different place than Tiled does, so the change counts as a fix and needs no new format version. Sheet tiles may be as wide as the world's tile and a whole multiple of its height. Height levels (a plateau a guest walks on) are not part of it. Consequence accepted: a package with tall sheet tiles still says `formatVersion: 3`, but v3.0.0 refuses it (`map_tileset`); the release notes say so.
11. **A quest can start with a talk, and its items stay hidden until then** (asked by the project owner: a guest who picks up a ring before meeting the groom would break the dialogue). A quest has an optional start: talking to a chosen NPC. The collectibles of a quest with a start are not shown and cannot be picked up until the guest has started it; the server leaves them out of the guest's world, so they cannot be found early in the map data. When the start talk is stored, they appear **silently**, without an effect, also on the map the guest is on. A collectible belongs to at most one quest. The game preview shows every item. Considered and rejected: a dialogue per combination of tasks done (6 or more dialogues per NPC, a matrix in the editor) and items that are visible but cannot be picked up before the start (looks like a bug).
12. **A stage dialogue stays until a later stage names another one, also after the quest is complete** (asked by the project owner: the groom must not fall back to "I lost the rings!"). An NPC shows the dialogue of the highest stage at or below the guest's stage that names one for it; only an NPC for which no such stage names a dialogue runs its normal action. So the admin writes the groom's "not started" dialogue as a stage of the quest, not as his normal action, and his "complete" dialogue stays for good.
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
    - Considered and rejected: the editor as a tab of Erlebniswelt; several triggers per achievement; starting with an empty editor; hiding quest items from Sammelobjekte; and, before that the same day, removing set achievements and the tab "Sammelobjekte" altogether.

## Stories

### Story 6.4a – Talks and quest progress on the server — Done (2026-12-02)

- The table `world_npc_talks` (event, user, map id, NPC name, time of the first and of the last talk); `POST /api/world/npcs/<map>/<name>/talk` stores a talk of the signed-in guest when the game opens the NPC's dialogue (behind guest access, MAP-19; `404` when the active world has no such NPC). A talk the server has not taken is sent again silently and kept in the tab, as finds are (GAME-47, story 6.2n).
- The tables of the quests (ordered quests with title and optional start NPC; their tasks with kind `collect` or `talk`, map id, object name and the mark "after the others"; the stage dialogues: quest, stage, map id, NPC name, dialogue id) and the migration.
- One shared function computes a guest's quests: whether it has started, per task done or not (decision 4; a task marked "after the others" is done when the guest's last talk to that NPC, or the find, is not earlier than the moment the last unmarked task was done), the stage, whether the quest is complete, and the collectibles hidden from the guest (decision 11). A task whose object is not in the active world is not done and is not counted against the guest; to decide at the start of the story: whether such a task blocks the quest or is skipped.
- `GET /api/world` leaves the hidden collectibles out for the guest; the answer of a talk that starts a quest lists the collectibles that are now shown. A find of a hidden collectible is refused (`404`, as for an unknown one).
- Unit and integration tests, also for finds and talks made before the quest was created, and for talks before and after the start.

Requirements: QST-02, QST-03, QST-06.

Decisions made while building it (2026-12-02, with the project owner):
- **A task whose collectible or NPC is not in the active world is skipped**, not counted and not held against the guest. A quest whose start NPC is gone is active from the beginning, so its items do not stay hidden for good; a quest without a counting task is never complete.
- **Hidden items are a list, not stripped maps:** `GET /api/world` carries `hiddenCollectibles`, and the map files stay shared and cacheable (the positions can be read there). A find of a hidden item is refused unless the guest already has it.
- **Only a talk can be marked "after the others"** (a pickup cannot be repeated): the database refuses the mark on a collectible (migration `0042`), the rules ignore it, and the editor of 6.4b offers it for talks only.
- The stage of a quest with a start stays 0 until the start talk is stored; finds made before do not move it.
- QST-02 and QST-03 are done. **QST-06 stays on the "not yet implemented" list until story 6.4c**: the server hides and refuses, but the engine still draws a hidden item until 6.4c skips it and adds the items a start talk shows.

### Story 6.4b – Quest editor in Erlebniswelt

Mock screens: a new tab "Quests" of Erlebniswelt (admin), added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before it is built.
- A list of the quests, in an order the admin changes; per quest: title, the optional start (an NPC of a map), tasks (pick a collectible or an NPC of a map from the active world, the mark "after the others", offered for talk tasks only (decided 2026-12-02: a pickup cannot be repeated, so a marked collectible could make the quest impossible; the database refuses the mark on a collectible too); a collectible already in another quest cannot be picked), and per stage the dialogue of each chosen NPC, with the stage names the guest's situation ("not started", "started", "after 1 task", …, "complete"). The quest's reward is an achievement of the achievements editor linked to its completion (decision 15, story 6.4d); the quest editor has no achievement fields of its own.
- To decide at the start of the story: the limits (number of quests, tasks per quest), whether a dialogue in use by a quest can be deleted (today: not while an object shows it, 14.4), and whether the admin sees per quest how many guests completed it and can reset a guest's progress (as with collectible sets, MAP-26).
- Audited with ids only. Quests survive a new world package while the map ids and object names stay; tasks of objects a new package no longer has are marked in the editor.

Requirements: QST-01.

### Story 6.4c – Quest-driven dialogues in the game

- `GET /api/world` carries, per NPC, the dialogue it shows for this guest (decisions 6, 7, 12) instead of only its normal action; the greeting bubble follows that dialogue (GAME-37), and so do its name and label (GAME-40).
- After a find or a talk the stage can change: the answer of the find (`POST /api/world/collectibles/…`) and of the talk carries the changed NPC dialogues, so the next tap on the groom shows the new one without a reload.
- Engine: collectibles that the start talk makes visible are added to the running map silently (decision 11); today the engine can only remove a collectible. An offline start talk shows them once the server has taken it.
- An e2e test with the groom example of decision 6 in the test world: the rings are hidden before the start, the groom's dialogue changes with each stage and stays after completion.

Requirements: QST-04, QST-06.

### Story 6.4d – Achievements editor and quest achievements

Split on 2026-12-02 into three substories, built in this order (decision 15). 6.4d.1 and 6.4d.2 do not need the quests and can be built before 6.4a – 6.4c are done; 6.4d.3 needs them.

### Story 6.4d.1 – Achievements with a trigger, migrated from the sets

No new screen for guests or admins: after this story everything looks as before, but the achievements are stored on their own.
- **Storage:** a table of achievements (event, id, order, icon, title, text, hint, trigger kind and target: `collectibles` with a set id for now), replacing `achievement_texts`; unlocks stay in `achievement_unlocks`, keyed by the achievement.
- **Migration** (decision 15): one achievement per set that is an achievement today, linked to it, with the admin's texts or the set's label, and the set's icon copied into the achievement; the stored unlocks keep pointing to it. A test runs it on a database with set achievements, texts and unlocks.
- **Unlocking by the link** (ACH-03 changed): a complete set unlocks the achievement linked to it, no longer every set automatically; a set without one unlocks nothing. A reset of a set's finds (MAP-26) locks the achievement linked to it. `GET /api/achievements` lists the achievements in their order, without those whose trigger points to nothing (ACH-01). The card after the last item of a set (ACH-04) stays.
- Until story 6.4d.2, the card "Erfolge der Sätze" in Sammelobjekte edits the texts of the achievement linked to the set (ACH-05 keeps working).
- Tests: the migration, unlocking by the link, a set without a linked achievement unlocks nothing, the reset; the existing tests of ACH-01 – ACH-05 and MAP-26 pass unchanged or are ported.

Requirements: none new.
Re-verified: ACH-01, ACH-02, ACH-03 (changed), ACH-04, ACH-05, MAP-26.

### Story 6.4d.2 – The achievements editor

Mock screens: a new admin page "Erfolge" (list and editor) and its entry in the admin navigation, added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before it is built; the tab "Sammelobjekte" without its card "Erfolge der Sätze".
- **Editor** (decision 15, ACH-06): the admin page "Erfolge" lists the achievements in the admin's order; create, edit, reorder, delete. Each has an icon (uploaded), title, text, hint and exactly one trigger, picked from the triggers the platform offers: "Sammelobjekte vollständig: `<set>`" (the sets of the active package) for now; story 6.4d.3 adds the quests. A set already linked cannot be picked again. An achievement whose trigger points to nothing is marked. Audited with ids only.
- The card "Erfolge der Sätze" in Sammelobjekte and `PUT /api/admin/world/collectibles/<set>/achievement` are removed, and ACH-05 is withdrawn (replaced by ACH-06); the rest of Sammelobjekte stays.
- To decide at the start of the story: the icon (format and size, e.g. PNG up to 128 × 128 px kept as uploaded like a portrait, CNT-08) and the picture of an achievement without one; the place of "Erfolge" in the admin navigation.
- Tests: the editor's API (validation, one trigger per set, order, audit, access for admins only) and its form; an e2e test that creates an achievement for a set, completes the set and sees the card and the profile entry.

Requirements: ACH-06.
Re-verified: ACH-01, ACH-03, ACH-04.

### Story 6.4d.3 – Quest achievements

Needs stories 6.4a – 6.4c.
- The trigger "Quest abgeschlossen: `<quest>`" in the editor; a quest already linked cannot be picked again, and a deleted quest marks its achievement.
- Completing a quest unlocks the achievement linked to it (QST-05). The card "Erfolg freigeschaltet" (ACH-04) appears after the pickup animation when a find completes the quest, and when the dialogue is closed when a talk completes it.
- An e2e test with a quest without a start and without stage dialogues, whose tasks are talks only ("talk to all the special NPCs"), linked to an achievement: the NPCs keep their normal dialogues, and the card appears when the dialogue of the last one is closed. An e2e test of the rings' quest: its achievement unlocks when the rings are brought back to the groom.

Requirements: QST-05.
Re-verified: ACH-02, ACH-04, ACH-06.

### Story 6.4e – Game robustness after the 6.2 review

The follow-ups of the review of epic 6.2 (its report, findings 9 – 12 and 16):
- 9: a page opened in the 250 ms after a portal's white-out leaves the game on the white screen.
- 10: the atlas build decodes every picture at once, with no pixel budget.
- 11: the achievement card is lost when the map restarts during the pickup animation (the unlock is stored).
- 12: the loading veil is not removed when a game is destroyed.
- 16: stale comments and texts, the audit entry of a reset of an unknown user, the missing 403 test for collecting with guest access off, the speaker button's `aria-pressed`, the card without `aria-modal`, mock/code text drift, wall-clock waits in e2e tests, a collectible's collision after pickup.

Requirements: none new.
Re-verified: GAME-30, GAME-47, GAME-48, GAME-50, MAP-26, MAP-30, ACH-04.

### Story 6.4f – Tall terrain tiles (vertical terrain without height levels)

For cliffs and other vertical terrain painted in tile layers, e.g. with Tiled's terrain brush (decision 10).
- **Validator:** a sheet tileset may have tiles as wide as the world's tile and a whole multiple of its height, e.g. 64 × 64, 64 × 96, 64 × 128 in a 64 × 32 world (today `sizeMatches` in `backend/src/world/maps.ts` requires the world's size). To decide at the start of the story: the upper limit of the height. Wider tiles stay refused. 14.4 ("`tileWidth`, `tileHeight`": "every tileset uses them") and the JSON Schema of the map are changed.
- **Engine and game preview:** a tile taller than the world's tile is drawn bottom-aligned on its grid cell, as Tiled draws it: Phaser places it from the top of the cell (`Tile.updatePixelXY`), so it lies lower by the extra height today. The same applies to tall image-collection tiles in tile layers, which format 3 already accepts. Culling (`iso-cull.ts`, which knows the base tile height only) keeps a tall tile until its picture leaves the view, and the silhouettes of figures behind Foreground layers (GAME-42, `silhouette-layer.ts`) use the corrected position.
- **Depth and collision, as today:** tile layers are not sorted with figures. A cliff in a Ground layer lies under the figures, which is right while guests walk only in front of it; its top and footprint are painted into the `collision` layer, and parts that must cover figures go into a Foreground layer. A sheet tile carries no guides. The rules for the world maker are written into 14.4.
- **Tests:** validator tests for the new sizes and the limit; engine tests for the position, culling and silhouettes; a cliff of tall tiles in the test world, checked in the game preview against Tiled, and a manual check on the iPhone.
- Release notes: a world with tall sheet tiles needs this release (decision 10).

Requirements: MAP-32.
Re-verified: MAP-02, GAME-19, GAME-42.

### Story 6.4g – Portrait library

Mock screens: a new tab "Porträts" of Erlebniswelt and the portrait picker in the dialogue editor, added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before they are built.
- The table `portraits` (event, id, name of 1–60 characters, the picture as a BLOB with its media type, the time of the last change); `dialogues` gets a `portrait_id` instead of its own picture. The picture is checked as today (CNT-08: JPEG, PNG or WebP, at most 1 MB and 512 pixels per side, by content, kept as uploaded).
- The migration (decision 13) makes one portrait per distinct picture of each event (identical bytes are one picture), named after the figure name of the first dialogue that has it, and points the dialogues to it; the old columns are dropped. A test runs it on a database with shared and distinct portraits.
- The tab "Porträts": list (picture and name, which dialogues use it), upload, rename, replace the picture, delete. A portrait in use cannot be deleted; the message names the dialogues (as for places, CNT-07). The dialogue editor's upload becomes a picker (a portrait or none). Audited with ids only.
- The game and `GET /api/world` serve the portrait by its id; a replaced picture shows at the next load of the game. Spec: 6.2 ("Dialogues and NPC texts") and 14.4 ("Dialogues").
- To decide at the start of the story: whether the dialogue editor can also upload a new portrait directly (it is then added to the list).

Requirements: CNT-11.
Re-verified: CNT-08.

### Story 6.4h – Guest dialogue instead of a pinned bubble

Mock screens: the game's speech bubble and dialogue (the guest dialogue is added to `spec/mocks/zappaloo-mocks.html` in this story and confirmed by the project owner before it is built).
- A click or tap on a guest's speech bubble (or on the guest's figure while its bubble is open) opens the **guest dialogue** in the box and place of an NPC dialogue, taller: the profile photo large (about 160 px, the guest's initials without one), the name, the "How I know the couple" badge and line, the greeting ("Hallo 🙂" without one). The figure keeps standing and the player waits while it is open (as with `setGamePlayerHeld`); the game is not paused and the sound goes on, as with an NPC dialogue. A tap anywhere, Enter, Space or Escape closes it; then the bubble behaves as usual.
- The pinned state, its cross and the "pinned" rule of GAME-37 ("a bubble the player pinned stays until its cross is used") are removed, in the engine (`bubble*.ts`, `guest-crowd.ts`) and the spec (3.6, 14.4 "In the game"). A screen reader hears the dialogue as a dialog with the guest's name.
- Tests: the engine's and the app's tests of the pinned bubble are changed to the dialogue; an e2e test opens and closes the guest dialogue on a phone and on desktop.

Requirements: none new.
Re-verified: PRES-10 (changed), PRES-13, PRES-15, GAME-37.

### Story 6.4i – RSVP: "Sonstiges" as the title of the last step

- The title of the wizard's third step (`stepTitle`, "Begleitpersonen & Musik" in `frontend/src/i18n/locales/de/common.json`) becomes "Sonstiges", whatever the step holds (accompanying persons, song wish, remarks); the mock (`zappaloo-mocks.html`, the two screens of the step) and the tests that look for the heading follow. Spec: 7.4 ("Form", the third step's name).

Requirements: none new.
Re-verified: RSVP-06.

### Story 6.4j – Instruction texts reviewed by the project owner

- Inventory of every instruction text shown as `hint` or `muted` in the frontend (about 210, most in the admin area), grouped by screen, each with its key, the current text and a shorter, less technical proposal.
- Published as a **private review page** for the project owner, who approves, edits or rejects each text there; the agent reads the answers back and changes only what was approved or edited, in the locale files and the mocks. No text is changed without the project owner's answer (CLAUDE.md, "Ask, don't assume").
- A text that carries a rule of a requirement (e.g. a limit, a deadline) keeps the rule's facts; a proposal that drops one is marked.
- Tests: the tests that look for a changed text follow it; LANG-01 (no literals) stays green.

Requirements: none new.

### Story 6.4k – Link preview with the event's name and icon

- The server sends `index.html` with the event's name in `<title>` and `og:title` (escaped), `og:type` `website`, and `og:image` the absolute address of `/app-icons/icon-512.png` (built from the request's host, as the public address of the installation), for every page navigation (`backend/src/app.ts`), so that a messenger, which does not run scripts, sees them. Without an event, "Zappaloo" stays. `AppTitle.tsx` keeps setting the title in the running app.
- No description and no other data; the name and the icon are already public (manifest, PWA-01), and the noindex rules stay (SEC-10). The page is not cached across a change of the event's name (the same rule as the manifest).
- To decide at the start of the story: whether `og:image` needs the size tags (`og:image:width`, `og:image:height`) for WhatsApp's large preview, checked with a real WhatsApp share against staging.
- Tests: an integration test of the served page (name, escaping, no event); a manual check in WhatsApp on the iPhone.

Requirements: WEB-16.
Re-verified: SEC-10, PWA-03.

### Story 6.4l – App name for the home screen

Mock screens: Einstellungen (the field "App-Name" next to the event's name).
- The setting `appName` (at most 12 characters, trimmed, empty = none) in Einstellungen, audited like the other settings. The manifest's `short_name` (`backend/src/pwa/app-icons.ts`, `shortName`) and the `apple-mobile-web-app-title` (in the page the server sends, story 6.4k, and in `AppTitle.tsx`) use it; without it, the event's name cut to 12 characters as today.
- The field's hint says that the name is what the phone proposes when the site is added to the home screen, and that an app already added keeps its old name.
- Tests: manifest and page with and without the setting, the limit; the settings form.

Requirements: PWA-08.
Re-verified: PWA-01, PWA-03.

## Report

<Added when the epic is complete, from the template in README.md.>
