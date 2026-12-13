# CFG – Installation and event configuration

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [20.2 Requirements (Sections 19 and 20)](../sw-architecture.md#202-requirements-sections-19-and-20)

| ID | Requirement | Prio |
|---|---|---|
| CFG-01 | The platform core is generic; an event is shaped only through configuration and content (name, theme, website content, maps, tilesets, sprites, NPCs, dialogues, objects, guest groups, unlock conditions, albums, schedule). All of it reaches the installation through the admin area, the theme package, the world package or the feature data (19.1.1), never through a code change or a file placed on the server. | Must |
| CFG-02 | A fresh installation starts without event data. The admin completes the setup (name, time zone, default language) in the admin area after the operator created the first admin with the CLI; until then guests see a "not set up yet" page. An invalid input is rejected with a clear error. | Must |
| CFG-03 | The features `minigames`, `snapshots`, `gallery`, `keepsakes`, `rsvp`, `treasureHunt` and `eventScreen` can be enabled or disabled per event; disabled features are unavailable in UI and API. | Must |
| CFG-04 | Each installation serves exactly one event with its own domain, database, uploads, users, content, maps and configuration; all installations share the same codebase. | Must |
| CFG-05 | Event settings (feature toggles, platform open, snapshot uploads open, keepsake uploads open) start with defaults and can be changed by the admin at runtime without a redeployment. | Must |
| CFG-06 | The admin can change the event's name, time zone and default language at any time after the setup; each change is audited. | Must |
| CFG-07 | The CLI command `zappaloo event seed-example` completes the setup of an empty installation with the example event (including example program items, menu options and an RSVP deadline) and refuses an installation that is already set up (dev and test only). | Must |
