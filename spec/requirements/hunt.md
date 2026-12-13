# HUNT – Treasure hunt

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [3.8 Requirements](../sw-architecture.md#38-requirements)

| ID | Requirement | Prio |
|---|---|---|
| HUNT-01 | The admin can create treasure hunt items (name, hint, collectible graphic) and export each item's QR code for printing. | Should |
| HUNT-02 | Each hunt item's QR code contains a unique, random token that cannot be guessed; scan attempts are rate-limited. | Should |
| HUNT-03 | A signed-in guest who scans a hunt item's QR code collects the item once; a guest who isn't signed in is led through sign-in first. | Should |
| HUNT-04 | Collected items are shown in the guest's profile and in the game world. | Should |
| HUNT-05 | A found hunt item can be used as an access condition that unlocks a game area or content (see ACS-05). | Should |
| HUNT-06 | A treasure hunt ranking (items found, ties broken by the time of the last find) is shown on the website and on the event screen. | Should |
| HUNT-07 | The admin can limit the hunt to a time window; scans outside it are not counted. | Should |
