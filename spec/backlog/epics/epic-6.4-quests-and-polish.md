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
2. **Release:** the **Quests** release, v4.0.0, together with epic 6.3, whose removal of world format 2 makes it a major version (decided 2026-12-02; the Living-world pilot was v3.0.0, after epic 6.2). This epic raises the world package to format version 4 (decision 10), so the major version has a second reason.
3. **Quests are defined in the admin area**, in a new tab "Quests" of Erlebniswelt, not in the world package. Tasks name collectibles and NPCs by map id and object name, like the actions of objects and NPCs (MAP-15, MAP-21). No world format version changes.
4. **A quest is a series of stages, each with one or more tasks** (changed 2026-12-02, the project owner: the editor is built like the event schedule, a card per stage with its tasks; the first version had a flat list of tasks and a mark "after the others"). The tasks of a stage count in any order; a stage is done when all its tasks are done, and the next stage becomes current then; the quest is complete when its last stage is done. A quest without a start (decision 11) is active from the beginning: its first stage is current, and a task done before the quest existed counts. A **find** counts whenever it was made (a pickup cannot be repeated, GAME-47); a **talk** counts only when it was made after its stage became current (decision 16; in the first stage of a quest without a start, any talk). The collectibles of a stage are hidden until it is current (decision 11), so a find earlier than its stage can only be one made before the quest existed.
5. **A guest talks to an NPC when its dialogue opens** in the game (by a tap on the NPC or on its greeting bubble). Reaching the end of the dialogue is not needed; coming near (the greeting bubble) does not count.
6. **Quest-driven dialogues are stages of the quest.** Per quest a guest is "not started" (only in a quest with a start), in stage 1 … n, or "complete". Per stage the admin can pick, for an NPC, the dialogue it shows instead of its normal action, or the normal action itself (decision 12); what a guest has done within a stage (the first of two rings) changes nothing. A stage has an **optional name** (decided 2026-12-02, the project owner) that only the admin sees; empty shows "Stufe 1", "Stufe 2", …. A quest may have no stage dialogues at all (e.g. "talk to all the special NPCs"). The groom's quest: "not started" ("I lost the rings!", which starts the quest), stage 1 "Ringe suchen" (ring A and ring B, in any order), stage 2 "Ringe zurückbringen" (talk to the groom), complete.
7. **Several quests with a dialogue for the same NPC:** unfinished quests come first, in the order of the tab "Quests", then the completed ones in that order; without any entry, the NPC runs its normal action. A completed quest's dialogue stays (decision 12) but does not block a later quest with the same NPC. The first quest in this order whose entry is a dialogue decides; an entry "normal action" lets go of the NPC (decision 17).
8. **Guests see nothing of quests outside the dialogues**: no quest log and no progress. The quest's achievement is listed in "Erfolge" like every achievement (ACH-01): locked and greyed out with its hint until the quest is complete.
9. **The 6.2 review's follow-ups** 9 – 12 and 16 (epic 6.2, report) are taken into this epic (story 6.4e).
10. **World format version 4** (decided 2026-12-02, replacing the first idea of an exception that kept tall terrain tiles in format 3): the epic raises the world package to format version 4, which holds the changes of stories 6.4f and 6.4f.2: tall terrain tiles (sheet tiles as wide as the world's tile and a whole multiple of its height; height levels, a plateau a guest walks on, are not part of it) and the flyers (decision 15). The platform reads **format 4 only**, like the theme package (19.7): a package of version 3 is refused, a migration removes an imported world of version 3 (as 6.3b did for version 2), and no version-3 schema stays attached to the release. v3.0.0 refuses a version-4 package. Because of this, the exception for tall tiles in 14.4 and MAP-32 goes away: the rule that a released format version is not extended in place holds.
11. **A quest can start with a talk, and its items stay hidden until then** (asked by the project owner: a guest who picks up a ring before meeting the groom would break the dialogue). A quest has an optional start: talking to a chosen NPC. The collectibles of a quest with a start are not shown and cannot be picked up until the guest has started it; the server leaves them out of the guest's world, so they cannot be found early in the map data. When the start talk is stored, they appear **silently**, without an effect, also on the map the guest is on. **The same holds for every stage** (decided 2026-12-02, the project owner): the collectibles of a stage are hidden until it is current, and appear silently when the previous stage is done; the first stage's are shown from the start (or from the beginning). A collectible belongs to at most one quest. The game preview shows every item. Considered and rejected: a dialogue per combination of tasks done (6 or more dialogues per NPC, a matrix in the editor), items that are visible but cannot be picked up before the start (looks like a bug), and items of all stages visible from the start (a guest could be a stage ahead and skip a dialogue).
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
15. **Flyers instead of one bird** (decided 2026-12-02, the project owner: an airplane with a banner next to the birds; world format 4, story 6.4f.2). Everything that flies through the world lives in `ambient/flyers/` (renamed from `ambient/bird/` on 2026-12-02: the folder is named by what is in it), one **subfolder per flyer** (`ambient/flyers/<name>/`). Every flight picks one flyer at random, with the schedule, speed and fixed world height of the birds today (GAME-32). A flyer is **animated** (a PixelLab `metadata.json` with the animation `flying`, as the bird today) or **still** (a single picture per direction, no metadata). It has a picture **per direction** (`east`, `west`) and flies only the directions it has one for, so a banner's text is never mirrored. The map property that switches them off is renamed from `birds` to `flyers` (default on; the project owner, 2026-12-02: the format speaks of flyers throughout), and with reduced motion nothing flies (GAME-34). Without a flyer there are no birds.
16. **A figure tells its body and its shadow** (decided 2026-12-02, the project owner; story 6.4f.3; world format 4, which is not released yet, so no new version). `avatar/figures.json` gets two optional fields per figure: `body` (`humanoid`, the default, or `quadruped`) and `shadow` (`offsetX`, `offsetY`: whole map pixels, added to the feet position, the same in every direction). The engine draws the shadow ellipse by the body and moves it by the offset, for the player, the guests and the NPCs. Without `shadow` the global offset of today (−3, 0) applies, so a figure without the fields looks as before.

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

Split on 2026-12-02 into four substories (decisions 10, 15 and 16): the world package becomes format version 4, which holds the first three, and the platform reads it alone. 6.4f.1 brings the version and the tall tiles; 6.4f.2 and 6.4f.3 extend the format before it is released (v4.0.0); 6.4f.4 hands the result over to the world project and is the last one, after the format is complete.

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

World format 4 (decision 15). Depends on 6.4f.1.
- **Package:** the map property `birds` becomes `flyers` (the switch, default on); `ambient/flyers/<name>/` per flyer, animated (PixelLab `metadata.json`, animation `flying`) or still (`east.png` and/or `west.png`, no metadata); the old folder `ambient/bird/` is no longer read. A still flyer's pictures need not be square: at most 256 × 128 px per picture, all pictures of one flyer the same size (decided 2026-12-02; the animated bird's canvas stays square as today).
- **Validator, atlases, server:** one check per flyer (the bird's checks for animated ones, the sizes for still ones); the atlas index lists the flyers; `GET /api/world` still says whether there are any; the format documents and schemas change.
- **Engine and game preview:** a flight picks one flyer and one of its directions at random, then flies as the bird does (GAME-32); a still flyer has no frame animation.
- **Tests:** validator tests (animated, still, one direction only, missing pictures); engine tests for the pick and the directions; the test world gets a still airplane with a banner next to the bird.

Requirements: GAME-32 and MAP-20 (changed).

### Story 6.4f.3 – Figure shadows by body and offset — Done (2026-12-02)

World format 4 (decision 16). Independent of 6.4f.2. Some figures are four-legged, and accessories (a tail, a big hat) shift a figure's visual centre, so one round shadow at a fixed place does not fit them all.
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

## Report

<Added when the epic is complete, from the template in README.md.>
