# Zappaloo – Roadmap

The roadmap shows the order in which the epics are built and the points where a release goes into production. Each epic has its own file in [epics/](epics/) with its refinement, its stories and, once it is done, its report. How we work on epics is described in [README.md](README.md).

The epics follow the order of work in [sw-architecture.md](../sw-architecture.md), section 28. Until 2026-11-17 they were called stages and their stories were called steps, and they lived in a single `implementation-plan.md`. The numbers did not change: "stage 6" or "step 6d" in the spec, the mocks and older commits means epic 6 or story 6d.

## Releases

| Release | After epic | What guests get |
|---|---|---|
| **Release 1 (early)** | 3.5 | Redeem invitation, answer the RSVP, waiting page with the door scene, add the site to the home screen as an app. The platform is closed. |
| Release 1 updates | 3.9 | Findings from the pilot on prod: one RSVP answer for all program items, "Begleitperson hinzufügen" without approval, person types; invited guests on the guest list before they redeem. |
| **World pilot** | 5.1 | Content pages and website, the programme, and the game world with the prototype world as a pilot on prod: straight paths, target marker, edge indicators. Its findings feed epics 5.3, 5.4 and 6. |
| **Living-world pilot** | 6.2 | The living world as a further pilot on prod, with the platform still closed to guests: wandering figures, speech bubbles, table finder, NPCs, dialogues and atmosphere, polished in epic 6.1, and the event's own world with collectibles, achievements and sound (epic 6.2). v3.0.0, 2026-12-01. Its findings feed the next epics. |
| **Quests** | 6.4 | World format 2 no longer read (epic 6.3, the reason for the major version), quests with quest-driven dialogues and achievements, a portrait library for dialogues, world format 4 (tall terrain tiles, flyers), a guest dialogue with a large profile photo, the event's name in link previews, the app name on the home screen, reviewed instruction texts, hold-to-steer with the mouse and a touch joystick (v4.0.0, 2026-12-07). The platform is still closed. |
| **Feedback and fixes** | 6.5 | The project owner's feedback after the Quests release: clearer RSVP texts with "Später" and a quiet reminder instead of a second prompt, achievements without a trigger, 20 tasks per quest stage, and fixes (portraits, the Android tap highlight, date fields on iOS, the flyer's sound). v4.1.0, 2026-12-09. The platform is still closed. |
| **Minigame pilot** | 7 | The minigame platform as a pilot on prod: minigames imported as packages and played full screen from the game world (epic 7, without the saved progress and highscores of 7.1). |
| **Highscores and feedback** | 7.2 | Saved progress and highscores in the minigames and on the website, the achievement for a completed minigame (epic 7.1), and the project owner's feedback (epic 7.2): guest-flow fixes, a new password lifts the login lockout, admins can hide their figure, editable dialogue ids, a loading-screen sound, an Info button in the game, the achievement "Gäste kennengelernt" and calmer speech bubbles. v4.3.0, 2026-12-12. The platform is still closed. |
| **Discoveries** | 7.3 | The discovery log "Entdeckungen" with the progress of quests and collectible sets, a golden diamond for what is new and a toast for every find; the page "Minispiele" (renamed from "Spiele & Ranglisten") with a leaderboard of the game world (epic 7.3). v4.4.0, 2026-12-13. The platform is still closed. |
| **Opening** | 8 | Feedback on the discoveries (epic 7.4): the progress of a quest's current stage, every quest and set in the log from the start, editable titles of collectible sets, sets left out of the discoveries; fine tuning (epic 7.9, stories to be defined); the game loads fast on a phone and stays smooth with 100 guests in it (load test). The admin opens the platform to the guests (10.4). |
| **Event-ready** | 11 | The features the event needs that the Opening does not: contributions, photo wall, moderation, event screen with the live leaderboard, treasure hunt; load test of the website and the uploads passed and release checklist done. |
| **After the event** | 12 | Export, shutdown notice and deletion (mandatory, ready before the shutdown date). |

Epics 7.1 and 7.2 were planned for the Opening; they went out before it, as the release **Highscores and feedback** (v4.3.0, 2026-12-12), added to the roadmap on 2026-12-13. Epic 7.3 went out before the Opening as well, as the release **Discoveries** (v4.4.0, 2026-12-13). The release after epic 6, first planned as "Opening", became the **Living-world pilot** on 2026-11-19: the platform is not opened to guests yet, and further pilots may follow. It went out after epic 6.2 as v3.0.0 (2026-12-01). On 2026-12-02 the project owner added the releases **Quests** (after epic 6.4, v4.0.0 with epic 6.3) and **Opening** (after the minigames, epic 7, and the opening readiness, epic 8), split the treasure hunt off the minigames into an epic of its own, and renumbered the epics after 6.4 to follow the order of the releases (see "Renumbering of 2026-12-02" below). Each release goes into production. From Release 1 on, real guest data is stored, so backups (epic 1), the privacy notice (epic 3) and the installable app (epic 3.5) were in place before Release 1.

## Order of the epics

