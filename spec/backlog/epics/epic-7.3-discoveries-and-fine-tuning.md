# Epic 7.3 – Discoveries

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Opening | 7.2 | `feature/epic-7.3-discoveries-and-fine-tuning` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Planned 2026-12-13 at the project owner's request. Guests get a discovery log in the game, "Entdeckungen", that shows the progress of the quests they have started and of the collectible sets they have begun, a toast for every collectible they pick up, and a button in the game bar that marks what is new with a golden diamond. The website's page "Spiele & Ranglisten" is renamed "Minispiele" and gets a leaderboard of the guests' progress in the game world. The fine tuning first planned here is epic 7.4 (decision 16); the file and the branch keep the name "discoveries-and-fine-tuning" they were created with.

**Starting point** (2026-12-13, read in the code and the spec):
- **Quests** (3.10, QST-01 – QST-07): a quest has a title, an optional start (a talk to an NPC) and up to 10 stages of up to 20 tasks each (`shared/src/quests.ts`, `QUEST_LIMITS`). The stage's name is optional and only the admin sees it (`quest_stages.name`); a task names a collectible or an NPC by map id and object name, which are internal names of the world package. The stage reached is stored per account (`quest_progress.stage`), and so is the completion. Guests see no quest log and no progress (QST-05, 3.10 "What the guest sees").
- **Collectibles** (GAME-47, MAP-25, MAP-26): a set in `collectibles/collectibles.json` has an `id`, a `label` and an `icon` (a PNG up to 64 × 64 px). The finds are stored per account. The game shows the pickup animation, no counter. The collectibles of a quest that is not started, or of a stage that is not current, are hidden for the guest (QST-06): the world answer lists them as hidden.
- **Game bar** (GAME-14, GAME-48, GAME-57, `frontend/src/game/GameBar.tsx`): the event's name top left; top right the Info button (only with a welcome dialogue) and Webseite in a row, the speaker button below Webseite.
- **The red «!» that shakes** exists for the RSVP reminder (RSVP-27): a small red round badge at the corner of the event's name, a shake every 15 seconds (`rsvp-shake` in `frontend/src/app/styles.css`), none with reduced motion.
- **The page "Spiele & Ranglisten"** (MG-10, MG-13, 4.6, mock `highscores`, `frontend/src/pages/GamesPage.tsx`, the title in `frontend/src/i18n/locales/de/common.json`): the active games, each with its leaderboard, the guest's best and "Jetzt spielen"; it is linked from "Mehr" and from the card "Erfolg freigeschaltet" of a minigame.
- **The card "Erfolg freigeschaltet"** (ACH-04) appears after the pickup animation when a find unlocks an achievement.

**Before the epic starts:**
- The project owner answers the open questions. Done 2026-12-13 (decisions 1 – 10; 11 – 15 added after the mock).
- The project owner confirms the stories. Done 2026-12-13.
- Epic 7.2 is done. Done (v4.3.0).

**How the epic is built** (2026-12-13, the project owner): the stories run in parallel waves, one commit per wave: 1: 7.3a, 7.3b; then 7.3h (decision 15); 2: 7.3c, 7.3e, 7.3f; 3: 7.3d; 4: 7.3g (added the same day, decision 11). Database migrations are kept to different waves (7.3b, 7.3d, 7.3g), so that Drizzle numbers them in order. The open points of the mock are decided as recommended below (the project owner confirmed the epic as written).

