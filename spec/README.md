# Zappaloo – Specification

Zappaloo is a reusable digital event platform (e.g. for weddings) that combines a browser-based pixel-art game world with a classic, responsive event website. Both draw on one central content and data base. The game is the core experience: guests explore the event venues with their own avatar among the wandering figures of all attending guests, play minigames with central highscores, answer the RSVP, and contribute photos and messages via QR codes.

**Status: approved (2026-11-04).** Implementation follows the [backlog](backlog/README.md): the [roadmap](backlog/roadmap.md) and one file per epic.

This folder is the **source of truth**. The code implements the spec. When the code and the spec disagree, either the code gets fixed or the spec gets changed explicitly. Silent deviations are not allowed.

## Document index

| Document | Content |
|---|---|
| [README.md](README.md) | Purpose, document index, conventions, topic status, decisions |
| [requirements/](requirements/README.md) | The requirement tables, one file per prefix, with an index (split from sw-architecture.md on 2026-12-13, story 7.3h) |
| [sw-architecture.md](sw-architecture.md) | Concept, architecture, decisions, technology choices |
| [test-strategy.md](test-strategy.md) | Test levels, tooling, requirement traceability, "not yet implemented" list |
| [backlog/README.md](backlog/README.md) | How we work on epics and stories (policy), templates |
| [backlog/roadmap.md](backlog/roadmap.md) | Order of the epics, release points, status of each epic |
| [backlog/epics/](backlog/epics/) | One file per epic (formerly a stage): refinement, stories (formerly steps), epic report |
| [manual-test-protocol.md](manual-test-protocol.md) | Records of manual checks in real environments, read by the requirement report |
| [mocks/](mocks/README.md) | Clickable UX mocks of website, game world and admin area, with the UX decisions; frontend steps follow them |
| [game-engine/README.md](../game-engine/README.md) | The contract of the game world: Tiled maps to world package to the shared Phaser engine, rendering and collisions |

## Conventions

### Requirement IDs

Requirements live in tables, one file per prefix in [requirements/](requirements/README.md) (until 2026-12-13 at the end of each topic section in `sw-architecture.md`, which now links to them):

```
| ID | Requirement | Prio |
|---|---|---|
| ABC-01 | … | Must |
```

- An ID is `<PREFIX>-<nn>`. The prefix has 2–4 capital letters, one per topic.
- IDs are never renumbered or reused. New requirements are added at the end of their topic.
- A requirement that is dropped stays in the table, struck through and marked `(withdrawn)`, so its ID isn't reused.

### Priorities

| Prio | Meaning |
|---|---|
| Must | Required for the first production event. |
| Should | Expected. Can be deferred with an explicit decision. |
| Could | Optional and nice to have. |

The initial priorities follow the wording of the original concept: "muss" → Must, "soll" → Should, "kann"/"möglich" → Could. Core functions described as given were rated Must.

## Topics and status

Status values: **specified** (requirements written, not implemented) · **in progress** · **implemented** (all requirements have passing tests).

The current IDs and counts per prefix are in [requirements/README.md](requirements/README.md); the table below is the status per topic as it was kept by hand.

