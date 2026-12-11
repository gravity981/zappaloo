# Epic 10 – Treasure Hunt

| Status | Release | Depends on | Branch |
|---|---|---|---|
| open | Event-ready | 6.2 | `feature/epic-10-treasure-hunt` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Split from the minigames (then epic 8) on 2026-12-02 at the project owner's request, and numbered 10 in the renumbering of the same day (roadmap, "Renumbering of 2026-12-02"): the treasure hunt at the venue (3.7) is not needed before the Opening, so it comes with the Event-ready release. It depends on epic 6.2 for the achievements that its triggers unlock (3.9).

Epic 7.1 took the treasure-hunt ranking out of the mock `highscores` ("Spiele & Ranglisten"). HUNT-06's ranking on the website must be drawn into that mock again in this epic.

**Before the epic starts:**
- The hunt items (names, hints, graphics) and the places at the venue where their QR codes are hidden.

## Stories

### Story 10a – Treasure hunt

Story 8d until 2026-12-02.
Hunt items with printable QR codes, collecting, collected items in profile and game, unlock condition, ranking, time window.
Requirements: HUNT-01, HUNT-02, HUNT-03, HUNT-04, HUNT-05, HUNT-06, HUNT-07.
Follow-up from stage 2: the treasure-hunt leaf of the access conditions, with `[ACS-05]` tests.
~~Follow-up from epic 6.2 (decided 2026-11-29): the in-world collectibles (MAP-25, GAME-47) join the treasure hunt. The guest's progress per set is shown (the game shows no counter until then), and a complete set rewards a treasure (achievement) of the hunt, which the admin assigns in the platform (the package's sets carry no reward).~~ Changed 2026-11-30 (epic 6.2, decision 9): the in-world collectibles stay separate from the treasure hunt, and a complete set unlocks an achievement in epic 6.2 (ACH-03).
Follow-up from epic 6.2 (decided 2026-11-30): achievement triggers of the hunt, for example one and three treasures found (sw-architecture.md 3.9); the triggers are decided and added as requirements in the refinement of this epic.

## Report

<Added when the epic is complete, from the template in README.md.>
