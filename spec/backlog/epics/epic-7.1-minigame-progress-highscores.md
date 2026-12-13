# Epic 7.1 – Minigame Progress and Highscores

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Highscores and feedback | 7 | `feature/epic-7.1-minigame-progress-highscores` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-10 at the project owner's request, in the refinement of epic 7: the minigames get saved progress (for games with stages, such as the planned downhill jump & run, or a half-solved jigsaw puzzle), leaderboards in the game and on the website, and an achievement for a completed game. **The contract of epic 7 stays unchanged:** the SDK version 1 already has `saveProgress` and `getLeaderboard`, and this epic turns the capabilities `progress` and `leaderboard` on (sw-architecture.md 4.3, epic 7 decision 14). Neither the minigame format version nor the SDK version changes.

**Before the epic starts:**
- Epic 7 is done. Nothing else: the results stored since epic 7 count for the leaderboards and the achievement.

Refined 2026-12-10; ready 2026-12-11 (epic 7 done, confirmed by the project owner).

**Decisions** (2026-12-10, with the project owner): see the decisions of epic 7 (4, 5, 7, 10, 14, 18, 19, 20) and sw-architecture.md 4.1 ("Variants"), 4.5, 4.6 and 3.9.

## Stories

### Story 7.1a – Saved progress — Done (2026-12-11)

- Storage of one progress value per guest and game (at most 64 KB of JSON, the version of the game that saved it), kept when a new version is imported and, hidden, when the game is removed; `saveProgress` stores it and `init` returns it; the capability `progress` is `true`. The mode `test` still stores nothing.
- Decided 2026-12-11: in the mode `test` the capability `progress` is `true` as in play; `saveProgress` is checked and answered as saved without storing, and `init` returns no progress (sw-architecture.md 4.3, "Modes").
- Progress is personal data: the shutdown deletes it with the minigame results (SEC-08).
Requirements: MG-23.

### Story 7.1b – Leaderboards — Done (2026-12-11)

