# Zappaloo – Requirements

The requirements of Zappaloo, one file per topic (the prefix of their IDs). The architecture, the decisions behind the requirements and the implementation notes are in [sw-architecture.md](../sw-architecture.md); each requirement file links to the sections it belongs to. Until 2026-12-13 (story 7.3h) the requirement tables were part of sw-architecture.md, so older texts and commits point there.

**Rules** (CLAUDE.md, "Working with the spec"):
- A requirement is a row `| ABC-01 | Requirement | Prio |` in the file of its prefix (`abc.md`); the priority is `Must`, `Should` or `Could`, and `–` marks a withdrawn requirement, whose text is struck through with the reason.
- IDs are never renumbered or reused. A new requirement gets the next free number of its prefix, at the end of its file.
- A new prefix gets a file of its own and a row in the table below.
- The requirement report (`npm run req-report`) reads every file of this folder except this one; a row outside its prefix's file is an error.

| Prefix | Topic | Section of sw-architecture.md | IDs | Active |
|---|---|---|---|---|
| [GAME](game.md) | Game world | 3.8 | 61 | 59 |
| [MP](mp.md) | Multiplayer (withdrawn) | 3.8 | 6 | 0 |
| [PRES](pres.md) | Guest presence and seating | 3.8 | 16 | 14 |
| [HUNT](hunt.md) | Treasure hunt | 3.8 | 7 | 7 |
| [ACH](ach.md) | Achievements | 3.9 | 9 | 8 |
| [QST](qst.md) | Quests | 3.10 | 10 | 10 |
| [MG](mg.md) | Minigames | 4.9 | 26 | 26 |
| [WEB](web.md) | Classic website | 5.7 | 16 | 15 |
| [LANG](lang.md) | Languages | 5.7 | 3 | 3 |
| [SCR](scr.md) | Event screen | 5.7 | 7 | 4 |
| [CNT](cnt.md) | Shared content | 6.1 | 12 | 12 |
| [ACC](acc.md) | User accounts | 7.5 | 20 | 19 |
| [AVA](ava.md) | Avatars | 7.5 | 5 | 5 |
| [RSVP](rsvp.md) | RSVP | 7.5 | 28 | 27 |
| [ROLE](role.md) | Roles and permissions | 8.6 | 11 | 9 |
| [INV](inv.md) | VIP invitations | 9.7 | 22 | 16 |
| [ACS](acs.md) | Access control and unlock conditions | 11.2 | 14 | 10 |
| [GRP](grp.md) | Guest groups | 12.1 | 2 | 2 |
| [PHO](pho.md) | Contributions and gallery | 13.8 | 19 | 18 |
| [GB](gb.md) | Guestbook (withdrawn) | 13.8 | 4 | 0 |
| [MOD](mod.md) | Moderation | 13.8 | 5 | 5 |
| [MAP](map.md) | World packages and maps (Tiled) | 14.6 | 42 | 37 |
| [DATA](data.md) | Database and data model | 18.2 | 5 | 5 |
| [PWA](pwa.md) | Installable app | 19.5 | 8 | 8 |
| [LIC](lic.md) | Copyright and license notice | 19.6 | 3 | 3 |
| [THM](thm.md) | Theme package | 19.7 | 17 | 17 |
| [CFG](cfg.md) | Installation and event configuration | 20.2 | 7 | 7 |
| [OPS](ops.md) | Operations, GitHub and CI/CD | 23.9 | 20 | 18 |
| [SEC](sec.md) | Security and privacy | 24.1 | 12 | 12 |
| [PERF](perf.md) | Performance, scaling and tests | 25.3 | 5 | 4 |
