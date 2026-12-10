import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkMinigamePackage } from "../backend/src/minigame/validate.ts";
import { TEST_MINIGAME_FILE, writeTestMinigame } from "./build-test-minigame.ts";

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("the test minigame package (MG-14, MG-15)", () => {
  it("[MG-14][MG-15] the script writes the test minigame into the folder it is given, the same bytes every time", () => {
    const folder = mkdtempSync(join(tmpdir(), "zappaloo-minigame-"));
    folders.push(folder);
    const path = writeTestMinigame(folder);
    expect(path).toBe(join(folder, TEST_MINIGAME_FILE));
    const written = readFileSync(path);
    expect(writeTestMinigame(folder)).toBe(path);
    expect(readFileSync(path).equals(written)).toBe(true);
    expect(checkMinigamePackage(written)).toMatchObject({ ok: true, findings: [] });
  });
});
