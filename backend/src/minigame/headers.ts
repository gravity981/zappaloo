// The headers of a minigame's files (sw-architecture.md 4.2, MG-18). The game runs in a frame without an origin
// (`sandbox="allow-scripts"`): the browser loads its files cross-origin, so they carry `Access-Control-Allow-Origin: *`.
// An HTML or SVG file also carries the Content Security Policy of `@zappaloo/shared`, which the game preview sends too.
import { mediaTypeOf, minigameFolderCsp, needsMinigameCsp } from "@zappaloo/shared";

export { mediaTypeOf };

/** The Content Security Policy of a game's HTML (MG-18): the folder of its import is its own. */
export function minigameCsp(origin: string, id: string, importId: string): string {
  return minigameFolderCsp(origin, `/minigames/${id}/${importId}/`);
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
    ...(needsMinigameCsp(type)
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
