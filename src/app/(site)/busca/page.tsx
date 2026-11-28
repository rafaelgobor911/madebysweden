import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState, Pagination } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { StoryListItem } from "@/components/mbs/story";
import { parsePage } from "@/components/mbs/story-list";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPosts } from "@/lib/content/queries";

export const metadata: Metadata = { title: "Busca", robots: { index: false, follow: true } };

type SP = PageProps<"/busca">["searchParams"];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function SearchForm({ searchParams }: { searchParams: SP }) {
  const q = first((await searchParams).q);
  return (
    <form role="search" action="/busca" className="grid max-w-[40rem] gap-1.5">
      <label htmlFor="q" className="text-sm font-bold">
        Buscar no portal
      </label>
      <div className="flex">
        <Input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Ex.: ERAD T8, recall, Pilot Assist"
          className="border-r-0"
        />
        <button type="submit" className={buttonVariants()}>
          Buscar
        </button>
      </div>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = first(sp.q).trim();
  if (!q)
    return (
      <p className="text-muted-foreground">
        Digite o que procura: um modelo, um motor, um assunto.
      </p>
    );
  const page = parsePage(sp.pagina);
  const { items, total, pages } = await searchPosts(q, page);
  if (!items.length) {
    return (
      <EmptyState title={`Nada encontrado para “${q}”`}>
        Tente outras palavras, ou só o modelo (por exemplo, XC60).
      </EmptyState>
    );
  }
  return (
    <>
      <p className="text-meta text-muted-foreground" role="status">
        {total} {total === 1 ? "resultado" : "resultados"} para “{q}”
      </p>
      <ul>
        {items.map((p) => (
          <StoryListItem key={p.id} post={p} />
        ))}
      </ul>
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          hrefFor={(n) => `/busca?q=${encodeURIComponent(q)}&pagina=${n}`}
        />
      )}
    </>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/busca">) {
  return (
    <>
      <PageHeader title="Busca" />
      <Wrap className="grid gap-8 pb-16">
        <Suspense fallback={<div className="h-20" />}>
          <SearchForm searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<div className="min-h-svh" />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </Wrap>
    </>
  );
}
