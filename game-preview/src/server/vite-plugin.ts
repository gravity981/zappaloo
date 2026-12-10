import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { MINIGAME_LIMITS, WORLD_LIMITS } from "@zappaloo/shared";
import { MinigamePackageStore } from "./minigame-store.ts";
import type { MinigamePreviewPackage } from "./minigame-store.ts";
import { PreviewPackageStore } from "./package-store.ts";
import { LocalPackagePreview } from "./source-preview.ts";

/** The preview's servers for the two kinds of package it runs. */
interface Previews {
  store: PreviewPackageStore;
  localPackage: LocalPackagePreview;
  minigames: MinigamePackageStore;
  localMinigame: LocalPackagePreview<MinigamePreviewPackage>;
}

const MINIGAME_CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  woff2: "font/woff2",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
};

const API_PREFIX = "/__game-preview/api";

class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

async function readArchive(
  request: IncomingMessage,
  limit: number = WORLD_LIMITS.archiveBytes,
): Promise<Buffer> {
  const declaredLength = Number(request.headers["content-length"]);
  if (Number.isFinite(declaredLength) && declaredLength > limit) {
    throw new RequestError(413, `Package is larger than ${String(limit)} bytes`);
  }

  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request as AsyncIterable<Buffer | string>) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += data.length;
    if (length > limit) {
      throw new RequestError(413, `Package is larger than ${String(limit)} bytes`);
    }
    chunks.push(data);
  }
  return Buffer.concat(chunks, length);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request as AsyncIterable<Buffer | string>) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += data.length;
    if (length > 4096) throw new RequestError(413, "Preview request is too large");
    chunks.push(data);
  }
  try {
    return JSON.parse(Buffer.concat(chunks, length).toString("utf8")) as unknown;
  } catch {
    throw new RequestError(400, "Preview request must contain valid JSON");
  }
}

/** Only this preview itself may start a package from a path of this machine: not a page of another site. */
function requireOwnJson(request: IncomingMessage): void {
  const contentType = request.headers["content-type"] ?? "";
  if (!/^application\/json(;|$)/i.test(contentType)) {
    throw new RequestError(415, "Preview request must be application/json");
  }
  const origin = request.headers.origin;
  // The same host, over http or over https (a tailnet proxy such as `tailscale serve` adds TLS).
  const host = request.headers.host ?? "";
  if (origin !== undefined && origin !== `http://${host}` && origin !== `https://${host}`) {
    throw new RequestError(403, "Preview request must come from the preview itself");
  }
}

async function readArchivePath(request: IncomingMessage): Promise<string> {
  requireOwnJson(request);
  const body = await readJson(request);
  if (
    typeof body !== "object" ||
    body === null ||
    !("archivePath" in body) ||
    typeof body.archivePath !== "string"
  ) {
    throw new RequestError(400, "Preview request must include an archivePath string");
  }
  return body.archivePath;
}

