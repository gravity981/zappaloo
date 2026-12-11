# Epic 7.1 – Minigame Progress and Highscores

| Status | Release | Depends on | Branch |
|---|---|---|---|
| ready | Opening | 7 | `feature/epic-7.1-minigame-progress-highscores` |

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

## Report

<Added when the epic is complete, from the template in README.md.>
