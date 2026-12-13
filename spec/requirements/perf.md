# PERF – Performance, scaling and tests

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [25.3 Requirements](../sw-architecture.md#253-requirements)

| ID | Requirement | Prio |
|---|---|---|
| PERF-01 | On the production host, the system serves at least 50 concurrent users (website and game) and a burst of concurrent photo uploads at the venue without noticeable slowdown, verified by a load test before the production event. | Must |
| PERF-02 | ~~Only the game state needed by clients is synchronised, per room.~~ (withdrawn: no multiplayer state) | – |
| PERF-03 | Images are delivered as compressed versions and thumbnails rather than originals where possible. | Should |
| PERF-04 | On a current smartphone over 4G, the first map is playable within 5 seconds after sign-in; other maps load in the background. | Must |
| PERF-05 | With 100 guests who accepted the RSVP and have a figure, all of them wandering in the game world, the game stays smooth on the supported phones and the server answers the game's requests of many guests at once within the thresholds decided in the refinement of epic 8 (frame rate, response times), verified by a load test on a test installation before the Opening (added 2026-12-02, epic 8). | Must |
