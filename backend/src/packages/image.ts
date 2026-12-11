// The format and the size of a picture or sound, read from its first bytes (sw-architecture.md 4.1: a
// minigame package's PNG, JPEG, WebP and MP3 files are one by their content). Nothing is decoded.
import { pngSize } from "./png.ts";
import type { PngSize } from "./png.ts";

export type ImageFormat = "png" | "jpeg" | "webp";

/** The size of a JPEG: the first start-of-frame marker holds it. */
function jpegSize(bytes: Buffer): PngSize | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return undefined;
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1; // fill byte
      continue;
    }
    // Markers without a length: standalone ones.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      if (offset + 9 > bytes.length) return undefined;
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return undefined;
}

/** The size of a WebP (lossy `VP8 `, lossless `VP8L` or extended `VP8X`). */
function webpSize(bytes: Buffer): PngSize | undefined {
  if (bytes.length < 30) return undefined;
  if (bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WEBP") {
    return undefined;
  }
  const chunk = bytes.toString("latin1", 12, 16);
  if (chunk === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return undefined;
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    if (bytes[20] !== 0x2f) return undefined;
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") {
    return {
      width: (bytes[24] ?? 0) + ((bytes[25] ?? 0) << 8) + ((bytes[26] ?? 0) << 16) + 1,
      height: (bytes[27] ?? 0) + ((bytes[28] ?? 0) << 8) + ((bytes[29] ?? 0) << 16) + 1,
    };
  }
  return undefined;
}

/** The format and size of a PNG, JPEG or WebP picture, or undefined when the bytes are none of them. */
export function imageInfo(bytes: Buffer): (PngSize & { format: ImageFormat }) | undefined {
  const png = pngSize(bytes);
  if (png !== undefined) return { format: "png", ...png };
  const jpeg = jpegSize(bytes);
  if (jpeg !== undefined) return { format: "jpeg", ...jpeg };
  const webp = webpSize(bytes);
  if (webp !== undefined) return { format: "webp", ...webp };
  return undefined;
}

/** Whether the bytes start like an MP3 file: an ID3 tag or an MPEG audio frame header. */
export function looksLikeMp3(bytes: Buffer): boolean {
  if (bytes.length < 4) return false;
  if (bytes.toString("latin1", 0, 3) === "ID3") return true;
  return bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
}
