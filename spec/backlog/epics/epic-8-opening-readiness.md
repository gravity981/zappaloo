# Epic 8 – Opening Readiness

| Status | Release | Depends on | Branch |
|---|---|---|---|
| open | Opening (completes it) | 6.4, 7 | `feature/epic-8-opening-readiness` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-02 at the project owner's request (planned as 8.1 the same day, numbered 8 in the renumbering). With the **Opening** release the admin opens the platform to the guests (10.4), and they play the game for the first time. Before that, the game must load fast on a phone and stay smooth with every guest in it: the loading time (moved from the event readiness, story 9c until the renumbering) and a load test of the game with 100 guests who accepted the RSVP and walk around as figures. The load test of the website and the uploads at the venue (PERF-01) stays in epic 11.

**Before the epic starts:**
- The thresholds of the game load test (PERF-05): the frame rate on the supported phones (the iPhone of the project owner at least) and the response times of the server, decided in the refinement.
- The test data: 100 guests with an accepted RSVP and a figure, made by a script on a test installation (not on production).
- The load test tool (proposal: k6, test-strategy.md 6.2), which epic 11 uses too.

## Stories

### Story 8a – Loading time

Moved from story 5j on 2026-11-17 (then step 9c) and here on 2026-12-02.
- The Phaser bundle and the start map load first; other maps load in the background.
- An end-to-end test in Chromium with a throttled 4G profile measures the time from sign-in to the first playable map (test hook). The validator gets a size budget for the start map.
Requirements: PERF-04.

### Story 8b – Load test of the game with 100 guests

- A script fills a test installation with 100 guests who accepted the RSVP, each with a figure (and some with a profile photo, greeting and "How I know the couple"), so that they all appear as wandering figures (3.6).
- **On the device:** the game on the event's world with all 100 figures spread over the maps, on the supported phones: frame rate, heat and battery over a few minutes, speech bubbles and the guest dialogue, compared with the thresholds of the refinement.
- **On the server:** many guests open the game at the same time (`GET /api/world` with the figures, the world's files and atlases, finds and talks); response times and errors compared with the thresholds.
- Findings are fixed or accepted with the project owner.
Requirements: PERF-05.

## Report

<Added when the epic is complete, from the template in README.md.>
