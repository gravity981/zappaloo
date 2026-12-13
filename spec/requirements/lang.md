# LANG – Languages

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [5.7 Requirements](../sw-architecture.md#57-requirements)

| ID | Requirement | Prio |
|---|---|---|
| LANG-01 | All UI strings are externalised through an i18n framework; German is the default and initially only UI language. | Must |
| LANG-02 | Every content item (pages, dialogues, NPC texts, information objects) is stored with a language key; initially only German (`de`) is maintained. | Must |
| LANG-03 | The RSVP is called "Anmeldung" in the interface, the emails and the default texts; signing in and out is "Einloggen" / "Ausloggen", so that no word means two things. Texts an admin has edited are not changed (added 2026-11-18, epic 5.4). | Must |
