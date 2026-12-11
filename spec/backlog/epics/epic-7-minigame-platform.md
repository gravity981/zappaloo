# Epic 7 – Minigame Platform

| Status | Release | Depends on | Branch |
|---|---|---|---|
| done | Opening | 6.4 | `feature/epic-7-minigame-platform` |

[Roadmap](../roadmap.md) · [How we work on epics](../README.md)

## Refinement

Guests play minigames that the world project makes and the admin imports as packages: a game opens full screen from its object in the game world, runs sandboxed, and reports its attempts and results to the platform through the platform SDK. The most important output is **the contract for the world project**: the minigame package format and the SDK, with their documents, JSON Schema, TypeScript types, `zappaloo validate` and the game preview as a harness (sw-architecture.md 4.8). Saved progress, leaderboards and the achievement trigger follow in epic 7.1, which uses the same contract unchanged.

History: numbered 8 until 2026-12-02 (roadmap, "Renumbering of 2026-12-02"), as "Minigames, Treasure Hunt and Highscores". Split the same day: the treasure hunt became epic 10, and the live leaderboard on the event screen (SCR-05) moved to story 9e. Renamed from "Minigames and Highscores" (file `epic-7-minigames-highscores.md`) on 2026-12-10 in this refinement, when the highscores moved to epic 7.1. The project owner's draft "Minigame Platform — Architecture and Package Format Draft" was the starting point; its decisions are in sw-architecture.md, section 4.

**Before the epic starts:**
- Nothing open. The tests use a test minigame package built in the repository. The first real game of the world project (a jigsaw puzzle; the second is a 2D side-scrolling downhill jump & run) does not block the epic.

**Dependencies:** epic 6.4 (done) for the achievements editor with its trigger kinds, which epic 7.1 extends; epic 5 for the world's `minigame` action. Ready since 2026-12-10.

