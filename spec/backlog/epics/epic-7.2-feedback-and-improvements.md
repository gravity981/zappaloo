# Epic 7.2 – Feedback and Improvements

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Highscores and feedback | 7.1 | `feature/epic-7.2-feedback-and-improvements` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-11 at the project owner's request. The epic collects the project owner's findings after the Feedback and fixes release (v4.1.0) and epic 7: smaller fixes in the guest flow, a login lockout that a new password does not lift, a choice for admins who are also guests, editable dialogue ids, a sound for the portal's loading screen, an Info button in the game, an achievement for greeting other guests, and calmer speech bubbles among many guest figures. The list may grow while the epic is open.

**Starting point** (2026-12-11, read in the code):
- **"Ausloggen" on the invitation page** (`frontend/src/pages/InvitePage.tsx`, signed-in user with the invitation of an account that already has `vip`, or of another account): the button has `className="link"`, but `button.link` is styled only inside `.admin-head` (`frontend/src/app/ui.css`), so the guest screen shows the browser's default button. The mock shows "Ausloggen" as a link (`<a data-go="login">`). It is the only `button.link` outside the admin.
- **Login lockout** (SEC-02, `backend/src/api/auth.ts`, `backend/src/auth/rate-limit.ts`): 5 failed logins per account in 15 minutes block the account's key `login:<loginKey>` (and 20 per IP address block `login:ip:<ip>`); only a successful login clears the account's key. Setting a new password with a one-time link (`POST /api/password/set`: the admin's reset link ACC-10, the CLI's ACC-15, the emailed link ACC-03, the setup link ACC-20) ends the sessions but leaves the lockout, so a guest whose password the admin just reset can still be locked out for up to 15 minutes. The limiter is in memory.
- **RSVP step 1:** the text ends with "Die Anmeldung ist bis am {date} möglich." (`rsvp.deadline`, `frontend/src/rsvp/RsvpWizard.tsx` line 267), built as one plain string; the mock already shows the date bold (`<b>1. Mai 2027</b>`), so the app deviates from the mock.
- **RSVP summary:** the title is `rsvp.done` "Danke, {name}! Deine Antwort ist angekommen." (or `rsvp.declined` "Schade, dass du nicht dabei sein kannst, {name}. Danke für deine Antwort!" for a guest who declined everything); the line under it is `rsvp.editUntilProfile` "Änderbar bis {date}, in deinem Profil." (the admin mode and the profile section use `rsvp.editUntil` without the profile). The mock has the same texts.
- **"Sag hallo"** (`frontend/src/pages/GamePage.tsx`): "Überspringen" and "Los geht's" both call `finishFirstEntry`. The profile editor saves each field on its own (`saveText` in `frontend/src/profile/ProfileEditor.tsx`), so "Los geht's" saves nothing either: the two buttons do exactly the same.
- **Roles in the world:** an account with only `admin` (or only `staff`) enters the game world, also while guest access is off (`backend/src/api/world-access.ts`, MAP-19), chooses a figure, skips "Sag hallo" and plays like a guest. It never appears to others as a figure: only VIPs who accepted the RSVP for at least one program item and have an avatar do (PRES-01). An admin who is also a VIP and has accepted appears like any guest; a guest cannot hide their figure (PRES-04, decided 2026-11-10).
- **Dialogue id ("Kennung"):** made from the figure name when the dialogue is created and never changed (CNT-09, `shared/src/dialogue.ts`, `backend/src/database/schema.ts` table `dialogues`); the admin cannot enter it. It is referenced by the admin's assignments in "Objekte, NPCs & Portale" (`world_object_actions`, an action `{ kind: "dialog", dialogId }`) and by the quests (`quest_stage_dialogues.dialogue_id`); the welcome dialogue is a flag on the dialogue itself. A world package may also name a dialogue as an object's preset (`contentId` in Tiled, `shared/src/world.ts`), which the editor's hint mentions ("In Tiled: contentId = …"), but this is optional: dialogues are made and assigned in the admin. "Verwendet von" (`backend/src/dialogue/service.ts` `usedBy`) lists both. The list of dialogues shows the figure name, so several dialogues of one figure look alike.
- **Portal loading screen** (GAME-30, GAME-50, MAP-29): white screen with a loading text and the optional loading animation `loading/`; no sound. Every other file in `loading/` is an error of the validator. The current world format is 4 (`WORLD_FORMAT_VERSIONS`); sound files are MP3 (MAP-27: at most 3 MB each, 15 MB together); a flyer's sound has the fixed name `sound.mp3` in its folder (MAP-33).
- **Game bar** (GAME-14, GAME-48): the event's name top left, the speaker button left of "Webseite" top right (moved back there in story 6.5l after it was below "Webseite" in 6.5d). The welcome dialogue (GAME-17) opens once, after the first entry, and there is no way to see it again.
- **Achievements** (ACH-02, ACH-06, ACH-07 in epic 7.1): triggers are a complete collectible set, a completed quest and, with epic 7.1, a minigame. A guest's speech bubble opens by itself when the player comes within 2 tiles of the figure (PRES-10); a tap on it opens the guest dialogue (story 6.4h). Nothing about a bubble or a guest dialogue is stored on the server.
- **Speech bubbles among many figures** (`game-engine/src/bubble.ts` `chooseBubbles`, `game-engine/src/bubble-board.ts`, `game-engine/src/guest-crowd.ts`): every frame the bubble goes to the nearest candidate within its range (opens within 2 tiles, closes beyond 2.25). Only the figure with the open bubble stands still (`wanderer.held`); the other guests in range keep walking. So when a second guest walks closer than the one that greets, the bubble jumps to it, the first starts walking again, comes closer, takes the bubble back, and so on. With more figures on the map (up to 100, PERF-05) this happens more often.

