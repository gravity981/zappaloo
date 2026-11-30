// The "loading" overlay over the game while another map is built after a portal (GAME-30): the white screen of the
// portal stays, and on it sit the world's loading animation and the word for loading in a dark pill. The scene restarts
// for the new map, so the overlay belongs to the game, not to the scene: it is put up before the restart and taken
// down by the new scene when it is ready. The world's loading animation (MAP-29, GAME-50) is on the veil from the start
// and stays for at least two seconds, however quickly the map is ready: a map is built in one block that keeps the
// browser from running any timer, so the animation cannot wait for a slow load to show itself.
import type Phaser from "phaser";
import { prefersReducedMotion } from "./atmosphere-plan.ts";

/** The loading animation of a world: URLs of the GIF and of the still image for `prefers-reduced-motion`. */
export interface LoadingArt {
  animation?: string;
  still?: string;
}

/** The veil with the loading animation stays up at least this long, so that the animation is seen (GAME-50). */
export const MIN_SHOWN_MS = 2000;

const overlays = new WeakMap<
  Phaser.Game,
  { element: HTMLElement; timer: number; shownAt: number; hasArt: boolean }
>();

/**
 * The picture to show: the animation, or, when the guest prefers reduced motion, the still image. Without the
 * animation there is nothing to show, because the still image is only a stand-in for it.
 */
export function chooseLoadingArt(
  art: LoadingArt | undefined,
  reducedMotion: boolean,
): string | undefined {
  if (art?.animation === undefined) return undefined;
  return reducedMotion ? art.still : art.animation;
}

const preloaded = new Map<string, HTMLImageElement>();

/** Fetches the picture ahead of time, so that it plays the moment it is shown after a slow first portal. */
export function preloadLoadingArt(art: LoadingArt | undefined): void {
  const url = chooseLoadingArt(art, prefersReducedMotion());
  if (url === undefined || preloaded.has(url) || typeof Image === "undefined") return;
  const image = new Image();
  image.src = url;
  preloaded.set(url, image);
}

/** An overlay that is still up after this long is taken down, so that a failed load cannot leave the game covered. */
const GIVE_UP_MS = 20_000;

/**
 * Puts the overlay up over the game's canvas: the host's word for loading, if it has one, in a dark pill, and the
 * world's loading animation above it, on the white screen of the portal (GAME-30). It has no background of its own. It
 * is there at once, because a map that is built in one slow block gives the browser no frame to fade it in.
 */
export function showLoadingOverlay(
  game: Phaser.Game,
  text: string | undefined,
  art?: LoadingArt,
): void {
  const parent = game.canvas.parentElement;
  if (parent === null || overlays.has(game)) return;
  if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
  const element = document.createElement("div");
  element.setAttribute("data-testid", "map-loading");
  element.setAttribute("role", "status");
  element.style.cssText =
    "position:absolute;inset:0;z-index:6;display:grid;place-items:center;" +
    "color:#fff;font:600 14px system-ui,sans-serif";
  const column = document.createElement("div");
  column.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px";
  element.append(column);
  if (text !== undefined && text !== "") {
    const label = document.createElement("span");
    label.textContent = text;
    label.style.cssText = "padding:6px 14px;border-radius:999px;background:rgba(20,20,20,.75)";
    column.append(label);
  }
  parent.append(element);
  const url = chooseLoadingArt(art, prefersReducedMotion());
  if (url !== undefined) {
    // The picture is decoration; the loading text is the status for assistive technology.
    const picture = document.createElement("img");
    picture.src = url;
    picture.alt = "";
    picture.setAttribute("data-testid", "map-loading-animation");
    // One pixel of the image is one CSS pixel: the picture is never scaled.
    picture.style.cssText = "max-width:none;image-rendering:pixelated";
    column.prepend(picture);
  }
  overlays.set(game, {
    element,
    shownAt: Date.now(),
    hasArt: url !== undefined,
    timer: window.setTimeout(() => {
      hideLoadingOverlay(game);
    }, GIVE_UP_MS),
  });
}

/**
 * How long the veil still has to stay up before the map may be shown: the rest of the two seconds when it carries the
 * loading animation, nothing otherwise (a veil without a picture goes as soon as the map is ready, as GAME-30 says).
 */
export function loadingOverlayWait(game: Phaser.Game): number {
  const overlay = overlays.get(game);
  if (!overlay?.hasArt) return 0;
  return Math.max(0, MIN_SHOWN_MS - (Date.now() - overlay.shownAt));
}

/**
 * Runs the callback once the browser has painted what was changed before the call. A map is built in one block that
 * keeps the browser from painting, so the veil has to be on the screen before that block starts (GAME-30, GAME-50):
 * the callback runs after two frames, or after a quarter of a second in a page that is not drawn (a hidden tab gets no
 * frames), whichever comes first.
 */
export function afterPaint(callback: () => void): void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    callback();
  };
  requestAnimationFrame(() => {
    requestAnimationFrame(run);
  });
  window.setTimeout(run, 250);
}

/** Takes the overlay down, if it is up. */
export function hideLoadingOverlay(game: Phaser.Game): void {
  const overlay = overlays.get(game);
  if (overlay === undefined) return;
  window.clearTimeout(overlay.timer);
  overlay.element.remove();
  overlays.delete(game);
}