**Decisions** (2026-12-10, with the project owner; written into sw-architecture.md, section 4):
1. **One package per game**, a new package kind `zappaloo-minigame`, imported by the admin. It replaces "minigames ship with the platform code as Phaser scenes" (MG-01, MG-11 reworded). The package format and the SDK have versions of their own, independent of each game's version.
2. **Engines are bundled** in format version 1: a game brings its engine (e.g. Phaser through Vite). The manifest declares `engine` with `runtime: "bundled"`, so a platform-provided engine can come with a later format version.
3. **The couple quiz is not part of the platform**: it is played with an external quiz tool (e.g. Kahoot). Withdrawn or reworded with it: the quiz check of MG-08, the start by QR code (MG-13), the minigame panel of the event screen (SCR-01 reworded, SCR-05 withdrawn, story 9e), the quiz card of the start page (5.6) and the quiz content (6.2, 19.1).
4. **Unlimited attempts**; the best result counts (epic 7.1). Minigames are a nice addition, not central to the event.
5. **Where games are started:** from their clickable object or NPC in the game world (epic 7) and from the website's page "Spiele & Ranglisten" (epic 7.1). No QR code, no event screen, no information panel in the world.
6. **Tamper protection:** server-issued attempt ids, one result per open attempt of the same guest, plausibility bounds in the manifest (minimum and maximum score, minimum duration), the duration measured by the server.
7. **The achievement trigger** "minigame completed for the first time", with the game as target (ACH-07, epic 7.1).
8. **The contract** (attached to every release): the format document and the JSON Schema of the manifest, the SDK document and its TypeScript types, `zappaloo validate` for minigame packages, and the game preview running a local minigame package with a mock host. No example package is released; the repository's test package is for its own tests.
9. **Restart without leaving:** the game calls `start()` again; an attempt that was started and not finished is closed as abandoned.
10. **Saved progress** (epic 7.1): `saveProgress(data)`, at most 64 KB of JSON per guest and game (16 KB until decision 20), returned by `init()` with the version that saved it; kept when a new version is imported (the game decides what to do with it); never counted for leaderboards.
11. **The importer** "Minispiele" lists every imported game with its metadata, thumbnail, statistics, the world's objects that name it and its warnings, and has an **"Aktiv" switch** per game. A new game is imported inactive; a new version keeps the switch. An inactive game is not offered, its world objects have no action, and its start is refused; its results stay.
12. **Test play:** "Testen" runs any imported game, also an inactive one, in the real overlay with the real SDK in the mode `test`, which stores nothing.
13. **The world is torn down** while a minigame runs (a precaution for the memory of phones) and loaded again when it closes, with the player on the same map, at the same position, facing the same way, also after a reload during the minigame.
14. **Capabilities instead of a format change for epic 7.1:** the SDK version 1 already has `saveProgress` and `getLeaderboard`; `init()` reports `capabilities.progress` and `capabilities.leaderboard`, which are `false` in epic 7 (`saveProgress` answers `{ saved: false }`, `getLeaderboard` answers `null`) and become `true` in epic 7.1. Neither the format version nor the SDK version changes in epic 7.1. The game preview's mock host implements both from story 7b on, so the world project can build its resume and end screens right away.
15. **Completion and score are one call** (`finish({ completed, score?, data? })`), unlike the draft's separate `complete()` and `submitScore()`, so a completion is never stored without its score.
16. The release plan stays: epics 7 and 7.1 come before the Opening (the project owner, 2026-12-10).
17. **Confirmation before a game starts from the world** (2026-12-10): a tap on a minigame's object or NPC opens a dialogue with the game's thumbnail, name and description, "Spielen" and "Abbrechen"; aborting leaves the world untouched, and only "Spielen" tears it down. A game can take long to load and misclicks happen quickly in the world. The platform has no close button (changed 2026-12-11): the game provides its own and calls `exit()`; only a game that has not loaded within 10 s gets "Zurück zur Welt" (story 7e). "Jetzt spielen" on the website needs no confirmation (MG-24).
18. **Variants** (2026-12-10): a game may declare difficulty levels, levels or stages in `variants`, with a `variantLabel` and optional plausibility bounds per variant. One attempt is one variant (`start({ variant })`); completion and the personal best are per variant only, never for the game as a whole; every variant has its own leaderboard (epic 7.1); an achievement targets one variant, any or all (ACH-07). Stages played in a row are one attempt each. Like the scoring, this is a declaration in the manifest: the platform stays game-agnostic (MG-25).
19. **Unlocking** (2026-12-10, option A): a variant may name in `requires` the variants that must be completed before it is unlocked. Unlocks follow from the stored completions (no state of their own, so they work from epic 7 on, without saved progress); `init()` reports `unlocked` per variant, the server refuses the start of a locked variant (`locked`); test play and the preview open everything (the preview can simulate locks). What happens inside a variant stays in the game's progress (MG-25).
20. **Resuming** (2026-12-10): an attempt stays open when the game closes, without expiry, at most one per guest, game and variant; `start({ variant, resume: true })` continues it, so a half-solved puzzle can be finished another day and its server-measured duration still passes the plausibility check. The SDK sends `closing` before the frame is removed and waits for the game's last calls (up to 5 s). Saved progress is at most 64 KB (was 16 KB) (MG-06, MG-19, MG-23).

## Stories

### Story 7a – Package format and validator — Done (2026-12-10)

- The format version 1 of the minigame package as a package definition in `shared/src/packages/` (Zod), like the world and the theme package: layout, limits, manifest fields, scoring, plausibility and variants with `requires` (no unknown id, no cycle) (sw-architecture.md 4.1).
- The validator in the backend: archive, sizes, paths and links, file types and contents, the manifest, the entrypoint and the thumbnail, the warning `sdk_script_missing`; nothing is executed. Its findings use the codes and the form of the other validators.
- `npm run schemas` generates `minigame-manifest.v1.schema.json` (committed in `schemas/`, checked by the schema test) and the format document `minigame-v1.md`, with the rules a game must follow (4.1). `zappaloo validate` tells a minigame package apart by `kind` (the first part of MG-16, which story 7b completes).
- `npm run build:test-minigame` builds the test package (plain JavaScript, a few seconds long, loading the SDK) that the tests use; it is not attached to a release.
Requirements: MG-14, MG-15, MG-25.

