import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { ArticlePage } from "@/components/mbs/article";
import { adsEnabled, getPost, recentSlugs, redirectFor } from "@/lib/content/queries";
import { postMetadata } from "@/lib/seo/metadata";

// Blocks on the server on purpose: a missing slug must answer a real 404 or a
// permanent redirect (D-10), which a <Suspense> boundary would turn into a soft
// 404 or a meta refresh. Posts are cached ("use cache"), so the wait is short.
export const instant = false;

export function generateStaticParams() {
  return recentSlugs("news");
}

export async function generateMetadata({
  params,
}: PageProps<"/noticias/[slug]">): Promise<Metadata> {
  const post = await getPost("news", (await params).slug);
  return post ? postMetadata(post) : {};
}

export default async function Page({ params }: PageProps<"/noticias/[slug]">) {
  const { slug } = await params;
  const post = await getPost("news", slug);
  if (!post) {
    // A changed slug or type leaves a redirect behind (D-10).
    const to = await redirectFor(`/noticias/${slug}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  return <ArticlePage post={post} adsOn={await adsEnabled()} />;
}
