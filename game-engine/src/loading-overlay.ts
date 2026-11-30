// The grey "loading" overlay over the game while another map is built after a portal (GAME-30). The scene restarts
// for the new map, so the overlay belongs to the game, not to the scene: it is put up before the restart and taken
// down by the new scene when it is ready. The world's loading animation (MAP-29, GAME-50) fades in over the veil, but
// only when the loading has lasted longer than a second, so that a quick load leaves no flicker.
import type Phaser from "phaser";
import { prefersReducedMotion } from "./atmosphere-plan.ts";

/** The loading animation of a world: URLs of the GIF and of the still image for `prefers-reduced-motion`. */
export interface LoadingArt {
  animation?: string;
  still?: string;
}

/** The animation appears only when the loading has lasted this long (GAME-50). */
export const ANIMATION_DELAY_MS = 1000;

const overlays = new WeakMap<
  Phaser.Game,
  { element: HTMLElement; timer: number; delay: number | undefined }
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
 * Puts the overlay up over the game's canvas: a grey, desaturated veil with the host's word for loading, if it has
 * one. It fades in, so that a map that is ready within a frame or two leaves no flicker.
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
    "position:absolute;inset:0;z-index:6;display:grid;place-items:center;opacity:0;transition:opacity 150ms;" +
    "background:rgba(96,96,96,.7);-webkit-backdrop-filter:grayscale(1);backdrop-filter:grayscale(1);" +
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
  const delay =
    url === undefined
      ? undefined
      : window.setTimeout(() => {
          // The picture is decoration; the loading text is the status for assistive technology.
          const picture = document.createElement("img");
          picture.src = url;
          picture.alt = "";
          picture.setAttribute("data-testid", "map-loading-animation");
          picture.style.cssText =
            "max-width:min(300px,80%);height:auto;image-rendering:pixelated;opacity:0;transition:opacity 300ms";
          column.prepend(picture);
          requestAnimationFrame(() => {
            picture.style.opacity = "1";
          });
        }, ANIMATION_DELAY_MS);
  requestAnimationFrame(() => {
    element.style.opacity = "1";
  });
  overlays.set(game, {
    element,
    delay,
    timer: window.setTimeout(() => {
      hideLoadingOverlay(game);
    }, GIVE_UP_MS),
  });
}

/** Takes the overlay down, if it is up. */
export function hideLoadingOverlay(game: Phaser.Game): void {
  const overlay = overlays.get(game);
  if (overlay === undefined) return;
  window.clearTimeout(overlay.timer);
  if (overlay.delay !== undefined) window.clearTimeout(overlay.delay);
  overlay.element.remove();
  overlays.delete(game);
}
