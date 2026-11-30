import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Avatar, Breadcrumbs } from "@/components/mbs/bits";
import { Wrap } from "@/components/mbs/layout";
import { PostList } from "@/components/mbs/story-list";
import { getAuthor } from "@/lib/content/queries";
import { alternatesFor } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return [{ apelido: "rafa" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/autores/[apelido]">): Promise<Metadata> {
  const author = await getAuthor((await params).apelido);
  return author
    ? { title: author.name, alternates: alternatesFor(`/autores/${author.handle}`) }
    : {};
}

export default async function AuthorPage({
  params,
  searchParams,
}: PageProps<"/autores/[apelido]">) {
  const author = await getAuthor((await params).apelido);
  if (!author) notFound();
  return (
    <>
      <Wrap as="header" className="grid gap-4 pt-10 pb-8">
        <Breadcrumbs
          items={[{ label: "Início", href: "/" }, { label: "Autores" }, { label: author.name }]}
        />
        <div className="flex items-center gap-4">
          <Avatar name={author.name} size="lg" />
          <div className="grid gap-1">
            <h1 className="text-headline">{author.name}</h1>
            {author.bio && (
              <p className="max-w-[40rem] text-lead text-muted-foreground">{author.bio}</p>
            )}
          </div>
        </div>
      </Wrap>
      <Wrap className="grid gap-8 pb-16">
        <PostList
          filter={{ authorHandle: author.handle }}
          searchParams={searchParams}
          basePath={`/autores/${author.handle}`}
          emptyTitle="Nenhum texto publicado ainda"
        />
      </Wrap>
    </>
  );
}
