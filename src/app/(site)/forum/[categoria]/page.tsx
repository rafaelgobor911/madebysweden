import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FollowCategoryButton } from "@/components/forum/follow";
import { Breadcrumbs, EmptyState, Pagination } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import {
  followsCategory,
  getForumCategory,
  KIND_LABEL,
  listTopics,
  type TopicKind,
} from "@/lib/forum/queries";
import { currentMember } from "@/lib/members/session";
import { alternatesFor } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/forum/[categoria]">): Promise<Metadata> {
  const cat = await getForumCategory((await params).categoria);
  return cat
    ? {
        title: `${cat.name} | Fórum`,
        description: cat.description ?? undefined,
        alternates: alternatesFor(`/forum/${cat.slug}`),
      }
    : {};
}

const KINDS = Object.keys(KIND_LABEL) as TopicKind[];

export default function ForumCategoryPage(props: PageProps<"/forum/[categoria]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <CategoryPage {...props} />
    </Suspense>
  );
}

async function CategoryPage({ params, searchParams }: PageProps<"/forum/[categoria]">) {
  const cat = await getForumCategory((await params).categoria);
  if (!cat) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const kind = KINDS.includes(sp.tipo as TopicKind) ? (sp.tipo as TopicKind) : undefined;
  const solved = sp.resolvidos === "1" ? true : sp.resolvidos === "0" ? false : undefined;
  const [list, member] = await Promise.all([
    listTopics({ categoryId: cat.id, page, kind, solved }),
    currentMember(),
  ]);
  const following = member?.profile ? await followsCategory(member.profile.id, cat.id) : false;
  const query = (p: number) => {
    const q = new URLSearchParams();
    if (kind) q.set("tipo", kind);
    if (solved !== undefined) q.set("resolvidos", solved ? "1" : "0");
    if (p > 1) q.set("pagina", String(p));
    const s = q.toString();
    return `/forum/${cat.slug}${s ? `?${s}` : ""}`;
  };
  return (
    <>
      <PageHeader title={cat.name} lead={cat.description ?? undefined}>
        <Breadcrumbs
          items={[
            { label: "Fórum", href: "/forum" },
            { label: cat.sectionName },
            { label: cat.name },
          ]}
        />
      </PageHeader>
      <Wrap className="grid gap-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-meta text-muted-foreground tabular-nums">
            {cat.topicsCount.toLocaleString("pt-BR")} {cat.topicsCount === 1 ? "tópico" : "tópicos"}{" "}
            · {cat.postsCount.toLocaleString("pt-BR")} posts
          </p>
          <div className="flex flex-wrap gap-2">
            {member?.profile && (
              <FollowCategoryButton
                categoryId={cat.id}
                following={following}
                path={`/forum/${cat.slug}`}
              />
            )}
            {!cat.staffOnly && (
              <Link href={`/forum/novo?categoria=${cat.slug}`} className={buttonVariants()}>
                Novo tópico
              </Link>
            )}
          </div>
        </div>
        <form className="flex flex-wrap items-end gap-3" aria-label="Filtrar tópicos">
          <div className="grid gap-1.5">
            <label htmlFor="f-tipo" className="text-sm font-bold">
              Tipo
            </label>
            <select
              id="f-tipo"
              name="tipo"
              defaultValue={kind ?? ""}
              className="h-11 border border-input bg-background px-3"
            >
              <option value="">Todos</option>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="f-resolvidos" className="text-sm font-bold">
              Perguntas
            </label>
            <select
              id="f-resolvidos"
              name="resolvidos"
              defaultValue={solved === undefined ? "" : solved ? "1" : "0"}
              className="h-11 border border-input bg-background px-3"
            >
              <option value="">Todas</option>
              <option value="1">Resolvidas</option>
              <option value="0">Sem solução</option>
            </select>
          </div>
          <button type="submit" className={buttonVariants({ variant: "outline" })}>
            Filtrar
          </button>
        </form>
        {list.items.length ? (
          <ul>
            {list.items.map((t) => (
              <TopicRow key={t.id} topic={t} showCategory={false} />
            ))}
          </ul>
        ) : (
          <EmptyState
            title={
              kind || solved !== undefined
                ? "Nenhum tópico com esses filtros"
                : "Ainda não há tópicos aqui"
            }
            action={
              !cat.staffOnly && (
                <Link
                  href={`/forum/novo?categoria=${cat.slug}`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Começar uma conversa
                </Link>
              )
            }
          >
            {cat.staffOnly ? "Só a equipe abre tópicos nesta área." : "Que tal abrir o primeiro?"}
          </EmptyState>
        )}
        {list.pages > 1 && <Pagination page={list.page} pages={list.pages} hrefFor={query} />}
      </Wrap>
    </>
  );
}
