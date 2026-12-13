# Epic 7.4 – Discoveries Feedback

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Opening | 7.3 | `feature/epic-7.4-discoveries-feedback` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Planned 2026-12-13 at the project owner's request, after release v4.4.0 (epic 7.3): the project owner's feedback on the discovery log "Entdeckungen" and the pickup toast. A quest in the log shows the progress of its current stage (its tasks) instead of its stages; the log shows every quest and collectible set from the start, so the line "Es gibt noch X versteckte Entdeckungen" goes, and quests and sets get a hint for the time before the guest's first progress; the admin edits the title of each collectible set (the default is the set's label from the world package) and can leave a set out of the discoveries, for sets whose items are part of a quest; the pickup toast becomes larger, white like a speech bubble, and stays until the guest taps it. The fine tuning planned as 7.4 the same day is now epic 7.9 (roadmap.md, "Renumbering of 2026-12-13").

**Starting point** (2026-12-13, read in the code and the spec):
- **The log** (GAME-59, `frontend/src/game/DiscoveryLog.tsx`, `shared/src/discoveries.ts`): a quest entry has `stagesDone` and `stages` and its bar counts the stages; a set entry has `found` and `total` ("x von y gefunden"). An entry appears only with progress (a started quest, a task of the first stage, a find of a set); the answer's `hidden` counts the quests and sets not yet in the log, and the log shows "Es gibt noch X versteckte Entdeckungen" while it is above 0.
- **Hints** (QST-08): one optional hint per quest stage, at most 200 characters; quests have no hint before their start, sets have none.
- **The golden diamond** (GAME-58) marks a new entry, a find in a set, a stage moving on and a completion, compared by each entry's `changedAt`.
- **Set titles:** the log, the pickup toast (GAME-60) and the admin pages show the set's `label` from `collectibles/collectibles.json` (MAP-25), which the world project writes; the admin cannot change it. The admin page Erlebniswelt › Sammelobjekte already keeps an uploaded icon per set id in `discovery_icons` (MAP-39).
- **Collectibles of a quest:** a collectible belongs to at most one quest (QST-06) but always to a set (MAP-25). Such a set shows in the log as well as the quest, and its find shows the set's toast.
- **The leaderboard "Erlebniswelt"** (GAME-61) counts every completed quest and every complete set.
- **The pickup toast** (GAME-60, `frontend/src/game/pickup-toast.ts`): dark, in the lower middle of the view from the moment of the pickup, fading out over 1 s when the item bursts (2.6 s with reduced motion); the card "Erfolg freigeschaltet" (ACH-04) follows 1 s after the burst.

**Before the epic starts:**
- The project owner answers the open questions below. Done (2026-12-13: every recommendation taken).
- The project owner confirms the stories. Done (2026-12-13).
- Epic 7.3 is done. Done (v4.4.0, 2026-12-13).

