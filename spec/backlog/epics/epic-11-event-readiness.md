# Epic 11 – Event Readiness

| Status | Release | Depends on | Branch |
|---|---|---|---|
| open | Event-ready (completes it) | 8, 9, 10 | `feature/epic-11-event-readiness` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Numbered 9 until 2026-12-02 (roadmap, "Renumbering of 2026-12-02"). Changed the same day with the roadmap's new releases: the loading time (story 11c, until then 9c) moved to epic 8, because it is needed before the Opening, where a game load test with 100 guests was added too (PERF-05). This epic completes the Event-ready release with the load test of the website and the uploads at the venue and the release checklist.

**Before the epic starts:**
- The load test tool, decided in epic 8 (proposal: k6, test-strategy.md 6.2).
- Epics 1 – 10 are deployed to production.

## Stories

### Story 11a – Load test

Load test on the production host with at least 50 concurrent users and a burst of uploads; findings fixed or accepted.
Requirements: PERF-01.

### Story 11c – Loading time

Moved to epic 8 (story 8a) on 2026-12-02, so that it is done before the Opening.

### Story 11b – Release checklist

All manual checks from test-strategy.md, section 7, before the event: devices, emails, QR codes, event screen on the venue projector, legal review of the privacy notice.
Requirements: none (release).
