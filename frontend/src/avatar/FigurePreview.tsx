// The pictures of a figure in the avatar editor: a still one for the grid, and the walking preview (the walk
// frames, one after the other at 8 frames per second, like the game plays them; still when the guest prefers
// reduced motion).
import { useEffect, useState } from "react";
import type { FigureArt, FigurePicture } from "./figure-art.ts";

const FRAMES_PER_SECOND = 8;

/**
 * A pixel-art frame, scaled up without smoothing to a height of `scale` × 16 px. A frame on an atlas page (MAP-30) is
 * the page as the background of a box of the frame's size, moved so that only the frame shows; a frame of its own is
 * an image.
 */
export function FigureImage({
  picture,
  scale = 3,
}: {
  picture: FigurePicture | undefined;
  scale?: number;
}) {
  if (picture === undefined) return <span className="figure-missing" />;
  const height = scale * 16;
  const { page } = picture;
  if (page === undefined) {
    return (
      <img
        className="figure-img"
        src={picture.url}
        alt=""
        style={{ height: `${String(height)}px` }}
      />
    );
  }
  const factor = height / picture.height;
  const px = (value: number) => `${String(value * factor)}px`;
  return (
    <span className="figure-img">
      <span
        className="figure-sprite"
        style={{
          width: px(picture.width),
          height: px(picture.height),
          backgroundImage: `url("${picture.url}")`,
          backgroundSize: `${px(page.width)} ${px(page.height)}`,
          backgroundPosition: `-${px(page.x)} -${px(page.y)}`,
        }}
      />
    </span>
  );
}

/** The walking preview; it starts again at the first frame for another figure (the parent keys it). */
export function FigurePreview({ art }: { art: FigureArt }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || art.walk.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setFrame((current) => (current + 1) % art.walk.length);
    }, 1000 / FRAMES_PER_SECOND);
    return () => {
      window.clearInterval(timer);
    };
  }, [art]);
  return <FigureImage picture={art.walk[frame] ?? art.stand} scale={8} />;
}