**Decisions** (2026-12-13, with the project owner):
1. **Release: the Opening**, before epic 7.9 and epic 8 in the roadmap; the epic depends on 7.3. Release v4.4.0 (epic 7.3) is added to the roadmap as "Discoveries".
2. **The fine tuning becomes epic 7.9**, so that this epic is 7.4 (a one-time renumbering; 7.9 had no stories, no branch and no commit).
3. **A quest entry shows the progress of its current stage:** the bar counts the tasks done out of the tasks of the current stage, with the text "x von y erledigt", and the entry shows the hint of the current stage (QST-08) as now. No stage number is shown. When a stage is done the bar starts again at 0 with the next stage; a completed quest shows "Abgeschlossen". GAME-59 changes.
4. **The log shows every quest and set from the start**, also those without progress; the line "Es gibt noch X versteckte Entdeckungen" and the answer's `hidden` go. GAME-59 changes.
5. **A hint before the first progress:** a quest gets an optional start hint, shown while a quest with a start (QST-06) is not started, and while a quest without a start has no task done; a set gets an optional hint. Both are entered by the admin (the quest editor, Erlebniswelt › Sammelobjekte). QST-08 changes; new requirements.
6. **Order and diamonds:** entries with progress come first (open quests, then open sets), then the entries without progress in the same order, then the completed ones. An entry without progress carries no diamond; its first progress counts as a change (GAME-58 "a new entry" becomes "the first progress of an entry"). Drafts (a quest without a stage) and quests without a task that can be done stay out of the log, as now.
7. **The admin edits the title of each collectible set** in Erlebniswelt › Sammelobjekte. It is used everywhere guests see the set's name (the log, the pickup toast) and in the admin pages (Sammelobjekte, the achievements of a set, the quest editor's task list); the field shows the package's `label` as placeholder and an empty field means "the package's label". At most 60 characters, plain text, kept by the set's id like its icon (survives a new world package while the id stays), audited. New requirement.
8. **The admin can leave a set out of the discoveries** in Erlebniswelt › Sammelobjekte, for a set whose items are part of a quest: a switch per set, "In den Entdeckungen zeigen", on by default, audited. A set that is left out is not in the log and does not count on the leaderboard "Erlebniswelt" (GAME-61); its achievement for a complete set (ACH-03) and the admin's view of the finds (MAP-26) stay. New requirement.
9. **The pickup toast of a set that is left out:** when the item belongs to a quest, the toast shows the quest's title and "x von y erledigt" of its current stage (after the find); otherwise it shows the set's title and "Sammelobjekt gefunden" without the badge. GAME-60 changes.
10. **The pickup toast is larger and looks like a speech bubble** (white background, not black). It stays on screen for 3 seconds and then closes on a tap; it no longer fades out by itself. GAME-60 changes.
11. **A set card in Erlebniswelt › Sammelobjekte is saved with a button** (2026-12-13, at the project owner's choice after the mock of 7.4a): the title, the hint and the switch "In den Entdeckungen zeigen" are saved together with a button "Speichern" on each set card, like the other admin forms, as one audit entry; the icon upload keeps saving at once.
12. **The toast fades out by itself again, and the keyboard closes it** (2026-12-13, the project owner, in the review of the epic; changes decision 10 and answer 3): the toast shows 5 seconds from when it shows, then fades out over 1 second (without the fade with reduced motion); a tap on it closes it at once, also in its first seconds; it is a button that Tab reaches, Enter or Space on it and Escape close it; it is hidden while a guest dialogue is open, as while the game is paused, and its time runs on. Reason: a guest who did not tap kept the toast, and a card «Erfolg freigeschaltet» waiting for it, for good (the card then came only at the next find, or never after a reload), and a keyboard player could not close it at all. GAME-60, ACH-04, the mock and the mocks README changed.

**Open questions** (each with a recommendation). Answered 2026-12-13 by the project owner: **every recommendation is taken** (answers 1 – 5), and the stories are confirmed as sketched; the epic is ready and starts the same day. The answers are written into GAME-59, GAME-60, ACH-04, QST-10 and MAP-41.
1. **What a quest without progress shows.** Recommended: its icon, its title and its start hint (none when empty). A quest with a start that is not started shows no bar, so that the size of its first stage stays secret until the start talk; a quest without a start shows "0 von y erledigt" of its first stage. Once there is progress, the hint of the current stage replaces the start hint. *Alternative:* both show "0 von y".
2. **When a set's hint shows.** Recommended: while the set is not complete, below its title, like a stage hint (with "x von y gefunden", also at 0); a complete set shows none. *Alternative:* only while nothing of the set is found, like the quest's start hint. At most 200 characters, plain text, like a stage hint (both hints).
3. **Closing the toast.** Recommended: a tap on the toast closes it once its 3 seconds are over; a tap before that does nothing; a tap elsewhere goes to the game as usual (the toast does not pause the game and does not block walking). After the 3 seconds it stays until it is tapped or a new find replaces it. With reduced motion the same, without animation. *Alternative:* after the 3 seconds a tap anywhere closes it (and does not move the figure).
4. **The toast and the card "Erfolg freigeschaltet".** Recommended: when the find unlocks an achievement, the card waits until the toast is closed and then appears (the card pauses the game, the toast does not). *Alternative:* the card appears 1 s after the burst as now and closes the toast.
5. **Size and look of the toast.** Recommended: the white box, dark text, border and font of the speech bubbles (GAME-37), without a tail, in the same place (lower middle, below the flying item); the set's (or quest's) uploaded icon on its left when there is one; the title in a larger font than now, about twice the current area, decided in the mock (7.4a).

## Stories

Confirmed 2026-12-13. 7.4a comes first because the stories with a "Mock" line follow it. **Built in parallel waves** at the project owner's request (2026-12-13): the data layer of 7.4b – 7.4e (shared types, backend, one migration for the start hint of 7.4c and the set settings of 7.4d and 7.4e) is built next to the mocks of 7.4a, and the frontend of 7.4b – 7.4f after them; the stories keep their texts and are committed as they are done.

### Story 7.4a – UX mocks: task progress, every discovery in the log, hints, set title and switch, the toast — Done (2026-12-13)

