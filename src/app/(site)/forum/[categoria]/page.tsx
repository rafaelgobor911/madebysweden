import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs, EmptyState, Pagination } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import { forumGroups, topics } from "@/lib/sample/forum";

const all = forumGroups.flatMap((g) => g.categories.map((c) => ({ ...c, group: g.name })));

export function generateStaticParams() {
  return all.map((c) => ({ categoria: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/forum/[categoria]">): Promise<Metadata> {
  const { categoria } = await params;
  const cat = all.find((c) => c.slug === categoria);
  return cat ? { title: `${cat.name} | Fórum` } : {};
}

export default async function ForumCategoryPage({ params }: PageProps<"/forum/[categoria]">) {
  const { categoria } = await params;
  const cat = all.find((c) => c.slug === categoria);
  if (!cat) notFound();
  const list = topics.filter((t) => t.area === cat.name);
  return (
    <>
      <PageHeader title={cat.name} lead={cat.description}>
        <Breadcrumbs
          items={[{ label: "Fórum", href: "/forum" }, { label: cat.group }, { label: cat.name }]}
        />
      </PageHeader>
      <Wrap className="grid gap-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-meta text-muted-foreground tabular-nums">
            {cat.topics.toLocaleString("pt-BR")} tópicos · {cat.posts.toLocaleString("pt-BR")} posts
          </p>
          <Link href="/forum/novo" className={buttonVariants()}>
            Novo tópico
          </Link>
        </div>
        {list.length ? (
          <ul>
            {list.map((t) => (
              <TopicRow key={t.slug} topic={t} showKind />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Os tópicos de exemplo desta categoria ainda não foram escritos"
            action={
              <Link href="/forum/novo" className={buttonVariants({ variant: "outline" })}>
                Começar uma conversa
              </Link>
            }
          >
            No fórum de verdade, esta lista mostra os tópicos mais recentes, com filtros por modelo,
            motor e resolvidos.
          </EmptyState>
        )}
        {list.length > 0 && <Pagination page={1} pages={1} hrefFor={() => `/forum/${cat.slug}`} />}
      </Wrap>
    </>
  );
}
