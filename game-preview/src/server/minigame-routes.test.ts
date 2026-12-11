// @vitest-environment node
import { createServer as createHttpServer } from "node:http";
import type { Server } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestMinigame } from "../../../backend/src/minigame/build.ts";
import { minigameSdkPlugin } from "../../../scripts/minigame-sdk/vite-plugin.ts";
import { worldPreviewServer } from "./vite-plugin.ts";

let vite: ViteDevServer;
let http: Server;
let base = "";
let directory = "";

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "zappaloo-minigame-routes-"));
  vite = await createServer({
    configFile: false,
    logLevel: "silent",
    appType: "custom",
    plugins: [minigameSdkPlugin(), worldPreviewServer()],
    server: { middlewareMode: true },
  });
  http = createHttpServer(vite.middlewares);
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const address = http.address();
  base = `http://127.0.0.1:${String(typeof address === "object" && address !== null ? address.port : 0)}`;
});

afterAll(async () => {
  await vite.close();
  http.closeAllConnections();
  await new Promise((resolve) => http.close(resolve));
  await rm(directory, { recursive: true });
});

const API = "/__game-preview/api";

describe("the game preview's minigame routes (MG-19, MG-20)", () => {
  it("[MG-19] serves the SDK script at the address a game loads it from", async () => {
    const response = await fetch(`${base}/minigame-sdk/1/sdk.js`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/javascript");
    expect(await response.text()).toContain("zappaloo");
  });

  it("[MG-20][MG-18] uploads a package and serves its files to a frame without an origin", async () => {
    const upload = await fetch(`${base}${API}/minigames`, {
      method: "POST",
      body: new Uint8Array(buildTestMinigame()),
    });
    expect(upload.status).toBe(201);
    const { token, manifest } = (await upload.json()) as {
      token: string;
      manifest: { id: string };
    };
    expect(manifest.id).toBe("test-game");

    const page = await fetch(`${base}${API}/minigame-files/${token}/game/index.html`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(page.headers.get("access-control-allow-origin")).toBe("*");
    expect(page.headers.get("x-content-type-options")).toBe("nosniff");
    // The platform's policy, for the preview's folder of this package: eval and other addresses fail here too.
    const policy = page.headers.get("content-security-policy") ?? "";
    expect(policy).toContain(
      `script-src ${base}${API}/minigame-files/${token}/ ${base}/minigame-sdk/1/sdk.js`,
    );
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("sandbox allow-scripts");
    expect(policy).not.toContain("'unsafe-eval'");
    const script = await fetch(`${base}${API}/minigame-files/${token}/game/main.js`);
    expect(script.headers.get("content-type")).toContain("text/javascript");
    expect(script.headers.get("content-security-policy")).toBeNull();
    expect((await fetch(`${base}${API}/minigame-files/${token}/game/nope.js`)).status).toBe(404);
    expect((await fetch(`${base}${API}/minigame-files/${token}/%2e%2e/manifest.json`)).status).toBe(
      404,
    );
  });

  it("[MG-20][MG-15] answers a refused package with its findings", async () => {
    const upload = await fetch(`${base}${API}/minigames`, { method: "POST", body: "no archive" });
    expect(upload.status).toBe(422);
    const { findings } = (await upload.json()) as { findings: { severity: string }[] };
    expect(findings.length).toBeGreaterThan(0);
  });

  it("[MG-20] starts and stops watching a local package, and only for a request of the preview itself", async () => {
    const path = join(directory, "game.tar.gz");
    await writeFile(path, buildTestMinigame());
    const start = (headers: Record<string, string>) =>
      fetch(`${base}${API}/minigame-local/start`, {
        method: "POST",
        headers,
        body: JSON.stringify({ archivePath: path }),
      });
    expect((await start({ "Content-Type": "text/plain" })).status).toBe(415);
    expect(
      (await start({ "Content-Type": "application/json", Origin: "https://evil.example" })).status,
    ).toBe(403);

    const started = await start({ "Content-Type": "application/json" });
    expect(started.status).toBe(200);
    const status = (await started.json()) as {
      active: boolean;
      snapshot?: { manifest: { id: string } };
    };
    expect(status.active).toBe(true);
    expect(status.snapshot?.manifest.id).toBe("test-game");

    const polled = (await (await fetch(`${base}${API}/minigame-local/status`)).json()) as {
      active: boolean;
    };
    expect(polled.active).toBe(true);
    const stopped = (await (
      await fetch(`${base}${API}/minigame-local/stop`, { method: "POST" })
    ).json()) as { active: boolean };
    expect(stopped.active).toBe(false);
  });
});
