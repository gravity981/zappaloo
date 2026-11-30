// The loading animation of the world package, format version 3 (sw-architecture.md 14.4, MAP-29, GAME-50): the optional
// `loading/loading.gif` and the optional `loading/still.png` for `prefers-reduced-motion`. Every other file in
// `loading/` is outside the layout and is refused before this check.
import { WORLD_LIMITS, WORLD_LOADING_GIF, WORLD_LOADING_STILL } from "@zappaloo/shared";
import { gifInfo } from "../packages/gif.ts";
import type { PngSize } from "../packages/png.ts";
import { errorFinding, warningFinding } from "./findings.ts";
import type { WorldFinding } from "./findings.ts";

const SIDE = WORLD_LIMITS.loading.side;
const kilobytes = (bytes: number): string => `${String(Math.round(bytes / 1024))} KB`;

/** Checks the two files of `loading/`; a package without them gets no findings. */
export function checkLoading(
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
): { findings: WorldFinding[] } {
  const findings: WorldFinding[] = [];
  const gif = files.get(WORLD_LOADING_GIF);
  if (gif !== undefined) {
    const info = gifInfo(gif);
    if (info === undefined) {
      findings.push(
        errorFinding(WORLD_LOADING_GIF, "loading_animation", "not a complete GIF image"),
      );
    } else {
      if (info.width > SIDE || info.height > SIDE) {
        findings.push(
          errorFinding(
            WORLD_LOADING_GIF,
            "loading_animation",
            `${String(info.width)} × ${String(info.height)} pixels; at most ${String(SIDE)} × ${String(SIDE)}`,
          ),
        );
      }
      if (info.frames < 1 || info.frames > WORLD_LIMITS.loading.frames) {
        findings.push(
          errorFinding(
            WORLD_LOADING_GIF,
            "loading_animation",
            `${String(info.frames)} frames; 1 to ${String(WORLD_LIMITS.loading.frames)}`,
          ),
        );
      }
    }
    if (gif.length > WORLD_LIMITS.loading.bytes) {
      findings.push(
        errorFinding(
          WORLD_LOADING_GIF,
          "loading_animation",
          `larger than ${kilobytes(WORLD_LIMITS.loading.bytes)}`,
        ),
      );
    } else if (gif.length > WORLD_LIMITS.loading.warnBytes) {
      findings.push(
        warningFinding(
          WORLD_LOADING_GIF,
          "loading_animation",
          `${kilobytes(gif.length)}; the game loads it before the first portal, so keep it under ${kilobytes(WORLD_LIMITS.loading.warnBytes)}`,
        ),
      );
    }
  }

  const still = files.get(WORLD_LOADING_STILL);
  if (still !== undefined) {
    const size = images.get(WORLD_LOADING_STILL);
    if (size !== undefined && (size.width > SIDE || size.height > SIDE)) {
      findings.push(
        errorFinding(
          WORLD_LOADING_STILL,
          "loading_animation",
          `${String(size.width)} × ${String(size.height)} pixels; at most ${String(SIDE)} × ${String(SIDE)}`,
        ),
      );
    }
    if (still.length > WORLD_LIMITS.loading.bytes) {
      findings.push(
        errorFinding(
          WORLD_LOADING_STILL,
          "loading_animation",
          `larger than ${kilobytes(WORLD_LIMITS.loading.bytes)}`,
        ),
      );
    }
    if (gif === undefined) {
      findings.push(
        warningFinding(
          WORLD_LOADING_STILL,
          "loading_unused",
          "without loading.gif the game never shows the still image",
        ),
      );
    }
  }
  return { findings };
}
