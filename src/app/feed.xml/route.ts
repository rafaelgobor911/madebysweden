import { cacheLife, cacheTag } from "next/cache";

import { CONTENT_TAG, listPosts, pathFor, TYPE_LABEL } from "@/lib/content/queries";
import { absoluteUrl, site } from "@/lib/site";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function feed() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const { items } = await listPosts({ pageSize: 30 });
  const entries = items
    .map((p) => {
      const url = absoluteUrl(pathFor(p));
      return `<item>
  <title>${esc(p.title)}</title>
  <link>${url}</link>
  <guid isPermaLink="true">${url}</guid>
  <pubDate>${p.publishedAt.toUTCString()}</pubDate>
  <category>${esc(p.isPressRelease ? "Press release" : (p.category?.name ?? TYPE_LABEL[p.type]))}</category>
  ${p.dek ? `<description>${esc(p.dek)}</description>` : ""}
</item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(site.name)}</title>
  <link>${site.url}</link>
  <description>${esc(site.description)}</description>
  <language>pt-BR</language>
  <atom:link href="${absoluteUrl("/feed.xml")}" rel="self" type="application/rss+xml" />
${entries}
</channel>
</rss>`;
}

/** RSS of news, features and guides (plan 4.1). */
export async function GET() {
  return new Response(await feed(), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
