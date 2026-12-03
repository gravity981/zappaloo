// The joystick over the game canvas (GAME-53, story 6.4m, mock "Joystick"): a translucent dark ring with a white border
// in the family of the game's boxes (GAME-14), a lighter knob, centred where the finger went down. It takes no press.
import type { Point } from "./geometry.ts";
import { JOYSTICK_KNOB_PX, JOYSTICK_RING_PX } from "./steering.ts";

const FADE_MS = 120;

export class JoystickLayer {
  readonly #ring: HTMLDivElement;
  readonly #knob: HTMLDivElement;

  constructor(parent: HTMLElement) {
    if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
    const half = JOYSTICK_RING_PX / 2;
    const ring = document.createElement("div");
    ring.setAttribute("data-testid", "joystick");
    ring.setAttribute("aria-hidden", "true");
    ring.style.cssText =
      `position:absolute;left:0;top:0;z-index:7;box-sizing:border-box;width:${String(JOYSTICK_RING_PX)}px;` +
      `height:${String(JOYSTICK_RING_PX)}px;margin:-${String(half)}px 0 0 -${String(half)}px;border-radius:50%;` +
      "border:2px solid #fff;background:rgba(18,18,18,.45);backdrop-filter:blur(4px);pointer-events:none;" +
      "opacity:0;touch-action:none;" +
      `transition:opacity ${String(prefersReducedMotion() ? 0 : FADE_MS)}ms`;
    const knob = document.createElement("div");
    const k = JOYSTICK_KNOB_PX / 2;
    knob.style.cssText =
      `position:absolute;left:50%;top:50%;width:${String(JOYSTICK_KNOB_PX)}px;height:${String(JOYSTICK_KNOB_PX)}px;` +
      `margin:-${String(k)}px 0 0 -${String(k)}px;border-radius:50%;box-sizing:border-box;border:2px solid #fff;` +
      "background:rgba(255,255,255,.8);box-shadow:0 1px 4px rgba(0,0,0,.35)";
    ring.append(knob);
    parent.append(ring);
    this.#ring = ring;
    this.#knob = knob;
  }

  /** Shows the joystick with its middle at `centre` (CSS pixels of the canvas) and the knob `knob` away from it. */
  show(centre: Point, knob: Point): void {
    this.#ring.style.transform = `translate(${String(Math.round(centre.x))}px, ${String(Math.round(centre.y))}px)`;
    this.#knob.style.transform = `translate(${String(Math.round(knob.x))}px, ${String(Math.round(knob.y))}px)`;
    this.#ring.style.opacity = "1";
    this.#ring.setAttribute("data-shown", "true");
  }

  hide(): void {
    this.#ring.style.opacity = "0";
    this.#ring.removeAttribute("data-shown");
  }

  destroy(): void {
    this.#ring.remove();
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
