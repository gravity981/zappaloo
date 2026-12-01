import { prepareWorld } from "@zappaloo/game-engine";
import { WORLD_ATLAS_INDEX } from "@zappaloo/shared";
import { buildTestWorld } from "../../backend/src/world/build.ts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreviewPackageStore } from "./server/package-store.ts";

vi.mock("@zappaloo/game-engine", () => ({
  prepareWorld: vi.fn(() => ({
    maps: new Map(),
    figures: [],
    images: new Map(),
    atlases: { pages: new Map(), frames: new Map() },
  })),
}));

import { loadPreviewSnapshot } from "./package-loader.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("standalone preview snapshot loading (MAP-18)", () => {
  it("[MAP-18][MAP-06][MAP-16][MAP-30] prepares local-package snapshots through the shared world loader", async () => {
    const packages = new PreviewPackageStore();
    const upload = await packages.upload(buildTestWorld());
    if (!upload.ok) throw new Error("the generated public world must pass validation");

    const requests: { url: string; method: string | undefined }[] = [];
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      requests.push({ url, method: init?.method });
      return Promise.resolve(new Response("{}", { status: 200 }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const preview = await loadPreviewSnapshot(upload.preview, "local-package");

    expect(preview.source).toBe("local-package");
    expect(preview.token).toBe(upload.preview.token);
    expect(preview.file).toBeUndefined();
    expect(prepareWorld).toHaveBeenCalledWith(
      expect.objectContaining({ summary: upload.preview.summary }),
    );
    // The maps and the atlas index (MAP-30): no metadata file of a figure or of the bird.
    expect(fetchMock).toHaveBeenCalledTimes(upload.preview.summary.maps.length + 1);
    expect(requests.some(({ url }) => url.endsWith(WORLD_ATLAS_INDEX))).toBe(true);
    expect(requests.some(({ method }) => method === "DELETE" || method === "POST")).toBe(false);
    preview.releaseAssets();
  });
});
