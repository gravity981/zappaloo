// The speech bubbles of one map: the guest figures, the NPCs and the objects with a greeting together (PRES-10,
// GAME-37): which of them has an open bubble. Only one bubble is open at a time, the nearest. While the guest dialogue
// of a figure is open (story 6.4h) its bubble is gone and no other opens; the figure keeps standing. The crowds say what
// they have, as participants, once a frame; the board decides, and draws the bubble over the canvas.
import { BubbleLayer, type BubbleView } from "./bubble-layer.ts";
import {
  bubbleHeight,
  bubbleWidth,
  BUBBLE_SWITCH_MARGIN_TILES,
  chooseBubbles,
  greetingBubbleSize,
  isNear,
  placeBubble,
  type BubbleCandidate,
  type BubbleContent,
  type OpenBubble,
} from "./bubble.ts";
import type { Point } from "./geometry.ts";

/** What the board needs to draw the speech bubbles over the canvas (PRES-10). */
export interface BubbleSetup {
  /** The element the bubbles are put in: the parent of the canvas. */
  parent: HTMLElement;
  /** The greeting of a guest who wrote none. */
  defaultGreeting?: string | undefined;
  /** A point of the map in the game view, in CSS pixels, and the size of the view. */
  project: (world: Point) => Point;
  viewSize: () => { width: number; height: number };
  /** The height of what covers the top of the view, in CSS pixels; bubbles stay below it. */
  topInset?: () => number;
}

/** A figure that can have a bubble this frame. */
export interface BubbleParticipant {
  /** A key that stays the same for the figure: a guest's id, `npc:<name>` for an NPC, `object:<name>` for an object. */
  id: string;
  /** The distance of the figure from the player, in map pixels. */
  distance: number;
  /** The top of the figure's head in the map's pixel space, which the tail points to. */
  head: Point;
  content: BubbleContent;
  /** The address of the picture of the circle; without one it shows the initials. A compact bubble has none. */
  photo?: string | undefined;
  /** The bubble opens within this many tile widths (default 0.8; a greeting 2) and closes beyond `closeTiles` (1.1; 2.25). */
  openTiles?: number;
  closeTiles?: number;
  /**
   * What a tap or click on the bubble does: a guest's opens the guest dialogue, an NPC's or object's with an action
   * walks there and runs it. Without it a tap does nothing.
   */
  onTap?: () => void;
}

interface State {
  open: boolean;
}

export class BubbleBoard {
  readonly #layer: BubbleLayer;
  readonly #setup: BubbleSetup;
  readonly #tileWidth: number;
  readonly #states = new Map<string, State>();
  readonly #taps = new Map<string, () => void>();
  #dialogue: string | undefined;
  /** The open bubble and when it opened (decision 10 of epic 7.2). */
  #current: OpenBubble | undefined;

