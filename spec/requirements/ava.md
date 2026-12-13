# AVA – Avatars

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [7.5 Requirements](../sw-architecture.md#75-requirements)

| ID | Requirement | Prio |
|---|---|---|
| AVA-01 | A signed-in user chooses a complete pixel-art figure for their avatar in the avatar editor, from the figures of the active world package, first by kind (male, female, child, other) and then by figure; the kind and the tier of a figure come from the package, and the roles of the user decide which tiers they may choose; a figure may have a label (reworded 2026-11-15, 2026-11-17). | Must |
| AVA-02 | The avatar configuration (`{ "figure": id }`) is stored with the user or their event membership; a figure that the active world no longer has, or that the person may not choose, falls back to the first figure the person may choose (reworded 2026-11-15, 2026-11-17). | Must |
| AVA-03 | Avatars are chosen from prepared pixel-art figures; no AI API is used (reworded 2026-11-17). | Must |
| AVA-04 | The configured avatar is rendered in the game world as the user's own avatar and, for other users, as the user's wandering figure. | Must |
| AVA-05 | The avatar editor shows the figures of the chosen kind as a grid of pictures that wraps into rows, without names under them; a figure's label is its tooltip on mouse hover (the browser's own `title`) and its accessible name, and the chosen figure's label stands under the walking preview, so a guest on a touch device sees it too; a figure without a label shows no name (added 2026-12-01, story 6.2l). | Should |
