// The speech bubbles (PRES-10, GAME-37; sw-architecture.md 3.6): when a bubble opens and closes, where it is placed in
// the view, how big a greeting bubble is, and which bubble is shown: only one at a time. The layout is computed here
// without a browser, like the edge indicators (indicators.ts); bubble-layer.ts only puts the HTML in place.
import type { Point } from "./geometry.ts";

/** A guest figure's bubble opens when the player is this close, in tile widths (decided 2026-11-18). */
export const BUBBLE_OPEN_TILES = 0.8;
/** An open bubble closes when the player is further away than this, so that it does not flicker at the edge. */
export const BUBBLE_CLOSE_TILES = 1.1;
/**
 * The greeting of an object or NPC opens its bubble when the player is within 2 tile widths, and it closes beyond 2.25
 * (GAME-37). It was 4 and 4.5 (decided 2026-11-19, epic 6.1), and was halved on 2026-11-20 at the project owner's
 * request. The closing distance keeps the ratio of the two (4.5 : 4).
 */
export const GREETING_BUBBLE_OPEN_TILES = 2;
export const GREETING_BUBBLE_CLOSE_TILES = 2.25;

/** The width of a bubble in CSS pixels (the mock's): wider on a phone. */
export const BUBBLE_WIDTH = 214;
export const BUBBLE_WIDTH_PHONE = 240;
const PHONE_VIEW = 520;
/** The gap between a bubble's tail and the figure, and the least space to the edges of the view. */
export const BUBBLE_GAP = 8;
export const BUBBLE_MARGIN = 8;

export const bubbleWidth = (viewWidth: number): number =>
  viewWidth < PHONE_VIEW ? BUBBLE_WIDTH_PHONE : BUBBLE_WIDTH;

/** Whether a guest at `distance` (map pixels) has an open bubble: it opens within 0.8 tile widths and stays until 1.1. */
export function isNear(
  distance: number,
  tileWidth: number,
  wasOpen: boolean,
  openTiles = BUBBLE_OPEN_TILES,
  closeTiles = BUBBLE_CLOSE_TILES,
): boolean {
  return distance <= (wasOpen ? closeTiles : openTiles) * tileWidth;
}

/**
 * What a bubble shows; the height is estimated from the text, because the layout runs without a browser. A `compact`
 * bubble (the greeting of an object or NPC) shows the greeting only: no picture, no name, no badge, and it is as small
 * as the text allows; `name` is then what a screen reader calls it.
 */
export interface BubbleContent {
  name: string;
  badge?: string | undefined;
  greeting?: string | undefined;
  line?: string | undefined;
  compact?: boolean | undefined;
}

/** The width of one character of a greeting (12 px), estimated, the padding and border of a compact bubble, one line. */
const GREETING_CHAR_WIDTH = 6.4;
const GREETING_PAD_X = 24;
const GREETING_PAD_Y = 16;
const GREETING_LINE = 16;

/**
 * The size of a compact bubble: as wide as its greeting needs up to the width of a bubble, and as high as the rows of
 * text need. The text is all there is in it, so it is as small as possible.
 */
export function greetingBubbleSize(
  greeting: string,
  viewWidth: number,
): { width: number; height: number } {
  const wanted = Array.from(greeting).length * GREETING_CHAR_WIDTH;
  const width = Math.min(bubbleWidth(viewWidth), Math.ceil(wanted) + GREETING_PAD_X);
  const rows = Math.max(1, Math.ceil(wanted / Math.max(1, width - GREETING_PAD_X)));
  return { width, height: rows * GREETING_LINE + GREETING_PAD_Y };
}

/** The estimated height of a bubble in CSS pixels, from its lines of text (at least the picture's height). */
export function bubbleHeight(content: BubbleContent, width: number): number {
  const chars = Math.max(10, Math.floor((width - 20 - 40 - 10) / 6.2));
  const rows = (text: string | undefined) =>
    text === undefined || text === "" ? 0 : Math.ceil(text.length / chars);
  const lines =
    1 + (content.badge === undefined ? 0 : 1) + rows(content.greeting) + rows(content.line);
  return Math.max(40, lines * 17) + 24;
}