Mock screens: `highscores` ("Spiele & Ranglisten", fixed in this story: no treasure hunt until epic 10, no "live"), the start page's event-day card "Paar-Quiz" (removed in this story, 5.6).
- The ranking, one leaderboard per variant (each guest's best in the variant by the game's `ranking`, a tie to the earlier result; a game with `ranking` `none` counts the completions of each variant instead) and `getLeaderboard({ variant })` in the SDK (capability `leaderboard` `true`); `finish` answers the personal best and whether it is new.
- The website page "Spiele & Ranglisten": the active games, each with its leaderboard (chips for the variants under the game's `variantLabel`) and the guest's own row highlighted, the guest's personal best and attempts, locked variants greyed out with what unlocks them, and "Jetzt spielen", which opens the game full screen without the game world and returns to the page when it closes; behind the feature switch `minigames` and guest access.
- Decided 2026-12-11 (sw-architecture.md 4.3, 4.6): in the mode `test`, `getLeaderboard` answers the event's real leaderboard, read only, with `me` `null`; every member with a stored result is ranked, whatever their role; a locked variant's chip is greyed with a lock but can be chosen, and shows its leaderboard with what unlocks it; the card "Deine Bestleistung" follows the selected variant (best, rank, attempts).
- Added 2026-12-11 at the project owner's request (sw-architecture.md 4.7, MG-26): on "Minispiele" the admin resets one person's results in one game (attempts and saved progress, after a hold-to-confirm, audited as `minigame.reset`); achievements stay. Mock `admin-minigames` updated.
- Decided 2026-12-11 with the project owner: the button of a game that does not load says "Zurück" instead of "Zurück zur Welt", the same for a start from the world and from the website (sw-architecture.md 4.2, MG-24 reworded; mock `game`).
Requirements: MG-09, MG-10, MG-13, MG-26, WEB-05.

### Story 7.1c – Achievement for a completed minigame — Done (2026-12-11)

- The trigger kind `minigame` in the achievements editor "Erfolge" (ACH-06): a game and a target, one of its variants, any variant or all variants (a game without variants: completed); each such trigger belongs to at most one achievement; a removed game or a dropped variant is a trigger that points to nothing. It unlocks at the guest's first completion that fulfils the target, and completions stored before the achievement was made unlock it at the next profile load (as the sets do). The card "Erfolg freigeschaltet" appears on the page or in the world when the game closes.
- Decided 2026-12-11 (sw-architecture.md 3.9, "Minigames"): the card on the page "Spiele & Ranglisten" is the game's card, over the page; a switched-off game is no missing trigger (its achievement stays visible, locked); the editor offers one entry per target in its one select ("Minispiel geschafft: <Spiel> (<variantLabel>: <Variante> | beliebig | alle)").
Requirements: ACH-07.
Re-verified: ACH-02, ACH-06.

### Story 7.1d – Review fixes — Done (2026-12-11)

Added 2026-12-11 after the review of the epic, at the project owner's request: all findings are fixed.
- The `[LANG-01]` literal on "Spiele & Ranglisten" (the play handler moved out of the JSX).
- The achievement card in the world waits until the world has loaded again and the player has entered it (3.9 "Minigames").
- Deleting the own account (ACC-12) deletes the person's minigame attempts and saved progress: they leave the leaderboards.
- An achievement for "any" or "all" variants cannot target a game without variants (the same as "completed", ACH-06 uniqueness).
- The admin's reset select tells people with the same display name apart.
- A game without a ranking marks its locked variants with what unlocks them (4.6); the card of a game is a named region; "Geschafft von N Personen".
- The SDK document and 4.5: `null` progress means "nothing saved"; 3.9: a lost answer to `finish` shows no card, the profile lists the achievement.
- The e2e journey of "Spiele & Ranglisten" is tagged `@smoke`; the treasure-hunt ranking of the website (HUNT-06) is noted for epic 10.
Re-verified: LANG-01, ACC-12, ACH-06, ACH-07, MG-10, MG-26, WEB-05.

## Report

### Epic report (2026-12-11)

**Summary:** Minigames keep each guest's saved progress, also across new versions of a game, and show leaderboards inside the games and on the new page "Spiele & Ranglisten", from which a game is played full screen without the game world. The admin resets one person's results in a game, and an achievement can be unlocked by completing a minigame (one variant, any variant or all of them). The contract of epic 7 is unchanged: neither the minigame format version nor the SDK version changed.

**Stories:**
- 7.1a – Saved progress: done.
- 7.1b – Leaderboards: done, changed. The admin's reset of a person's results (MG-26) was added at the project owner's request; the button of a game that does not load says "Zurück" (MG-24 reworded).
- 7.1c – Achievement for a completed minigame: done.
- 7.1d – Review fixes: done, added after the review of the epic (all findings fixed).

**Requirements:** 7 of 7 planned for this epic are implemented, all with passing tests (requirement report). Overall: 317 of 361 active requirements implemented, 44 not yet implemented.

**Tests:**
- **Full runs:**
  - Vitest: 2465 of 2465 passed, in 238 files (unit, component and integration). The first full run, before story 7.1d, had 1 failure, the `[LANG-01]` literal on "Spiele & Ranglisten" (fixed in 7.1d). After the fixes, the full run had 1 failure, the `[MG-17]` statistics test, which did not know the new username of the reset list yet. It was fixed and passed again, and its file was merged into the full run.
  - Playwright, the local set (`npm run test:e2e`): 105 passed, 0 failed, 33 skipped. This run was before story 7.1d. The skips are by design: `test.skip` per browser project, e.g. "phones only" or "one profile only".
- **After story 7.1d:** the 10 e2e tests the fixes touch passed (`games.spec.ts`, the `[ACC-12]` tests of `skeleton.spec.ts`, and the achievement cards and the minigame entry in `game-world.spec.ts`).
- **Layer 2:** `npm run precommit -- --worktree` passed on the changed files (Prettier, ESLint, `tsc` in every workspace because `shared` changed, related unit tests).
- **Not run here:**
  - `npm run test:deploy` (CI only). The local requirement report therefore shows 11 errors from the old `reports/vitest-deploy.json`, none of them from this epic.
  - The `@flaky` e2e tests, which run apart (CI runs them).
  - WebKit and the mobile projects of the game tests; CI runs them nightly.

**Spec changes and deviations:**
- **Decisions of the stories written into sw-architecture.md:** 4.3 (the mode `test`: progress checked but not stored, the real leaderboard read only), 4.5 (saved progress), 4.6 (leaderboards and the page "Spiele & Ranglisten"), 4.7 (the reset, MG-26, added at the project owner's request) and 3.9 "Minigames" (the trigger kind `minigame`).
- **MG-24 reworded:** the button of a game that does not load says "Zurück", from the world and from the website.
- **Mocks:** `highscores` fixed (no treasure hunt until epic 10, no "live"), the start page's card "Paar-Quiz" removed, `admin-minigames` with the reset, `admin-achievements` with the minigame trigger, `game` with "Zurück".
- **From the review (7.1d):**
  - deleting the own account (ACC-12) also deletes the person's minigame attempts and saved progress;
  - "any" and "all" variants are refused for a game without variants;
  - `null` progress means "nothing saved" (4.5, SDK document);
  - a lost answer to `finish` shows no card, the profile still lists the achievement (3.9);
  - "Geschafft von N Personen", because every member is counted;
  - the epic 10 file notes that the treasure-hunt ranking must be drawn into the mock `highscores` again.

**Remaining requirements by epic:** 1 → 1, 8 → 2, 9 → 30, 10 → 7, 11 → 1, 12 → 3 (44 in all; 7.2 plans none yet).

**Waiting on the project owner:**
- Commit story 7.1d, review and merge the pull request.
- Epic 7.2 is refined, its questions are answered (decisions 1 – 10), and its only dependency is this epic: proposed `ready`.

**Risks and notes:**
- The leaderboards are computed when they are read. That is fine for one event; epic 8's load test should include the page "Spiele & Ranglisten" if it measures the website.
- Unlocked achievements stay after a reset and after a removed game (an achievement is never taken back). This differs on purpose from the resets of MAP-26 and QST-07.
- The full Playwright run was before story 7.1d; only the e2e tests the fixes touch ran after it. CI runs the rest on the pull request and nightly.
