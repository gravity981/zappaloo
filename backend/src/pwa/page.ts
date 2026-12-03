// The page the server sends for every navigation (WEB-16; sw-architecture.md 19.5).
//
// A messenger that shows a link preview does not run scripts, so the event's name and its app
// icon are written into the HTML before it leaves the server. Only what is already public
// (the manifest, PWA-01) is written: no description, no other data. The running app keeps
// setting the title itself (AppTitle.tsx).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { EventResponse } from "@zappaloo/shared";
import { shortName } from "./app-icons.ts";

const DEFAULT_NAME = "Zappaloo";
/** The 512-pixel app icon is the preview's picture; the size tags let a messenger lay out the card before it loads the image. */
const ICON_PATH = "/app-icons/icon-512.png";
const ICON_SIZE = 512;

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * `index.html` with the event's name in the title tags and the Open Graph tags that make the
 * link preview. `origin` is the public address of the installation (scheme and host of the request).
 */
export function renderPage(template: string, event: EventResponse, origin: string): string {
  const name = escapeHtml(event.name ?? DEFAULT_NAME);
  const homeName = escapeHtml(event.appName ?? shortName(event.name ?? DEFAULT_NAME));
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${name}" />`,
    `<meta property="og:image" content="${escapeHtml(origin + ICON_PATH)}" />`,
    `<meta property="og:image:width" content="${String(ICON_SIZE)}" />`,
    `<meta property="og:image:height" content="${String(ICON_SIZE)}" />`,
  ].join("\n    ");
  // Replacement functions: a name that contains "$&" must not be read as a pattern.
  return template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${name}</title>`)
    .replace(
      /(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]*(")/,
      (_match, before: string, after: string) => `${before}${homeName}${after}`,
    )
    .replace("</head>", () => `    ${tags}\n  </head>`);
}

/** Reads `index.html` per request, so a rebuilt frontend is served without a restart. */
export async function readTemplate(frontendDir: string): Promise<string> {
  return readFile(join(frontendDir, "index.html"), "utf8");
}