export interface BubblePlace {
  /** The top left corner in the game view, in CSS pixels. */
  x: number;
  y: number;
  /** Where the tail points to, from the left edge of the bubble, so that it still points at the figure at the edges. */
  tail: number;
}

/**
 * Where a bubble stands: centred above `anchor` (the top of the figure's head in the view), moved sideways to stay
 * inside the view, and not above its top edge (`top`, e.g. below the game bar).
 */
export function placeBubble(
  anchor: Point,
  size: { width: number; height: number },
  view: { width: number; height: number },
  top = 0,
): BubblePlace {
  const left = BUBBLE_MARGIN;
  const right = Math.max(left, view.width - BUBBLE_MARGIN - size.width);
  const x = Math.min(right, Math.max(left, anchor.x - size.width / 2));
  const y = Math.max(top + BUBBLE_MARGIN, anchor.y - BUBBLE_GAP - size.height);
  const tail = Math.min(size.width - 16, Math.max(16, anchor.x - x));
  return { x, y, tail };
}

export interface BubbleCandidate {
  id: string;
  /** The distance of the figure from the player in map pixels. */
  distance: number;
}

/** An open bubble stays open at least this long, in milliseconds, whatever else happens (GAME-37, decision 10 of epic 7.2). */
export const BUBBLE_MIN_OPEN_MS = 3000;
/**
 * Once the player has walked since the bubble opened, it moves to another figure only when that one is nearer by this
 * many tile widths.
 */
export const BUBBLE_SWITCH_MARGIN_TILES = 0.5;

/** What is known of the open bubble: its figure and when it opened (milliseconds, the clock of `now`). */
export interface OpenBubble {
  id: string;
  openedAt: number;
  /**
   * Whether the player has walked since it opened. Then the margin rule applies also once they stand again, so that a
   * short walk to a nearer figure, inside the minimum time, still hands the bubble over when they stop (decided
   * 2026-12-11, story 7.2i); a bubble opened while the player stood and only figures moved stays with its figure.
   */
  playerMoved?: boolean;
}

export interface BubbleChoice {
  /** The open bubble of the last frame, if any. */
  current?: OpenBubble | undefined;
  now: number;
  /** Whether the player walks this frame. */
  moving: boolean;
  /** The margin in map pixels (half a tile width) by which another figure must be nearer to take the bubble while walking. */
  margin: number;
}

/**
 * The bubble to show (GAME-37, decisions 4 of epic 6.1 and 10 of epic 7.2): exactly one at a time. `candidates` are the
 * figures whose range the player is in; the input order does not matter. An open bubble stays with its figure while
 * the player stands still and has not walked since it opened (until the figure leaves `candidates`, i.e. is beyond its
 * close range); once the player walks, or has walked since it opened, it moves only to a figure nearer by `margin`. It stays open at least `BUBBLE_MIN_OPEN_MS`, even when its figure
 * is no candidate any more; the caller then still has to place it. Otherwise the nearest candidate's. None: no bubble.
 */
export function chooseBubbles(
  candidates: readonly BubbleCandidate[],
  choice?: BubbleChoice,
): string[] {
  let nearest: BubbleCandidate | undefined;
  for (const candidate of candidates) {
    if (nearest === undefined || candidate.distance < nearest.distance) nearest = candidate;
  }
  const current = choice?.current;
  if (choice === undefined || current === undefined) {
    return nearest === undefined ? [] : [nearest.id];
  }
  if (choice.now - current.openedAt < BUBBLE_MIN_OPEN_MS) return [current.id];
  const own = candidates.find((candidate) => candidate.id === current.id);
  if (own === undefined || nearest === undefined) return nearest === undefined ? [] : [nearest.id];
  const walked = choice.moving || current.playerMoved === true;
  if (nearest.id !== own.id && walked && nearest.distance <= own.distance - choice.margin) {
    return [nearest.id];
  }
  return [own.id];
}
