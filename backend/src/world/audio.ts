// The sound files of the world package, format version 3 (sw-architecture.md 14.4 "Sound", MAP-27): MP3s in `audio/`,
// without sub-folders (the layout refuses everything else before this check), at most 3 MB each and 15 MB together (`WORLD_LIMITS.audio`).
// Which file a map names is checked with the map (`maps.ts`); a file no map names is a warning (`checkAudioUsed`).
import {
  WORLD_AUDIO_DIR,
  WORLD_AUDIO_NAME_PATTERN,
  WORLD_LIMITS,
  WORLD_LOADING_SOUND,
} from "@zappaloo/shared";
import { megabytes } from "../packages/archive.ts";
import { errorFinding, warningFinding } from "./findings.ts";
import type { WorldFinding } from "./findings.ts";

/** Whether the bytes start with an MPEG audio frame header of layer III (MP3) at `offset`. */
function layerThreeFrameAt(bytes: Buffer, offset: number): boolean {
  if (bytes.length < offset + 4) return false;
  const first = bytes[offset] ?? 0;
  const second = bytes[offset + 1] ?? 0;
  const third = bytes[offset + 2] ?? 0;
  // 11 bits of frame sync, a version that is not "reserved" (01), layer bits 01 (layer III), a bitrate index that is
  // not "bad" (1111) and a sample rate index that is not "reserved" (11).
  return (
    first === 0xff &&
    (second & 0xe0) === 0xe0 &&
    ((second >> 3) & 0x03) !== 0x01 &&
    ((second >> 1) & 0x03) === 0x01 &&
    third >> 4 !== 0x0f &&
    ((third >> 2) & 0x03) !== 0x03
  );
}

/**
 * Whether the bytes are an MP3: an MPEG audio frame of layer III at the start, or after an ID3v2 tag (its size is
 * four 7-bit bytes, plus 10 bytes of header and 10 of footer when the footer flag is set).
 */
export function isMp3(bytes: Buffer): boolean {
  if (bytes.length >= 10 && bytes.toString("latin1", 0, 3) === "ID3") {
    const size =
      (((bytes[6] ?? 0) & 0x7f) << 21) |
      (((bytes[7] ?? 0) & 0x7f) << 14) |
      (((bytes[8] ?? 0) & 0x7f) << 7) |
      ((bytes[9] ?? 0) & 0x7f);
    const footer = ((bytes[5] ?? 0) & 0x10) !== 0 ? 10 : 0;
    return layerThreeFrameAt(bytes, 10 + size + footer);
  }
  return layerThreeFrameAt(bytes, 0);
}

/** Checks `audio/`; returns the names of its MP3s (the names a map can name). A package without it has none. */
export function checkAudio(files: Map<string, Buffer>): {
  findings: WorldFinding[];
  names: Set<string>;
} {
  const findings: WorldFinding[] = [];
  const names = new Set<string>();
  let total = 0;
  for (const [path, bytes] of files) {
    if (!path.startsWith(WORLD_AUDIO_DIR)) continue;
    const name = path.slice(WORLD_AUDIO_DIR.length);
    total += bytes.length;
    if (!WORLD_AUDIO_NAME_PATTERN.test(name)) {
      findings.push(
        errorFinding(
          path,
          "audio_file",
          "the name has letters, digits, . _ and - only, starts with a letter or digit and ends in .mp3",
        ),
      );
      continue;
    }
    if (!isMp3(bytes)) {
      findings.push(errorFinding(path, "audio_file", "not an MP3 file"));
      continue;
    }
    if (bytes.length > WORLD_LIMITS.audio.fileBytes) {
      findings.push(
        errorFinding(
          path,
          "audio_file",
          `larger than ${megabytes(WORLD_LIMITS.audio.fileBytes)} MB`,
        ),
      );
      continue;
    }
    names.add(name);
  }
  // The loading sound (MAP-38): an MP3 of the size of a file in `audio/`, counted in the total of the sound.
  const loadingSound = files.get(WORLD_LOADING_SOUND);
  if (loadingSound !== undefined) {
    total += loadingSound.length;
    if (!isMp3(loadingSound)) {
      findings.push(errorFinding(WORLD_LOADING_SOUND, "loading_sound", "not an MP3 file"));
    } else if (loadingSound.length > WORLD_LIMITS.audio.fileBytes) {
      findings.push(
        errorFinding(
          WORLD_LOADING_SOUND,
          "loading_sound",
          `larger than ${megabytes(WORLD_LIMITS.audio.fileBytes)} MB`,
        ),
      );
    }
  }
  if (total > WORLD_LIMITS.audio.totalBytes) {
    findings.push(
      errorFinding(
        WORLD_AUDIO_DIR,
        "audio_file",
        `the sound files are larger than ${megabytes(WORLD_LIMITS.audio.totalBytes)} MB together`,
      ),
    );
  }
  return { findings, names };
}

/** The MP3s that no `sound` object, no map's `music` and no collectible's `sound` names (a warning, MAP-27). */
export function checkAudioUsed(
  names: ReadonlySet<string>,
  used: ReadonlySet<string>,
): WorldFinding[] {
  return [...names]
    .filter((name) => !used.has(name))
    .map((name) =>
      warningFinding(
        `${WORLD_AUDIO_DIR}${name}`,
        "audio_unused",
        "no sound object, no map's music and no collectible names this file",
      ),
    );
}