**Before the epic starts:**
- The project owner answers the open questions. Done 2026-12-11 (decisions 1 – 10).
- The project owner confirms the stories. Done 2026-12-11.
- Epic 7.1 is done. Done (v4.2.0).

**How the epic is built** (2026-12-11, the project owner): the stories run in parallel waves (1: 7.2a, 7.2c, 7.2f, 7.2i; 2: 7.2b, 7.2d, 7.2g; 3: 7.2e; then 7.2h), one commit per wave. The new requirement IDs are written into the spec before each wave.

**Answers to the project owner's questions** (2026-12-11, read in the code):
- *Does "Überspringen" do the same as "Los geht's"?* Yes, exactly (see above). Story 7.2b removes "Überspringen".
- *Do accounts with admin only have access to the world?* Yes: they enter it, also while guest access is off, with a figure of their own, but they never appear to the guests as a figure (PRES-01 counts VIPs only). ROLE-08 ("an admin without `vip` has no access to VIP areas") does not hold for the game world today: the world counts as admin management too (MAP-19). Decision 4 keeps it.

**Decisions** (2026-12-11, with the project owner):
1. **Release: the Opening**, which stays after epic 8 (the roadmap does not change). The epic depends on 7.1, because story 7.2h extends the achievements editor that 7.1 changes (ACH-07).
2. **One title for the RSVP summary**, whether the guest accepted or declined: "Danke, {name}! Wir haben deine Antwort erhalten." (`rsvp.declined` is removed). The line under it is "Änderbar bis {date}." without ", in deinem Profil.".
3. **A new password lifts the login lockout.** Setting a password with any one-time link (the admin's reset link, the CLI's, the emailed one, a setup link) clears the account's login lockout; the lockout per IP address stays. New requirement (SEC).
4. **Admin-only accounts keep entering the world** and never appear as a figure. ROLE-08 and MAP-19 say so as an exception (hosts test the world).
5. **An admin who is also a VIP can hide their figure:** a switch "Meine Figur in der Welt zeigen" in the profile, shown only to accounts with `admin` and `vip`, on by default. It hides the admin's own figure only; their accompanying persons keep theirs; the seating plan, the table finder and the guest list are not affected. New requirement (PRES); PRES-04 gets the exception.
   Changed 2026-12-11 (the project owner, after story 7.2d): **every account with `admin` or `staff` has the switch, whether it has `vip` or not.** It applies only while the account has one of the two roles (PRES-16). Without `vip` the account has no figure anyway (no RSVP answer), so the switch only has an effect together with `vip`.
