// The toast of a pickup (GAME-60): the set's title (or, for a set left out of the discoveries, its quest's), the muted
// text "Sammelobjekt gefunden" and a badge with the numbers. The game tells two moments of the pickup (GAME-47): the
// pickup (the picture starts to fly) and the end of the animation. The title and the numbers come from the server's
// answer of the find, which usually arrives well before the end; the toast shows when it arrives, stays five seconds,
// then fades out over one second and is gone. A tap on it (or a key, see PickupToast) closes it at once, and a new find
// replaces it. An answer after the end of the animation (a find sent again later) shows no toast, so that none appears
// out of the blue. A find the server has not taken yet (offline) shows none either. The card "Erfolg freigeschaltet"
// waits until the toast is closed (ACH-04), so the toast tells when it closes. With reduced motion the stylesheet
// leaves out the fade: the toast stays as it is for that second.
import type { CollectSet } from "@zappaloo/shared";

/** How long the toast shows before it fades out (GAME-60, review of epic 7.4). */
export const TOAST_SHOW_MS = 5000;
/** How long it fades out; it is gone after it (the stylesheet's animation lasts as long). */
export const TOAST_FADE_MS = 1000;

export interface PickupToastState {
  set: CollectSet;
  /** The toast fades out: its last second. */
  fading: boolean;
}

export class PickupToasts {
  readonly #show: (state: PickupToastState | null) => void;
  readonly #closed: (key: string) => void;
  /** The find (`<map>/<object>`) whose toast is open or may still show; a new find replaces it. */
  #current: string | undefined;
  /** The animation of the current find is over: a late answer shows no toast. */
  #over = false;
  #open = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** `closed` is called with the find's key when its toast closes (by itself, a tap or a new find), not when the game stops. */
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
    this.#show({ set, fading: false });
    this.#timer = setTimeout(() => {
      this.#show({ set, fading: true });
      this.#timer = setTimeout(() => {
        this.#close();
      }, TOAST_FADE_MS);
    }, TOAST_SHOW_MS);
    return true;
  }

  /** The pickup animation is over: an answer after it shows no toast. The toast itself stays. */
  ended(key: string): void {
    if (key === this.#current) this.#over = true;
  }

  /** The guest tapped the toast (or closed it with a key): it closes at once. */
  tap(): void {
    if (this.#open) this.#close();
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
    if (!wasOpen) return;
    this.#show(null);
    if (key !== undefined) this.#closed(key);
  }

  #clear(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
  }
}
