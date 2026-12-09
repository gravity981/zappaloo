# Epic 6.5 – Feedback and Fixes

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Feedback and fixes (version not set yet) | 6.4 | `feature/epic-6.5-feedback-and-fixes` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-08 at the project owner's request, after the Quests release (v4.0.0, 2026-12-07). The epic takes the project owner's feedback on the guest flow (RSVP, first entry), a calmer reminder for an unanswered RSVP, two changes to the admin editors, and the bugs found on prod and on phones. A release follows it; its version number is not set yet.

**Starting point** (2026-12-08, read in the code):
- **RSVP step 1** ("Bist du dabei, {name}?", `rsvp.greeting`) has the intro `rsvp.intro` (per program item) or `rsvp.introOnce` (one answer for all), and lists under each program item its activities with their start times (RSVP-16, `activities()` in `frontend/src/rsvp/RsvpWizard.tsx`), in step 1 and in the summary. The wizard's frame (`FlowShell`) has a close button × that leads to `/`.
- **The RSVP is asked twice, then never again:** after redeeming, an unanswered guest lands on `/rsvp` (RSVP-24); closing it and entering the game, the first entry opens the RSVP once more in an overlay (GAME-13, `finishFirstEntry` in `frontend/src/pages/GamePage.tsx`). Closing that too, the guest is not reminded anywhere.
- **"Sonstiges"** (step 3, story 6.4i) has no help text. **"Wie siehst du aus?"** (`avatar.title`) has the hints `avatar.hintKind` / `avatar.hintFigure`; **"Sag hallo"** (`game.first.hello.title`) shows `profileCard.text`.
- **Portraits** (`frontend/src/admin/AdminPortraits.tsx`): the portrait just made is held in the state `made`, which is never cleared. "Hinzufügen" opens the editor with `editing = "new"`, and `data.portraits.find(…) ?? made` then finds the previous portrait, so the editor shows it instead of an empty form.
- **Achievements** (ACH-06): the trigger is required (`trigger_kind`, `trigger_target` are `NOT NULL`, the shared schema needs one). An achievement whose trigger points to nothing is already marked ("Auslöser fehlt") and hidden from guests.
- **Quests:** `QUEST_LIMITS.tasks` is 10 per stage (`shared/src/quests.ts`, mock question 72).
- **Android:** the dialogue's layer (`.dialogue-layer` in `frontend/src/game/DialogueBox.tsx`) is a `div` over the whole game that closes on a click; `-webkit-tap-highlight-color: transparent` is set for `a` and `button` only (`frontend/src/app/ui.css`), so Chrome on Android paints its blue tap highlight over the whole layer.
- **Date fields** (`frontend/src/admin/DateField.tsx`, `DateTimeField.tsx`) are text inputs with `inputMode="numeric"`; the number pad of iOS has no `.`, no space and no `:`, so `12.06.2027 18:30` cannot be typed. Used in Sitzplan, Einladungen, RSVP settings and the waiting page's settings.
- **Flyer sound** (story 6.4s): the asset route of the platform (`backend/src/world/service.ts`, the pattern of the served paths) allows `ambient/flyers/…` only as `.png` or `.json`, so the platform does not serve a flyer's `sound.mp3`; the game preview reads the local files and plays it. This is the likely cause; story 6.5a confirms it against the world of the dev server.