  constructor(setup: BubbleSetup, tileWidth: number) {
    this.#setup = setup;
    this.#tileWidth = tileWidth;
    this.#layer = new BubbleLayer(setup.parent, {
      onTap: (id) => {
        this.#taps.get(id)?.();
      },
    });
  }

  #state(id: string): State {
    let state = this.#states.get(id);
    if (state === undefined) {
      state = { open: false };
      this.#states.set(id, state);
    }
    return state;
  }

  /** Whether a figure's bubble is open now (test hook). */
  isOpen(id: string): boolean {
    return this.#states.get(id)?.open ?? false;
  }

  /** Whether the guest dialogue of this figure is open: its bubble is gone and the figure stands (story 6.4h). */
  isTalking(id: string): boolean {
    return this.#dialogue === id;
  }

  /** The host shows the guest dialogue of this figure, or none (`undefined`). */
  setDialogue(id: string | undefined): void {
    this.#dialogue = id;
  }

  /** The default greeting of a guest who wrote none. */
  get defaultGreeting(): string | undefined {
    return this.#setup.defaultGreeting;
  }

  /** Hides all bubbles, as while a page is open above the game (GAME-11), or shows those of the last update again. */
  setHidden(hidden: boolean): void {
    this.#layer.setHidden(hidden);
  }

  destroy(): void {
    this.#layer.destroy();
  }

  /**
   * One frame: the bubble of the figure the player is close to, the nearest. Returns the ids of the open bubbles; a
   * figure with an open bubble stands still and faces the player. While a guest dialogue is open, no bubble is drawn and
   * only its figure is returned. `now` is the clock in milliseconds and `moving` whether the player walks: an open
   * bubble stays with its figure and open at least 3 seconds (GAME-37, decision 10 of epic 7.2).
   */
  update(participants: readonly BubbleParticipant[], now: number, moving = false): Set<string> {
    const setup = this.#setup;
    const view = setup.viewSize();
    const maxWidth = bubbleWidth(view.width);
    const known = new Set(participants.map((item) => item.id));
    for (const id of this.#states.keys()) if (!known.has(id)) this.#states.delete(id);
    if (this.#current !== undefined && !known.has(this.#current.id)) this.#current = undefined;
    this.#taps.clear();
    if (this.#dialogue !== undefined && !known.has(this.#dialogue)) this.#dialogue = undefined;
    const places = new Map<string, ReturnType<BubbleBoard["place"]>>();
    const candidates: BubbleCandidate[] = [];
    for (const item of participants) {
      const state = this.#state(item.id);
      if (item.onTap !== undefined) this.#taps.set(item.id, item.onTap);
      const near = isNear(
        item.distance,
        this.#tileWidth,
        state.open,
        item.openTiles,
        item.closeTiles,
      );
      // The open bubble is placed even beyond its range: it may stay open for its minimum time.
      if (near) candidates.push({ id: item.id, distance: item.distance });
      if (near || item.id === this.#current?.id) {
        places.set(item.id, this.place(item, maxWidth, view));
      }
    }
    // The walk counts for the open bubble until it closes or moves on, also once the player stands again (story 7.2i).
    if (moving && this.#current !== undefined)
      this.#current = { ...this.#current, playerMoved: true };
    const talking = this.#dialogue;
    const choice = {
      current: this.#current,
      now,
      moving,
      margin: BUBBLE_SWITCH_MARGIN_TILES * this.#tileWidth,
    };
    const shown = new Set(talking === undefined ? chooseBubbles(candidates, choice) : [talking]);
    const [first] = shown;
    if (talking !== undefined || first === undefined) this.#current = undefined;
    else if (this.#current?.id !== first) this.#current = { id: first, openedAt: now };
    for (const [id, state] of this.#states) state.open = talking === undefined && shown.has(id);
    if (talking !== undefined) {
      this.#layer.update([]);
      return shown;
    }
    this.#layer.update(
      participants.flatMap((item) => {
        const place = places.get(item.id);
        if (!shown.has(item.id) || place === undefined) return [];
        const view: BubbleView = {
          id: item.id,
          name: item.content.name,
          badge: item.content.badge,
          greeting: item.content.greeting,
          line: item.content.line,
          photo: item.photo,
          compact: place.compact,
          x: place.x,
          y: place.y,
          width: place.width,
          height: place.height,
          maxWidth,
          tail: place.tail,
        };
        return [view];
      }),
    );
    return shown;
  }

  /** Where a bubble stands in the view, and how big it is: a greeting bubble is as small as its text allows. */
  place(item: BubbleParticipant, width: number, view: { width: number; height: number }) {
    const projected = this.#setup.project(item.head);
    const greeting = item.content.compact === true ? item.content.greeting : undefined;
    const size =
      greeting === undefined
        ? { width, height: bubbleHeight(item.content, width) }
        : greetingBubbleSize(greeting, view.width);
    // A greeting bubble replaces the label of its figure while it is open (GAME-41), so it stands on the figure itself.
    const anchor = projected;
    return {
      ...placeBubble(anchor, size, view, this.#setup.topInset?.() ?? 0),
      ...size,
      compact: greeting !== undefined,
    };
  }
}
