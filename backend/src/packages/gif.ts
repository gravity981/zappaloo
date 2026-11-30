// The size and the number of frames of a GIF, read from its blocks (sw-architecture.md 14.4, MAP-29: the loading
// animation of a world package). Only the structure is walked, the pictures are not decoded.

export interface GifInfo {
  /** The logical screen, in pixels. */
  width: number;
  height: number;
  /** The number of images (frames) in the file. */
  frames: number;
}

/** Skips a chain of data sub-blocks and returns the position behind its terminator, or undefined when it is cut off. */
function skipSubBlocks(bytes: Buffer, from: number): number | undefined {
  let position = from;
  for (;;) {
    const size = bytes[position];
    if (size === undefined) return undefined;
    position += 1;
    if (size === 0) return position;
    position += size;
  }
}

/** The logical screen and the frame count of a GIF, or undefined when the bytes are not a complete GIF. */
export function gifInfo(bytes: Buffer): GifInfo | undefined {
  if (bytes.length < 13) return undefined;
  const signature = bytes.toString("latin1", 0, 6);
  if (signature !== "GIF87a" && signature !== "GIF89a") return undefined;
  const width = bytes.readUInt16LE(6);
  const height = bytes.readUInt16LE(8);
  const flags = bytes.readUInt8(10);
  let position = 13 + (flags & 0x80 ? 3 * 2 ** ((flags & 0x07) + 1) : 0);
  let frames = 0;
  for (;;) {
    const block = bytes[position];
    if (block === undefined) return undefined;
    if (block === 0x3b) return { width, height, frames };
    if (block === 0x21) {
      // An extension: its label, then data sub-blocks.
      const next = skipSubBlocks(bytes, position + 2);
      if (next === undefined) return undefined;
      position = next;
    } else if (block === 0x2c) {
      // An image: the descriptor (9 bytes), an optional local colour table, the code size and the data.
      const imageFlags = bytes[position + 9];
      if (imageFlags === undefined) return undefined;
      const table = imageFlags & 0x80 ? 3 * 2 ** ((imageFlags & 0x07) + 1) : 0;
      const next = skipSubBlocks(bytes, position + 10 + table + 1);
      if (next === undefined) return undefined;
      frames += 1;
      position = next;
    } else {
      return undefined;
    }
  }
}