### Story 7b – SDK and preview harness — Done (2026-12-10)

- The SDK version 1 (sw-architecture.md 4.3): the script served at `/minigame-sdk/1/sdk.js` (built from a workspace module, without Phaser) with `init`, `start` (with `variant` and `resume`), `finish`, `saveProgress`, `getLeaderboard`, `exit` and the events `pause`, `resume` and `closing`; the versioned message protocol (`postMessage` greeting, `MessagePort`, requests with ids); the host side as a module the app and the game preview share, with the retries and error codes.
- The SDK document `minigame-sdk-v1.md` and the types `zappaloo-minigame-sdk.v1.d.ts`, generated or checked so that they match the code; the release workflow attaches them, the format document and the manifest schema to every release.
- The game preview runs a minigame package: a local path, watched like a world package, or an upload. It shows the validator's findings, runs the game in the sandboxed frame with the real SDK and a mock host, logs every SDK call with its answer, and sets the player's name and the capabilities; its mock keeps progress, open attempts and a made-up leaderboard for the session, opens every variant and can simulate locks.
- **After this story the world project can build games** against the contract. The project owner may want to cut a release here so that it gets the contract as release assets (proposal, decided when the story is done).
Requirements: MG-16, MG-19, MG-20.

### Story 7c – Import and overview — Done (2026-12-10)

Mock screens: a new admin page "Minispiele" (the mock gets it in this story; UX decisions in spec/mocks/README.md).
- The tables for the imported games (event, id, the import, manifest, active flag, time of the import, size) and the import: the package is validated in memory, written to a staging folder under `$DATA_DIR`, moved, committed; a new id is inactive, a known id is replaced and keeps its switch; the files of the replaced version are removed after the commit.
- The admin page "Minispiele": import with the findings of a refused package, the list with thumbnail, metadata, statistics (empty until 7d), the world's objects and NPCs that name the game and the import warnings; the "Aktiv" switch; removing a game after a confirmation. Audited, on the card "Zuletzt".
- Serving the game's files at `/minigames/<id>/<import id>/…` with the headers of MG-18 (CORS for a frame without an origin, the CSP); the exact CSP is decided here and written into 4.2.
- "Erlebniswelt": the admin can assign the action `minigame` with any imported game; a preset `minigame` whose game is missing stays a warning, one whose game is imported is no longer reported (MAP-08).
Requirements: MG-11, MG-17, MG-18, MG-21.
Re-verified: MAP-08, MAP-15, GAME-06 (its follow-up from step 5f: the action `minigame`).

