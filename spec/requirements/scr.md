# SCR – Event screen

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [5.7 Requirements](../sw-architecture.md#57-requirements)

| ID | Requirement | Prio |
|---|---|---|
| SCR-01 | A full-screen event screen rotates between the active panels (photo wall, treasure hunt ranking) without user interaction; the admin chooses the panels and the rotation interval (changed 2026-12-10, refinement of epic 7: no minigame leaderboards). | Must |
| SCR-02 | The photo wall shows an approved snapshot (with its caption, if any) within a configurable time after approval (default 10 seconds) and otherwise a slideshow of recent approved snapshots; keepsakes are not shown on the wall. | Must |
| SCR-03 | ~~The admin sets whether photos appear on the photo wall immediately after upload or only after approval.~~ (withdrawn: everything on the screen is moderated, see MOD-01) | – |
| SCR-04 | The event screen is opened through a read-only screen link created by the admin; the link grants access to nothing but the event screen and can be revoked. | Must |
| SCR-05 | ~~Minigame leaderboards on the event screen update live while guests play.~~ (withdrawn 2026-12-10, refinement of epic 7: the couple quiz is played with an external tool, and the minigames have no panel on the event screen, 4.6) | – |
| SCR-06 | ~~The event screen can show approved guestbook entries as a panel.~~ (withdrawn: merged into the wall, see SCR-01, PHO-15) | – |
| SCR-07 | Per screen link, the admin can choose an upload link; the event screen then shows its QR code in the bottom-right corner over every panel for 15 seconds every 2 minutes; without a chosen link no QR code is shown. | Should |
