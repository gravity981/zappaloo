// The check of an uploaded icon (ACH-06, QST-09, MAP-39): a PNG of at most a number of bytes and pixels, sent as
// Base64 and kept as uploaded so that pixel art stays crisp. Shared by the achievements' pictures and the icons of the
// discovery log, so that both refuse the same files with the same codes.
import sharp from "sharp";
import { detectImage } from "../content/images.ts";

/** The limits of an icon: its size in bytes and the longest side in pixels. */
export interface PngIconLimits {
  bytes: number;
  side: number;
}

/** Why an icon is refused; each caller throws its own error with this code. */
export interface PngIconRefusal {
  code: "icon_invalid" | "icon_too_large" | "icon_type";
  message: string;
}

export type PngIconResult =
  { ok: true; bytes: Buffer; mime: "image/png" } | ({ ok: false } & PngIconRefusal);

/** Checks a Base64 PNG icon against the limits: the bytes and MIME type, or why it is refused. */
export async function checkPngIcon(base64: string, limits: PngIconLimits): Promise<PngIconResult> {
  const refuse = (code: PngIconRefusal["code"], message: string): PngIconResult => ({
    ok: false,
    code,
    message,
  });
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))
    return refuse("icon_invalid", "the icon is not Base64");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.byteLength > limits.bytes) {
    return refuse(
      "icon_too_large",
      `the icon is larger than ${String(Math.round(limits.bytes / 1024))} KB`,
    );
  }
  if (detectImage(bytes)?.mime !== "image/png")
    return refuse("icon_type", "the icon is not a PNG image");
  let size: { width: number; height: number };
  try {
    const meta = await sharp(bytes).metadata();
    size = { width: meta.width, height: meta.height };
  } catch {
    return refuse("icon_invalid", "the icon cannot be read");
  }
  if (size.width > limits.side || size.height > limits.side) {
    return refuse("icon_too_large", `the icon is larger than ${String(limits.side)} pixels`);
  }
  return { ok: true, bytes, mime: "image/png" };
}
