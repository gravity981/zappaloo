// The toast of a pickup (GAME-60): the set's title (or, for a set left out of the discoveries, its quest's), the muted
// text "Sammelobjekt gefunden" and a badge with the numbers. The game tells two moments of the pickup (GAME-47): the
// pickup (the picture starts to fly) and the end of the animation. The title and the numbers come from the server's
// answer of the find, which usually arrives well before the end; the toast shows when it arrives, stays at least three
// seconds and then until the guest taps it or a new find replaces it. An answer after the end of the animation (a find
// sent again later) shows no toast, so that none appears out of the blue. A find the server has not taken yet
// (offline) shows none either. The card "Erfolg freigeschaltet" waits until the toast is closed (ACH-04), so the
// toast tells when it closes. It does not animate, so reduced motion changes nothing.
import type { CollectSet } from "@zappaloo/shared";

/** How long a tap on the toast does nothing after it shows (GAME-60). */
export const TOAST_MIN_MS = 3000;

export interface PickupToastState {
  set: CollectSet;
}

export class PickupToasts {
  readonly #show: (state: PickupToastState | null) => void;
  readonly #closed: (key: string) => void;
  /** The find (`<map>/<object>`) whose toast is open or may still show; a new find replaces it. */
  #current: string | undefined;
  /** The animation of the current find is over: a late answer shows no toast. */
  #over = false;
  #open = false;
  /** The toast has been shown for its first three seconds: a tap closes it. */
  #ready = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** `closed` is called with the find's key when its toast closes (by a tap or a new find), not when the game stops. */
  constructor(show: (state: PickupToastState | null) => void, closed: (key: string) => void) {
    this.#show = show;
    this.#closed = closed;
  }

  /** The player picked the item up and its picture starts to fly: an open toast is replaced. */
  started(key: string): void {
    this.#close();
    this.#current = key;
    this.#over = false;
  }

  /**
   * The server answered the find with its set. Returns whether the toast shows: not for an older find or an answer
   * after the end of the animation.
   */
  answered(key: string, set: CollectSet): boolean {
    if (key !== this.#current || this.#over || this.#open) return false;
    this.#open = true;
    this.#ready = false;
    this.#timer = setTimeout(() => {
      this.#ready = true;
    }, TOAST_MIN_MS);
    this.#show({ set });
    return true;
  }

  /** The pickup animation is over: an answer after it shows no toast. The toast itself stays. */
  ended(key: string): void {
    if (key === this.#current) this.#over = true;
  }

  /** The guest tapped the toast: it closes, but not in its first three seconds. */
  tap(): void {
    if (this.#open && this.#ready) this.#close();
  }

  /** The game is gone: nothing is left to show, and nobody is told. */
  stop(): void {
    this.#clear();
    this.#open = false;
    this.#current = undefined;
    this.#show(null);
  }

  #close(): void {
    const key = this.#current;
    const wasOpen = this.#open;
    this.#clear();
    this.#open = false;
    this.#ready = false;
    if (!wasOpen) return;
    this.#show(null);
    if (key !== undefined) this.#closed(key);
  }

  #clear(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
  }
}
