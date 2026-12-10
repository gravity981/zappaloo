// The headers of a minigame's files (sw-architecture.md 4.2, MG-18). The game runs in a frame without an origin
// (`sandbox="allow-scripts"`): the browser loads its files cross-origin, so they carry `Access-Control-Allow-Origin: *`.
// An HTML or SVG file also carries a Content Security Policy that allows the game nothing but the files of its own
// import, the SDK script, and `blob:` and `data:` URLs, which engines need for decoded pictures and sounds.
import { MINIGAME_SDK_VERSIONS, minigameSdkPath } from "@zappaloo/shared";

/** The media type of a file by its extension (the types the validator lets into a package, MG-15). */
const MEDIA_TYPES: Record<string, string> = {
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

export function mediaTypeOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";
  return MEDIA_TYPES[extension] ?? "application/octet-stream";
}

/**
 * The Content Security Policy of a game's HTML (MG-18). `origin` is the origin the page is served from; the game's
 * own files are the folder of its import, so a game cannot reach the platform's API or another game's files.
 */
export function minigameCsp(origin: string, id: string, importId: string): string {
  const own = `${origin}/minigames/${id}/${importId}/`;
  const sdk = MINIGAME_SDK_VERSIONS.map((version) => `${origin}${minigameSdkPath(version)}`).join(
    " ",
  );
  return [
    "default-src 'none'",
    // Inline scripts and styles are allowed: a frame without an origin gains nothing from them that a file of the
    // game would not give. `eval` is not; WebAssembly is.
    `script-src ${own} ${sdk} 'unsafe-inline' 'wasm-unsafe-eval' blob:`,
    `style-src ${own} 'unsafe-inline'`,
    `img-src ${own} data: blob:`,
    `media-src ${own} data: blob:`,
    `font-src ${own} data:`,
    `connect-src ${own} data: blob:`,
    `worker-src ${own} blob:`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
    // The same sandbox as the platform's frame, for a file that is opened on its own.
    "sandbox allow-scripts",
  ].join("; ");
}

/** The headers of one file of a game. */
export function minigameFileHeaders(
  origin: string,
  id: string,
  importId: string,
  path: string,
): Record<string, string> {
  const type = mediaTypeOf(path);
  return {
    "content-type": type,
    "access-control-allow-origin": "*",
    "cross-origin-resource-policy": "cross-origin",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    // The import's id is in the address, so a file never changes under it.
    "cache-control": "public, max-age=31536000, immutable",
    "accept-ranges": "bytes",
    ...(type.startsWith("text/html") || type.startsWith("image/svg")
      ? { "content-security-policy": minigameCsp(origin, id, importId) }
      : {}),
  };
}

/** The part of a file a `Range: bytes=a-b` header asks for, or undefined for a header that is not one range. */
export function byteRange(
  header: string,
  size: number,
): { start: number; end: number } | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (match === null) return undefined;
  const [, first = "", last = ""] = match;
  if (first === "" && last === "") return undefined;
  if (first === "") {
    // The last `last` bytes.
    const length = Math.min(Number(last), size);
    return length === 0 ? undefined : { start: size - length, end: size - 1 };
  }
  const start = Number(first);
  const end = last === "" ? size - 1 : Math.min(Number(last), size - 1);
  return start <= end && start < size ? { start, end } : undefined;
}
