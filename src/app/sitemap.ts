import type { MetadataRoute } from "next";

import { pathFor, sitemapEntries } from "@/lib/content/queries";
import { topicPath } from "@/lib/forum/paths";
import { partPath } from "@/lib/parts/rules";
import { absoluteUrl } from "@/lib/site";

const STATIC = [
  "/",
  "/noticias",
  "/materias",
  "/guias",
  "/modelos",
  "/arquivo",
  "/forum",
  "/pecas",
];

/** Every indexable page (robots.txt keeps everything out of search engines until launch). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { posts, categories, models, forumCategories, forumTopics, parts } = await sitemapEntries();
  return [
    ...STATIC.map((path) => ({ url: absoluteUrl(path), changeFrequency: "daily" as const })),
    ...posts.map((p) => ({ url: absoluteUrl(pathFor(p)), lastModified: p.updated_at })),
    ...categories.map((c) => ({ url: absoluteUrl(`/categorias/${c.slug}`) })),
    ...models.map((m) => ({ url: absoluteUrl(`/modelos/${m.id}`) })),
    ...forumCategories.map((c) => ({ url: absoluteUrl(`/forum/${c.slug}`) })),
    ...forumTopics.map((t) => ({ url: absoluteUrl(topicPath(t)), lastModified: t.last_post_at })),
    ...parts.map((p) => ({ url: absoluteUrl(partPath(p)), lastModified: p.updated_at })),
  ];
}