**Before the epic starts:**
- Epic 6.4 is done (merged, pull request #29) and released as v4.0.0 (2026-12-07). Done.
- The project owner confirms the stories below. Done 2026-12-08: set to ready.

**Decisions** (2026-12-08, with the project owner):
1. **UX mocks first** for everything guests see differently: the "Später" button, the reminder, and the new titles and help texts (story 6.5b). The frontend stories start after the project owner has confirmed the mock.
2. **"Bist du dabei" lists only the program items**, in step 1 and in the summary; their activities and start times are no longer shown in the RSVP (RSVP-16 is withdrawn; the programme page keeps them).
3. **"Später" instead of the ×** in the RSVP wizard: it leaves the RSVP without an answer, as the × did. It sits in the footer of step 1, on the left, where "Zurück" sits on steps 2 and 3; the header has no button on any step, and steps 2 and 3 have only "Zurück" and "Weiter" (changed the same day, the project owner: the footer is under the thumb, an × reads as cancel).
4. **A quiet reminder instead of a second prompt** (changed the same day with the mock, story 6.5b, questions 76 – 85 in `spec/mocks/README.md`):
   - **The first entry of the game has no RSVP step any more** (GAME-13 changed): it is "Wie siehst du aus?" and "Sag hallo", and the game never opens the RSVP by itself. Every unanswered guest already sees the wizard right after redeeming (RSVP-24).
   - **"Später" is stored per account.** While the RSVP is open and unanswered, a guest who chose "Später" gets a badge button in the **top bar of the website and of the game**, which opens the RSVP (in the game, in the overlay, so the guest stays in the game) and shakes briefly every 30 seconds, not with reduced motion. Answering or the deadline removes it. A migration marks the guests who redeemed before this release and have not answered as having chosen "Später"; a guest who leaves the wizard another way (browser back) gets no badge.
   - **The start page's card "Deine Anmeldung · Offen"** shows for every unanswered guest while the RSVP is open.
   - **The game's top bar:** the mute button moves to the right, below "Webseite"; the badge button takes its place.
   - An object whose action is the RSVP page (the mailbox) still opens it in the overlay; "Später" closes the overlay without an answer, the summary's "Fertig" closes it. The overlay keeps its own × (it closes from every step, like any page in the game, and does not count as "Später").
   Considered and rejected: a badge on the "Mehr" tab and a row in "Mehr", a popup at most once a day, a reminder by an NPC, "Später" per device, and dropping the overlay (the game would reload after the RSVP).
4a. **The summary is shown once, and the answer lives in the profile** (the mock, questions 80, 82, 83). The summary ends with "Fertig" (no ×, no "Später"), which leads to the start after the first answer. Afterwards the guest's answer is a section "Deine Anmeldung" of the profile, with the summary's content and "Ändern" (the wizard from step 1 while the RSVP is open, the read-only hint after the deadline); "Fertig" after "Ändern" leads back to it. `/rsvp`, the closed platform's "Anmeldung" and the start page's "Ansehen oder ändern" lead a guest who has answered to that section.
5. **Titles and help texts were written by the project owner** (2026-12-08, mock question 79; the proposed variants were dropped); the texts are in `spec/mocks/README.md` («Titles and help texts»). Step 1 is "Feierst du mit uns, {name}?" with one text for both modes, ending with "Die Anmeldung ist bis am {date} möglich." when there is a deadline; the game's RSVP overlay shows only the first sentence, without the deadline (question 88). Step 2 and step 3 get a help text, step 3 also a hint under "Begleitpersonen". The avatar step is now "Figur auswählen". "Sag hallo" keeps its title and gets a longer text, with "Festgesellschaft" instead of "Hochzeitsgesellschaft" so it fits other events too.
5a. **Contact information after the RSVP** (2026-12-08, the project owner, mock question 87): the admin enters it as Markdown (at most 2000 characters) in the card "Anmeldung" of the RSVP settings; guests see it under the summary and in the profile section "Deine Anmeldung"; empty shows nothing. A new requirement, built in story 6.5c.
6. **An achievement may have no trigger.** It can be saved without one; the editor marks it ("Kein Auslöser", a warning like that of a quest's talk to an NPC without a dialogue), and guests do not see it, like an achievement whose trigger points to nothing.
7. **A quest stage takes up to 20 tasks** (was 10). The other limits stay.
8. **Date and time fields use the normal keyboard** on phones (the project owner: the number pad cannot type the format). Every field that takes a date or a time in this format is checked.
9. **Stories in parallel, as an exception for this epic** (2026-12-08, the project owner; the backlog policy builds one story at a time on a clean working tree). Subagents build the stories in three waves in the epic's working tree: wave 1 the stories without a dependency (6.5a, 6.5b, 6.5f – 6.5j), wave 2 after the confirmed mock (6.5c, 6.5e), wave 3 6.5d. Stories of a wave change different files, only 6.5a uses the dev server, the e2e tests run one story at a time, and the project owner still commits each story on its own (`git add` of its files). The coordinating agent alone edits this file, the roadmap and the "not yet implemented" list.

## Stories

### Story 6.5a – The banner plane's sound plays in the platform — Done (2026-12-08)

- Reproduce against the world of the dev server: the flyer with a `sound.mp3` (radius 30, volume 1) is silent in the game, and its sound file is refused by the platform's asset route. Fix the cause (likely the pattern of the served paths, which allows `ambient/flyers/…` only as `.png` and `.json`), then check that the sound plays in the dev server.
- Tests: a backend test that a flyer's `sound.mp3` of the active world is served; the test world's airplane already has one (`backend/src/world/build.ts`).

Built: the cause was confirmed: the pattern of the served paths (`backend/src/world/service.ts`) allowed `ambient/flyers/…` only as `.png` and `.json`, so the platform answered 404 for a flyer's `sound.mp3`, while the game preview reads the local files. The pattern allows `.mp3` too; no further cause in the engine, the validator or the storage. A route test (GAME-32, GAME-48) failed with 404 before the fix; the e2e test of the game's sound (GAME-48) expected the flyer's sound to be missing and now lists it among the loaded files. Not heard in the dev server (no audio in the devcontainer, and the asset route needs a signed-in guest): the project owner listens to the dev world's plane.

Requirements: none new.
Re-verified: GAME-32, GAME-48.

### Story 6.5b – UX mocks: "Später", the RSVP reminder, titles and help texts — Done (2026-12-08)

Mock screens: RSVP step 1 (per program item and one answer for all), step 3 "Sonstiges", the summary, the game's first entry ("Wie siehst du aus?", "Sag hallo"), the game's menu button, the website's navigation and start page.
- The RSVP wizard's frame gets a button "Später" in place of the ×; step 1 and the summary list the program items without their activities (decision 2).
- The reminder (decision 4): the badge on the game's menu button and on "Anmeldung" in the navigation, the card on the start page, and the first entry without a second RSVP prompt after "Später".
- Proposed titles and help texts, two variants each (decision 5): "Bist du dabei" in both modes, "Sonstiges", "Wie siehst du aus?", "Sag hallo".
- Open questions for the project owner, each with a recommendation in `spec/mocks/README.md`: where "Später" is remembered (recommended: per account, so a second device does not ask again), and whether the badge disappears after the deadline (recommended: yes, as the RSVP is closed then).
- The project owner confirms the mock before stories 6.5c – 6.5e are built; the decisions go into `spec/mocks/README.md`.

Built: the mock was drawn and decided with the project owner in questions 76 – 88 (`spec/mocks/README.md`, «UX decisions for epic 6.5»); several answers went wider than the plan above (decisions 3, 4, 4a, 5 and 5a). The texts were written by the project owner instead of picked from the variants.

Requirements: none new.

### Story 6.5c – RSVP wizard: "Später", program items only, new texts — Done (2026-12-08)

Depends on 6.5b (the confirmed mock).
- The button "Später" in the footer of step 1 (left, as "Zurück" on steps 2 and 3) leads to the start, or closes the game's overlay; the header loses its × on every step (decision 3; storing "Später" is story 6.5d).
- Step 1 and the summary list the program items only; `activities()` and its tests go. RSVP-16 is withdrawn in the spec (7.4, the requirement table).
- The summary is shown once and ends with "Fertig" (decision 4a): to the start after the first answer, back to the profile after "Ändern".
- The profile gets the section "Deine Anmeldung" (the summary's content, "Ändern", the read-only hint after the deadline); `/rsvp`, the closed platform's "Anmeldung" and the start page's "Ansehen oder ändern" lead a guest who has answered there (a new requirement, added to the spec and to the line below in this story).
- The texts of decision 5 for steps 1 – 3 (one text for both modes of step 1, the deadline line, the short text in the game's overlay; the hint under "Begleitpersonen").
- The contact information (decision 5a): a Markdown field in the RSVP settings (the setting, the API, the audit entry), shown under the summary and in the profile section. A new requirement, added to the spec and to the line below in this story.
- Tests: the wizard's component tests (the button, no activities, "Fertig", the texts in both modes and in the overlay), the profile section, the contact field (backend: setting and limit; component: shown when set, nothing when empty); the e2e tests of the RSVP follow the buttons and the new place of the answer.

Built: the wizard's header has no × on any step, and step 1 has "Später" in its footer (to the start, or it closes the game's overlay; it stores nothing). The help text of step 1 starts «Bitte teile uns sobald wie möglich mit, …» (the project owner, 2026-12-08). Step 1 and the summary name the program items only (`activities()` removed, RSVP-16 withdrawn; the line of epic 5.3 that named it says so), and steps 1 – 3 have the decided texts, the overlay the short one. The summary (`frontend/src/rsvp/Answer.tsx`, shared with the profile) ends with "Fertig": to the start after the first answer, back to the profile after "Ändern", closing the overlay in the game. The profile has the section "Deine Anmeldung" (RSVP-26, `frontend/src/profile/RsvpSection.tsx`); `/rsvp` leads a guest who has answered there (decided once, on load, so the summary after saving still shows), also inside the game's overlay, and the start page's "Ansehen oder ändern" too. The contact information (RSVP-25) is the column `rsvp_config.contact` (migration `0050`), set with `PUT /api/admin/rsvp/contact` (admins, at most 2000 characters, audited as `rsvp.contact` without the text) and shown with the sanitised Markdown renderer under the summary and in the profile section. Beyond the mock: after the deadline without contact information the profile's hint names the hosts (`rsvp.closed`), and with contact information it says «Die Frist ist vorbei. Für Änderungen melde dich bei uns.» (the project owner, 2026-12-08: without «(Kontakt oben)»), as the contact stands right above it; the admin mode keeps "Ändern" on the summary, as the admin has no profile section for the guest (confirmed by the project owner, 2026-12-08; the mock says so).

Requirements: RSVP-25, RSVP-26 (new; the requirement of the activities in the wizard, added in epic 5.3, is withdrawn).
Re-verified: RSVP-06, RSVP-20, RSVP-24.

### Story 6.5d – A quiet reminder for an unanswered RSVP — Done (2026-12-08)

Depends on 6.5b (the confirmed mock) and 6.5c ("Später").
- "Später" is stored per account (a column and an API call; a migration marks the unanswered guests who redeemed before it). The first entry of the game loses its RSVP step (GAME-13 changed).
- While the RSVP is open and not answered, for a guest who chose "Später": the badge button in the top bar of the website and of the game (shaking briefly every 30 seconds, not with reduced motion), opening the RSVP (in the game, in the overlay); the game's mute button moves below "Webseite". For every unanswered guest: the card on the start page. A new requirement (the next free RSVP id), added to the spec and to the line below in this story.
- Tests: backend (storing "Später", the migration's marks), component tests of the badge and the card (shown while unanswered and open, gone after the answer or the deadline, the badge only after "Später"); an e2e test: redeem, "Später", the first entry has no RSVP step, the badge opens the RSVP in the overlay.

Built: "Später" is stored per account and event in `memberships.rsvp_later` (migration `0051`; `rsvp_answers` has no row before the answer). The migration marks every guest who redeemed an invitation (an account no longer inactive, since an invited guest's account exists before the code is redeemed, ACC-17) and has not answered. `PUT /api/rsvp/later` sets it for a guest who has not answered and refuses with `rsvp_closed` after the deadline; the answer clears it; `GET /api/rsvp` carries `later`. The wizard's "Später" calls it before leading to the start or closing the overlay; the overlay's × stores nothing. The badge (`frontend/src/rsvp/RsvpReminder.tsx`, rules in `reminder.ts`) shows while the RSVP is open, unanswered and "Später" was chosen: in the website's top bar on every page of the open platform (a link to `/rsvp`) and in the game's bar left of "Webseite" (it opens the overlay); it wiggles every 30 seconds (CSS), not with reduced motion. The game's speaker button is below "Webseite", right-aligned (Q85). The start page's card "Deine Anmeldung · Offen" with "Jetzt anmelden" shows for every unanswered guest while the RSVP is open. The first entry has no RSVP step and the welcome dialogue no longer waits for an RSVP overlay (GAME-13 changed); GAME-14 names the badge as the bar's one further button. Not audited (a guest's own choice, nothing an admin acts on). The closed platform's pages show no badge: the waiting page has its own "Jetzt anmelden".

Requirements: GAME-13 (changed), GAME-14 (changed), RSVP-27 (new).
Re-verified: RSVP-24, GAME-48.

### Story 6.5e – First entry: titles and help texts of "Figur auswählen" (was "Wie siehst du aus?") and "Sag hallo" — Done (2026-12-08)

Depends on 6.5b (the confirmed mock).
- The texts of decision 5: the avatar step's title "Figur auswählen" and its one help text (in place of `avatar.hintKind` and `avatar.hintFigure`), and the help text of the "Sag hallo" step (`avatar.*`, `game.first.hello.*`, the profile card's text where it is shared); the profile page keeps its own texts if the mock says so.
- Tests: the component tests that look for the titles follow.

Built: the avatar step is titled "Figur auswählen" with one help text for both stages of the editor (`avatar.hint` replaces `avatar.hintKind` and `avatar.hintFigure`); the profile's "Avatar bearbeiten" opens the same editor and shows the same title and text. "Sag hallo" shows the new text through `profileCard.text`, which only the first entry uses, so the profile keeps its own texts.

Requirements: none new.
Re-verified: GAME-13, PRES-09.

### Story 6.5f – Achievements without a trigger — Done (2026-12-08)

- A migration makes `trigger_kind` and `trigger_target` of `achievements` nullable (the unique index stays: SQLite treats nulls as distinct); the shared schema and the API take an achievement without a trigger.
- The editor offers "– kein Auslöser –", marks such an achievement in the list and in the editor with a warning "Kein Auslöser" and a hint (as the quest editor's talk to an NPC without a dialogue); guests do not see it (decision 6).
- Spec: ACH-06 changed (the trigger is optional), 3.9; mock 44c gets the mark.
- Tests: backend (save and edit without a trigger, not listed for guests, never unlocked), the editor's component tests.

Built: migration `0049` makes `trigger_kind` and `trigger_target` nullable (the table is rebuilt, the unique index kept; nulls are distinct); the API takes `trigger: null`; the editor's default for a new achievement is "– kein Auslöser –", and the list and the editor show the warning "Kein Auslöser" with a hint, also while a new one is made; guests do not see it and nothing unlocks it; taking the trigger away frees the set or quest. ACH-06 and 3.9 changed in the spec. The mark in mock 44c follows with the mock (story 6.5b).

Requirements: ACH-06 (changed).
Re-verified: ACH-01, ACH-02, ACH-03.

### Story 6.5g – Up to 20 tasks per quest stage — Done (2026-12-08)

- `QUEST_LIMITS.tasks` becomes 20; the editor's limit message and mock question 72 (`spec/mocks/README.md`) follow.
- Tests: the shared schema and the editor at the new limit (20 taken, 21 refused).

Built: `QUEST_LIMITS.tasks` is 20; the backend validates with the shared schema and the editor reads the constant, so neither changed; the limit message (`admin.world.quests.errors.limit`) was the only hard-coded 10. Tests in `shared/src/quests.test.ts`, `backend/src/api/quests.test.ts` and `frontend/src/admin/quests.test.tsx`.

Requirements: none new.
Re-verified: QST-01.

### Story 6.5h – Portraits: "Hinzufügen" after adding a portrait shows an empty form — Done (2026-12-08)

- Fix in `AdminPortraits.tsx`: the portrait just made is used only while it is the one being edited, and "Hinzufügen" and "Zurück" clear it.
- Tests: a component test adds two portraits in a row without leaving the tab (it failed before the fix).

Built: `AdminPortraits` uses the portrait just made only while it is the one being edited, and "Hinzufügen" and "‹ Porträts" clear it. The test adds two portraits in a row without leaving the tab; it failed before the fix. The editors of dialogues, achievements and quests look their item up by id only and do not have the bug.

Requirements: none new.
Re-verified: CNT-11.

### Story 6.5i – Android: no blue highlight over the game while a dialogue is open — Done (2026-12-08)

- The layers over the game that take a tap (the dialogue's layer, the guest dialogue, the cards over the game) get `-webkit-tap-highlight-color: transparent` and no text selection (`user-select: none`), so a tap does not paint the screen blue; the texts of a page in the overlay stay selectable.
- Tests: a component test checks the class of the layers; the project owner checks it on an Android phone (no browser in the devcontainer shows the highlight).

Built: the layers over the game (the dialogue, the guest dialogue, the achievement card, the game canvas) share the class `game-tap-layer`: a transparent tap highlight, no text selection, no touch callout; pages in the overlay and forms keep selectable text. Component tests check the class (GAME-37, PRES-10, ACH-04); the check on an Android phone is the project owner's.

Requirements: none new.
Re-verified: GAME-37, PRES-10.

### Story 6.5j – Date and time fields with the normal keyboard on phones — Done (2026-12-08)

- `DateField` and `DateTimeField` drop `inputMode="numeric"`, so phones show the normal keyboard with `.`, space and `:` (decision 8). Every field that takes a date or a time is checked (Sitzplan, Einladungen, RSVP settings, the waiting page's settings, and any time field of the programme); a field of digits only, like the number of places at a table, keeps its number pad.
- Tests: a component test that no date or time field asks for the number pad; the project owner checks the seating plan's field on an iPhone.

Built: `DateField` and `DateTimeField` no longer ask for the number pad; every date and time field of the frontend uses one of them (Sitzplan, Einladungen, the RSVP settings' activities and deadline, the waiting page's opening date); the places at a table keep the number pad. The test (`frontend/src/admin/date-fields.test.tsx`) is tagged with the fields' requirements (PRES-05, INV-04, RSVP-04, ACS-13); the check on an iPhone is the project owner's.

Requirements: none new.

### Story 6.5k – A flyer's sound comes and goes with the distance — Done (2026-12-08)

Added 2026-12-08 after the project owner listened to 6.5a in the dev server: the airplane's sound started almost at full volume and stopped quickly.
- The cause: every flight started just outside the view and ended when it left it, a few tiles from the player, well inside the sound's radius (30 tiles for the airplane), so the sound began at 70 – 95 % and was cut off by the short fade at the end.
- Decided with the project owner: a flyer with a sound starts 30 % beyond its radius from the player, on the ground, at the height drawn from the view (where it passes the player), and is gone when it has passed the player and is that far again; silent flyers keep the flight along the view. The gain already follows the distance every frame, so a player who follows the plane hears it change.
- Tests: unit tests of the start, the end, the rise and fall of the gain and of a player who follows (`atmosphere.test.ts`); the e2e test of the airplane's flight gives the longer flight more game time.

Built: `makeFlight` starts a flyer with a sound back along its way (level or grid) where the ground distance to the player is 1.3 × its radius, and `flightGone` ends it after it has passed the player at that distance (`game-engine/src/flyers.ts`); the scene hands the player's position to the atmosphere. To be heard by the project owner in the dev server.

Requirements: GAME-32 (changed).
Re-verified: GAME-48.

### Story 6.5l – The reminder on the title, the invitation's title, into the game after the RSVP — Done (2026-12-09)

Added 2026-12-09 after the project owner tried 6.5c and 6.5d:
- **The reminder moves to the title** (replaces 6.5d's badge button: the top bar has no room for it and the letter misleads). While the RSVP is open and unanswered, for **every** unanswered guest (decided 2026-12-09, no longer only after "Später"): the site's title (the event's name) in the website's header and in the game's bar gets a small red round badge «!» (like the former «1»), shakes briefly every 15 seconds (not with reduced motion) and is clickable: it opens the RSVP (`/rsvp`; in the game, in the overlay). It must not look like a button: only a slight border shows that it can be clicked. Otherwise the title keeps its place, size and style. The game's speaker button goes back to its place before 6.5d. The closed platform's waiting page stays without it (decided 2026-12-09; it has "Jetzt anmelden"). "Später" stays stored (RSVP-27) for the redeem flow, but no longer decides the reminder.
- **The invitation's title** (new requirement): Einstellungen › Anmeldung gets a field "Einladungstitel" (optional, a short line; empty: the site's name, decided 2026-12-09). In the global yes/no mode (one answer for all program items) step 1 shows it in bold next to the yes/no choice, with the program items muted below it as today. In this mode the summary (and the profile's "Deine Anmeldung") shows per person, the main guest and each accompanying person, the title in bold with the program items muted below, instead of the program items one by one.
- **Into the game after the RSVP** (a bug against RSVP-24 and GAME-12): after redeeming, "Später" or "Fertig" leads to the start, but the start page then showed the website instead of the game, although the invitation and RSVP pages are no website pages (they are outside the layout that notes a visit). The cause: the note "the player chose the website" is kept per browser tab and survived logging out, so a guest who redeemed in a tab where somebody had been signed in before (as the project owner had) inherited it. Logging out (and the end of a session) now forgets it. Not cleared on sign-in or redeeming: the e2e tests preset the note before they sign in. Built: `forgetWebsiteVisit` in `frontend/src/app/gameEntry.ts`, called by `SessionProvider` on logout and when the session ends; component test.
- **A signed-in guest holding someone else's card** (added 2026-12-09): `/invite/<code>` said only "Dein Konto ist schon eingeladen" and had no way on, which read as if the card's guest already had an account. Decided with the project owner: the page names the signed-in account and offers "Ist das die Einladung einer anderen Person? Ausloggen", after which the card's registration shows; no automatic logout (the merge of INV-07 for accounts without `vip` stays). Built: `InvitePage` shows the logout line in both signed-in cases; component test in `guest.test.tsx`.
- **"Figur auswählen": the help text right under the title** (added 2026-12-09, a slip of 6.5e: the text was at the bottom of the editor). Built: `AvatarEditor` shows it as its first line, as "Sag hallo" does; component test in `avatar.test.tsx`.
- Tests: component tests of the title (the badge, the click, not for answered guests or after the deadline, not on the waiting page), of step 1 and the summary in the global mode (title, fallback, companions), backend tests of the field; e2e: redeem, "Später" leads into the game, the title opens the RSVP in the overlay; the admin sets the title.

Built (part A, the reminder on the title; part B, the invitation's title, is built separately): the badge button of 6.5d is gone (`RsvpReminder.tsx`, the letter icon, the `rsvp-shake` button styles). While the RSVP is open and unanswered (`reminderShown` in `reminder.ts`: not closed and not answered, `later` is no longer read), the site's title carries a red round «!» (class `rsvp-reminder`), shakes every 15 seconds (CSS, none with reduced motion) and is clickable, with a 1 px translucent `box-shadow` outline that does not change its size: in the website's header (`Layout`) the `site-brand` is then a link to `/rsvp` (a plain `div` otherwise), in the game's bar (`GameBar`) the name box is a button that opens the RSVP in the overlay (`GamePage`). Accessible name «Anmeldung offen» (`rsvp.reminder`). The closed platform's waiting page has none. The speaker button is back left of «Webseite» in one row (`.game-bar-end` is no column). The mock and its UX decisions (Q76, Q78, Q81, Q85), GAME-13, GAME-14, RSVP-27 and the implementation paragraphs of the spec follow. Tests: the component tests of the title (`rsvp/reminder.test.tsx`, `game/entry.test.tsx`, `game/bar.test.ts`) and the e2e test of 6.5d, which no longer presets the website flag, redeems on the open platform and checks that «Später» leads to `/game` and that the title opens the RSVP in the overlay. The entry bug: the invitation and RSVP pages are outside `Layout`, so they never set the website flag (as sw-architecture.md 7.4 says); the e2e test passes on the unchanged code, so the cause is not found yet (see the question to the project owner).

Built, part B (the invitation's title, RSVP-28): the column `rsvp_config.invitation_title` (migration `0052_rsvp_invitation_title`), `PUT /api/admin/rsvp/invitation-title` (admin only, at most 80 characters, audited as `rsvp.invitation_title` without the text), carried as `invitationTitle` by `GET /api/rsvp` and `GET /api/admin/rsvp/config`; the field "Einladungstitel" in the card Anmeldung; in the global mode step 1 shows the title in bold next to "Ja" / "Nein" (`AttendanceBlock`) and the summary and the profile (`AnswerCards`) show per person (guest and approved companions) the title with the program items muted below it and "Dabei" / "Nicht dabei". An empty title falls back to the site's name, resolved in the frontend (`useInvitationTitle`). Mock (Q89), spec (RSVP-28) and tests (backend, component, e2e in `e2e/rsvp.spec.ts`) are done.

Requirements: RSVP-27 (changed), GAME-14 (changed), GAME-13 (changed), RSVP-28 (new).
Re-verified: RSVP-24, GAME-12, GAME-48, RSVP-25, RSVP-26, INV-07, AVA-01.

## Report

### Epic report (2026-12-09)

**Summary:** Guests answer a clearer RSVP: one question "Feierst du mit uns?" with the invitation's title, "Später" on the first step, a quiet reminder (a red «!» on the event's name that opens the RSVP) instead of a second prompt in the game, and their answer in the profile with the hosts' contact information. Hosts can define achievements without a trigger and quest stages with up to 20 tasks; several fixes (portraits, the Android tap highlight, date fields on phones, the airplane's sound, landing in the game after the RSVP, redeeming someone else's card while signed in) remove friction found after the Quests release.

**Stories:**
- 6.5a – The banner plane's sound plays in the platform – done.
- 6.5b – UX mocks for "Später", the reminder, titles and help texts – done.
- 6.5c – RSVP wizard: "Später", program items only, new texts, the answer in the profile, contact information – done.
- 6.5d – A quiet reminder for an unanswered RSVP – changed: its letter badge in the top bar was replaced in 6.5l by the «!» on the title (no room in the bar, the letter misled).
- 6.5e – First entry: "Figur auswählen" and "Sag hallo" with new help texts – done (the help text's place fixed in 6.5l).
- 6.5f – Achievements without a trigger – done.
- 6.5g – Up to 20 tasks per quest stage – done.
- 6.5h – Portraits: an empty form after adding – done.
- 6.5i – Android: no blue highlight over the game while a dialogue is open – done.
- 6.5j – Date and time fields with the normal keyboard on phones – done.
- 6.5k – A flyer's sound comes and goes with the distance – done (added during the epic).
- 6.5l – The reminder on the title, the invitation's title, into the game after the RSVP, the invitation page for a signed-in guest – done (added during the epic, after the project owner's review).

**Requirements:** 4 of 4 new requirements of this epic (RSVP-25, RSVP-26, RSVP-27, RSVP-28) implemented, all with passing tests; changed and re-verified: GAME-13, GAME-14, GAME-32, ACH-06, RSVP-24, GAME-12, GAME-48, INV-07, AVA-01. Overall: 289 of 348 active requirements implemented (requirement report of 2026-12-09).

**Tests:** full Vitest run: 2253 of 2253 passed. Full Playwright run (without `@flaky`): 100 passed, 0 failed; the 33 `@flaky` tests run apart all passed. The companions test (RSVP-08 …) failed its first attempt in all four browsers because the summary of 6.5l names an accompanying person twice (her row of attendance and her card); its locator was fixed and it passes at the first attempt. The requirement report's only errors are the deployment test's (`deploy.test.ts`), which runs on CI only and whose local results are old. Manual checks: the airplane's sound in the dev server and the date field on an iPhone confirmed by the project owner; the Android tap through a dialogue approved without a check.

**Spec changes and deviations:**
- RSVP: RSVP-16 (the activities in the wizard, epic 5.3) withdrawn; RSVP-25 (contact information), RSVP-26 (the answer in the profile), RSVP-27 (the reminder) and RSVP-28 (the invitation's title) added; the texts of the wizard (UX decisions Q79 – Q89).
- GAME-13 (the first entry has no RSVP step), GAME-14 (the bar: the title carries the reminder), GAME-32 (a flyer with a sound starts and ends 30 % beyond its radius), ACH-06 (achievements without a trigger) changed.
- RSVP-27 changed within the epic (6.5l): the reminder shows for every unanswered guest, not only after "Später"; "Später" is still stored.
- 7.1.2: a signed-in guest on someone else's invitation is offered to log out; no automatic logout.
- GAME-12: the "website chosen" note of a tab is forgotten on logout, so the next account lands in the game.

**Remaining requirements by epic:** 1 → 1, 7 → 14, 8 → 2, 9 → 31, 10 → 7, 11 → 1, 12 → 3.

**Waiting on the project owner:** the review and merge of the pull request; the release "Feedback and fixes" (its version is not set yet; migrations 0049 – 0052 are new since v4.0.0 (0049 rebuilds the achievements table so a trigger can be empty; 0050 – 0052 add columns), all backwards compatible for the data, so a minor release unless a package format changed). No epic depends on 6.5, so none becomes ready.

**Risks and notes:** the companions test stays tagged `@flaky` (its earlier cause, load, is unchanged). The Android tap fix (6.5i) was not checked on a device.