6. **The admin gives a dialogue its own Kennung** (the project owner: dialogues are made in the admin, as many as wanted, and get the admin's own ids). When creating, the Kennung field is filled from the figure name as a suggestion and can be changed; afterwards it can be changed in the editor. Rules as now: `a–z 0–9 -`, unique in the event. A changed Kennung follows into the admin's assignments ("Objekte, NPCs & Portale") and the quest stages, so nothing breaks; the change is audited. An object whose preset in the world package names the old Kennung (optional `contentId` in Tiled) is listed in "Verwendet von" as before and, after the change, marked like any preset that names a missing dialogue (MAP-08). CNT-09 changes ("not entered by the admin" is dropped); new requirement (CNT).
7. **Loading-screen sound in world format 4, no new format version** (the project owner's request; like the tall terrain tiles of story 6.4f an explicit exception to the rule "a contract change is a new format version"; v4.1.0 and older refuse a package that has the sound, as an unknown file in `loading/`; corrected in story 7.2f: v4.2.0 and older, since v4.2.0 was released after epic 7). An optional `loading/sound.mp3` (fixed name, like a flyer's `sound.mp3`), at most 3 MB and counted in the 15 MB of sound, no volume setting. It plays once, when the white screen of a portal appears (GAME-30), only when sound is on (GAME-48), and is not cut off when the new map appears; not on the first entry of the game. New requirements (MAP, GAME).
8. **Info button:** a square box with the Lucide icon `info` left of "Webseite", the speaker button below "Webseite", both in the look of GAME-14. The Info button is shown only when the admin picked a welcome dialogue (GAME-17), and opens it again, at any time and as often as wanted. UX mock first (story 7.2a). GAME-14 changes; new requirement (GAME).
9. **Achievement "Gäste kennengelernt":** a guest counts when the player **opens their guest dialogue** (a tap or click on their speech bubble, story 6.4h), once per guest; a bubble that opens by itself does not count. Accompanying persons with a figure of their own count; the player's own party does not. The guests are stored per account on the server (like the NPC talks of QST-03), sent by the game and sent again when the server has not taken them yet; a guest who is later deleted or no longer appears still counts. "Gäste kennengelernt" is a trigger of its own in the achievements editor, next to a collectible set, a quest and a minigame, with a number set per achievement (1 to 100, default 10); several achievements may use the trigger with different numbers; guests met before the achievement was made count. The card "Erfolg freigeschaltet" (ACH-04) appears when the guest dialogue that reached the number is closed. New requirement (ACH).

10. **Calmer speech bubbles: A and B.**
    - **A: a bubble stays with its figure.** While the player stands still, an open bubble stays with its guest until that guest is beyond the close range (2.25 tiles). When the player walks, the bubble moves to another guest only when that one is nearer by at least half a tile.
    - **B: a minimum time of 3 seconds.** An open bubble stays open at least 3 seconds, also when the player walks on or a nearer guest passes.
    - Considered and rejected: a 10-second pause before a guest whose bubble closed can get it again (A's margin already prevents the jumping, and a player who steps back to the guest would see no bubble), all guests near the player stop (a ring of still figures), guests keep a distance from the player (changes the wander paths, costs a check per figure).
    GAME-37 and PRES-10 change.
    Corrected 2026-12-11 (the project owner, story 7.2i): "the close range (2.25 tiles)" is the range of a greeting of an object or NPC; a guest's bubble opens within 0.8 tiles and closes beyond 1.1, and keeps the 1.1 tiles.

11. **"Gäste kennengelernt", the details** (2026-12-11, with the project owner, at the start of story 7.2h):
    - **The server checks a reported guest:** it counts only a guest who is a figure for this player at that moment (PRES-01), and not the player's own accompanying person; anything else is refused and the game drops it.
    - **No progress for the guest:** a locked achievement shows its hint only, like every other one.
    - **The admin can reset** the guests one person has met, on the page "Erfolge" with a hold-to-confirm, audited; the achievements of the trigger are locked again (like the quest reset QST-07). Deleting an account deletes its guests met.
    - **Guests met earlier** unlock as minigame completions do (ACH-07): when the profile lists the achievements (no card) or at the next guest dialogue (card).
    - **The number** is set in "Erfolge" › "Erfolg bearbeiten": the trigger "Gäste kennengelernt" shows the field "Anzahl Gäste" (mock 7.2a). Two achievements with the same number are refused (the trigger is unique, as for every trigger).

## Stories

The order is proposed; 7.2a comes first because the stories with a "Mock" line follow it.

### Story 7.2a – UX mocks: game bar with Info, figure switch, dialogue Kennung, RSVP summary — Done (2026-12-11)

Mock screens: game (bar), profile (admin with `vip`), Erlebniswelt › Dialoge (editor), RSVP 1 and summary, "Sag hallo".
- The game bar with the Info button left of "Webseite" and the speaker button below it (decision 8).
- The profile's switch "Meine Figur in der Welt zeigen" (decision 5).
- The dialogue editor and "Neuer Dialog" with the editable Kennung (decision 6).
- The RSVP texts (bold date, one summary title for accepted and declined, "Änderbar bis …" without the profile) and "Sag hallo" without "Überspringen", so that the mock and the app agree.
- The achievements editor with the trigger "Gäste kennengelernt" and its number (decision 9).
Requirements: none new.

### Story 7.2b – Guest flow: "Ausloggen" as a link, RSVP texts, "Sag hallo" without "Überspringen" — Done (2026-12-11)

Mock screens: invite (signed in), RSVP 1, RSVP summary, "Sag hallo".
- "Ausloggen" on the invitation page looks like the link of the mock (a `button.link` style for the guest screens).
- RSVP step 1: the date in "Die Anmeldung ist bis am {date} möglich." is bold.
- RSVP summary: the title "Danke, {name}! Wir haben deine Antwort erhalten." for accepted and declined (decision 2; `rsvp.declined` is removed); the line under it "Änderbar bis {date}." (`rsvp.editUntilProfile` is removed).
- "Sag hallo" has only "Los geht's".
Requirements: none new.
Re-verified: RSVP-24, GAME-13.

### Story 7.2c – A new password lifts the login lockout — Done (2026-12-11)

- Setting a password with a one-time link clears the account's login lockout (decision 3); a backend test: five failed logins, an admin reset link, the new password, a successful login at once.
Requirements: SEC-12.
Re-verified: SEC-02, ACC-10.

### Story 7.2d – Admins who are guests can hide their figure — Done (2026-12-11)

Mock screens: profile.
- The setting per account (migration), the switch in the profile for accounts with `admin` or `staff` (decision 5 as changed), the figures of the world without a hidden account (decision 5).
Requirements: PRES-16.
Re-verified: PRES-01, PRES-04, ROLE-08, MAP-19.
- **Built** (2026-12-11): the setting is a column of the account's membership (migration `0056_show_figure`), read and set with `GET`/`PUT /api/profile/figure-visibility` (403 without `admin` and `staff`); not audited, like the guest's other own profile saves. The rule "admin or staff" is one function, `canHideFigure` in `shared/src/world.ts`, used by the API, the profile and the figures of the world. It applies only while the account has `admin` or `staff`: a stored "off" is kept, but an account that loses both appears again.

### Story 7.2e – The admin's own dialogue Kennung — Done (2026-12-11)

Mock screens: Erlebniswelt › Dialoge.
- The Kennung is entered when creating (suggested from the figure name) and can be changed later; the assignments and quest stages follow it; audited (decision 6).
Requirements: CNT-12 (CNT-09 changed).
Re-verified: MAP-08, QST-04.
- **Built** (2026-12-11): no migration (no foreign key points at a dialogue); a rename updates `world_object_actions`, `quest_stage_dialogues` and the dialogue in one transaction and writes one audit entry `dialogue.update` with the old Kennung as `previous`. An invalid Kennung is refused with 400, a taken one with 409 `dialogue_id_taken`, and the editor shows both at the field (new mock state «Neuer Dialog: Kennung vergeben»). A name without letters suggests no Kennung: the admin types one.

### Story 7.2f – A sound for the portal's loading screen — Done (2026-12-11)

- World format 4 takes the optional `loading/sound.mp3` (decision 7): format definition, validator, `npm run schemas`, the format document, the test world, the game preview.
- The game plays it once when the white screen of a portal appears, with sound on.
Requirements: MAP-38, GAME-56.
Re-verified: GAME-30, GAME-48, MAP-29.
- **Built** (2026-12-11): a new finding code `loading_sound` (no MP3 or over 3 MB); a total over 15 MB stays `audio_file`. The sound goes to the master gain, not the map bus, so the fade of the map change leaves it alone; it plays only from the portal transition, never on the first entry. v4.2.0 (released after epic 7) does not have it either, so MAP-38 says "v4.2.0 and older". A note for the world project: `world/zappaloo-7.2f-loading-sound.md` (not in the repository).

### Story 7.2g – Info button in the game bar — Done (2026-12-11)

Mock screens: game (bar).
- Info left of "Webseite", the speaker below "Webseite"; Info, shown only with a welcome dialogue, opens it again (decision 8).
Requirements: GAME-57 (GAME-14 changed).
Re-verified: GAME-17, GAME-48.
- **Built** (2026-12-11): the Info button opens the welcome dialogue in the dialogue box of the NPCs; it replaces an open NPC dialogue and does nothing while a page, a minigame or its confirmation is open. During the white screen of a portal it can be pressed: the dialogue shows above the white screen and the map change waits until it is closed. No e2e test: the e2e world has no welcome dialogue; Vitest covers it.

### Story 7.2h – Achievement: getting to know other guests — Done (2026-12-11)

Mock screens: Erfolge (editor).
- The guests met per account on the server (migration, API), reported by the game when the player opens a guest dialogue (decision 9); the trigger "Gäste kennengelernt" with its number in the achievements editor; the unlock and the card ACH-04.
Requirements: ACH-08, ACH-09.
Re-verified: ACH-02, ACH-04, ACH-06.
- **Built:** table `world_guests_met` (migration 0057); `POST /api/world/guests/:key/meet` accepts only a figure the guest sees in the world, not their own companion (404 otherwise); unlocks also retroactive when the achievements are read, at the time of the n-th meeting; the admin list `GET /api/admin/achievements/guests-met` and the reset `DELETE …/guests-met/:userId` (audit `achievement.guests_reset`); self-deletion removes the meetings, admin deletion cascades. The game reports a meeting through a third resend queue; the card waits until the guest dialogue is closed.

### Story 7.2i – Calmer speech bubbles among many guest figures — Done (2026-12-11)

- The bubble stays with its figure (A) and stays open at least 3 seconds (B) (decision 10); engine tests with several figures walking towards a standing player.
Requirements: none new (GAME-37 and PRES-10 change, decision 10).
Re-verified: GAME-37, PRES-10.
- **Changed after the story** (2026-12-11, the project owner, found by the e2e test `[GAME-37][CNT-09]` in wave 3): a player who walked to a nearer figure inside the 3 seconds and stopped there kept the old bubble, as rule A held it while standing. Now the margin rule applies once the player has walked since the bubble opened, also when they stand again; a bubble opened while the player stood and only figures moved stays with its figure.

### Story 7.2j – Fixes from the epic review — Done (2026-12-11)

Added 2026-12-11 at the project owner's request, after the review of the epic (three read-only reviews: backend; dialogue Kennung and loading sound; frontend and game engine; no critical or high finding).
- **Loading sound, tests:** the e2e test `[GAME-48][MAP-27]` failed since 7.2f (the decoded sounds now include `loading/sound.mp3`) and is fixed; a new e2e test `[GAME-56][MAP-38]` checks that the sound plays once at a portal's white screen and not on the first entry.
- **Reset of guests met:** an account that is not in the event is refused with `404 user_not_found` and not audited, as the quest reset (QST-07).
- **Figures:** the hidden accounts (PRES-16) are read in two queries for all figures, not one per figure, on every figure, photo and meeting request.
- **Info button:** it closes an open guest dialogue instead of hiding it until the welcome dialogue is closed; GAME-57 now names when a tap does nothing (a page, a minigame, the minigame confirmation) and the white screen of a portal; GAME-14 names the Info button.
- **Figure switch:** linked to its explanation (`aria-describedby`), waits while a save runs, and shows an error when the setting cannot be read; the mock README says the card «Figur» shows only while a world is active.
- **Achievements editor:** a number of guests typed with leading zeros ("025") is read as the number.
- **Spec and mocks:** an implementation paragraph for 7.2h in sw-architecture.md 3.9; `loading.sound` and `sound.mp3` in 14.4; decision 7 corrected to v4.2.0; the mock's Kennung field has 40 characters and the app's error text; stale code comments on the dialogue id.
- **Tests added:** the admin's deletion of an account removes the guests it met; SEC-12 with a lockout built up by email login; the meetings queue resends a 503 and drops a 404.
Requirements: none new (GAME-57 and GAME-14 texts changed).
Re-verified: ACH-08, ACH-09, PRES-16, GAME-56, MAP-38, GAME-48, GAME-57, SEC-12, CNT-12.

## Report

### Epic report (2026-12-12)

**Summary:**
- **Guests** get clearer RSVP texts and a simpler "Sag hallo", can reopen the welcome dialogue with an Info button in the game, hear a sound on a portal's loading screen when the world has one, and unlock an achievement by getting to know other guests (opening their guest dialogues).
- **Speech bubbles** stay calm among many figures.
- **Hosts and admins:**
  - a guest whose password the admin reset can sign in at once, because a new password lifts the login lockout;
  - admins and staff can hide their own figure;
  - dialogues get the admin's own Kennung, which can be changed later;
  - the admin can reset a person's guests met.

**Stories:**
- 7.2a – UX mocks: done.
- 7.2b – Guest flow ("Ausloggen" as a link, RSVP texts, "Sag hallo" without "Überspringen"): done.
- 7.2c – A new password lifts the login lockout: done.
- 7.2d – Admins who are guests can hide their figure: done, changed. The switch is for every account with `admin` or `staff`, with or without `vip` (decision 5, changed by the project owner after the story).
- 7.2e – The admin's own dialogue Kennung: done.
- 7.2f – A sound for the portal's loading screen: done. MAP-38 says "v4.2.0 and older", since v4.2.0 was released after epic 7.
- 7.2g – Info button in the game bar: done.
- 7.2h – Achievement "Gäste kennengelernt": done.
- 7.2i – Calmer speech bubbles: done, changed. The margin rule applies once the player has walked since the bubble opened (found by the e2e test `[GAME-37][CNT-09]`).
- 7.2j – Fixes from the epic review: done, added after the review (three read-only reviews, no critical or high finding; all findings fixed).

**Requirements:** 8 of 8 planned for this epic are implemented, all with passing tests (requirement report): SEC-12, PRES-16, CNT-12, MAP-38, GAME-56, GAME-57, ACH-08, ACH-09. Overall: 325 of 369 active requirements implemented, 44 not yet implemented.

**Tests:**
- **Full runs** (2026-12-12, on the final code of 7.2j):
  - `npm run lint`, `npm run format:check`, `npm run migration-check` (an empty database; a v4.2.0 database with the 3 newer migrations: `0055` of epic 7.1, merged but not released yet, and `0056`, `0057` of this epic) and `npm run build`: passed.
  - `npm run typecheck`: passed.
  - Vitest: 2522 of 2522 passed, in 242 files (unit, component and integration).
  - Playwright, the local set (`npm run test:e2e`): 106 passed, 0 failed, 33 skipped. The skips are the `@flaky` tests, which run apart, and `test.skip` per browser project.
  - Playwright, the flaky set (`npm run test:e2e:flaky`): 37 of 37 passed, none needing a retry. It includes `rsvp.spec.ts`, which covers the RSVP texts of 7.2b.
- **Found by the epic review:** the e2e test `[GAME-48][MAP-27]` had failed since 7.2f; it is fixed in 7.2j, and a new e2e test `[GAME-56][MAP-38]` covers when the loading sound plays.
- **Layer 2:** `npm run precommit -- --worktree` passed on the changed files of 7.2j and of the epic report.
- **Not run here:**
  - `npm run test:deploy` (CI only). The local requirement report therefore shows 11 errors from the old `reports/vitest-deploy.json`, none of them from this epic.
  - WebKit and the mobile projects of the game tests; CI runs them nightly.
  - The Info button has no e2e test (the e2e world has no welcome dialogue); Vitest covers it.
- **Unit test that timed out once:** `[GAME-12][RSVP-24]` in `frontend/src/game/entry.test.tsx` timed out once under load (15 s) during 7.2j. It passed alone, in every later run and in the full run. It is not tracked as flaky (section 8.8 tracks e2e tests only); this is to watch.

**Spec changes and deviations:**
- **Changed requirements:**
  - CNT-09: the Kennung is the admin's own.
  - GAME-14: the Info button, and the speaker button below Webseite.
  - GAME-37 and PRES-10: rules A and B for the speech bubbles.
  - PRES-04: the exception for PRES-16.
  - ROLE-08 and MAP-19: admin-only accounts keep entering the world.
  - RSVP-24: one summary title and "Änderbar bis {date}.".
- **Written into sw-architecture.md:**
  - the implementation of 7.2h (3.9);
  - the loading sound in the response shape and the served files (14.4);
  - when the Info button does nothing (GAME-57).
- **Format exception:** the loading sound is an explicit exception to "a contract change is a new format version" (decision 7, like the tall terrain tiles of 6.4f). World format 4 takes it; v4.2.0 and older refuse a package that has it.
- **Mocks:** game bar with Info, the profile's figure switch, the dialogue editor with the Kennung (40 characters), RSVP texts, "Sag hallo", the achievements editor with "Gäste kennengelernt".

**Remaining requirements by epic:** 1 → 1, 8 → 2, 9 → 30, 10 → 7, 11 → 1, 12 → 3 (requirement report).

**Waiting on the project owner:**
- **Pull request:** merging it.
- **No release falls due:** the next release point, the Opening, comes after epic 8.
- **No epic becomes ready:** none depends on 7.2.
- **Release notes:** commit `3313e5e` (the admin-or-staff change of decision 5) repeats the release note of `67772ff` as a second `feat:`, so the notes of the next release list two near-identical entries. Edit them by hand at the release, or reword the commit before merging.
- **The world project:** a world can now ship `loading/sound.mp3`; the note for it is outside the repository (`world/zappaloo-7.2f-loading-sound.md`).

**Risks and notes:**
- **Two migrations:** `0056_show_figure` and `0057_guests_met`. An epic merged in parallel regenerates its migration on top of them.
- **`npm run lint` runs ESLint once per workspace and once for the rest, one after the other** (`scripts/lint/`, 2026-12-12). One `eslint .` ran out of memory in the devcontainer (Node's heap limit of about 2 GB) and took WSL down with it.
- **Guests met grow with the number of figures:** at most one row per guest per player, bounded by the figures (PRES-01). The meet endpoint has no rate limit, like the NPC talks; each call computes the figures once.
