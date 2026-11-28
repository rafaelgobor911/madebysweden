import type { Metadata } from "next";

import { largest } from "@/lib/media/url";
import { pathFor, type Post } from "@/lib/content/queries";

/** Title, description, canonical and social card of a post (SEO fields win when filled). */
export function postMetadata(post: Post): Metadata {
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.dek || post.bodyText.slice(0, 160);
  const image = post.social ?? post.featured;
  const imageUrl = image ? largest(image) : null;
  return {
    title,
    description,
    alternates: { canonical: pathFor(post) },
    openGraph: {
      type: "article",
      title,
      description,
      url: pathFor(post),
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: imageUrl ? [{ url: imageUrl, alt: image?.alt }] : undefined,
    },
    twitter: { card: imageUrl ? "summary_large_image" : "summary" },
  };
}
