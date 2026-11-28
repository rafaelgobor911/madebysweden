import { publicEnv } from "@/lib/env/public";
import type { Media } from "@/lib/content/queries";

export const MEDIA_BUCKET = "mbs-media";

/** Public URL of a stored variant: Supabase Storage, or /media/… locally (dev and tests). */
export function mediaUrl(path: string): string {
  const base = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/${MEDIA_BUCKET}/${path}` : `/media/${path}`;
}

export function srcSet(media: Media, format: "webp" | "avif"): string {
  return media.variants
    .filter((v) => v.format === format)
    .sort((a, b) => a.w - b.w)
    .map((v) => `${mediaUrl(v.path)} ${v.w}w`)
    .join(", ");
}

/** Largest WebP: the <img> fallback. */
export function largest(media: Media): string | null {
  const webp = media.variants.filter((v) => v.format === "webp").sort((a, b) => b.w - a.w)[0];
  return webp ? mediaUrl(webp.path) : null;
}
