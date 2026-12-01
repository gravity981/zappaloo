// The culling of the map's object pictures (6.2f.1f). Phaser draws every game object every frame, also far outside the
// view: each picture is transformed and sent to the batch, about 10 ms of the render call on the iPhone with the
// 450 – 640 pictures of a map. This leaves a picture out of the main camera, by its camera filter, while it is not in
// or near the view; its own visibility stays as the game sets it (a collected object, the development switches). The
// lead is the one of the glows, so a picture is drawn before it scrolls in. Free of Phaser, so that it can be tested.
import { glowView } from "./glow-culling.ts";
import { isOutside, type Rect } from "./indicators.ts";

/** The part of a game object that the culling sets: Phaser leaves it out of every camera whose id bit is set here. */
export interface CullTarget {
  cameraFilter: number;
}

function sameRect(a: Rect | undefined, b: Rect): boolean {
  return a?.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** The pictures of a map with the bounds they had when the map was built, in world pixels. */
export class ViewCuller<T extends CullTarget> {
  #entries: { target: T; bounds: Rect }[] = [];
  #view: Rect | undefined;
  #drawn = 0;

  /**
   * Adds a picture with its bounds. The bounds are kept: a picture that bobs moves by a few pixels, which the lead
   * covers; the pictures do not travel (a pickup flies a copy of its picture).
   */
  add(target: T, bounds: Rect): void {
    this.#entries.push({ target, bounds: { ...bounds } });
    this.#view = undefined;
  }

  /** How many pictures the last update left in the view. */
  get drawn(): number {
    return this.#drawn;
  }

  /** How many pictures the culling looks after. */
  get total(): number {
    return this.#entries.length;
  }

  /**
   * Leaves every picture that is not in or near `view` out of the camera with the id bit `camera`, and lets every other
   * one in. Only when the view moved or changed its size, or with `force`; `enabled: false` lets every picture in.
   */
  update(view: Rect, camera: number, options: { force?: boolean; enabled?: boolean } = {}): void {
    const enabled = options.enabled ?? true;
    if (options.force !== true && sameRect(this.#view, view)) return;
    this.#view = { ...view };
    const lead = glowView(view);
    let drawn = 0;
    for (const { target, bounds } of this.#entries) {
      const shown = !enabled || !isOutside(bounds, lead);
      target.cameraFilter = shown ? target.cameraFilter & ~camera : target.cameraFilter | camera;
      if (shown) drawn += 1;
    }
    this.#drawn = drawn;
  }
}