The order is the priority: of the epics that are **ready**, the highest one in the table is started first. Epics whose dependencies are done can be built in parallel, each on its own branch. A row marked ▶ is a release point. The release goes out once all the epics above it are done.

| Epic | Content | Depends on | Status |
|---|---|---|---|
| [1](epics/epic-1-walking-skeleton.md) | Walking skeleton and deployment | – | done |
| [2](epics/epic-2-accounts-roles-access.md) | Accounts, roles and access | 1 | done |
| [3](epics/epic-3-rsvp-waiting-page.md) | RSVP and waiting page | 2 | done |
| [3.5](epics/epic-3.5-installable-app.md) | Installable app (home screen icon, no browser chrome) | 3 | done |
| ▶ | **Release 1** (v1.0.2 on prod, 2026-11-12) | | released |
| [3.9](epics/epic-3.9-release-1-pilot.md) | Findings from the Release 1 pilot | 3.5 | done |
| ▶ | **Release 1 updates** (prod, 2026-11-13) | | released |
| [4](epics/epic-4-content-website.md) | Content and website | 3.9 | done |
| [5](epics/epic-5-game-world.md) | Game world and world importer (review findings fixed in 5l) | 4 | done |
| [5.1](epics/epic-5.1-gameworld-prototype-findings.md) | Game world prototype findings: straight paths, target marker, edge indicators, iOS stutter | 5 | done |
| ▶ | **World pilot** (v2.0.0 on prod, 2026-11-17, with the prototype world) | | released |
| [5.2](epics/epic-5.2-theme-package-editor.md) | Theme package editor: a development tool to define, preview and export theme packages | 4 | done |
| [5.3](epics/epic-5.3-program-items-activities.md) | Program items and activities: a program item (RSVP) has one or more activities (programme) | 4 | done |
| [5.4](epics/epic-5.4-menus-rsvp-improvements.md) | Children's menus and RSVP improvements: "Anmeldung", landing on it after redeeming, remarks, clearer admin tables | 5.3 | done |
| [6](epics/epic-6-living-world.md) | Living world: guest figures, speech bubbles, table finder, dialogues, NPCs, atmosphere, animated objects | 5 | done |
| [6.1](epics/epic-6.1-living-world-polish.md) | Living world polish: own figure, silhouettes, dialogues and speech bubbles, welcome dialogue, loading, app updates and smoothness on iOS | 6 | done |
| [6.2](epics/epic-6.2-world-game-engine-upgrade.md) | World and game engine upgrade: the format additions the event's world package needs (animated sheet tiles, collectibles, up to 100 figures, special animations, ambient sound) and achievements for complete collectible sets | 6.1 | done |
| ▶ | **Living-world pilot** (v3.0.0, 2026-12-01) | | released |
| [6.3](epics/epic-6.3-drop-world-format-2.md) | Drop world format 2: the platform reads world format version 3 only, imported version-2 worlds are removed, and no version-2 schema is attached to a release (the reason for v4.0.0) | 6.2 | done |
| [6.4](epics/epic-6.4-quests-and-polish.md) | Quests and polish: quests with tasks in the game world (collectibles, talks to NPCs), quest-driven dialogues and an achievement as reward; world format 4 with tall terrain tiles and flyers (an airplane with a banner next to the birds); a portrait library for dialogues; a guest dialogue instead of the pinned bubble, the link preview, the app name, reviewed instruction texts, hold-to-steer (mouse and touch joystick); the follow-ups of the 6.2 review | 6.3 | done |
| ▶ | **Quests** (v4.0.0, 2026-12-07) | | released |
| [6.5](epics/epic-6.5-feedback-and-fixes.md) | Feedback and fixes: RSVP texts, "Später" and a quiet reminder, titles and help texts of the first entry, achievements without a trigger, 20 tasks per quest stage; fixes of portraits, the Android tap highlight, date fields on iOS and the flyer's sound | 6.4 | done |
| ▶ | **Feedback and fixes** (v4.1.0, 2026-12-09) | | released |
| [7](epics/epic-7-minigame-platform.md) | Minigame platform: minigames as imported packages (format, SDK, validator, game preview as harness: the contract for the world project), the admin page "Minispiele" with switch and test play, running full screen with the world torn down and rebuilt, attempts and results (refined 2026-12-10; the treasure hunt moved to epic 10, the couple quiz out of the platform) | 6.4 | done |
| ▶ | **Minigame pilot** (v4.2.0, 2026-12-11) | | released |
| [7.1](epics/epic-7.1-minigame-progress-highscores.md) | Minigame progress and highscores: saved progress, leaderboards in the games and on the website, the achievement for a completed minigame; same contract as epic 7 | 7 | done |
| [7.2](epics/epic-7.2-feedback-and-improvements.md) | Feedback and improvements: guest-flow fixes (logout link, RSVP texts, "Sag hallo"), the login lockout after a new password, admins who are guests can hide their figure, editable dialogue ids, a loading-screen sound, an Info button in the game, an achievement for greeting guests, calmer speech bubbles among many figures (added 2026-12-11) | 7.1 | done |
| ▶ | **Highscores and feedback** (v4.3.0, 2026-12-12) | | released |
| [7.3](epics/epic-7.3-discoveries-and-fine-tuning.md) | Discoveries: the discovery log "Entdeckungen" in the game (quests and collectible sets with progress, a button next to the speaker button with a golden diamond for what is new), a toast for every find, hints and icons for quests and sets; the website's page "Spiele & Ranglisten" renamed "Minispiele" with a leaderboard of completed quests and sets (planned 2026-12-13; the fine tuning moved to 7.4, now 7.9) | 7.2 | done |
| ▶ | **Discoveries** (v4.4.0, 2026-12-13) | | released |
| [7.4](epics/epic-7.4-discoveries-feedback.md) | Discoveries feedback: a quest in the log shows the progress of its current stage (its tasks), the log shows every quest and set from the start (no more "Es gibt noch X versteckte Entdeckungen"), the admin edits the titles of collectible sets and leaves sets out of the discoveries (planned 2026-12-13) | 7.3 | in progress |
| [7.9](epics/epic-7.9-fine-tuning.md) | Fine tuning: stories to be defined by the project owner (split from 7.3 on 2026-12-13; planned as 7.4, renumbered the same day) | 7.3 | open |
| [8](epics/epic-8-opening-readiness.md) | Opening readiness: loading time of the game and a load test of the game with 100 guests as figures | 6.4, 7 | open |
| ▶ | **Opening** | | open |
| [9](epics/epic-9-contributions-event-screen.md) | Contributions and event screen (story 9e no longer needs epic 7: SCR-05 was withdrawn on 2026-12-10) | 5 | open |
| [10](epics/epic-10-treasure-hunt.md) | Treasure hunt (split from the minigames) | 6.2 | open |
| [11](epics/epic-11-event-readiness.md) | Event readiness: load test of the website and the uploads, release checklist | 8, 9, 10 | open |
| ▶ | **Event-ready** | | open |
| [12](epics/epic-12-after-the-event.md) | After the event (must be done before the shutdown date) | 11 | open |
| ▶ | **After the event** | | open |

