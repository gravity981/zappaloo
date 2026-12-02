# Epic 6.3 – Drop World Format 2

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Quests (v4.0.0) | 6.2 | `feature/epic-6.3-drop-world-format-2` |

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
3. **Placement:** before the Living-world pilot release point. It depends on epic 6.2. Changed 2026-12-02: the Living-world pilot went out after epic 6.2 (v3.0.0), so this epic ships with the Quests release, v4.0.0, together with epic 6.4 (roadmap).
4. **Release artifacts:** no `*.v2.schema.json` of the world package and no world format-2 document is attached to a release from v4.0.0 on. Releases already published keep their assets. The theme package's own format version 2 (`theme*.v2.schema.json`) is a different format and is not affected.

## Stories

### Story 6.3a – Read world format version 3 only — Done (2026-12-02)

- `WORLD_FORMAT_VERSIONS` becomes `[3]`. A package of version 2 is refused with the existing finding for an unknown format version, and the message names the version the platform reads.
- `world-v2.ts` and the version-2 schemas (`worldFiguresSchema` of version 2 and the others) are removed. The validator's version branches go away, and so does the default `formatVersion ?? 2`. The rules of version 3 become the only rules.
- The test world is built in version 3 only (`buildTestWorld`, `testWorldFiles`, `npm run build:test-world`). The tests that check version-2 behaviour are removed or ported to version 3.
- Engine and game preview: the switches by format version (`clickablePortals`, `sound`) are removed, so the behaviour of version 3 always applies. The game preview refuses a version-2 package with the validator's finding.
- `npm run schemas` stops generating the world schemas and the document of version 2. The three `schemas/world-*.v2.schema.json` are deleted. The schema test checks that `schemas/` holds the world schemas of version 3 only.
- Spec: 14.4 (format versions read, the layout section of version 2, every "version 2 …" rule), 19.7 ("Compatibility of the formats"), MAP-17 and MAP-20 (version 2 no longer read), MAP-22 – MAP-24 (the version-2 parts), `game-engine/README.md` and the "Partially implemented" note on MAP-20 in test-strategy.md.

Requirements: MAP-31.
Re-verified: MAP-17, MAP-20, MAP-22 – MAP-24.

### Story 6.3b – Migration removes imported version-2 worlds — Done (2026-12-02)

- A Drizzle migration deletes the rows of version-2 worlds from `world_packages` (decision 2). An installation whose active world was version 2 then has no world, and the door scene applies.
- To decide at the start of the story: what happens to the rows that belong to the deleted world (per-map settings of clickables and NPCs, collectible finds, achievements, the guest-access switch of MAP-19). The rule of migration `0021` is the starting point.
- Test: the migration on a database with a version-2 and a version-3 world keeps only the version-3 world. `npm run migration-check` passes.
- Decided 2026-12-02: migration `0040_world_format_3_only`. If the deleted world was active and the previous world is a version-3 world, that one becomes active. Everything keyed by map id and object name stays, as with `0021` (sw-architecture.md 14.4, "Format version 2 is removed").

Requirements: MAP-31.

### Story 6.3c – No version-2 files in the release artifacts — Done (2026-12-02)

- Check that the release workflows attach only what `schemas/` and `dist/formats/` hold after 6.3a: `release-candidate.yml` attaches `schemas/*.json` and the generated documents; `promote.yml` takes the schema list from the candidate's commit. A test fails if a world schema or format document of version 2 is among the assets that the release would attach.
- Release notes: the v4.0.0 notes say that world format version 2 is no longer read and that an imported version-2 world is removed (OPS-19; the commit messages of 6.3a and 6.3b are written for that).
- Decided 2026-12-02: the hint to import a world of version 3 after the upgrade (decision 2) is the first line of this story's commit message, so it is listed under "Changed" like the others. No separate upgrade-notes mechanism.

Done: the test `[MAP-31] attach no world schema or format document of a version the platform does not read` (`scripts/ci/workflows.test.ts`) checks that the candidate attaches `schemas/*.json` and the documents generated into `dist/formats`, that promotion takes the same from the candidate, and that none of them is a world file of a format version the platform does not read (`WORLD_FORMAT_VERSIONS`).

Requirements: MAP-31.

## Report

### Epic report (2026-12-02)

**Summary:** The platform reads world format version 3 only. Import, `zappaloo validate` and the game preview refuse a package of version 2 and name the version they read. On upgrade, a migration removes imported version-2 worlds: the door scene applies until a version-3 world is imported, unless an earlier version-3 world takes over. No world schema or format document of version 2 is generated, committed or attached to a release. The release that contains the epic is v4.0.0.

**Stories:**

- 6.3a Read world format version 3 only – done.
- 6.3b Migration removes imported version-2 worlds – done (migration `0040_world_format_3_only`; the rows keyed by map id and object name stay, as with `0021`).
- 6.3c No version-2 files in the release artifacts – done. The workflows needed no change; a test now guards the assets. The hint to import a version-3 world is the first line of the story's commit, so it reaches the release notes.

**Requirements:** 1 of 1 implemented in this epic (MAP-31, 8 passing tests). Re-verified: MAP-17, MAP-20, MAP-22 – MAP-24. Overall: 267 of 325 active requirements implemented, 58 not yet implemented (requirement report).

**Tests:** final verification on commit `7e201d7` (plus this report):

- `npm run lint` and `npm run typecheck`: clean.
- Vitest: 197 files, 1962 tests, all passed.
- Playwright: 93 passed, 0 failed, 33 skipped. Every skip is deliberate and per project ("phones only", "one profile only", …). The `@flaky` tests are left out locally, as usual.
- `npm run req-report`: MAP-31 passes. The report ends with 11 errors (ACC-05, ACC-11, ACC-14, CFG-02, CFG-07, OPS-02, OPS-05, OPS-13, OPS-15, OPS-16, SEC-01). All of them come from old `deploy.test.ts` results, because `npm run test:deploy` runs on CI only. The epic changed nothing they cover.
- Not run: the deployment test (CI only) and `npm run migration-check` in the final run (it passed in story 6.3b).

**Spec changes and deviations:**

- New requirement MAP-31.
- sw-architecture.md 14.4 and 19.7: version 3 only, and the rule of migration `0040`.
- game-engine/README.md: the version switches are removed.
- test-strategy.md: MAP-31 has left the "not yet implemented" list (59 → 58), and the note on MAP-20 is updated.
- Story 6.3c decision: the upgrade hint is carried by a commit subject. No upgrade-notes mechanism was added.

**Remaining requirements by epic:** 1 → 1, 7 → 30, 8 → 22, 9 → 2, 10 → 3. All other epics: 0.

**Waiting on the project owner:**

- The pull request, and the release v4.0.0 at the Living-world pilot release point. A major release is required, because a released format version is dropped (decision 1).
- After the upgrade, the admin of each environment imports a world of format version 3.
- The devcontainer has to be rebuilt. Its Playwright browsers (chromium-1248, webkit-2370) are older than the locked Playwright 1.65.1. For this verification, the matching browsers were installed into a temporary folder.

**Risks and notes:**

- Releases already published keep their version-2 world assets (decision 4).
- The folders of deleted worlds stay in the data volume.
- The next epics to refine for the event are 7 and 8 (both still open). Nothing refined depends on 6.3, so no epic becomes ready.
