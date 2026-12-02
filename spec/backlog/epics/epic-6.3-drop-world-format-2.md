# Epic 6.3 – Drop World Format 2

| Status | Release | Depends on | Branch |
|---|---|---|---|
| ready | Living-world pilot | 6.2 | `feature/epic-6.3-drop-world-format-2` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Added 2026-12-02 at the project owner's request. The platform stops reading world format version 2 and reads only version 3, the format of the event's world. No JSON Schema or format document of world format version 2 is attached to a release from now on. Numbered 6.3 so that the Living-world pilot ships without version 2 and the later epics keep their numbers.

**Starting point** (2026-12-02). Format version 2 was released with v2.0.0 (2026-11-17). v3.0.0 (2026-12-01) reads versions 2 and 3, as decided in epic 6 (decision 1; sw-architecture.md 14.4, 19.7; MAP-20). Version 2 is still present in:
- the format definition `shared/src/packages/world-v2.ts`, `WORLD_FORMAT_VERSIONS = [2, 3]` (`shared/src/world.ts`) and the finding codes (`codes.ts`);
- the validator's checks by version (`backend/src/world/validate.ts`, `maps.ts`, `figures.ts`; `context.formatVersion ?? 2`);
- the test world in both versions (`backend/src/world/build.ts`, `testWorldFiles(2 | 3)`) and the tests that use version 2;
- the engine's feature switches by version (`game-engine/src/world-data.ts`: clickable portals and sound only from version 3 on);
- the committed schemas `schemas/world-manifest.v2.schema.json`, `world-figures.v2.schema.json` and `world-map.v2.schema.json`, and the generated format document in `dist/formats/`. The release workflows attach every `schemas/*.json` and every generated document (`release-candidate.yml`, `promote.yml`), so the version-2 files are on every release so far.

**Before the epic starts:**
- The project owner confirms the stories below.

**Decisions** (2026-12-02, with the project owner):
1. **Major version.** Dropping a released format version is an incompatible change (sw-architecture.md 19.7, "Compatibility of the formats"; 23.1). The release that contains this epic is **v4.0.0**. A minor v3.x release with a recorded exception was considered and rejected.
2. **Imported version-2 worlds are deleted by a migration**, as with format version 1 (migration `0021_world_format_2`, 14.4). The built-in door scene applies until a world of version 3 is imported. The folders of deleted worlds stay in the data volume. The release notes of v4.0.0 tell the admin to import a world of version 3 after the upgrade.
3. **Placement:** before the Living-world pilot release point. It depends on epic 6.2.
4. **Release artifacts:** no `*.v2.schema.json` of the world package and no world format-2 document is attached to a release from v4.0.0 on. Releases already published keep their assets. The theme package's own format version 2 (`theme*.v2.schema.json`) is a different format and is not affected.

## Stories

### Story 6.3a – Read world format version 3 only

- `WORLD_FORMAT_VERSIONS` becomes `[3]`. A package of version 2 is refused with the existing finding for an unknown format version, and the message names the version the platform reads.
- `world-v2.ts` and the version-2 schemas (`worldFiguresSchema` of version 2 and the others) are removed. The validator's version branches go away, and so does the default `formatVersion ?? 2`. The rules of version 3 become the only rules.
- The test world is built in version 3 only (`buildTestWorld`, `testWorldFiles`, `npm run build:test-world`). The tests that check version-2 behaviour are removed or ported to version 3.
- Engine and game preview: the switches by format version (`clickablePortals`, `sound`) are removed, so the behaviour of version 3 always applies. The game preview refuses a version-2 package with the validator's finding.
- `npm run schemas` stops generating the world schemas and the document of version 2. The three `schemas/world-*.v2.schema.json` are deleted. The schema test checks that `schemas/` holds the world schemas of version 3 only.
- Spec: 14.4 (format versions read, the layout section of version 2, every "version 2 …" rule), 19.7 ("Compatibility of the formats"), MAP-17 and MAP-20 (version 2 no longer read), MAP-22 – MAP-24 (the version-2 parts), `game-engine/README.md` and the "Partially implemented" note on MAP-20 in test-strategy.md.

Requirements: MAP-31.
Re-verified: MAP-17, MAP-20, MAP-22 – MAP-24.

### Story 6.3b – Migration removes imported version-2 worlds

- A Drizzle migration deletes the rows of version-2 worlds from `world_packages` (decision 2). An installation whose active world was version 2 then has no world, and the door scene applies.
- To decide at the start of the story: what happens to the rows that belong to the deleted world (per-map settings of clickables and NPCs, collectible finds, achievements, the guest-access switch of MAP-19). The rule of migration `0021` is the starting point.
- Test: the migration on a database with a version-2 and a version-3 world keeps only the version-3 world. `npm run migration-check` passes.

Requirements: MAP-31.

### Story 6.3c – No version-2 files in the release artifacts

- Check that the release workflows attach only what `schemas/` and `dist/formats/` hold after 6.3a: `release-candidate.yml` attaches `schemas/*.json` and the generated documents; `promote.yml` takes the schema list from the candidate's commit. A test fails if a world schema or format document of version 2 is among the assets that the release would attach.
- Release notes: the v4.0.0 notes say that world format version 2 is no longer read and that an imported version-2 world is removed (OPS-19; the commit messages of 6.3a and 6.3b are written for that).
- Decided 2026-12-02: the hint to import a world of version 3 after the upgrade (decision 2) is the first line of this story's commit message, so it is listed under "Changed" like the others. No separate upgrade-notes mechanism.

Done: the test `[MAP-31] attach no world schema or format document of a version the platform does not read` (`scripts/ci/workflows.test.ts`) checks that the candidate attaches `schemas/*.json` and the documents generated into `dist/formats`, that promotion takes the same from the candidate, and that none of them is a world file of a format version the platform does not read (`WORLD_FORMAT_VERSIONS`).

Requirements: MAP-31.

## Report

<Added when the epic is complete, from the template in README.md.>