Mock screens: game (log, toast), Erlebniswelt › Quests, Erlebniswelt › Sammelobjekte.
- The log with a quest's progress of its current stage, entries without progress with their hints, no "versteckte" line (decisions 3 – 6; questions 1, 2).
- The start hint field in the quest editor; the set card in Sammelobjekte with the title, the hint and the switch "In den Entdeckungen zeigen" (decisions 5, 7, 8).
- The new toast, also for a set that is left out, and its order with the card "Erfolg freigeschaltet" (decisions 9, 10; questions 3 – 5).
- The open points are decided and written into the requirements and `spec/mocks/README.md`.
Requirements: none new.

### Story 7.4b – A quest's progress by the tasks of its current stage — Done (2026-12-13)

Mock screens: game (log).
- The log answer gives a quest's tasks done and tasks of the current stage instead of `stagesDone` and `stages`; the bar and its text follow (decision 3).
Requirements: GAME-59 changed.

### Story 7.4c – Every quest and set in the log from the start, with hints — Done (2026-12-13)

Mock screens: game (log), Erlebniswelt › Quests.
- The answer lists every quest and set of the active world, also without progress, in the order of decision 6; `hidden` and the line "Es gibt noch X versteckte Entdeckungen" go; the diamond rule of GAME-58 follows (decisions 4, 6).
- The start hint of a quest (a column, the field in the quest editor, saved and audited with the quest) and its place in the log (decision 5, question 1).
Requirements: QST-10 (new); GAME-59, GAME-58 and QST-08 changed.

### Story 7.4d – Titles and hints of collectible sets — Done (2026-12-13)

Mock screens: Erlebniswelt › Sammelobjekte, game (log).
- An optional title and an optional hint per set, kept by set id (migration), edited in the set card, audited; the log, the toast and the admin pages use the title, else the package's label (decision 7); the log shows the hint (decision 5, question 2).
Requirements: MAP-40, MAP-41 (new); GAME-59 and GAME-60 changed.

### Story 7.4e – Sets left out of the discoveries — Done (2026-12-13)

Mock screens: Erlebniswelt › Sammelobjekte, game (toast).
- A switch per set, kept by set id (migration, or the table of 7.4d), audited; a set that is left out is not in the log and does not count on the leaderboard; its pickup toast shows the quest's progress or no badge (decisions 8, 9).
Requirements: MAP-42 (new); GAME-59, GAME-60 and GAME-61 changed.

### Story 7.4f – The pickup toast like a speech bubble, closed by a tap — Done (2026-12-13)

Mock screens: game (toast).
- The toast larger, in the look of a speech bubble (white), on screen for 3 seconds and then closed by a tap instead of fading out; its order with the card "Erfolg freigeschaltet" (decision 10; questions 3 – 5).
Requirements: GAME-60 and ACH-04 changed (the card waits for the toast, answer 4).

### Story 7.4g – Review fixes — Done (2026-12-13)

