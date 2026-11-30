import { describe, expect, it } from "vitest";
import { loadingGif } from "../world/build.ts";
import { gifInfo } from "./gif.ts";

describe("reading a GIF (MAP-29)", () => {
  it("[MAP-29] reads the logical screen and counts the frames", () => {
    expect(gifInfo(loadingGif(16, 2))).toEqual({ width: 16, height: 16, frames: 2 });
    expect(gifInfo(loadingGif(40, 5))).toEqual({ width: 40, height: 40, frames: 5 });
  });

  it("[MAP-29] refuses what is not a complete GIF", () => {
    const gif = loadingGif();
    expect(gifInfo(Buffer.from("GIF89a"))).toBeUndefined();
    expect(gifInfo(Buffer.from("not a gif at all, but long enough"))).toBeUndefined();
    // Cut off in the middle of a frame, and without its trailer.
    expect(gifInfo(gif.subarray(0, 50))).toBeUndefined();
    expect(gifInfo(gif.subarray(0, gif.length - 1))).toBeUndefined();
    // An unknown block.
    const broken = Buffer.from(gif);
    broken[broken.indexOf(0x21, 13)] = 0x99;
    expect(gifInfo(broken)).toBeUndefined();
  });
});
