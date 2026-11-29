import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import { ArticlePage } from "@/components/mbs/article";
import { adsEnabled, getPost, recentSlugs, redirectFor } from "@/lib/content/queries";
import { postMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return recentSlugs("news");
}

export async function generateMetadata({
  params,
}: PageProps<"/noticias/[slug]">): Promise<Metadata> {
  const post = await getPost("news", (await params).slug);
  return post ? postMetadata(post) : {};
}

// The address is read inside <Suspense> (D-90): the slugs above are still prerendered
// whole, and a click on a link shows the site's frame at once while the post streams in.
export default function Page(props: PageProps<"/noticias/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <News {...props} />
    </Suspense>
  );
}

async function News({ params }: PageProps<"/noticias/[slug]">) {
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
