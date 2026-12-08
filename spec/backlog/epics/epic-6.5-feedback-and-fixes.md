# Epic 6.5 – Feedback and Fixes

| Status | Release | Depends on | Branch |
|---|---|---|---|
| ready | Feedback and fixes (version not set yet) | 6.4 | `feature/epic-6.5-feedback-and-fixes` |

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
3. **"Später" instead of the ×** in the RSVP wizard: it leaves the RSVP without an answer, as the × did.
4. **A quiet reminder instead of a second prompt.** "Später" counts as the answer to the prompt: the first entry of the game does not open the RSVP again for a guest who chose "Später". While the RSVP is open and not answered, a badge shows on the game's menu button and next to "Anmeldung" in the website's navigation, and a card on the start page leads to it. No further automatic prompt. The look and where "Später" is remembered (per account or per device) are settled with the mock (story 6.5b).
5. **Titles and help texts are proposed in the mock** (story 6.5b), two variants each, for: "Bist du dabei" (one answer per program item, and one answer for all), "Sonstiges", "Wie siehst du aus?" and "Sag hallo". The project owner picks or edits them there.
6. **An achievement may have no trigger.** It can be saved without one; the editor marks it ("Kein Auslöser", a warning like that of a quest's talk to an NPC without a dialogue), and guests do not see it, like an achievement whose trigger points to nothing.
7. **A quest stage takes up to 20 tasks** (was 10). The other limits stay.
8. **Date and time fields use the normal keyboard** on phones (the project owner: the number pad cannot type the format). Every field that takes a date or a time in this format is checked.

## Stories

### Story 6.5a – The banner plane's sound plays in the platform

- Reproduce against the world of the dev server: the flyer with a `sound.mp3` (radius 30, volume 1) is silent in the game, and its sound file is refused by the platform's asset route. Fix the cause (likely the pattern of the served paths, which allows `ambient/flyers/…` only as `.png` and `.json`), then check that the sound plays in the dev server.
- Tests: a backend test that a flyer's `sound.mp3` of the active world is served; the test world's airplane already has one (`backend/src/world/build.ts`).

Requirements: none new.
Re-verified: GAME-32, GAME-48.

### Story 6.5b – UX mocks: "Später", the RSVP reminder, titles and help texts

Mock screens: RSVP step 1 (per program item and one answer for all), step 3 "Sonstiges", the summary, the game's first entry ("Wie siehst du aus?", "Sag hallo"), the game's menu button, the website's navigation and start page.
- The RSVP wizard's frame gets a button "Später" in place of the ×; step 1 and the summary list the program items without their activities (decision 2).
- The reminder (decision 4): the badge on the game's menu button and on "Anmeldung" in the navigation, the card on the start page, and the first entry without a second RSVP prompt after "Später".
- Proposed titles and help texts, two variants each (decision 5): "Bist du dabei" in both modes, "Sonstiges", "Wie siehst du aus?", "Sag hallo".
- Open questions for the project owner, each with a recommendation in `spec/mocks/README.md`: where "Später" is remembered (recommended: per account, so a second device does not ask again), and whether the badge disappears after the deadline (recommended: yes, as the RSVP is closed then).
- The project owner confirms the mock before stories 6.5c – 6.5e are built; the decisions go into `spec/mocks/README.md`.

Requirements: none new.

### Story 6.5c – RSVP wizard: "Später", program items only, new texts

Depends on 6.5b (the confirmed mock).
- The button "Später" replaces the × of the wizard's frame and leads to the start, as the × did.
- Step 1 and the summary list the program items only; `activities()` and its tests go. RSVP-16 is withdrawn in the spec (7.4, the requirement table).
- The confirmed title and help text of step 1 (per program item and one answer for all) and the help text of "Sonstiges".
- Tests: the wizard's component tests (the button, no activities, the texts in both modes); the e2e test of the RSVP follows the button.

Requirements: RSVP-16 (withdrawn).
Re-verified: RSVP-06, RSVP-20, RSVP-24.

### Story 6.5d – A quiet reminder for an unanswered RSVP

Depends on 6.5b (the confirmed mock) and 6.5c ("Später").
- "Später" is remembered as the mock decided; the first entry of the game opens the RSVP overlay only for a guest who has not chosen "Später" (GAME-13 changed).
- While the RSVP is open and not answered: the badge on the game's menu button and on "Anmeldung" in the navigation, and the card on the start page: a new requirement (the next free RSVP id, today RSVP-25), added to the spec and to the line below in this story.
- Tests: component tests of the badge and the card (shown while unanswered and open, gone after the answer or the deadline); an e2e test: redeem, "Später", enter the game without a second prompt, the badge leads to the RSVP.

Requirements: GAME-13 (changed); the new reminder requirement is added here when it is in the spec.
Re-verified: RSVP-24.

### Story 6.5e – First entry: titles and help texts of "Wie siehst du aus?" and "Sag hallo"

Depends on 6.5b (the confirmed mock).
- The confirmed title and help text of the avatar step and of the "Sag hallo" step (`avatar.*`, `game.first.hello.*`, the profile card's text where it is shared); the profile page keeps its own texts if the mock says so.
- Tests: the component tests that look for the titles follow.

Requirements: none new.
Re-verified: GAME-13, PRES-09.

### Story 6.5f – Achievements without a trigger

- A migration makes `trigger_kind` and `trigger_target` of `achievements` nullable (the unique index stays: SQLite treats nulls as distinct); the shared schema and the API take an achievement without a trigger.
- The editor offers "– kein Auslöser –", marks such an achievement in the list and in the editor with a warning "Kein Auslöser" and a hint (as the quest editor's talk to an NPC without a dialogue); guests do not see it (decision 6).
- Spec: ACH-06 changed (the trigger is optional), 3.9; mock 44c gets the mark.
- Tests: backend (save and edit without a trigger, not listed for guests, never unlocked), the editor's component tests.

Requirements: ACH-06 (changed).
Re-verified: ACH-01, ACH-02, ACH-03.

### Story 6.5g – Up to 20 tasks per quest stage

- `QUEST_LIMITS.tasks` becomes 20; the editor's limit message and mock question 72 (`spec/mocks/README.md`) follow.
- Tests: the shared schema and the editor at the new limit (20 taken, 21 refused).

Requirements: none new.
Re-verified: QST-01.

### Story 6.5h – Portraits: "Hinzufügen" after adding a portrait shows an empty form

- Fix in `AdminPortraits.tsx`: the portrait just made is used only while it is the one being edited, and "Hinzufügen" and "Zurück" clear it.
- Tests: a component test adds two portraits in a row without leaving the tab (it failed before the fix).

Requirements: none new.
Re-verified: CNT-11.

### Story 6.5i – Android: no blue highlight over the game while a dialogue is open

- The layers over the game that take a tap (the dialogue's layer, the guest dialogue, the cards over the game) get `-webkit-tap-highlight-color: transparent` and no text selection (`user-select: none`), so a tap does not paint the screen blue; the texts of a page in the overlay stay selectable.
- Tests: a component test checks the class of the layers; the project owner checks it on an Android phone (no browser in the devcontainer shows the highlight).

Requirements: none new.
Re-verified: GAME-37, PRES-10.

### Story 6.5j – Date and time fields with the normal keyboard on phones

- `DateField` and `DateTimeField` drop `inputMode="numeric"`, so phones show the normal keyboard with `.`, space and `:` (decision 8). Every field that takes a date or a time is checked (Sitzplan, Einladungen, RSVP settings, the waiting page's settings, and any time field of the programme); a field of digits only, like the number of places at a table, keeps its number pad.
- Tests: a component test that no date or time field asks for the number pad; the project owner checks the seating plan's field on an iPhone.

Requirements: none new.

## Report

<Added when the epic is complete, from the template in README.md.>
