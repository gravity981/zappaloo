// The test minigame package (sw-architecture.md 4.8, story 7a): `node scripts/build-test-minigame.ts [dir]`
// writes `zappaloo-minigame-test.tar.gz` into `dir` (default `dist/`, ignored by git). The tests, the
// validator and the game preview use it. It is built from the code the unit tests use
// (backend/src/minigame/build.ts) and is not attached to a release: the world project makes the real games.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTestMinigame } from "../backend/src/minigame/build.ts";

export const TEST_MINIGAME_FILE = "zappaloo-minigame-test.tar.gz";

/** Writes the package into `dir` and returns the path of the file. */
export function writeTestMinigame(dir: string): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, TEST_MINIGAME_FILE);
  writeFileSync(path, buildTestMinigame());
  return path;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(writeTestMinigame(process.argv[2] ?? "dist"));
}
