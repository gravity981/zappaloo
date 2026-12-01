# Zappaloo – Manual Test Protocol

Checks that need a real environment, real devices or real time (see [test-strategy.md](test-strategy.md), section 6.1). The requirement report (`npm run req-report`) reads the table below as an extra result source.

- One row per check. **Requirements:** one or more IDs, separated by commas. **Date:** `YYYY-MM-DD`. **Result:** `pass` or `fail`.
- For each requirement, only its latest record counts. A failed check is fixed and checked again with a new row; old rows stay as history.
- Add the row only after the check was actually done, with the environment it was done in.

## Records

| Requirements | Date | Environment | Result | Notes |
|---|---|---|---|---|
| OPS-05 | 2026-11-10 | LAN staging | pass | Full backup and restore with `zappaloo backup --full` and `restore --full` |
| PWA-01, PWA-02 | 2026-11-13 | prod | pass | Manifest and app icons through Caddy (step 3.5e) |
| PWA-03, PWA-04, PWA-05 | 2026-11-13 | prod | pass | iPhone Safari and Android Chrome: home screen install, icon and name, no browser bars, safe areas, sign-in after install, install prompt and hint (step 3.5e) |
| LIC-03 | 2026-11-13 | prod | pass | "Quellcode" opens the public repository, `/license` shows the AGPL (step 3.5f) |
| OPS-02 | 2026-11-13 | prod | pass | Let's Encrypt through Caddy, HTTP to HTTPS redirect, live updates through the proxy (step 3.5f) |
| OPS-12 | 2026-11-13 | GitHub | pass | Tag ruleset for `v*` in the repository settings: tags can't be moved or deleted |
| OPS-10 | 2026-11-13 | GitHub | pass | First release candidate built by the manual workflow, tagged and published as a pre-release |
| OPS-11 | 2026-11-13 | GitHub | pass | Promotion of the latest candidate to a release, with the version and minor, major tags and the GitHub release |
| GAME-27 | 2026-11-17 | iPhone 16 Pro, Safari (game preview over Tailscale, dev server) | pass | View smooth while walking, 60 fps in the diagnostics overlay (story 5.1a); installed app, Android Chrome and desktop still to be checked |
| GAME-42 | 2026-11-20 | iPhone (project owner's device) | pass | Silhouettes behind obstacles: frame rate good (story 6.1b) |
| PWA-06 | 2026-11-20 | iPhone, installed app (project owner's device) | pass | Installed app updates itself on a new release, as implemented in story 6.1h; a form being filled in on the website is reloaded with the page (accepted) |
| PWA-07 | 2026-11-20 | iPhone, Safari Web Inspector (project owner's device) | pass | Background, WebGL contexts over repeated visits and the installed app after a longer session: the issue is resolved (story 6.1i) |
| GAME-44 | 2026-11-20 | iPhone, Safari and installed app (project owner's device) | pass | Pages and dialogues open over the game at full frame rate; current implementation accepted (story 6.1j) |
| MAP-06, MAP-16, MAP-20, MAP-22 | 2026-12-01 | dev server, the event's world | pass | The event's package passes `zappaloo validate` without findings and is imported without warnings (story 6.2i) |
| MAP-23, GAME-45 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | Sheet-tile animation of the river plays, and stands still with reduced motion (story 6.2b) |
| MAP-24, GAME-46 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | `cloud` objects bob, rings hover over their shadow with glow and sparkle (story 6.2c) |
| MAP-29, GAME-50 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | Loading animation on the veil after a portal, shown at least two seconds (story 6.2c.1) |
| GAME-16, GAME-36 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | The trains are taken only at their approach point, a tap on their transparent canvas walks to the ground; NPCs pause at every node (stories 6.2c.2, 6.2g.1) |
| GAME-47, ACH-01, ACH-02, ACH-03, ACH-04 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | Both rings picked up by walking and by tap, the burst, the card "Erfolg freigeschaltet" after the last one, the profile's "Erfolge" (stories 6.2e, 6.2j) |
| MAP-27, GAME-48 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | Speaker button, first sound after the tap, silence in the background and with the silent switch, one music track, the dip through a portal and the fade on leaving, ambient loops (stories 6.2g, 6.2g.2) |
| MAP-30 | 2026-12-01 | iPhone, Safari and installed app (project owner's device), dev server over Tailscale, the event's world | pass | The first map loads fast from the atlases (story 6.2k) |
| WEB-15 | 2026-12-01 | Desktop browser and iPhone, Safari (project owner's devices), dev server | pass | Hover on the desktop, pressed state on the iPhone (story 6.2m) |