**Decisions** (2026-12-13, with the project owner):
1. **Release: the Opening**, before epic 8 in the roadmap. The epic depends on 7.2 (the game bar of GAME-57). Release v4.3.0 (epics 7.1 and 7.2) is added to the roadmap as "Highscores and feedback".
2. **The discovery log is called "Entdeckungen"** (its title and the accessible name of its button). It can only be opened in the game; the website shows the overall score only (decision 10).
3. **Its button** is always in the game bar, left of the speaker button (below Webseite), a square box in the look of GAME-14 with the Lucide icon `scroll-text`. Without an entry the log says that nothing has been discovered yet. GAME-14 changes; new requirement GAME-58.
4. **A golden diamond for what is new, per account.** Changed twice the same day by the project owner (first: a red «!» that shook, for the very first entry only; then: the «!» on every change until the log was opened). Now: the button carries a small golden diamond at its corner and does not shake while the log has a change the guest has not read (a new entry, a find in a set, a quest's stage moving on, a quest or set completed; not a reset or an edit by the admin). In the open log, the same diamond stands before the title of every entry that changed since the log was last closed; closing the log marks them read, and the diamonds stay away until the next change. The time the log was last closed is stored per account on the server, so a change read on one device shows no diamond on another (GAME-58, GAME-59).
5. **When an entry appears:** a quest with a start once the guest has started it (the start talk is stored); a quest without a start once a task of its first stage is done (a find made before the quest existed counts, QST-02); a set once the guest has found an item of it. New requirement GAME-59.
6. **A quest entry** shows the quest's title, the hint of its current stage and a progress bar that counts the **stages** done out of all stages (not the tasks). The tasks are not listed. The admin enters **one hint per stage** (not per task) in the quest editor; it is optional, and a stage without one shows none. A completed quest shows "Abgeschlossen". New requirement QST-08; QST-05 changes.
7. **A set entry** shows the set's icon, its label and a progress bar with "x von y gefunden" (y: all items of the set in the active world package, the hidden ones of a quest included). **Order:** open quests in the admin's order, open sets in the order of `collectibles.json`, then the completed quests and sets with a check mark; completed entries stay in the log (GAME-59).
8. **The pickup toast:** title the set's label, muted text "Sammelobjekt gefunden", badge "x von y gefunden" with the guest's count after the find. It does not pause the game and closes by itself. No new content and no change of the world format. GAME-47 changes; new requirement GAME-60.
9. **The page "Spiele & Ranglisten" is renamed "Minispiele"** (the German name the admin page already uses), in its title and in "Mehr" (the card "Erfolg freigeschaltet" names no page; corrected in the review). MG-10, MG-13 and 4.6 change.
10. **"Minispiele" gets an entry "Erlebniswelt" with a leaderboard of the game world**, like a game's (own row highlighted): one point per completed quest and per complete collectible set; ties go to who reached the score first. **The score only:** no total ("von y") and no list of quests or sets, so that a guest cannot see what is still to be found; the details stay in the game's log. New requirement GAME-61.
11. **Icons in the log are optional and uploaded by the admin** (2026-12-13, the project owner, after the mock of 7.3a): an optional icon per quest (quest editor) and per collectible set (Erlebniswelt › Sammelobjekte), a PNG up to 128 × 128 px like an achievement's icon but separate from it; the set's `icon` of `collectibles.json` is not used in the log. An entry without an icon shows none. GAME-59 changes; new requirements QST-09 and MAP-39 (story 7.3g, wave 4, with its own migration).
12. **"Es gibt noch X versteckte Entdeckungen"** at the bottom of the log (2026-12-13, the project owner): X counts the quests and sets that have not appeared in the guest's log yet; the line shows while X > 0, also in the empty log, and disappears once every quest and set has appeared, even if some are still open. The website still shows no total (decision 10). GAME-59 changes.
13. **The game bar's right column** (2026-12-13, the project owner): Webseite on top; below it, in this order, Info (only with a welcome dialogue), Entdeckungen and the speaker button, aligned right. When Webseite is narrower than that row, it is stretched to the row's width (two or three buttons). GAME-14, GAME-57 and GAME-58 change (story 7.3d).
14. **The pickup toast appears with the pickup, below the item** (2026-12-13, the project owner, after the mock): in the lower part of the view, in the middle, from the moment the item's picture starts to fly to the middle of the screen, so that it stands below the item; when the item bursts, the toast fades out over 1 second, slower than the item, and is gone when the card "Erfolg freigeschaltet" appears (1 s after the burst). With reduced motion it appears at the find and disappears after 2.6 s. Replaces the place and timing decided in the mock (top, after the animation, 3 s). GAME-60 changed.
15. **The requirements get files of their own** (2026-12-13, the project owner): the requirement tables move out of sw-architecture.md into `spec/requirements/`, one file per prefix with an index; the prose stays in sw-architecture.md, which links to them. Story 7.3h, its own commit before wave 2.
16. **Fine tuning is an epic of its own** (2026-12-13, the project owner): epic 7.3 brings only the discoveries; the fine-tuning stories go into epic 7.4 ("Fine Tuning"), after 7.3, depending on it, in the Opening. The title of 7.3 becomes "Discoveries"; its file and branch keep their names.

**Decided in the mock (story 7.3a)**, as recommended (2026-12-13):
- *The log's place and look:* a panel over the paused game in the box of the NPC dialogues, with a close ×, scrolling when long. Recommended: like the dialogue box, so phone and desktop work alike.
- *The toast's place and timing:* at the top in the middle, below the game bar, for 3 seconds, after the pickup animation and before the card "Erfolg freigeschaltet" (with reduced motion right after the find). A new find replaces an open toast. Recommended as written. Changed the same day by decision 14.
- *The length of a stage's hint:* at most 200 characters, plain text. Recommended.
- *The icon of a quest entry:* the Lucide icon `scroll-text` (a set has its own icon). Recommended.
- *The entry "Erlebniswelt" on "Minispiele":* first on the page, above the games, with a short text and a link into the game; a guest with score 0 is not in the leaderboard (like a game without a result), and the guest's own score is shown as "Deine abgeschlossenen Entdeckungen: n". Without quests and sets in the world the entry is not shown. Recommended.

## Stories

The order is proposed; 7.3a comes first because the stories with a "Mock" line follow it. The fine-tuning stories are in epic 7.4 (decision 16).

### Story 7.3a – UX mocks: the button "Entdeckungen", the discovery log, the pickup toast, the stage hint — Done (2026-12-13)

Mock screens: game (bar, log, toast), Erlebniswelt › Quests (stage card), highscores ("Minispiele").
- The game bar with the button "Entdeckungen" left of the speaker button, with and without the «!» (decisions 3, 4; the «!» became the golden diamond the same day, decision 4).
- The discovery log: empty, with open quests and sets, with completed entries (decisions 5 – 7).
- The toast after a pickup, and its order with the card "Erfolg freigeschaltet" (decision 8).
- The hint field on the stage card of the quest editor (decision 6).
- The page "Minispiele" with the entry "Erlebniswelt" and its leaderboard (decisions 9, 10).
- The open points above are decided and written into the requirements and `spec/mocks/README.md`.
Requirements: none new.

### Story 7.3b – A hint per quest stage — Done (2026-12-13)

Mock screens: Erlebniswelt › Quests.
- A column for the hint in `quest_stages` (migration), the field in the stage card of the quest editor, the hint in the quest's request and answer (`shared/src/quests.ts`), saved and audited with the quest (`quest.update`).
Requirements: QST-08.

### Story 7.3c – The discovery log — Done (2026-12-13)

Mock screens: game (log).
- The server answers the guest's log entries (quests started or with a task of the first stage done, with title, hint of the current stage, stages done and all stages, completed; sets with a find, with label, finds and all items; an `icon` that is null until 7.3g), the number of quests and sets not yet in the log (decision 12) and, per entry, the time of its last change (`changedAt`: the start, the find, the stage moving on, the completion), which 7.3d compares with the time the log was last closed. The log follows finds and talks without a reload: the game reads it again after every find and talk answer (the answers themselves are unchanged; corrected in the review).
- The panel "Entdeckungen" over the paused game, with the empty state, the order and the progress bars.
Requirements: GAME-59 (QST-05 and 3.10 "What the guest sees" changed).

Decisions made in the story (7.3c): the answers of a find and a talk are not changed; the log is read again with `GET /api/world/discoveries` after each answer (`GameCanvas` `onProgress`), when the game opens and when the panel opens. A quest without a stage (a draft) is never in the log and does not count as hidden. In a quest without a start `changedAt` is the first task done (a second task of the first stage changes nothing the guest sees), in a quest with a start the start talk. The rows take an optional `isNew` (only `data-new` for now) and the panel an `onClose`, for the diamonds and the "last closed" time of 7.3d. `openDiscoveries()` of `GamePage` opens the panel (not while a page, a minigame or the confirmation is in front; it replaces an open dialogue); the test build exposes it as `window.__zappaloo.openDiscoveries`. A page opened over the log (RSVP in the bar) hides it, and it shows again when the page closes.

### Story 7.3d – The button in the game bar and the golden diamonds — Done (2026-12-13)

Mock screens: game (bar).
- The button "Entdeckungen" with `scroll-text` left of the speaker button; it opens the log of 7.3c.
- The Info button moves below Webseite, left of Entdeckungen; Webseite is stretched to the width of the row below when it is narrower (decision 13).
- The golden diamond on the button while the log has an unread change, and on every new line of the open log; closing the log marks them read (decision 4): the time the log was last closed is stored per account (a column per account and event and an endpoint, like the RSVP's "Später") and compared with each entry's `changedAt` of 7.3c. No shake.
Requirements: GAME-58 (GAME-14 and GAME-57 changed).

Decisions made in the story (7.3d): the column is `memberships.discoveries_read_at` (migration `0059_discoveries_read`); `GET /api/world/discoveries` answers `readAt`, `PUT /api/world/discoveries/read` stores the time (204). An entry is new when `changedAt` is after `readAt` or `readAt` is null. On closing, the page marks the newest `changedAt` it has seen as read locally (no clock of the device is compared with the server's), so a failed call keeps the log read for the visit and is sent again at the next closing. While the log is open the rows keep the diamonds they had when it opened; the button has none. The diamond is the class `game-diamond`, the same on the button and in the rows. Written into sw-architecture.md 3.10; GAME-14 and GAME-57 now state the new layout.

### Story 7.3e – The pickup toast — Done (2026-12-13)

Mock screens: game (toast).
- The toast after a pickup with the set's label, "Sammelobjekt gefunden" and "x von y gefunden", below the item from the moment of the pickup, fading out over 1 s when the item bursts (decision 14).
Requirements: GAME-60 (GAME-47 changed).
- Built: the find's answer has `set { id, label, found, total }`; the engine's host has the new moment `onCollectBurst`. Decisions: the toast shows when the answer of the find arrives, since the client knows no set labels or counts (a find sent again offline shows no toast, so no wrong number); a late answer shows a toast that already fades; with reduced motion it shows with the answer and goes 2.6 s later. Written into sw-architecture.md (collectibles and achievements implementation notes).

### Story 7.3f – The page "Minispiele" with the leaderboard of the game world — Done (2026-12-13)

Mock screens: highscores (renamed "Minispiele").
- "Spiele & Ranglisten" becomes "Minispiele" everywhere guests see it (page title, "Mehr"), in the app and the mock.
- The entry "Erlebniswelt" with its leaderboard: the server counts per guest the completed quests and complete sets and the moment the score was reached; the page shows the ranking and the guest's own row, without totals or names of quests and sets.
Requirements: GAME-61 (MG-10, MG-13 and 4.6 changed).

Decisions in the story (2026-12-13):
- `GET /api/world/leaderboard` answers `{ available, leaderboard: { entries, me } }` (the shape of a minigame's leaderboard); it sits in the minigame routes with the guard of `/api/minigames/rankings`. The logic is `WorldLeaderboardService` (`backend/src/world/leaderboard.ts`).
- A set counts when every item of it in the active package is found; a quest counts while it exists and has a stored completion. The time of the score is the latest of the completions; ties: earlier time, then account id.
- `available` is true when an active world has a quest or a set with an item (also with nobody scoring yet; the page then says that nobody has completed a discovery). The page hides the entry when `available` is false or the call fails.
- The i18n keys keep their names; only the value of `games.title` changed; the entry's texts are `games.world.*`. The button leads to `/game` with a full page load, like the other links into the game.

### Story 7.3g – Icons for quests and sets — Done (2026-12-13)

Mock screens: Erlebniswelt › Quests, Erlebniswelt › Sammelobjekte, game (log).
- An optional icon upload per quest in the quest editor and per set in Sammelobjekte (PNG up to 128 × 128 px, kept as uploaded, like an achievement's icon but stored on its own; migration), audited.
- The log entries of 7.3c show the icon when there is one (the field `icon` that 7.3c answers as null until this story).
- Fix (the project owner, 2026-12-13, after trying 7.3d): the golden diamond before an entry's title in the log is cut off on its left side (the square turned by 45° reaches about 2 px beyond its box, and the list clips it); it must show whole.
Requirements: QST-09, MAP-39 (decision 11).

Decisions in the story (2026-12-13):
- One table `discovery_icons` (migration `0060_discovery_icons`) for both kinds, keyed by event, kind and id; a set's icon is by set id (survives a new package while the id stays), a deleted quest takes its icon with it. The validation is the achievement's (PNG, 128 × 128 px, 100 KB, kept as uploaded) but in its own module (`backend/src/world/discovery-icons.ts`); the achievement service is unchanged.
- API: `PUT`/`DELETE /api/admin/world/quests/:id/icon` and `/api/admin/world/collectible-sets/:set/icon` (body `{ icon: Base64 }`, the answer is the list as the page shows it); quest list `icon`, collectibles `sets[].logIcon` (`icon` stays the package's); guests load `/api/world/discovery-icons/<quest|set>/<id>?v=`. Audit `quest.icon` / `collectible-set.icon`, ids only (`removed: true` for a removal). Written into sw-architecture.md 3.10.
- A new quest (not saved yet) cannot take an icon: the card is shown with a disabled upload and the line «Speichere die Quest zuerst …» (the mock draws the card for saved quests only). A set that the active world no longer has cannot get an icon (404); an icon of such a set stays stored and is used again when the id returns.
- Diamond fix: `margin-left: 3px` on `.discovery-text b .game-diamond`; the bar's diamond at the button needed none (the bar clips nothing and has 12 px of padding). CSS check in `discovery-log.test.tsx`.
- `readBase64` moved from the achievements page to `frontend/src/admin/readBase64.ts`; `DiscoveryIconField.tsx` is the field both new cards share.

### Story 7.3h – Requirements in files of their own — Done (2026-12-13)

- The requirement tables of sw-architecture.md move into `spec/requirements/`, one file per prefix (`game.md`, `qst.md`, …, 30 files, 418 IDs) with the index `README.md` (prefix, topic, sections, IDs, active); each file links to its sections of sw-architecture.md, and each section links to its files where its table was (decision 15).
- The requirement report reads the folder (`parseRequirementFiles`): a row outside the file of its prefix and an ID in two files are errors; the consistency test checks that sw-architecture.md has no requirement row left and that the index lists every prefix. The schema test reads the requirement IDs of the package rules from the folder.
- CLAUDE.md, spec/README.md, test-strategy.md, the backlog policy, the pull request template and the issue templates point to the folder.
Requirements: none new.

## Review (2026-12-13)

The epic was reviewed after its last story with the project's review skill: two read-only reviewers (server side and data; client side, mocks and e2e) and a cross-cutting pass. No critical or high findings; 30 findings of medium, low and info severity, all fixed in one commit ("Review fixes") except where noted. The choices made while fixing (the project owner asked for the epic to be finished autonomously):
- **Marking read** sends the newest change the guest has seen (`PUT /api/world/discoveries/read` with `upTo`); the server stores `min(upTo, now)` and never lowers it, so a change made on another device after the guest last fetched the log keeps its diamond (GAME-58).
- **Info replaces an open log**, which counts as closed and marks it read (GAME-57).
- **The leaderboard and the log agree:** a quest completion that follows from the guest's finds (e.g. made before the quest existed) is stored when the guest's world or log is read; the read takes the write lock only when something new is to be stored. A draft quest scores nothing and makes the "Erlebniswelt" entry not available (GAME-61).
- **Quests whose objects are gone** (after a new package) appear in the log and count as hidden only with at least one task that can be done; an entry has no time of its own without an action of the guest (no 1970 fallback).
- **The time of a change is the guest's own action:** an entry that appears or moves on through an edit or a new package of the admin carries that time; leaving the game with the log open does not mark it read (GAME-58).
- **The pickup toast** is hidden while the game is paused, fades with an animation (so a late answer still shows it), and lives in a live region that is always there (GAME-60).
- **Opening the log while the game loads** keeps the welcome dialogue waiting until the log is closed (GAME-17).
- **The test hook that opened the log is removed;** the e2e tests use the button.
- **The stage hint field and the quest icon card** follow the mock (place, help text, placeholder); the disabled upload of an unsaved quest (a UX addition of 7.3g) is styled as disabled and recorded in the mock README.
- **Duplicates removed:** the world leaderboard reuses the ranking of the minigame leaderboards; achievement and discovery icons share one PNG check.
- **Accepted, not changed:** icons of sets that are no longer in the world package stay stored and come back with the set's id (recorded in 3.10).
- **Outside the stories:** the guest's own result on "Minispiele" uses the countdown's number font (the project owner's request during wave 3, commit 258aced).

## Report

### Epic report (2026-12-13)

**Summary:**
- **Guests** open the discovery log "Entdeckungen" in the game: the quests they started and the collectible sets they found something of, with a hint per stage, a progress bar and an optional icon, the completed ones at the bottom, and a line for the discoveries still hidden. A golden diamond on the button and on the rows marks what changed since they last looked. Every find shows a toast below the item ("x von y gefunden").
- **On the website** the page "Spiele & Ranglisten" is now "Minispiele" and has a leaderboard of the game world, "Erlebniswelt": each completed quest and complete set counts one.
- **Admins** give each quest stage a hint and each quest and collectible set an icon.

**Stories:**
- 7.3a – UX mocks: done, changed. The red «!» of the first plan became the golden diamond the same day (decision 4).
- 7.3b – A hint per quest stage: done.
- 7.3c – The discovery log: done.
- 7.3d – The button in the game bar and the golden diamonds: done, changed. The diamond marks every change since the guest last looked, not only the first entry (decisions 3, 4, changed by the project owner during the epic); the Info button moved to the left of the button.
- 7.3e – The pickup toast: done, changed. It appears below the item at the pickup and fades slower (decision changed by the project owner during the epic).
- 7.3f – The page "Minispiele" with the leaderboard of the game world: done.
- 7.3g – Icons for quests and sets: done.
- 7.3h – Requirements in files of their own: done, added during the epic at the project owner's request (`spec/requirements/<prefix>.md`).
- Review fixes: done, added after the review (two read-only reviews and a cross-cutting pass; no critical or high finding; all 30 findings fixed or accepted, see "Review").
- The fine tuning moved to epic 7.4 (stories to be defined).

**Requirements:** 7 of 7 planned for this epic are implemented, all with passing tests (requirement report): QST-08, GAME-58, GAME-59, GAME-60, GAME-61, QST-09, MAP-39. Overall: 332 of 376 active requirements implemented, 44 not yet implemented.

**Tests:**
- **Full runs** (2026-12-13, on the final code with the review fixes, one test process at a time):
  - `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm run build`: passed.
  - `npm run migration-check`: passed (an empty database with 61 migrations; a v4.3.0 database with the 3 new migrations `0058`–`0060` of this epic).
  - Vitest: 2614 of 2614 passed, in 249 files (unit, component and integration).
  - Playwright, the local set (`npm run test:e2e`): 113 passed, 0 failed, 33 skipped. The skips are the `@flaky` tests, which run apart, and `test.skip` per browser project.
  - Playwright, the flaky set (`npm run test:e2e:flaky`): 37 of 37 passed.
- **Layer 2:** `npm run precommit -- --worktree` passed on the review fixes (1905 related tests).
- **Not run here:**
  - `npm run test:deploy` (CI only). The local requirement report therefore shows 11 errors from the old `reports/vitest-deploy.json`, none of them from this epic.
  - WebKit and the mobile projects of the game tests; CI runs them nightly.

**Spec changes and deviations:**
- **Requirements in files of their own** (7.3h): `spec/requirements/<prefix>.md` with an index; the requirement report and its consistency test read them there. `sw-architecture.md` keeps the architecture and the decisions.
- **Changed requirements:** GAME-14 (the button "Entdeckungen", Info to its left), GAME-47 (the toast at the pickup), GAME-57 (Info replaces an open log), QST-05 (the log in "What the guest sees"), MG-10 and MG-13 (the page "Minispiele").
- **Written into sw-architecture.md:** the discoveries and their read time (3.10), the leaderboard of the game world (4.6), the icons of quests and sets.
- **Mocks:** the game bar with "Entdeckungen" and the diamond, the discovery log with the hidden line, the pickup toast, the stage hint and the icon card in the quest and collectible editors, the page "Minispiele"; the disabled upload of an unsaved quest is recorded in the mock README.
- **Outside the stories:** the guest's own result on "Minispiele" uses the countdown's number font (the project owner's request).

**Remaining requirements by epic:** 1 → 1, 8 → 2, 9 → 30, 10 → 7, 11 → 1, 12 → 3 (requirement report).

**Waiting on the project owner:**
- **Pull request:** merging it.
- **No release falls due:** the next release point, the Opening, comes after epic 8.
- **No epic becomes ready:** epic 7.4 depends on 7.3 but has no stories yet; it can become `ready` once the project owner defines and refines them.
- **Release notes:** commit `258aced` also carries the number font on "Minispiele", and `0608a1c` (`docs:`) also moved the pickup toast below the item; both are unreleased, so nothing is missing from the notes. The review fixes are `chore:` (unreleased code).
- **The world project:** icons of quests and sets are uploaded in the admin pages, not shipped in the world package; nothing to change there.

**Risks and notes:**
- **WSL stability:** the devcontainer crashed once while several agents ran tests in parallel; tests now run one process at a time.
- **Bundle size:** `GameCanvas` is 1.5 MB (405 kB gzip), as before this epic; the load test of epic 8 will tell whether it needs splitting.
