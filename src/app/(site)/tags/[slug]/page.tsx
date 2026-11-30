import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PostList } from "@/components/mbs/story-list";
import { getTag } from "@/lib/content/queries";
import { alternatesFor } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return [{ slug: "erad" }];
}

export async function generateMetadata({ params }: PageProps<"/tags/[slug]">): Promise<Metadata> {
  const tag = await getTag((await params).slug);
  return tag ? { title: `#${tag.name}`, alternates: alternatesFor(`/tags/${tag.slug}`) } : {};
}

export default async function TagPage({ params, searchParams }: PageProps<"/tags/[slug]">) {
  const tag = await getTag((await params).slug);
  if (!tag) notFound();
  return (
    <>
      <PageHeader title={`#${tag.name}`}>
        <Breadcrumbs
          items={[{ label: "Início", href: "/" }, { label: "Tags" }, { label: tag.name }]}
        />
      </PageHeader>
      <Wrap className="grid gap-8 pb-16">
        <PostList
          filter={{ tagSlug: tag.slug }}
          searchParams={searchParams}
          basePath={`/tags/${tag.slug}`}
          emptyTitle="Nada com esta tag ainda"
        />
      </Wrap>
    </>
  );
}
