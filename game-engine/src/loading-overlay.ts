// The "loading" overlay over the game while another map is built after a portal (GAME-30): the white screen of the
// portal stays, and on it sit the world's loading animation and the word for loading in a dark pill. The scene restarts
// for the new map, so the overlay belongs to the game, not to the scene: it is put up before the restart and taken
// down by the new scene when it is ready. The world's loading animation (MAP-29, GAME-50) is on the veil from the start
// and stays for at least two seconds, however quickly the map is ready: a map is built in one block that keeps the
// browser from running any timer, so the animation cannot wait for a slow load to show itself. The same block keeps
// a GIF from advancing (the main thread decodes it), so the animation is a stack of PNG frames whose opacity is
// animated: an opacity animation runs on the compositor thread and goes on while the main thread is busy (story 6.2f.1e).
import type Phaser from "phaser";
import { prefersReducedMotion } from "./atmosphere-plan.ts";

/** The loading animation of a world: the frames in order with the time each is shown, and the still image for `prefers-reduced-motion`. */
export interface LoadingArt {
  frames: { url: string; duration: number }[];
  still?: string;
}

/** What the veil shows: the frames of the animation, or the still image. */
export type LoadingPicture =
  | { kind: "animation"; frames: { url: string; duration: number }[] }
  | { kind: "still"; url: string };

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
): LoadingPicture | undefined {
  if (art === undefined || art.frames.length === 0) return undefined;
  if (!reducedMotion) return { kind: "animation", frames: art.frames };
  return art.still === undefined ? undefined : { kind: "still", url: art.still };
}

const preloaded = new Map<string, HTMLImageElement>();

/** Fetches the pictures ahead of time, so that they play the moment the veil is shown after a slow first portal. */
export function preloadLoadingArt(art: LoadingArt | undefined): void {
  const picture = chooseLoadingArt(art, prefersReducedMotion());
  if (picture === undefined || typeof Image === "undefined") return;
  const urls = picture.kind === "still" ? [picture.url] : picture.frames.map((frame) => frame.url);
  for (const url of urls) {
    if (preloaded.has(url)) continue;
    const image = new Image();
    image.src = url;
    preloaded.set(url, image);
  }
}

/**
 * The frames of an animation on top of each other (one grid cell), each shown for its time: the opacity of a frame is
 * 1 in its part of the cycle and 0 in the rest, with hard steps. Opacity is animated by the compositor, so the cycle
 * goes on while the main thread builds the map. One pixel of a frame is one CSS pixel; the frames are never scaled.
 */
function frameStack(frames: { url: string; duration: number }[]): HTMLElement {
  const stack = document.createElement("div");
  stack.setAttribute("data-testid", "map-loading-animation");
  stack.style.cssText = "display:grid;place-items:center";
  const total = frames.reduce((sum, frame) => sum + frame.duration, 0);
  let elapsed = 0;
  for (const frame of frames) {
    const picture = document.createElement("img");
    picture.src = frame.url;
    // The picture is decoration; the loading text is the status for assistive technology.
    picture.alt = "";
    picture.setAttribute("data-testid", "map-loading-frame");
    picture.style.cssText =
      "grid-area:1/1;max-width:none;image-rendering:pixelated;will-change:opacity;opacity:0";
    stack.append(picture);
    const start = elapsed / total;
    elapsed += frame.duration;
    const end = elapsed / total;
    // A hard step is two keyframes at the same offset, with the default easing. A `steps()` easing would be simpler,
    // but Safari on the iPhone then runs the animation on the main thread, where the map build stops it (measured on
    // the device, story 6.2f.1e); equal offsets stay on the compositor.
    const keyframes: Keyframe[] = [{ offset: 0, opacity: start === 0 ? 1 : 0 }];
    if (start > 0) keyframes.push({ offset: start, opacity: 0 }, { offset: start, opacity: 1 });
    if (end < 1) keyframes.push({ offset: end, opacity: 1 }, { offset: end, opacity: 0 });
    keyframes.push({ offset: 1, opacity: end < 1 ? 0 : 1 });
    // Where the browser cannot animate (an old one), the first frame stands.
    if (typeof picture.animate === "function") {
      picture.animate(keyframes, { duration: total, iterations: Infinity });
    } else if (start === 0) picture.style.opacity = "1";
  }
  return stack;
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
  const picture = chooseLoadingArt(art, prefersReducedMotion());
  if (picture?.kind === "animation") {
    column.prepend(frameStack(picture.frames));
  } else if (picture?.kind === "still") {
    const still = document.createElement("img");
    still.src = picture.url;
    still.alt = "";
    still.setAttribute("data-testid", "map-loading-animation");
    still.style.cssText = "max-width:none;image-rendering:pixelated";
    column.prepend(still);
  }
  overlays.set(game, {
    element,
    shownAt: Date.now(),
    hasArt: picture !== undefined,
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
