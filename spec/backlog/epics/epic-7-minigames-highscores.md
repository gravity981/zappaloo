# Epic 7 – Minigames and Highscores

| Status | Release | Depends on | Branch |
|---|---|---|---|
| open | Opening | 5 | `feature/epic-7-minigames-highscores` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Numbered 8 until 2026-12-02 (roadmap, "Renumbering of 2026-12-02"), as "Minigames, Treasure Hunt and Highscores". Split the same day at the project owner's request: the treasure hunt became epic 10, and the live leaderboard on the event screen (SCR-05) moved to story 9e, because the event screen comes after the Opening. The minigames are the last feature of the Opening release.

**Before the epic starts:**
- Decide which minigames ship with the platform for the first event (at least the couple quiz) and provide the quiz questions.

## Stories

### Story 7a – Minigame framework

Minigames as Phaser scenes with pause and resume; data passed to and from the minigame through the minigame API; generic result storage; registry by `minigameId`.
Requirements: MG-01, MG-02, MG-03, MG-04, MG-05, MG-06, MG-07, MG-11.
Follow-up from epic 6.2 (decided 2026-11-30): an achievement trigger for the first minigame played (sw-architecture.md 3.9); decided and added as a requirement in the refinement of this epic.

### Story 7b – Anti-cheat and highscores

Attempt IDs, plausibility profiles, server-side quiz checks; central highscores; leaderboards on the website.
The live leaderboard on the event screen (SCR-05) moved to story 9e on 2026-12-02 (the event screen comes after the Opening).
Requirements: MG-08, MG-09, MG-10, WEB-05.
Follow-up from stage 2: minigame start and result submission checked on the server, with `[ACS-07]` tests.

### Story 7c – Couple quiz on smartphones

The first minigame, playable with touch, startable directly from a website page or a QR code.
Requirements: MG-12, MG-13.

### Story 7d – Treasure hunt

Moved to epic 10 (story 10a) on 2026-12-02.

## Report

<Added when the epic is complete, from the template in README.md.>
