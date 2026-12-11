// Builds minigame packages: the test package of the repository (`npm run build:test-minigame`) and the
// helpers the tests use to make variants of it. The package is a real one in plain JavaScript, without
// an engine: a three second "reaction" game that loads the SDK, starts an attempt and finishes it with
// its time. It is not attached to a release (sw-architecture.md 4.8).
import {
  MINIGAME_FORMAT_VERSION,
  MINIGAME_KIND,
  MINIGAME_SDK_VERSION,
  minigameSdkPath,
} from "@zappaloo/shared";
import type { MinigameManifest } from "@zappaloo/shared";
import { buildArchive, encodePng } from "../packages/build.ts";

export { encodePng };

/** A gzip-compressed tar archive of the given files; folders are added for their paths. */
export const buildMinigameArchive = buildArchive;

/** The manifest of the test minigame: a time score and two variants, the second one locked until the first is done. */
export function testMinigameManifest(): MinigameManifest {
  return {
    kind: MINIGAME_KIND,
    formatVersion: MINIGAME_FORMAT_VERSION,
    id: "test-game",
    name: "Testspiel",
    version: "1.0.0",
    description: "Ein kleines Spiel für die Tests: Tippe, sobald der Kreis grün wird.",
    author: "Zappaloo",
    entrypoint: "game/index.html",
    engine: { name: "plain", version: "1.0.0", runtime: "bundled" },
    sdkVersion: MINIGAME_SDK_VERSION,
    scoring: { type: "time", ranking: "ascending" },
    plausibility: { minDurationMs: 100 },
    variantLabel: "Schwierigkeit",
    variants: [
      { id: "leicht", name: "Leicht" },
      { id: "schwer", name: "Schwer", requires: ["leicht"], plausibility: { minDurationMs: 500 } },
    ],
    presentation: { thumbnail: "preview/thumbnail.png", orientation: "any" },
    credits: "Nur für die Tests.",
  };
}

const INDEX_HTML = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Testspiel</title>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <main>
      <button id="dot" type="button">Warten …</button>
      <p id="status"></p>
      <button id="close" type="button">Schliessen</button>
    </main>
    <script src="${minigameSdkPath(MINIGAME_SDK_VERSION)}"></script>
    <script src="main.js"></script>
  </body>
</html>
`;

const STYLE_CSS = `html, body { margin: 0; height: 100%; font-family: sans-serif; }
main { display: grid; place-items: center; height: 100%; gap: 1rem; align-content: center; }
#dot { width: 8rem; height: 8rem; border-radius: 50%; border: 0; background: #c33; color: #fff; }
#dot.ready { background: #3a3; }
`;

// The game: wait about 1.5 s, turn green, finish with the time until the tap. Plain JavaScript.
const MAIN_JS = `(async () => {
  const dot = document.getElementById("dot");
  const status = document.getElementById("status");
  // The game's own close button: the platform has none (sw-architecture.md 4.2).
  document.getElementById("close").addEventListener("click", () => window.zappaloo.exit());
  const session = await window.zappaloo.init();
  const variant = session.stats[0]?.variant ?? "";
  async function round() {
    dot.className = "";
    dot.textContent = "Warten …";
    await window.zappaloo.start(variant === "" ? {} : { variant });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    dot.className = "ready";
    dot.textContent = "Jetzt!";
    const shown = performance.now();
    await new Promise((resolve) => dot.addEventListener("click", resolve, { once: true }));
    const score = Math.round(performance.now() - shown);
    const result = await window.zappaloo.finish({ completed: true, score });
    status.textContent = score + " ms" + (result.newBest ? " (neuer Rekord)" : "");
    dot.textContent = "Nochmal";
    await new Promise((resolve) => dot.addEventListener("click", resolve, { once: true }));
    return round();
  }
  await round();
})();
`;

/** The files of the test minigame, by their paths in the archive; `overrides` replace or add files. */
export function testMinigameFiles(overrides: Record<string, Buffer> = {}): Record<string, Buffer> {
  return {
    "manifest.json": Buffer.from(`${JSON.stringify(testMinigameManifest(), null, 2)}\n`),
    "game/index.html": Buffer.from(INDEX_HTML),
    "game/main.js": Buffer.from(MAIN_JS),
    "game/style.css": Buffer.from(STYLE_CSS),
    "preview/thumbnail.png": encodePng(64, 64, [0x33, 0xaa, 0x33]),
    ...overrides,
  };
}

/** The test minigame package. The bytes are the same on every run. */
export function buildTestMinigame(overrides: Record<string, Buffer> = {}): Buffer {
  return buildMinigameArchive(testMinigameFiles(overrides));
}

/** The files with the manifest changed: `change` gets the manifest and returns the one to write. */
export function withManifest(
  change: (manifest: Record<string, unknown>) => Record<string, unknown>,
): Record<string, Buffer> {
  const manifest = change({ ...testMinigameManifest() });
  return testMinigameFiles({ "manifest.json": Buffer.from(JSON.stringify(manifest)) });
}