Findings of the review of the epic (2026-12-13), fixed on the branch:
- The toast: 5 seconds, then a fade of 1 second; a tap, Enter, Space or Escape closes it at once; hidden during a guest dialogue (decision 12; findings: the card could wait for good, no keyboard, the toast over the guest dialogue).
- The quest editor's task list names a collectible's set by its title (MAP-40), not by its id.
- A completed quest whose stages have no task left in the package shows a full bar (GAME-59), not an empty one.
- The find computes the quest of its item only for a set left out of the discoveries (GAME-60), not for every find.
- The engine's unused moment `onCollectBurst` is removed.
- The end-to-end test of the card after a restart of the map no longer depends on whether the toast showed before the restart.
- Spec: sw-architecture.md has the implementation of epic 7.4 (3.10), and its 7.3c and 7.3e notes point to it; the mocks README's toast row counts the stage the find counted for (as GAME-60); the choices made while building are in GAME-60, ACH-04 and the mocks README.
- The project owner's wish in the review: the text «Wer am meisten abgeschlossen hat, steht oben.» is removed from the entry «Erlebniswelt» of the page «Minispiele» (GAME-61's text does not name it).
Not changed: the error code of `PUT /api/admin/world/collectible-sets/:set` (`object_not_found`, as the set's reset, not `set_not_found` as its icon).
Requirements: GAME-60, ACH-04 changed; GAME-59, MAP-40 tested again.

## Report

### Epic report (2026-12-13)

**Summary:** The discovery log "Entdeckungen" shows every quest and collectible set from the start, with a start hint for a quest and a hint for a set before the first progress, and a quest's bar counts the tasks of its current stage ("x von y erledigt"). The admin gives each collectible set a title and a hint and can leave a set out of the discoveries; the pickup toast looks like a speech bubble, stays until it is tapped, and the card "Erfolg freigeschaltet" waits for it.

**Stories:**
- 7.4a – UX mocks – done (the save button per set card added with decision 11).
- 7.4b – a quest's progress by the tasks of its current stage – done.
- 7.4c – every quest and set in the log from the start, with hints – done.
- 7.4d – titles and hints of collectible sets – done.
- 7.4e – sets left out of the discoveries – done.
- 7.4f – the pickup toast like a speech bubble, closed by a tap – changed in the review: the toast fades out by itself again after 5 seconds (decision 12).
- 7.4g – review fixes – done (added after the review of the epic).
Built in three parallel waves (decision of the project owner): the mocks and the data layer, then the log, the admin pages and the toast, then the end-to-end tests.

**Requirements:** 4 of 4 new requirements of the epic (QST-10, MAP-40, MAP-41, MAP-42) implemented, all with passing tests; GAME-58, GAME-59, GAME-60, GAME-61, QST-08 and ACH-04 changed and tested again. Overall: 336 of 380 active requirements implemented (requirement report, 2026-12-13); the 10 failing ones belong to the deployment test, which runs on CI only and whose local results are old.

**Tests:** final run on the last code (2026-12-13): `npm run lint` and `npm run typecheck` clean; Vitest 2649 of 2649 passed; Playwright 115 passed, 33 skipped, 1 failed in the full run and passed when re-run alone after its locator was fixed (the MAP-39 icon test still looked for the single icons card that 7.4d split into one card per set), merged into the saved results. `npm run test:deploy` not run (CI only). Not checked by hand in a browser: the new toast and the set cards were checked by component and end-to-end tests only.

**Review (2026-12-13, story 7.4g):** 14 findings (none critical or high): 6 medium, 7 low, 1 info; 11 fixed, 2 kept (the error code of the set settings, as the set's reset; the fixed wait of 3.2 s in the end-to-end test of the toast, which checks a time), the info (the admin's set card and start hint tested by component tests only, not end to end) stays. Tests after the fixes (targeted, layer 1): Vitest of the changed files 79 of 79 and the tests related to the backend and engine changes 1250 of 1250 passed; Playwright (`game`, `-g "ACH-04|GAME-60"`) 5 of 5 passed; `npm run precommit -- --worktree` passed. The full suites were not run again; CI runs them on the pull request (layer 3).

**Spec changes and deviations:**
- GAME-58, GAME-59, GAME-60, GAME-61, QST-08 and ACH-04 changed; QST-10 and MAP-40 – MAP-42 new (decisions 3 – 10, answers 1 – 5).
- Decision 11 (2026-12-13): a set card is saved with one button "Speichern".
- GAME-60, decided by the project owner the same day: the toast of a left-out set counts the stage the find counted for, so a find that finishes a stage shows "y von y erledigt".
- GAME-59: a quest without a start counts its first stage with a task that can be done.
- Precommit (test-strategy 8.2, at the project owner's request): it stops at the first failed step, and `--all` runs every step.
- Choices made while building, written into the spec in the review (7.4g): a new find that replaces a toast whose card was waiting lets that card appear at once (ACH-04); the toast's time runs on while a page or dialogue hides it (GAME-60); the switch's accessible name carries the set's title (mocks README).
- Decision 12 (review, 2026-12-13): the toast shows 5 seconds and fades out over 1 second; a tap, Enter, Space or Escape closes it at once; hidden during a guest dialogue (GAME-60, ACH-04).
- The text «Wer am meisten abgeschlossen hat, steht oben.» is removed from the entry «Erlebniswelt» of the page «Minispiele» (the project owner, in the review).

**Remaining requirements by epic:** 1 → 1, 8 → 2, 9 → 30, 10 → 7, 11 → 1, 12 → 3 (44 not yet implemented).

**Waiting on the project owner:**
- Reviewing and merging the pull request.
- Optionally, trying the new toast and the set cards in a browser.
- The stories of epic 7.9.
- The release "Opening" comes after epic 8.

**Risks and notes:**
- Migration 0061 (the table `collectible_set_settings` and `quests.start_hint`) must be renumbered if another epic adds a migration first.
- The end-to-end tests do not cover the admin's set card and the start hint field in the browser (they use the admin API), nor the toast of a left-out set; component tests cover them.
