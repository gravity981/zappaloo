import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildTestMinigame, withManifest } from "../../../backend/src/minigame/build.ts";
import { buildMinigameArchive } from "../../../backend/src/minigame/build.ts";
import { MinigamePackageStore } from "./minigame-store.ts";
import type { MinigamePreviewPackage } from "./minigame-store.ts";
import { LocalPackagePreview } from "./source-preview.ts";

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true })));
});

describe("minigame packages of the game preview (MG-20)", () => {
  it("[MG-20][MG-15] validates an upload with the platform's validator and serves its files by token", async () => {
    const store = new MinigamePackageStore();
    const result = await store.upload(buildTestMinigame());
    if (!result.ok) throw new Error("the test minigame was refused");
    const { token, manifest } = result.preview;
    expect(manifest.id).toBe("test-game");
    expect(store.file(token, "game/index.html")?.toString()).toContain("/minigame-sdk/1/sdk.js");
    expect(store.file(token, "game/missing.js")).toBeUndefined();
    expect(store.file(token, "../manifest.json")).toBeUndefined();
    expect(store.file("00000000-0000-0000-0000-000000000000", "manifest.json")).toBeUndefined();
    expect(store.delete(token)).toBe(true);
    expect(store.file(token, "manifest.json")).toBeUndefined();
  });

  it("[MG-20][MG-15] refuses an invalid package with all its findings and keeps nothing", async () => {
    const store = new MinigamePackageStore();
    const broken = buildMinigameArchive(
      withManifest((manifest) => ({ ...manifest, entrypoint: "game/missing.html", sdkVersion: 9 })),
    );
    const result = await store.upload(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.findings.length).toBeGreaterThan(0);
    expect((await store.upload(Buffer.from("not an archive"))).ok).toBe(false);
  });

  it("[MG-20] watches a local minigame package and shows the new version after a change, keeping the last valid one on an error", async () => {
    const directory = await mkdtemp(join(tmpdir(), "zappaloo-minigame-preview-"));
    directories.push(directory);
    const path = join(directory, "game.tar.gz");
    await writeFile(path, buildTestMinigame());
    const store = new MinigamePackageStore();
    const preview = new LocalPackagePreview<MinigamePreviewPackage>(store, { label: "Minigame" });
    try {
      const first = await preview.start(path);
      expect(first.snapshot?.manifest.version).toBe("1.0.0");
      expect(first.revision).toBe(1);

      await writeFile(
        path,
        buildMinigameArchive(withManifest((manifest) => ({ ...manifest, version: "1.1.0" }))),
      );
      const deadline = Date.now() + 10_000;
      while (preview.status().snapshot?.manifest.version !== "1.1.0") {
        if (Date.now() > deadline) throw new Error("the change was not picked up");
        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      await writeFile(path, Buffer.from("broken"));
      while (preview.status().error === undefined) {
        if (Date.now() > deadline) throw new Error("the error was not reported");
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const status = preview.status();
      expect(status.error?.message).toContain("minigame package");
      expect(status.snapshot?.manifest.version).toBe("1.1.0");
      expect((await preview.start("relative/game.tar.gz")).error?.message).toContain(
        "Minigame package path must be absolute",
      );
    } finally {
      preview.stop();
    }
  });
});
