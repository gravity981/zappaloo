import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createTestApp, signIn, tempDir } from "./test-support.ts";
import type { TestContext } from "./test-support.ts";

let ctx: TestContext | undefined;
const cleanups: (() => void)[] = [];
afterEach(async () => {
  await ctx?.close();
  ctx = undefined;
  cleanups.splice(0).forEach((cleanup) => {
    cleanup();
  });
});

function frontend(): string {
  const dir = tempDir("zappaloo-frontend-");
  cleanups.push(dir.remove);
  mkdirSync(join(dir.path, "assets"));
  writeFileSync(join(dir.path, "index.html"), "<!doctype html><div id=root></div>");
  return dir.path;
}

const html = { accept: "text/html,application/xhtml+xml" };

describe("serving the built frontend", () => {
  it("answers page navigations to client-side routes with index.html", async () => {
    ctx = await createTestApp({ frontendDir: frontend() });
    const response = await ctx.app.inject({ method: "GET", url: "/game", headers: html });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/html/);
    expect(response.body).toContain("<div id=root>");
  });

  it("answers a missing script with 404, not with index.html", async () => {
    ctx = await createTestApp({ frontendDir: frontend() });
    const response = await ctx.app.inject({ method: "GET", url: "/assets/index-old.js" });
    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toMatch(/^application\/json/);
  });

  it("serves files that were added after startup (rebuilt frontend)", async () => {
    const dir = frontend();
    ctx = await createTestApp({ frontendDir: dir });
    await ctx.app.ready();
    writeFileSync(join(dir, "assets", "index-new.js"), "export {};");
    const response = await ctx.app.inject({ method: "GET", url: "/assets/index-new.js" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toMatch(/javascript/);
  });

  it("keeps API 404s as JSON, even for browsers", async () => {
    ctx = await createTestApp({ frontendDir: frontend() });
    const response = await ctx.app.inject({
      method: "GET",
      url: "/api/nope",
      headers: { ...html, ...(await signIn(ctx)) },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("refuses to start without a built frontend in FRONTEND_DIR", async () => {
    const empty = tempDir();
    cleanups.push(empty.remove);
    await expect(createTestApp({ frontendDir: empty.path })).rejects.toThrow(/no index.html/);
  });
});

describe("the link preview in the page the server sends (WEB-16)", () => {
  /** A frontend whose index.html carries the tags of the real one. */
  function frontendWithTags(): string {
    const dir = frontend();
    writeFileSync(
      join(dir, "index.html"),
      [
        "<!doctype html><html><head>",
        '<meta name="apple-mobile-web-app-title" content="Zappaloo" />',
        "<title>Zappaloo</title>",
        '</head><body><div id="root"></div></body></html>',
      ].join("\n"),
    );
    return dir;
  }
  const page = (url: string, headers: Record<string, string> = html) =>
    ctx?.app.inject({ method: "GET", url, headers: { host: "feier.example", ...headers } });

  it("[WEB-16] writes the event's name and the absolute icon address into every page", async () => {
    ctx = await createTestApp({ frontendDir: frontendWithTags() });
    for (const url of ["/", "/index.html", "/game", "/rsvp?x=1"]) {
      const response = await page(url);
      expect(response?.statusCode, url).toBe(200);
      const body = response?.body ?? "";
      expect(body, url).toContain("<title>Event Muster</title>");
      expect(body, url).toContain('<meta property="og:title" content="Event Muster" />');
      expect(body, url).toContain('<meta property="og:type" content="website" />');
      expect(body, url).toContain(
        '<meta property="og:image" content="http://feier.example/app-icons/icon-512.png" />',
      );
      expect(body, url).toContain('name="apple-mobile-web-app-title" content="Event Muster"');
      expect(body, url).not.toContain("og:description");
      expect(body, url).toContain('<div id="root">');
    }
  });

  it("[WEB-16] escapes the name, and shows a change of the name at once", async () => {
    ctx = await createTestApp({ frontendDir: frontendWithTags() });
    ctx.event.update({ name: `A & B "<script>" $&` }, "cli");
    const response = await page("/");
    expect(response?.body).toContain("<title>A &amp; B &quot;&lt;script&gt;&quot; $&amp;</title>");
    expect(response?.body).not.toContain("<script>");
    expect(response?.headers["cache-control"]).toBe("no-cache");
    ctx.event.update({ name: "Neuer Name" }, "cli");
    expect((await page("/"))?.body).toContain('og:title" content="Neuer Name"');
  });

  it("[PWA-08] writes the app name into the home screen title, else the name cut to 12 letters", async () => {
    ctx = await createTestApp({ frontendDir: frontendWithTags() });
    ctx.event.update({ name: "Hochzeit von Anna und Beat" }, "cli");
    let body = (await page("/"))?.body ?? "";
    expect(body).toContain('name="apple-mobile-web-app-title" content="Hochzeit von"');
    expect(body).toContain("<title>Hochzeit von Anna und Beat</title>");
    ctx.event.update({ appName: "A & B" }, "cli");
    body = (await page("/"))?.body ?? "";
    expect(body).toContain('name="apple-mobile-web-app-title" content="A &amp; B"');
    expect(body).toContain("<title>Hochzeit von Anna und Beat</title>");
  });

  it("[WEB-16] keeps Zappaloo before the event is set up", async () => {
    ctx = await createTestApp({ frontendDir: frontendWithTags(), setup: false });
    const body = (await page("/"))?.body ?? "";
    expect(body).toContain("<title>Zappaloo</title>");
    expect(body).toContain('og:title" content="Zappaloo"');
  });

  it("[WEB-16][SEC-10] builds the address from the forwarded host and scheme behind the proxy", async () => {
    ctx = await createTestApp({ frontendDir: frontendWithTags(), trustProxy: true });
    const response = await page("/", {
      ...html,
      "x-forwarded-proto": "https",
      "x-forwarded-host": "hochzeit.example",
    });
    expect(response?.body).toContain('content="https://hochzeit.example/app-icons/icon-512.png"');
  });
});
