import { afterEach, describe, expect, it, vi } from "vitest";
import { buildArchive } from "../../../backend/src/packages/build.ts";
import { buildTestWorld, testWorldFiles } from "../../../backend/src/world/build.ts";
import { WORLD_ATLAS_INDEX, worldAtlasIndexSchema } from "@zappaloo/shared";
import { PreviewPackageStore } from "./package-store.ts";

afterEach(() => {
  vi.useRealTimers();
});

describe("validated preview package storage (MAP-06, MAP-16)", () => {
  it("[MAP-06] a shown package is kept after the idle time; an unpinned one expires", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-17T10:00:00Z") });
    const store = new PreviewPackageStore();
    const shown = await store.upload(buildTestWorld());
    const idle = await store.upload(buildTestWorld());
    if (!shown.ok || !idle.ok) throw new Error("the generated public world must pass validation");
    store.pin(shown.preview.token);
    // More than the 30 minutes of idle time later, the next upload clears the expired packages.
    vi.setSystemTime(new Date("2026-11-17T10:31:00Z"));
    await store.upload(buildTestWorld());
    expect(store.file(shown.preview.token, "manifest.json")).toBeDefined();
    expect(store.file(idle.preview.token, "manifest.json")).toBeUndefined();
    // Once the preview has replaced it, the package expires like any other.
    store.unpin(shown.preview.token);
    vi.setSystemTime(new Date("2026-11-17T11:05:00Z"));
    await store.upload(buildTestWorld());
    expect(store.file(shown.preview.token, "manifest.json")).toBeUndefined();
  });

  it("[MAP-06][MAP-16] stores only validated package files and scopes reads to that package", async () => {
    const store = new PreviewPackageStore();
    const upload = await store.upload(buildTestWorld());
    expect(upload.ok).toBe(true);
    if (!upload.ok) throw new Error("the generated public world must pass validation");

    expect(upload.preview.summary.name).toBe("Testwelt");
    const mapId = upload.preview.summary.maps[0];
    if (mapId === undefined) throw new Error("the generated public world must include a map");
    const map = store.file(upload.preview.token, `maps/${mapId}.json`);
    if (map === undefined) throw new Error("the generated public world must include its map");
    expect(JSON.parse(map.toString("utf8"))).toMatchObject({ orientation: "isometric" });
    expect(store.file(upload.preview.token, "../../etc/passwd")).toBeUndefined();
    expect(store.file(upload.preview.token, "not-in-the-package.txt")).toBeUndefined();
    expect(store.delete(upload.preview.token)).toBe(true);
    expect(store.file(upload.preview.token, `maps/${mapId}.json`)).toBeUndefined();
  });

  it("[MAP-06] refuses invalid archives without storing files", async () => {
    const store = new PreviewPackageStore();
    const upload = await store.upload(Buffer.from("not a gzip archive"));

    expect(upload.ok).toBe(false);
    if (upload.ok) throw new Error("an invalid package must be refused");
    expect(upload.findings[0]).toMatchObject({
      file: "(archive)",
      severity: "error",
    });
  });

  it("[MAP-30] an upload is packed like an import: the atlas index and its pages are files of the package", async () => {
    const store = new PreviewPackageStore();
    const upload = await store.upload(buildTestWorld());
    if (!upload.ok) throw new Error("the generated public world must pass validation");
    const bytes = store.file(upload.preview.token, WORLD_ATLAS_INDEX);
    if (bytes === undefined) throw new Error("the preview must have the atlas index");
    const index = worldAtlasIndexSchema.parse(JSON.parse(bytes.toString("utf8")));
    expect(Object.keys(index.figures).sort()).toEqual(
      upload.preview.summary.figures.map((figure) => figure.id).sort(),
    );
    for (const atlas of index.atlases) {
      expect(store.file(upload.preview.token, atlas.file), atlas.file).toBeDefined();
    }
  });

  it("[MAP-30][MAP-06] a picture whose pixels cannot be decoded is a finding that names it, as at the import", async () => {
    const files = testWorldFiles();
    const path = "avatar/wedding-guest/Idle/rotations/south.png";
    const good = files[path];
    if (good === undefined) throw new Error("the test world has no such frame");
    files[path] = Buffer.concat([good.subarray(0, 33), Buffer.from("broken")]);
    const upload = await new PreviewPackageStore().upload(buildArchive(files));
    if (upload.ok) throw new Error("a broken picture must be refused");
    expect(upload.findings).toEqual([
      expect.objectContaining({ file: path, code: "image_not_png", severity: "error" }),
    ]);
  });
});