| Prefix | Topic | Section in sw-architecture.md | Reqs (active) | Stage | Status |
|---|---|---|---|---|---|
| GAME | Game world: entry, guided start, controls, movement, objects and rendering fidelity, NPCs and atmosphere | 3 | 50 (1 withdrawn) | 5, 5.1, 6, 6.1, 6.2 | in progress |
| PRES | Guest presence (wandering figures, speech bubble with profile) and seating | 3.6 | 13 (2 withdrawn) | 6, 6.4 | specified |
| HUNT | Treasure hunt | 3.7 | 7 | 10 | specified |
| ACH | Achievements (an editor, unlocked by triggers of the features, shown in the profile) | 3.9 | 6 | 6.2, 6.4 | in progress |
| QST | Quests: tasks in the game world, quest-driven dialogues, an achievement as reward | 3.10 | 6 | 6.4 | specified |
| MG | Minigames, results, highscores | 4 | 13 | 7 | specified |
| WEB | Classic website | 5 | 15 (1 withdrawn) | 4, 5, 5.3, 6.2, 6.4, 7, 9 | in progress |
| LANG | Language and i18n | 5.3 | 3 | 1, 4, 5.4 | in progress |
| SCR | Event screen (photo wall, live rankings) | 5.4 | 5 (2 withdrawn) | 9 | specified |
| CNT | Shared content base, Markdown editing, images, places, dialogue portraits | 6 | 10 | 4, 5, 6.1, 6.4, 9 | in progress |
| ACC | User accounts, account states, authentication, email | 7, 23.8 | 19 (1 withdrawn) | 2, 3, 3.9 | in progress |
| AVA | Avatars | 7.3 | 5 | 5, 6, 6.2 | in progress |
| RSVP | RSVP, program items and their activities, accompanying persons, person types | 7.4 | 24 | 3, 3.9, 5.3, 5.4 | in progress |
| ROLE | Roles (vip, staff, admin) and staff capabilities | 8 | 9 (2 withdrawn) | 2, 5.4 | in progress |
| INV | VIP invitations | 9 | 16 (6 withdrawn) | 2, 3.9 | in progress |
| ACS | Sign-in, opening the platform, waiting page, upload links, access control | 10, 11 | 10 (4 withdrawn) | 2, 3, 9 | in progress |
| GRP | Guest groups | 12 | 2 | 2 | implemented |
| PHO | Contributions: snapshots (gallery, photo wall) and keepsakes (keepsake page, printable book) | 13 | 18 (1 withdrawn) | 9 | specified |
| MOD | Moderation (swipe view) | 13.7 | 5 | 9 | specified |
| MAP | World packages, importer, Erlebniswelt access and development preview | 14 | 27 (5 withdrawn) | 5, 6, 6.2, 6.3, 6.4 | in progress |
| DATA | Database and data model | 18 | 5 | 1, 2, 3 | implemented |
| CFG | Event configuration, installation model | 19, 20 | 7 | 2, 4 | in progress |
| OPS | Deployment, backup tools, CI/CD, versioning and releases (hosting out of scope) | 21–23 | 17 (2 withdrawn) | 1, 3 | in progress |
| SEC | Security and privacy (Swiss FADP) | 24 | 11 | 1, 2, 3, 12 | in progress |
| PERF | Performance and load | 25 | 4 (1 withdrawn) | 8, 9, 11 | specified |
| MP | Multiplayer — removed | 3.3 | 0 (6 withdrawn) | – | withdrawn |
| GB | Guestbook — merged into PHO | 13.6 | 0 (4 withdrawn) | – | withdrawn |
| PWA | Installable app (manifest, icons, home screen) | 19.5 | 8 | 3.5, 6.1, 6.4 | in progress |
| LIC | Copyright and license notice in the footer | 19.6 | 3 | 3.5 | implemented |
| THM | Theme package (app icons, colours, fonts) and its editor | 19.7 | 17 | 4, 5.2 | implemented |
| | **Total** | | **305** (342 IDs, 37 withdrawn) | | |

Sections with no requirement table describe architecture and technology choices: 15 (stack), 16 (frontend), 17 (backend), 26 (project structure), 27 (decision summary), 28 (stages) and 29 (principles). Section 30 lists what is out of scope for the first version.

## Decisions

