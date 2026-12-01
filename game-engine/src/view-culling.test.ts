import { describe, expect, it } from "vitest";
import { MIN_GLOW_LEAD } from "./glow-culling.ts";
import { ViewCuller } from "./view-culling.ts";

const MAIN = 1;
const OTHER = 2;
const view = { x: 1000, y: 500, width: 400, height: 300 };
const box = (x: number, y: number, width = 20, height = 20) => ({ x, y, width, height });
const target = (cameraFilter = 0) => ({ cameraFilter });
const drawnBy = (filter: number, camera: number) => (filter & camera) === 0;

describe("the object pictures are drawn only in or near the view (6.2f.1f)", () => {
  it("[GAME-20][GAME-27] a picture in the view is drawn, one far from it is left out", () => {
    const culler = new ViewCuller();
    const inside = target();
    const far = target();
    culler.add(inside, box(1100, 600));
    culler.add(far, box(3000, 600));
    culler.update(view, MAIN);
    expect(drawnBy(inside.cameraFilter, MAIN)).toBe(true);
    expect(drawnBy(far.cameraFilter, MAIN)).toBe(false);
    expect(culler.drawn).toBe(1);
    expect(culler.total).toBe(2);
  });

  it("[GAME-20] a picture just outside the view is already drawn, so it does not pop in at the edge", () => {
    const culler = new ViewCuller();
    const near = target();
    culler.add(near, box(1400 + MIN_GLOW_LEAD, 600));
    culler.update(view, MAIN);
    expect(drawnBy(near.cameraFilter, MAIN)).toBe(true);
  });

  it("[GAME-20] a large picture that reaches into the view is drawn, wherever its corner lies", () => {
    const culler = new ViewCuller();
    const building = target();
    culler.add(building, box(0, 0, 3000, 2000));
    culler.update(view, MAIN);
    expect(drawnBy(building.cameraFilter, MAIN)).toBe(true);
  });

  it("[GAME-20] a picture comes back when the view moves to it", () => {
    const culler = new ViewCuller();
    const picture = target();
    culler.add(picture, box(3000, 600));
    culler.update(view, MAIN);
    expect(drawnBy(picture.cameraFilter, MAIN)).toBe(false);
    culler.update({ ...view, x: 2800 }, MAIN);
    expect(drawnBy(picture.cameraFilter, MAIN)).toBe(true);
  });

  it("[GAME-20] only the main camera's bit is set; the bits of other cameras stay", () => {
    const culler = new ViewCuller();
    const picture = target(OTHER);
    culler.add(picture, box(3000, 600));
    culler.update(view, MAIN);
    expect(picture.cameraFilter).toBe(OTHER | MAIN);
    culler.update({ ...view, x: 2800 }, MAIN);
    expect(picture.cameraFilter).toBe(OTHER);
  });

  it("[GAME-27] works only when the view changed, unless forced", () => {
    const culler = new ViewCuller();
    const picture = target();
    culler.add(picture, box(3000, 600));
    culler.update(view, MAIN);
    picture.cameraFilter = 0;
    culler.update({ ...view }, MAIN);
    expect(picture.cameraFilter).toBe(0);
    culler.update({ ...view }, MAIN, { force: true });
    expect(drawnBy(picture.cameraFilter, MAIN)).toBe(false);
  });

  it("[GAME-20] switched off (`&off=culling`), every picture is drawn", () => {
    const culler = new ViewCuller();
    const far = target();
    culler.add(far, box(3000, 600));
    culler.update(view, MAIN);
    culler.update(view, MAIN, { force: true, enabled: false });
    expect(drawnBy(far.cameraFilter, MAIN)).toBe(true);
    expect(culler.drawn).toBe(1);
  });
});
