import type { Metadata } from "next";

import { pathFor, type Post } from "@/lib/content/queries";
import { largest } from "@/lib/media/url";
import { site } from "@/lib/site";

/** The site's default social card (src/app/opengraph-image.tsx). */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${site.name}: a comunidade Volvo no Brasil`,
};

const RSS = { "application/rss+xml": [{ url: "/feed.xml", title: site.name }] };

/**
 * Canonical address of a page, keeping the RSS link the root layout declares
 * (metadata is merged shallowly: a page's `alternates` replaces the layout's).
 */
export const alternatesFor = (path: string): Metadata["alternates"] => ({
  canonical: path,
  types: RSS,
});

/** Open Graph of a page, keeping the site name and locale, and the default card when it has no image. */
export function openGraphFor(og: NonNullable<Metadata["openGraph"]>): Metadata["openGraph"] {
  const images = (og as { images?: unknown }).images;
  return {
    siteName: site.name,
    locale: "pt_BR",
    type: "website",
    ...og,
    images: images ?? [DEFAULT_OG_IMAGE],
  } as Metadata["openGraph"];
}

/** Title, description, canonical and social card of a post (SEO fields win when filled). */
export function postMetadata(post: Post): Metadata {
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.dek || post.bodyText.slice(0, 160);
  const image = post.social ?? post.featured;
  const imageUrl = image ? largest(image) : null;
  return {
    title,
    description,
    alternates: alternatesFor(pathFor(post)),
    openGraph: openGraphFor({
      type: "article",
      title,
      description,
      url: pathFor(post),
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: imageUrl ? [{ url: imageUrl, alt: image?.alt }] : undefined,
    }),
    twitter: { card: "summary_large_image" },
  };
}
