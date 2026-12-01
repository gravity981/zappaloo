// The sparkles of the pickup burst (GAME-47): where they appear, in map pixels.

/** The nearest and the furthest a sparkle lies from the middle, in halves of the picture's larger side. */
export const BURST_NEAREST = 0.7;
export const BURST_FURTHEST = 1.5;

/**
 * The distance of one sparkle from the middle of the burst, in map pixels. It follows the size the picture has when
 * it bursts (`width`, `height` in map pixels), which grows with the zoom, so the burst keeps its proportion to the
 * picture on every device, whatever the pixel ratio of the canvas is (GAME-27). `random` is a number in [0, 1).
 */
export function burstDistance(width: number, height: number, random: number): number {
  const halfSide = Math.max(width, height) / 2;
  return halfSide * (BURST_NEAREST + random * (BURST_FURTHEST - BURST_NEAREST));
}
