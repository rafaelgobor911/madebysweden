/**
 * Images are re-encoded on the server: rotated upright, resized to a few widths
 * and saved as AVIF and WebP without any metadata (EXIF and GPS from the phone
 * are dropped: sharp keeps metadata only when asked to).
 */
import sharp, { type Metadata } from "sharp";

export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;
export const MEDIA_WIDTHS = [480, 960, 1600] as const;
const ACCEPTED = new Set(["jpeg", "png", "webp", "avif", "heif"]);

export class MediaError extends Error {}

export interface EncodedVariant {
  w: number;
  format: "webp" | "avif";
  data: Buffer;
}

export interface ProcessedImage {
  width: number;
  height: number;
  variants: EncodedVariant[];
}

/** Widths to generate: the standard ones up to the original, or the original if it is smaller. */
export function widthsFor(original: number): number[] {
  const fit = MEDIA_WIDTHS.filter((w) => w <= original);
  return fit.length ? [...fit] : [original];
}

export async function processImage(
  input: Buffer,
  options: { maxBytes?: number } = {},
): Promise<ProcessedImage> {
  const maxBytes = options.maxBytes ?? MEDIA_MAX_BYTES;
  if (input.byteLength > maxBytes)
    throw new MediaError(`A imagem passa de ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  let meta: Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new MediaError("Arquivo de imagem inválido.");
  }
  if (!meta.format || !ACCEPTED.has(meta.format))
    throw new MediaError("Use imagens em JPEG, PNG, WebP, AVIF ou HEIC.");
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = (rotated ? meta.height : meta.width) ?? 0;
  const height = (rotated ? meta.width : meta.height) ?? 0;
  if (width < 320 || height < 200)
    throw new MediaError("A imagem é pequena demais (mínimo de 320 × 200 pixels).");

  const variants: EncodedVariant[] = [];
  let outHeight = height;
  let outWidth = width;
  for (const w of widthsFor(width)) {
    const base = sharp(input).rotate().resize({ width: w, withoutEnlargement: true });
    const [webp, avif] = await Promise.all([
      base.clone().webp({ quality: 80 }).toBuffer({ resolveWithObject: true }),
      base.clone().avif({ quality: 55, effort: 4 }).toBuffer(),
    ]);
    variants.push(
      { w: webp.info.width, format: "webp", data: webp.data },
      { w: webp.info.width, format: "avif", data: avif },
    );
    outWidth = webp.info.width;
    outHeight = webp.info.height;
  }
  return { width: outWidth, height: outHeight, variants };
}
