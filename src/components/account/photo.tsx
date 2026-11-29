import type { MemberPhoto } from "@/lib/members/garage";
import { mediaUrl } from "@/lib/media/url";

/** A member photo with every size it has (WebP and AVIF). */
export function MemberImage({
  photo,
  alt,
  className,
  sizes = "(min-width: 640px) 33vw, 100vw",
}: {
  photo: MemberPhoto;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  const set = (format: "webp" | "avif") =>
    photo.variants
      .filter((v) => v.format === format)
      .map((v) => `${mediaUrl(v.path)} ${v.w}w`)
      .join(", ");
  const fallback =
    photo.variants.find((v) => v.format === "webp" && v.w <= 960) ?? photo.variants[0];
  return (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={fallback ? mediaUrl(fallback.path) : undefined}
        alt={alt}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        className={className}
      />
    </picture>
  );
}
