import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { CategoryNav, PostList } from "@/components/mbs/story-list";
import { getCategory, listCategories } from "@/lib/content/queries";
import { alternatesFor } from "@/lib/seo/metadata";

export async function generateStaticParams() {
  const categories = await listCategories();
  return categories.length
    ? categories.map((c) => ({ slug: c.slug }))
    : [{ slug: "sem-categoria" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/categorias/[slug]">): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  return category
    ? {
        title: category.name,
        description: category.description ?? undefined,
        alternates: alternatesFor(`/categorias/${category.slug}`),
      }
    : {};
}

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/categorias/[slug]">) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return (
    <>
      <PageHeader title={category.name} lead={category.description ?? undefined}>
        <Breadcrumbs
          items={[
            { label: "Início", href: "/" },
            { label: "Categorias" },
            { label: category.name },
          ]}
        />
      </PageHeader>
      <Wrap className="grid gap-8 pb-16">
        <CategoryNav current={category.slug} allHref="/noticias" />
        <PostList
          filter={{ categorySlug: category.slug }}
          searchParams={searchParams}
          basePath={`/categorias/${category.slug}`}
          emptyTitle="Nada publicado nesta categoria ainda"
        />
      </Wrap>
    </>
  );
}