| Date | Decision |
|---|---|
| 2026-11-04 | The spec is written in English. The original German concept was translated in full. |
| 2026-11-04 | The architecture document is `sw-architecture.md`. Requirement tables sit at the end of each topic section. |
| 2026-11-04 | Requirement priorities use Must / Should / Could. |
| 2026-11-04 | Test tooling: Vitest for unit, component and integration tests, Playwright for end-to-end tests (see `test-strategy.md`). |
| 2026-11-04 | Movement is smooth in all directions: arrow keys on desktop, tap-to-move on touch devices. Collisions only with the map, not between players. The client simulates movement and the server validates positions (MP-04–06, GAME-09–10). |
| 2026-11-04 | Minigames, including their content, ship with the platform (MG-11). Anti-cheat uses attempt IDs, per-minigame plausibility profiles and server-side quiz checks (MG-08). |
| 2026-11-04 | Website content is edited in the browser as Markdown (CNT-05). `events/<slug>/` only bootstraps an installation, and settings can be changed at runtime (CFG-02, CFG-05). |
| 2026-11-11 | The event is set up once in the admin area (name, time zone, default language, all editable later) after the first admin was created with the CLI. `EVENT_SLUG` and the `events/<slug>/` folder are removed; `theme.json` stays a file in `$DATA_DIR/events/event1/`; the dev and test example event comes from `zappaloo event seed-example`; a fresh installation has no maps (CFG-02, CFG-06, CFG-07, 19.3.1). |
| 2026-11-04 | Email goes through SMTP, with Infomaniak mail as proof of concept (ACC-11). Invitation accounts are `unverified` without verification. Password reset by email works only for verified addresses, and otherwise an admin creates a one-time link (ACC-02/03/09/10). |
| 2026-11-04 | Photo processing runs in a worker queue (PHO-13). |
| 2026-11-04 | German UI. i18n from the start, and content is stored with language keys (LANG-01/02). |
| 2026-11-04 | Privacy follows the Swiss FADP (revDSG). Shutdown flow: notice email, export, then automatic deletion. Whole site noindex (SEC-04–10). |
| 2026-11-04 | Out of scope v1: chat, platform administration (ROLE-10 withdrawn), multi-event installations (section 30). |
| 2026-11-04 | Order of work: 8 stages, deployed from stage 1, with admin functions built per topic (section 28). |
| 2026-11-04 | Value features added (section 2.3): RSVP with event parts (RSVP), every guest's avatar always present in the world, with a seating plan and table finder (PRES), and an event screen with photo wall and live rankings behind a read-only link (SCR). Also a QR treasure hunt (HUNT), minigames on smartphones and startable from the website or a QR code (MG-12/13), and a template map set (MAP-12–14). |
| 2026-11-04 | The spec stays a draft until the ratio between value and effort is accepted. |
| 2026-11-04 | No self-registration (ACC-02, ROLE-02, ACS-03, INV-13 withdrawn). Accounts come only from invitations or from an admin. |
| 2026-11-04 | Supersedes the earlier sign-in rule for uploads: photos and guestbook entries can be submitted anonymously through revocable upload links in the venue QR codes, with an optional name (PHO-14, ACS-04). |
| 2026-11-04 | Three roles: `vip` (every guest is treated as a VIP), `staff`, `admin`. The `visitor` role is removed, and guest groups handle subsets of guests (ROLE-01/03/09). |
| 2026-11-04 | No anonymous access. Website and game world require sign-in, except login, password reset, invitation redemption, privacy notice and upload-link pages. Long sessions keep sign-in rare (ACS-01/02 withdrawn, ACS-09, ACC-13). |
| 2026-11-04 | The game experience is the core: a portal to a website page opens it as an overlay above the paused game (GAME-11). |
| 2026-11-04 | The photo wall delay is configurable, with a default of 10 seconds (SCR-02). |
| 2026-11-04 | ~~The project owner draws the template map art (MAP-12).~~ Superseded 2026-11-17: no template world is shipped (MAP-12 – MAP-14 withdrawn). |
| 2026-11-04 | Verification beyond CI: automate what is possible with Playwright, and record the rest in a manual test protocol (test-strategy.md 6.1). |
| 2026-11-04 | Game first: after sign-in, users land in the game world. The website is one click away, and direct links open their target (GAME-12). |
| 2026-11-04 | Accompanying persons get a static figure whose avatar their VIP chooses. Seat by default at the VIP's table, and the admin can override (PRES-07). |
| 2026-11-04 | Entering the game: guided first sign-in (avatar → RSVP → free play), always-visible button bar with RSVP badge, first map playable within 5 s over 4G (GAME-13/14, PERF-04). |
| 2026-11-04 | Map importer instead of level editor, so art can be improved without a redeployment. Portal targets are Tiled properties again, and the import warns about missing targets (MAP-03/05/08/10; MAP-07, MAP-11 withdrawn). |
| 2026-11-04 | VIPs request accompanying persons without an account. The VIP fills in name, avatar and RSVP before submitting, and the admin approves. Email invitation requests are withdrawn (RSVP-08/09; INV-15, INV-17–19 withdrawn). |
| 2026-11-04 | No real-time multiplayer. Attending guests (RSVP accepted) appear as figures wandering randomly in wander areas on the maps of their event parts (MP-01–06, PRES-03, ACS-08, PERF-02 withdrawn; PRES-01/02/08). |
| 2026-11-04 | Getting to know each other: VIPs add an optional profile photo and one-line greeting (also for accompanying persons). Walking up to or tapping a figure shows a speech bubble with name, photo and greeting. Both are moderated, and tablemates are shown in the table finder. No avatar generation from photos (PRES-09–12, MOD-01). |
| 2026-11-04 | Confirmed: accompanying persons are deleted with their VIP's account (RSVP-09), and the 5-second load target stays (PERF-04). |
| 2026-11-04 | Speech bubble opens automatically for the nearest figure when the player comes close, closes on walking away, and stays open when clicked. Profile photos and lines are not moderated, but the admin can remove them (PRES-10, PRES-14; PRES-11 withdrawn). |
| 2026-11-04 | One composer, two buttons: the guest adds a photo and/or text, then taps "Upload snapshot" (needs a photo) or "Upload keepsake" (photo, photo + text, or text). "Guestbook entry" is renamed to keepsake, with a keepsake page ("Gästebuch" in the German UI) and a printable keepsake book. The feature toggle is `keepsakes` (PHO-02, PHO-15–17). |
| 2026-11-04 | "How I know the couple": a choice from an admin-defined list (wedding defaults), in addition to the free line. Shown as a badge in the speech bubble and table finder (PRES-15). |
| 2026-11-04 | Live updates (event screen, moderation view, leaderboards) use Server-Sent Events (17.1). |
| 2026-11-04 | "Now / next" on the event day: structured schedule, current and next entry on the start page and the Programme button. Optional "Go there" to the map (WEB-07, WEB-08). |
| 2026-11-04 | RSVP without a "message to the hosts": messages belong in keepsakes. The song wish stays (RSVP-06). |
| 2026-11-04 | Release 1 (stages 1–3) goes live early with invitations and RSVP. The platform stays closed behind a waiting page ("We've got your RSVP — come back later") until the admin opens it. Staff and admins have full access (ACS-10, ACS-11). Backups move into stage 1. Accompanying persons' avatars are chosen when the world opens (RSVP-08, GAME-13). |
| 2026-11-04 | Snapshot and keepsake uploads are closed by default and opened separately by the admin. Nobody can upload before that (PHO-18). |
| 2026-11-04 | Allergies and dietary requirements are health data (FADP): only admins see them, they are named in the privacy notice and deleted at shutdown (SEC-11). |
| 2026-11-04 | The waiting page is a teaser: a pixel-art door ajar with figures building the world behind it, texts by RSVP status with name and number of waiting guests (DE defaults, editable), an optional countdown, and a "the door is open" email when the platform opens (ACS-11–14). |
| 2026-11-04 | The project owner draws the door scene for the waiting page. It is the first art task, needed for Release 1 (stage 3) before any maps (ACS-12). |
| 2026-11-04 | The backend stays TypeScript on Node.js, after Python (FastAPI) and Go were reconsidered once Colyseus was gone. Main reason: code shared between game and server (Tiled parsing, schemas, result structures), plus one language and toolchain (sw-architecture.md 15.1). Backend framework and database library are decided in stage 1. |
| 2026-11-04 | Spec approved. Implementation follows implementation-plan.md, with a status report after each completed stage. To avoid dependencies on later stages, ACS-04 moves to stage 9, WEB-08 to stage 5 and AVA-04 to stage 6. |
| 2026-11-04 | Releases aligned with stages. Stage 11 "Event Readiness" (load test, release checklist) completes Event-ready. New stage 12 "After the Event" holds export, shutdown and deletion (mandatory before the shutdown date) and automated deployment (quality of life). The release "Production-ready" is renamed "After the event". |
| 2026-11-04 | Everything guests contribute is moderated in one queue before it appears on the event screen, in the gallery or in the guestbook. Swipe right approves and left rejects, with undo and a rejected list (MOD-01–05, SCR-03 withdrawn). Approved guestbook entries can appear on the event screen (SCR-06). |
| 2026-11-04 | Hosting is out of scope: the project ships the image and the deployment bundle; the operator provides the hosts (prod on the operator's own server with a public IP and dynamic DNS, staging on the same machine on ports 8080/8443), network, router, firewall, SSH, domain, DNS and off-site backup storage (sw-architecture.md 21). OPS-03 now covers the ports the stack publishes; OPS-05 covers backup tools and documentation; OPS-07 withdrawn; step 1g dropped, Let's Encrypt is verified at the Release 1 go-live (3e). Replaces the VPS-related parts of the decisions below. |
| 2026-11-04 | Staging keeps Caddy's local CA; test devices accept the certificate warning once instead of installing the root certificate (optional). A public certificate via DNS challenge was considered and not chosen (sw-architecture.md 23.4). |
| 2026-11-04 | No branch protection on `main`: the project has a single developer (OPS-09 withdrawn). Release candidates still require a passing CI run for their commit (OPS-10). |
| 2026-11-04 | CI/CD follows the project owner's definitions: SemVer with build metadata, release candidates promoted without a rebuild, immutable `v*` tags, images in the GitHub Container Registry. Staging runs on the owner's LAN server, not reachable from the internet, with HTTPS from Caddy's local CA, and is restored from the latest off-site backup, which doubles as a restore drill (sw-architecture.md 23). |
| 2026-11-10 | **Invitation code: 6 characters with a global limit on failed attempts** (sw-architecture.md 9.6.1, INV-01, INV-12). The code is typed from a printed card, so it has to be short. Considered: 12 characters (60 bits) and 8 characters (40 bits), both safe with the per-address limit alone; 4 characters (20 bits), rejected because one guess hits a valid code with a probability of about 1 in 5,000 and a guesser with a few addresses would find a VIP account within days; 4 characters plus the guest name, rejected because names are not secret, it needs a per-invitation lockout that lets anyone lock a guest out, exact name matching, and a lookup by name instead of by code. Chosen: 6 characters from 32 letters and digits without look-alikes (30 bits, about 1 billion codes, a few hundred valid), no separator. One address can make 20 failed attempts per 15 minutes (about 7 years to find one code; successful ones do not count, since guests share the venue's address), but a guesser with many addresses would find one within days, so there is also a global limit of 100 failed attempts per hour across all addresses (a code that does not exist, or is redeemed, expired, revoked or replaced); beyond it every redemption call answers `429` until the hour is over, which makes the search take years. Successful redemptions do not count. The windows are fixed and kept in memory, so around a window boundary up to twice the limit passes and a restart resets them; the search still takes years. Accepted downside: someone can block all redemptions for an hour by failing on purpose; the admin can still hand a code over. Revisit if guests are often blocked, or if the number of invitations grows well beyond a few hundred. |
| 2026-11-10 | **UX mocks and the game world's interaction model** ([mocks/](mocks/README.md); GAME-05, GAME-06, GAME-14 – GAME-18, MAP-03, MAP-08, MAP-15). Clickable mocks were reviewed screen by screen; frontend steps follow them. In the game, the button bar stays at the top (Programme, RSVP, Upload, Website), with no buttons at the bottom and no event-day "now / next". Everything else is reached through the world: map objects are `portal` (to another scene, shown as a floating arrow), `clickable` (sparkles now and then; tapping walks the avatar there and runs its action) or `decoration`. Each map's clickable objects come from its Tiled file and the admin assigns their actions (page overlay, content, dialogue, minigame) per map in the view "Erlebniswelt", with Tiled presets as defaults; portal targets stay in Tiled. Considered: more buttons on top of the game (profile and table finder at the bottom), rejected because they cover the world. |
| 2026-11-10 | **Smaller requirement changes from the mock review.** Sign-in with username or verified email; a verified address belongs to one account; the email stays optional (ACC-16). The own figure can't be hidden (PRES-04). The programme shows only invited parts (WEB-09). Text limits 140 / 1000 characters (PHO-15). Photo download (PHO-19). Upload QR now and then on the event screen (SCR-07). Pending companion requests editable, with a note (RSVP-10). |
| 2026-11-11 | **Stage 3 plan review against the mocks** (sw-architecture.md 7.4.1, 10.4, 24; ACS-13 changed). The countdown on the waiting page is optional: a switch separate from the opening date, hidden at zero. The platform can be closed again. The menu belongs to the meal part, one list for everyone. Admins change an RSVP through a guest table in Rückmeldungen that opens the wizard in admin mode. Approved companions stay editable by their VIP until the deadline. Admin-created VIPs get invited parts in the account panel. Event parts come with stage 3. The privacy notice ships a German default, editable by the admin. |
| 2026-11-11 | **Installable app before Release 1** (new stage 3.5, sw-architecture.md 19.5, PWA-01 – PWA-05). Guests add the site to the iOS or Android home screen and open it without browser bars, with the event's icon. The manifest is served dynamically from the event record, the icons are files in `$DATA_DIR/events/event1/icons/`, there is no service worker, and the Release 1 go-live (formerly step 3f) becomes step 3.5f. Numbered 3.5 so stages 4–10 keep their numbers. |
| 2026-11-11 | **Footer with copyright and license notice** (stage 3.5, step 3.5d, sw-architecture.md 19.6, LIC-01 – LIC-03). Below "Datenschutz · Version x.y.z": an admin-editable copyright line (default `© <year> <event name>`), the fixed AGPL-3.0 sentence and the links "Source code" (operator's `SOURCE_URL`) and "License" (public page `/license`). The repository must be public before the Release 1 go-live. The go-live is now step 3.5f. |
| 2026-11-12 | **Findings from the Release 1 pilot** (new stage 3.9; sw-architecture.md 7.1.2, 7.4.2; ACC-17 – ACC-20, INV-20, INV-21, RSVP-11 – RSVP-15; RSVP-01, RSVP-08 – RSVP-10 reworded). Every invitation creates an inactive account at once, so invited guests are on the guest list before they redeem; accounts are active, inactive or blocked; a guest's own account deletion removes the login but keeps the hosts' guest-list entry until the shutdown; admins can delete accounts. One RSVP answer for all program items by default, approval of accompanying persons off by default, person types adult / child with an optional menu for children. "Event part" becomes "program item" (Programmpunkt). |
| 2026-11-13 | **Event configuration and content: four channels** (plan review of stage 4; sw-architecture.md 6.2, 14.4, 19.1.1, 19.7; CNT-06, CNT-07, THM-01 – THM-05, MAP-16; WEB-02, WEB-07, PWA-02, CFG-01, MAP-01, MAP-04 – MAP-06, MAP-08, MAP-09, MAP-14 reworded). An event is shaped through the admin area, a theme package, a world package and the feature data. Nothing is placed on the server by hand. The theme package (app icons, `theme.json`, fonts) is a versioned `tar.gz` that an admin imports as a whole after a validator has checked it, and the admin can return to the default theme. The map importer becomes a world importer: one package with maps, tilesets, objects, the door scene and the avatar editor assets, all or nothing, because the art of the world must match in style. Dialogues and NPC texts are edited in the browser, and "Erlebniswelt" keeps assigning the object actions. Content: pages start empty and carry no access conditions in stage 4, images are uploaded, places are their own records, and a map is an uploaded picture with "In Google Maps öffnen". Considered and rejected: an embedded Google map (reading a page would send data to Google) and theme settings edited field by field in Einstellungen. The program items are the schedule. Copying an event to another installation is out of scope. |
| 2026-11-13 | **Start page with a fixed layout** (step 4b; sw-architecture.md 5.6, 6.2, 19.7; WEB-10, WEB-11, THM-06 added). The `home` mock showed a countdown card that the spec had left out. Before the event day the start page shows the hero image, the welcome text, the countdown card, the RSVP card and the shortcuts. On the event day it shows "now / next", the feature cards and the shortcuts. The hosts edit the hero image (uncropped, with an alt text), the welcome text and the countdown switch (default on) in Inhalte. The countdown counts the days to the first program item and uses the theme's new `display` font, or the heading font without one. It is calm like the rest of the website, without the pixel style of the game world. Considered and rejected: elements such as a countdown placed inside the Markdown text, and pages built from blocks. |
| 2026-11-17 | **Native Phaser 4 Tiled integration and foot-anchored collision** (sw-architecture.md 3, 14.1, 14.2, 14.4; GAME-02, GAME-19, MAP-02, MAP-16). Phaser 4.2.1 renders the pinned Tiled 1.12.2 maps using the Ground → Props → Foreground layer convention. Tile objects must use natural image size, bottom alignment and zero tileset offset; unsupported transforms are refused. Collision and portal trigger guides remain gameplay data; actor-relative occlusion uses image-local polylines with Phaser depth overrides, not split artwork. The player's collision ellipse is centered 2 px left of its feet, with horizontal and vertical radii of 0.1 and 0.05 tile widths; the occlusion point is 3 px left of the feet. The WorldPackage contract is defined in 14.4 and generated from `shared/src/packages/world-v2.ts`. |
| 2026-11-17 | **Clickable objects: assigned actions and the page overlay** (sw-architecture.md 14.4 "Decisions of step 5f"; GAME-06, GAME-11, GAME-16, MAP-15). The admin's action per object is stored by map id and object name and survives a new import (rows of vanished objects are dropped with a warning); `GET /api/world` carries them. A page opens as an overlay rendered in the application with a router of its own, not as an `iframe`. |
| 2026-11-17 | **No template world; guest access can be disabled** (sw-architecture.md 14.5, MAP-12 – MAP-14 withdrawn, MAP-19). The platform ships no template world. Admins control guest access in Erlebniswelt › Welt & Import; it is enabled on the first successful world import. Disabling it removes guest entry/navigation and blocks guest world-serving routes without removing the active package or admin management. |
| 2026-11-19 | **Epic 6.1 and the Living-world pilot** (backlog/roadmap.md, sw-architecture.md 19.5; GAME-42 – GAME-44, CNT-09, PWA-06, PWA-07 added). The release after epic 6 is a further pilot, not the Opening; epic 6.1 polishes the living world before it. The installed app checks for a new release and reloads itself; there is still no service worker, and on iOS a changed home-screen icon needs the app to be added again. |
| 2026-11-30 | **Achievements as their own topic** (sw-architecture.md 3.9; ACH-01 – ACH-05 added, GAME-47 changed). A complete collectible set of the game world unlocks an achievement, shown in a section "Erfolge" of the guest's profile (private; locked ones greyed out with a hint; a card in the game when one is unlocked). Achievements are separate from the treasure hunt (3.7): the hunt, minigames and uploads add their own triggers later. Built in epic 6.2, story 6.2j; it replaces "the reward of a complete set comes with the treasure hunt (epic 10)". |

## Open points

- **Gift list (optional feature, undecided):** the couple's wishes, which guests reserve or pledge a share of (e.g. a travel fund). No payments through the platform: bank details or TWINT QR code only, and the platform records pledges. Other guests don't see who gave what, and the couple gets an overview. Estimated effort ~3–4 points, value +0.5 to 1. If wanted: feature toggle `giftList`, priority Could. Build it only if the couple wants a gift list.
- **Load test tool (PERF-01):** see `test-strategy.md`, section 6.2.
- **Make the repository public (OPS-12, decided, not done yet):** GitHub enforces tag rulesets on private repositories only with a paid Team plan. The repository is made public so the `v*` tag ruleset (no moving, no deleting) takes effect; the history was checked for secrets and personal data on 2026-11-04 (none found). Afterwards: allow workflows of fork pull requests only after approval, and decide whether the GHCR image becomes public too. OPS-12 is recorded in the manual test protocol once a candidate tag cannot be deleted.