/** The minigame routes (MG-20): upload, local path with watching, and the game's files for the sandboxed frame. */
async function handleMinigameRequest(
  request: IncomingMessage,
  response: ServerResponse,
  pathname: string,
  method: string,
  previews: Previews,
): Promise<boolean> {
  const { minigames, localMinigame } = previews;
  if (pathname === `${API_PREFIX}/minigames` && method === "POST") {
    const upload = await minigames.upload(await readArchive(request, MINIGAME_LIMITS.archiveBytes));
    if (!upload.ok) {
      sendJson(response, 422, { findings: upload.findings });
      return true;
    }
    sendJson(response, 201, upload.preview);
    return true;
  }
  if (pathname === `${API_PREFIX}/minigame-local/status` && method === "GET") {
    sendJson(response, 200, localMinigame.status());
    return true;
  }
  if (pathname === `${API_PREFIX}/minigame-local/start` && method === "POST") {
    sendJson(response, 200, await localMinigame.start(await readArchivePath(request)));
    return true;
  }
  if (pathname === `${API_PREFIX}/minigame-local/stop` && method === "POST") {
    sendJson(response, 200, localMinigame.stop());
    return true;
  }
  const filePrefix = `${API_PREFIX}/minigame-files/`;
  if (pathname.startsWith(filePrefix) && method === "GET") {
    const match = /^([0-9a-f-]+)\/(.+)$/i.exec(pathname.slice(filePrefix.length));
    let path: string | undefined;
    try {
      path = match?.[2] === undefined ? undefined : decodeURIComponent(match[2]);
    } catch {
      path = undefined;
    }
    const file =
      match?.[1] === undefined || path === undefined ? undefined : minigames.file(match[1], path);
    if (file === undefined || path === undefined) {
      sendJson(response, 404, { error: "Preview minigame file not found" });
      return true;
    }
    const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
    response.writeHead(200, {
      // A frame without an origin loads these files from another origin, like the platform's (MG-18).
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
      "Content-Type": MINIGAME_CONTENT_TYPES[extension] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(file);
    return true;
  }
  return false;
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  previews: Previews,
): Promise<void> {
  const { store, localPackage } = previews;
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  const method = request.method ?? "GET";

  if (pathname === `${API_PREFIX}/health` && method === "GET") {
    sendJson(response, 200, { ok: true });
    return;
  }
  if (await handleMinigameRequest(request, response, pathname, method, previews)) return;
  if (pathname === `${API_PREFIX}/packages` && method === "POST") {
    const upload = await store.upload(await readArchive(request));
    if (!upload.ok) {
      sendJson(response, 422, { findings: upload.findings });
      return;
    }
    sendJson(response, 201, upload.preview);
    return;
  }
  if (pathname === `${API_PREFIX}/local-package/status` && method === "GET") {
    sendJson(response, 200, localPackage.status());
    return;
  }
  if (pathname === `${API_PREFIX}/local-package/start` && method === "POST") {
    sendJson(response, 200, await localPackage.start(await readArchivePath(request)));
    return;
  }
  if (pathname === `${API_PREFIX}/local-package/stop` && method === "POST") {
    sendJson(response, 200, localPackage.stop());
    return;
  }

  const packagePrefix = `${API_PREFIX}/packages/`;
  if (!pathname.startsWith(packagePrefix)) {
    sendJson(response, 404, { error: "Preview endpoint not found" });
    return;
  }
  const remainder = pathname.slice(packagePrefix.length);
  const fileMatch = /^([0-9a-f-]+)\/files\/(.+)$/i.exec(remainder);
  if (fileMatch !== null && method === "GET") {
    const [, token, encodedPath] = fileMatch;
    if (token === undefined || encodedPath === undefined) {
      sendJson(response, 404, { error: "Preview package not found" });
      return;
    }
    let path: string;
    try {
      path = decodeURIComponent(encodedPath);
    } catch {
      sendJson(response, 400, { error: "Invalid package file path" });
      return;
    }
    const file = store.file(token, path);
    if (file === undefined) {
      sendJson(response, 404, { error: "Preview package file not found" });
      return;
    }
    const contentType = path.endsWith(".json")
      ? "application/json; charset=utf-8"
      : path.endsWith(".png")
        ? "image/png"
        : path.endsWith(".mp3")
          ? "audio/mpeg"
          : "application/octet-stream";
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    response.end(file);
    return;
  }

  const tokenMatch = /^([0-9a-f-]+)$/i.exec(remainder);
  if (tokenMatch !== null && method === "DELETE") {
    const token = tokenMatch[1];
    if (token === undefined || !store.delete(token)) {
      sendJson(response, 404, { error: "Preview package not found" });
      return;
    }
    response.writeHead(204, { "Cache-Control": "no-store" });
    response.end();
    return;
  }
  sendJson(response, 404, { error: "Preview endpoint not found" });
}

export function worldPreviewServer(): Plugin {
  const store = new PreviewPackageStore();
  const localPackage = new LocalPackagePreview(store);
  const minigames = new MinigamePackageStore();
  const localMinigame = new LocalPackagePreview(minigames, {
    label: "Minigame",
    maxBytes: MINIGAME_LIMITS.archiveBytes,
  });
  const previews: Previews = { store, localPackage, minigames, localMinigame };
  return {
    name: "zappaloo-game-preview-server",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith(API_PREFIX)) {
          next();
          return;
        }
        void handleRequest(request, response, previews).catch((error: unknown) => {
          if (error instanceof RequestError) {
            sendJson(response, error.status, { error: error.message });
            return;
          }
          console.error("Game preview request failed", error);
          if (!response.headersSent) {
            sendJson(response, 500, { error: "The preview server could not process the request" });
          } else {
            response.destroy(error instanceof Error ? error : new Error(String(error)));
          }
        });
      });
      server.httpServer?.once("close", () => {
        store.clear();
        localPackage.stop();
        minigames.clear();
        localMinigame.stop();
      });
    },
  };
}
