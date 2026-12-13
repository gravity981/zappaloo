// The toast of a pickup (GAME-60, story 7.3e): the set's label, "Sammelobjekt gefunden" and "x von y gefunden". The
// game tells three moments of the pickup animation (GAME-47): the pickup (the picture starts to fly), the burst (the
// toast starts to fade, over one second) and the end of the animation (the toast is gone, as the card "Erfolg
// freigeschaltet" appears). The label and the numbers come from the server's answer of the find, which usually arrives
// well before the burst; the toast shows when it arrives. A find the server has not taken yet (offline) shows no toast,
// so that no number is wrong. With reduced motion the toast shows with the answer and goes after 2.6 seconds, without a
// fade. A new find replaces an open toast.
import type { CollectSet } from "@zappaloo/shared";

/** How long the toast stays with reduced motion (GAME-60). */
export const TOAST_REDUCED_MS = 2600;

export interface PickupToastState {
  set: CollectSet;
  /** The item has burst: the toast fades out over one second (CSS). */
  fading: boolean;
}

export class PickupToasts {
  readonly #show: (state: PickupToastState | null) => void;
  readonly #reduced: () => boolean;
  /** The find (`<map>/<object>`) whose animation runs; a new find replaces it. */
  #current: string | undefined;
  #burst = false;
  #set: CollectSet | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(show: (state: PickupToastState | null) => void, reduced: () => boolean) {
    this.#show = show;
    this.#reduced = reduced;
  }

  /** The player picked the item up and its picture starts to fly. */
  started(key: string): void {
    this.#clear();
    this.#current = key;
    this.#burst = false;
    this.#set = undefined;
    this.#show(null);
  }

  /** The server answered the find with its set. Too late (the animation is over) or for an older find: ignored. */
  answered(key: string, set: CollectSet): void {
    if (key !== this.#current) return;
    this.#set = set;
    this.#show({ set, fading: this.#burst });
    if (this.#reduced()) {
      this.#timer = setTimeout(() => {
        this.#finish();
      }, TOAST_REDUCED_MS);
    }
  }

  /** The item bursts: the toast fades out. Not told with reduced motion. */
  burst(key: string): void {
    if (key !== this.#current || this.#reduced()) return;
    this.#burst = true;
    if (this.#set !== undefined) this.#show({ set: this.#set, fading: true });
  }

  /** The pickup animation is over: the toast is gone. With reduced motion its own timer ends it. */
  ended(key: string): void {
    if (key !== this.#current || this.#reduced()) return;
    this.#finish();
  }

  /** The game is gone: nothing is left to show. */
  stop(): void {
    this.#finish();
  }

  #finish(): void {
    this.#clear();
    this.#current = undefined;
    this.#set = undefined;
    this.#show(null);
  }

  #clear(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
  }
}