Decisions made while building it (2026-12-10):
- **Upload media type** `application/vnd.zappaloo.minigame` (20 MB), like the world's own type: the theme's `application/gzip` parser is registered for the whole app with a 10 MB limit and cannot be registered twice.
- **CSP** with absolute, path-scoped sources (the game's import folder and the SDK file) instead of `'self'`, which would allow the API; written into sw-architecture.md 4.2. Applied to HTML and SVG files. Single byte ranges are answered for iOS sounds.
- A staging folder is named `.staging-<import id>` (no game id starts with a dot); a removal deletes the row and the folder, the results (7d) are keyed by the id and stay.
- The statistics are all zero until 7d; the world's `GET /api/admin/world/objects` carries `minigames` (id and name) for the action select; imported games, active or not, count as existing for MAP-08.
- The served game list for the world and the refusal of an inactive game's start are part of 7d (no `GET` for guests exists yet).

### Story 7d – Running minigames and results — Done (2026-12-11)

- **First, a spike on the project owner's iPhone:** the test package and a Phaser test game in the overlay, after the world was torn down: memory, sound after the first tap, orientation, and the time to load the world again. Findings go into the story before the rest is built.
  - *Spike build (2026-12-11):* the platform side is in, with the real pieces where they are final (`GET /api/minigames`, the sandboxed overlay, the hint to turn the phone, the teardown of the world and its reload at the remembered place, the engine's `selection.start`) and an in-memory host backend (`frontend/src/game/spike-backend.ts`) that the game's real backend replaces later. Tap an object with the action `minigame` of an active game on the phone; `?debug=spike` on the game page shows the time the world took to load again. **Findings (2026-12-11, project owner's iPhone): the whole flow works without problems** (tap on the object, world torn down, game, close, world loaded again at the same place). Decision from the test: the games provide the close button, the platform none (4.2, MG-24).
- **The game's name as the label** of its object or NPC and as the title of its edge indicator (GAME-40; found in the spike, 2026-12-11): the guest's app reads the list of active games when the world opens, `objectTitle` names a `minigame` action by it, and an object whose game is missing or inactive has no action, indicator or label. Re-verified: GAME-26, GAME-40, GAME-41. *Built 2026-12-11:* `GET /api/minigames` is read with the world (`activeMinigames` in `GameCanvas`); `hideUnavailableMinigames` takes the action and the indicator from objects and NPCs of a game that is not active, on the client, because the world's actions and the games are known by different services.
- *Confirmation built 2026-12-11 (mock state "Minispiel starten", UX decisions in spec/mocks/README.md):* `MinigameConfirm` over the running world; the world keeps going and only the figure waits (`holdPlayer`); the place is read from the engine at the tap and kept in `sessionStorage` only when "Spielen" is pressed, so a cancelled box leaves nothing behind that a reload could return to.
- The confirmation dialogue in the game world (thumbnail, name, description, "Spielen" / "Abbrechen", the figure held while it is open; the mock gets the dialogue in this story).
- The overlay: full screen, no close button of the platform (the game's own `exit()`; `closing` and the wait for the game's last calls) and the hint to turn the phone; started after the confirmation from a clickable object or NPC with the action `minigame` of an active game (an object whose game is missing or inactive has no action); the world torn down on the start and loaded again on the close at the remembered map, position and direction (an engine option for a start position next to the spawn point; the position kept in `sessionStorage`).
- The minigame API: attempts (`POST /api/minigames/<id>/attempts`, with the variant and `resume`; open attempts without expiry, one per variant; the start of a locked variant refused), unlocks derived from the completions, results with the checks of 4.4 (attempt, variant, manifest, the variant's plausibility, duration by the server), completion and personal best per variant, abandoned attempts, the statistics for `init` and for the admin's list; the access checks with `[ACS-07]` tests (its follow-up from stage 2: minigame start and result submission). The capabilities answer `false`. *Built 2026-12-11:* table `minigame_attempts` (migration 0054), `MinigameAttempts` in `backend/src/minigame/attempts.ts`, the guest routes `GET /api/minigames/:id/session`, `POST …/attempts` and `POST …/attempts/:attemptId/result` and the admin routes under `/api/admin/minigames/:id/test/…`; the frontend's `serverMinigameBackend` answers the SDK host from them. A finished attempt is answered again for the same result (409 for a different one); an implausible result closes the attempt without a result, an invalid one leaves it open.
- "Testen" on "Minispiele" with the mode `test`, which stores nothing. *Built 2026-12-11:* a button on each game's card (also for an inactive game, disabled while the feature `minigames` is off) opens the same overlay with the test routes; the attempts live in the server's memory only (at most 100). The test has no platform close button either: the game ends itself, or the admin reloads the page.
- The feature switch `minigames` (CFG-03) turns all of it off.
- *e2e built 2026-12-11:* one test in `e2e/game-world.spec.ts` walks the figure to an object with a minigame, checks the confirmation, plays the test game over the torn-down world, checks that the attempt reached the server and that a reload returns to the same spot; the arrival rule (GAME-16) is covered by the existing tests of that spec and the engine's unit tests.
Requirements: MG-01, MG-02, MG-03, MG-04, MG-05, MG-06, MG-07, MG-08, MG-12, MG-22, MG-24.
Re-verified: ACS-07, CFG-03.

Also in 7d, agreed with the project owner and written into the spec: the edge indicators show Lucide icons by action (GAME-26), and objects, NPCs and portals act only after the figure has walked up to them (GAME-16).

### Story 7e – Review fixes — Done (2026-12-11)

From the review of the epic (2026-12-11; three reviewers on 7a/7b, 7c and 7d, the full suites in CI order). Decisions of the project owner on the review (2026-12-11) are marked *decided*.
- **Image build:** the frontend stage of the Dockerfile copies `scripts/minigame-sdk`, which the frontend's Vite config imports (the image build broke).
- **Test play:** the overlay keeps its host when the page re-renders (a tab switch reloads the event and closed the game's port); the backend of "Testen" is kept, not made in each render (also the `[LANG-01]` literal).
- **Format document:** `minigame-v1.md` gets the manifest fields, the scoring types, the variants and the rules a game must follow (4.1, 4.8).
- **Statistics:** the card shows the guests who completed each variant (4.7) and counts with plural forms; the mock gets them and "Testen".
- **Oversized package:** the 413 of an import says the package's limit, also for the world and theme packages.
- **Stale games** (*decided*): the guest's app reads the active games again when the confirmation opens, and refuses a game that is gone or switched off; when a game does not greet the SDK within 10 s, the overlay shows "Zurück zur Welt" (decision 17 relaxed for a game that does not load; 4.2, MG-24).
- **Handshake:** the host answers every request on the port it came on and does not close earlier ports, so a repeated greeting on a busy phone loses no request.
- **Preview fidelity** (*decided*): the game preview serves a game's files with the platform's CSP and sandbox headers (4.2).
- **Unsolved completion** (*decided*): a game with the scoring `completion` may finish an attempt with `completed: false` (4.1, 4.4).
- **Audit** (*decided*): the audit entries of a game carry its name, so "Zuletzt" names a removed game (4.7).
- **Files at the root** (*decided*): a game's files may lie at the root of the package; the spec says so (4.1).
- Smaller fixes: the platform's refusals reach the game as `unavailable`; a repeated `finish` in the test is answered again; an open attempt of a variant a new version dropped is closed as abandoned; the thumbnail's extension fits its format; the confirmation is modal (`aria-modal`, the world `inert`); the SDK document's wording; the preview's watch interval; the mock's old minigame overlay state and indicator text; the test tags `[MG-11]`, `[MG-21]`, `[CFG-03]`, a guest-access-off test of the minigame routes and a test of the game's `exit()`.
Requirements: none new.
Re-verified: MG-01, MG-03, MG-08, MG-11, MG-14, MG-16, MG-17, MG-18, MG-20, MG-21, MG-22, MG-24, ACS-07, CFG-03.

## Report

### Epic report (2026-12-11)

**Summary:** The admin imports minigames as packages on the page "Minispiele", switches them on, tests them and sees their statistics; guests start an active game from its object or NPC in the world, confirm it, and play it full screen over the torn-down world, with every attempt and result checked by the server. The world project has its contract: the format document, the manifest's JSON Schema, the SDK document with its TypeScript types, `zappaloo validate` and the game preview as a harness.

**Stories:**
- 7a – Package format and validator: done.
- 7b – SDK and preview harness: done.
- 7c – Import and overview: done.
- 7d – Running minigames and results: done, changed. After the spike on the project owner's iPhone the platform has no close button over a game; the Lucide edge-indicator icons (GAME-26) and the arrival rule for objects (GAME-16) were added with the project owner.
- 7e – Review fixes: done, added after the review of the epic.

**Requirements:** 21 of 21 planned for this epic are implemented, all with passing tests (requirement report). Overall: 310 of 360 active requirements implemented, 50 not yet implemented.

**Tests:**
- **Final run, in CI order:**
  - `npm run typecheck`: clean.
  - Vitest: 2416 of 2416 passed, in 234 files (unit, component and integration). The first full run before story 7e had 1 failure, the `[LANG-01]` literal (fixed in 7e).
  - Playwright, the local set (`npm run test:e2e`): 101 passed, 0 failed, 33 skipped. The skips are by design: `test.skip` per browser project, e.g. "phones only" or "one profile only".
- **Lint:** `npm run lint` over the whole repository ran out of memory in the devcontainer (the default V8 heap of 2 GB). ESLint over every changed file, with a heap of 5 GB, is clean; CI lints the whole repository.
- **After story 7e:**
  - The minigame e2e test passed again, merged into the full run.
  - `npm run build:image` passed with its smoke test, and the image contains `/app/frontend/dist/minigame-sdk/1/sdk.js`.
- **Not run here:**
  - `npm run test:deploy` (CI only). The local requirement report therefore shows 11 errors from the old `reports/vitest-deploy.json`, none of them from this epic.
  - The 10 `@flaky` e2e tests, which run apart (CI runs them).
  - WebKit and the mobile projects of the game tests; CI runs them nightly.
- **Manual:** the spike on the project owner's iPhone (7d): tap on the object, world torn down, game, close, world loaded again at the same place; it worked without problems.

**Spec changes and deviations:**
- **Minigame decisions written into sw-architecture.md 4.1–4.8:**
  - MG-01 and MG-11 reworded;
  - SCR-05 withdrawn, and the couple quiz taken out of the platform;
  - the CSP of 4.2 (7c);
  - the platform has no close button (MG-24, 7d);
  - the arrival rule GAME-16 and the indicator icons GAME-26 (7d).
- **From the review (7e):**
  - a "Zurück zur Welt" for a game that does not load (decision 17 relaxed, MG-24);
  - the confirmation reads the active games again;
  - a `completion` game may finish unsolved;
  - files may lie at the package root;
  - the thumbnail's extension matches its format;
  - the audit entries keep the game's name;
  - the platform's refusals reach the game as `unavailable`;
  - the host keeps every port;
  - the preview applies the platform's CSP (shared `minigame-headers.ts`).
- **Mocks:**
  - the confirmation and the stand-in for a running game;
  - "Testen" and the completions on "Minispiele";
  - the old minigame sheet removed;
  - the indicator text updated.

**Remaining requirements by epic:**

| Epic | Requirements left |
|---|---|
| 1 | 1 |
| 7.1 | 6 |
| 8 | 2 |
| 9 | 30 |
| 10 | 7 |
| 11 | 1 |
| 12 | 3 |

**Waiting on the project owner:**
- **Epic 7.1:** it waits only for epic 7, so it is proposed as **ready** once this pull request is merged.
- **UX decisions:** the decisions of story 7c in spec/mocks/README.md (page "Minispiele") are still marked "proposed".
- **Release:** whether to cut a release before epic 7.1, so that the world project gets the contract (format document, schema, SDK document and types) as release assets (story 7b's proposal). The release "Opening" follows epics 7.1 and 8.

**Risks and notes:**
- **Smaller review findings left open**, as candidates for a later story:
  - no rate limit on starting attempts;
  - staging folders a crash may leave behind;
  - every file request parses all manifests;
  - a multi-range request answered 416;
  - the MAP-08 warning stays until the world is imported again;
  - the card shows the unpacked size;
  - the import buttons of the three importers cannot be reached by keyboard;
  - the JSON Schema is looser than the validator (stated in the format document).
- **Arrival rule (GAME-16):** objects next to walls may need a second tap. Check the real world's hard-to-reach objects in the preview.
- **Lint:** the whole-repository lint needs more memory than Node.js takes by default in the devcontainer; linting one workspace after another would fix it (a separate chore).
