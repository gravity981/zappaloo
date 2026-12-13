# MOD – Moderation

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [13.8 Requirements](../sw-architecture.md#138-requirements)

| ID | Requirement | Prio |
|---|---|---|
| MOD-01 | All contributions (snapshots and keepsakes) go through one moderation queue; nothing appears on the event screen, in the gallery or on the keepsake page before approval. | Must |
| MOD-02 | The moderation view shows one item at a time; swiping right approves and swiping left rejects; on desktop, buttons and the arrow keys do the same. | Must |
| MOD-03 | New items appear in the moderation view without reloading, and the number of pending items is shown. | Must |
| MOD-04 | The last moderation decision can be undone. | Should |
| MOD-05 | Rejected items are hidden everywhere and kept in a rejected list, where a moderator can restore or delete them. | Must |