## Status of an epic

| Status | Meaning |
|---|---|
| **open** | Planned, not refined yet. Its stories may be a first sketch. |
| **refined** | The project owner has confirmed the refinement, but the epic cannot start yet: an epic it depends on is not done, or a precondition ("Before the epic starts") is not met. The epic file says what it waits for. |
| **ready** | Refined, every precondition met and every epic in "Depends on" done. It can be started at any time. |
| **in progress** | Its branch exists and its stories are being built. |
| **done** | Its epic report is written and its pull request is merged into `main`. |
| **dropped** | Not built. The epic file says why. |

A release row is **open** or **released**.

**Dependencies.** "Depends on" lists the epics that must be **done** before this epic can be **ready**: their code is merged and this epic builds on it. A dependency of a single story (e.g. 9e on 7b) is written into that story instead. It does not block the epic, but the story waits, or is built last. Dependencies are decided in the refinement.

## Changing the roadmap

- A new epic gets the next free number at the end. An epic that must be built between two existing ones gets a decimal number (3.5, 3.9), so that the later epics keep their numbers.
- Numbers are never reused or renumbered. A dropped epic keeps its file, with the status **dropped** and the reason.
- Each epic's status is kept in two places, its file and the table above, and both must agree (a test checks it).
- Moving a release point, or moving an epic to another release, is decided with the project owner and noted in the epics concerned.

### Renumbering of 2026-12-02

A one-time exception to the rule above, decided by the project owner on 2026-12-02: the epics after 6.4 were renumbered so that their numbers follow the order of the releases. None of them had started (no branch, no commit). The rule stays for the future. Texts written before that day, the reports of done epics and older commits use the old numbers:

| Old | New | Epic |
|---|---|---|
| 8 (without the treasure hunt) | 7 | Minigames and highscores |
| 8.1 (planned the same day) | 8 | Opening readiness |
| 7 | 9 | Contributions and event screen |
| 8.5 (planned the same day; story 8d of the old epic 8) | 10 | Treasure hunt |
| 9 | 11 | Event readiness |
| 10 | 12 | After the event |

The stories follow their epic: e.g. 8a – 8c became 7a – 7c, 8d became 10a, 7a – 7e became 9a – 9e, 9c (loading time) became 8a, 9a and 9b became 11a and 11b, 10a became 12a.

### Renumbering of 2026-12-13

A second exception to the rule above, decided by the project owner on 2026-12-13: the epic "Fine Tuning", planned that day as 7.4, became **7.9**, so that the new epic **7.4, Discoveries feedback**, comes before it. Epic 7.9 had no stories, no branch and no commit. The file of epic 7.3 (decision 16 and the report) still names it 7.4.

### Follow-up of epic 6.4: table `achievement_texts`

Story 6.4d.2 keeps the table `achievement_texts` (the admin texts of the set achievements) so that the migration `set-achievements` can copy them into the achievements. A later release drops it, once a release has run `set-achievements` on every event; the drop is a migration of its own, not part of the release that runs the copy (decided in story 6.4u, 2026-12-06).
