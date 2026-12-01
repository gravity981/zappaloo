// A glow filter draws its sprite through a padded offscreen buffer every frame, which costs battery and makes a
// phone hot (6.2f.1f). So a glow runs only while its sprite is in the view or about to enter it, and, for a glow that
// is dark most of the time, only while it lights. Pure, so that tests can check the rule without Phaser or a browser.
import { isOutside, type Rect } from "./indicators.ts";

/** How far beyond the view a glow already runs, as a fraction of the view's width and height, on each side. */
export const GLOW_LEAD = 0.25;
/** The least distance beyond the view a glow already runs, in world pixels (covers the glow's own padding). */
export const MIN_GLOW_LEAD = 48;

/** The view widened on every side by the lead, so a glow is on before its sprite is seen. */
export function glowView(view: Rect): Rect {
  const lx = Math.max(MIN_GLOW_LEAD, view.width * GLOW_LEAD);
  const ly = Math.max(MIN_GLOW_LEAD, view.height * GLOW_LEAD);
  return {
    x: view.x - lx,
    y: view.y - ly,
    width: view.width + 2 * lx,
    height: view.height + 2 * ly,
  };
}

/** Whether the glow of a sprite with these bounds runs: it lights (`lit`) and is in or near the view. */
export function glowRuns(bounds: Rect, view: Rect, lit: boolean): boolean {
  return lit && !isOutside(bounds, glowView(view));
}
