import { notFound } from "next/navigation";

import { getPost } from "@/lib/content/queries";

import { Body } from "./body";
import { PageHeader, Wrap } from "./layout";
import { alternatesFor } from "@/lib/seo/metadata";

/** Institutional page edited in the admin panel (posts of type "page"). */
export async function InstitutionalPage({ slug }: { slug: string }) {
  const page = await getPost("page", slug);
  if (!page) notFound();
  return (
    <>
      <PageHeader title={page.title} lead={page.dek ?? undefined} />
      <Wrap className="pb-16">
        <Body doc={page.body} media={page.bodyMedia} title={page.title} />
      </Wrap>
    </>
  );
}

export async function institutionalMetadata(slug: string) {
  const page = await getPost("page", slug);
  return page ? { title: page.seoTitle || page.title, alternates: alternatesFor(`/${slug}`) } : {};
}
