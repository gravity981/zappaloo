// The headers of a minigame's files (sw-architecture.md 4.2, MG-18), shared by the platform and the game preview, so a
// game meets the same policy in both (story 7e). The game runs in a frame without an origin (`sandbox="allow-scripts"`):
// an HTML or SVG file carries a Content Security Policy that allows the game nothing but the files of its own folder,
// the SDK script, and `blob:` and `data:` URLs, which engines need for decoded pictures and sounds.
import { MINIGAME_SDK_VERSIONS, minigameSdkPath } from "./minigame.ts";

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
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  return MEDIA_TYPES[extension] ?? "application/octet-stream";
}

/** Whether a file of this media type carries the Content Security Policy (a page or a picture that can run script). */
export function needsMinigameCsp(mediaType: string): boolean {
  return mediaType.startsWith("text/html") || mediaType.startsWith("image/svg");
}

/**
 * The Content Security Policy of a game's HTML (MG-18). `origin` is the origin the page is served from and `folder`
 * the path of the game's own files (ending in `/`), so a game cannot reach the platform's API or another game's files.
 */
export function minigameFolderCsp(origin: string, folder: string): string {
  const own = `${origin}${folder}`;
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
