import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Breadcrumbs, EmptyState, Pagination } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { db } from "@/lib/db/client";
import { KIND_LABEL, listSections, listTopics, type TopicKind } from "@/lib/forum/queries";
import { modelGroups } from "@/lib/members/garage";

export const metadata: Metadata = {
  title: "Buscar no fórum",
  description: "Busque tópicos do fórum por texto, modelo, motor, área e perguntas resolvidas.",
  robots: { index: false, follow: true },
};

const KINDS = Object.keys(KIND_LABEL) as TopicKind[];

export default function ForumSearchPage(props: PageProps<"/forum/busca">) {
  return (
    <>
      <PageHeader title="Buscar no fórum">
        <Breadcrumbs items={[{ label: "Fórum", href: "/forum" }, { label: "Busca" }]} />
      </PageHeader>
      <Suspense fallback={<div className="min-h-svh" />}>
        <Search {...props} />
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

async function Search({ searchParams }: PageProps<"/forum/busca">) {
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 120);
  const categoria = one(sp.categoria);
  const modelo = one(sp.modelo);
  const motor = one(sp.motor).slice(0, 60);
  const tipo = KINDS.includes(one(sp.tipo) as TopicKind) ? (one(sp.tipo) as TopicKind) : undefined;
  const resolvido = one(sp.resolvido);
  const page = Math.max(1, Number(one(sp.pagina)) || 1);

  const [sections, models] = await Promise.all([listSections(), modelGroups(db())]);
  const category = sections.flatMap((s) => s.categories).find((c) => c.slug === categoria);
  const modelIds = models.flatMap((g) => g.items.map((m) => m.id));
  const filtered = Boolean(q || category || modelo || motor || tipo || resolvido);
  const result = filtered
    ? await listTopics({
        q: q || undefined,
        categoryId: category?.id,
        modelIds: modelIds.includes(modelo) ? [modelo] : undefined,
        engine: motor || undefined,
        kind: tipo,
        solved: resolvido === "1" ? true : resolvido === "0" ? false : undefined,
        page,
      })
    : null;

  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({
      q,
      categoria,
      modelo,
      motor,
      tipo: tipo ?? "",
      resolvido,
    })) {
      if (v) params.set(k, v);
    }
    if (p > 1) params.set("pagina", String(p));
    return `/forum/busca?${params.toString()}`;
  };

  return (
    <Wrap className="grid gap-8 pb-16">
      <form role="search" className="grid gap-4 border-2 border-foreground p-4 sm:p-6">
        <div className="grid gap-1.5">
          <label htmlFor="b-q" className="text-sm font-bold">
            Palavras
          </label>
          <Input id="b-q" name="q" defaultValue={q} placeholder="Ex.: barulho ERAD" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5">
            <label htmlFor="b-categoria" className="text-sm font-bold">
              Área
            </label>
            <NativeSelect id="b-categoria" name="categoria" defaultValue={category?.slug ?? ""}>
              <option value="">Todas</option>
              {sections.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {s.categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="b-modelo" className="text-sm font-bold">
              Modelo
            </label>
            <NativeSelect
              id="b-modelo"
              name="modelo"
              defaultValue={modelIds.includes(modelo) ? modelo : ""}
            >
              <option value="">Todos</option>
              {models.map((g) => (
                <optgroup key={g.family} label={g.family}>
                  {g.items.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="b-motor" className="text-sm font-bold">
              Motor
            </label>
            <Input id="b-motor" name="motor" defaultValue={motor} placeholder="Ex.: T8, B5254T" />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="b-tipo" className="text-sm font-bold">
              Tipo
            </label>
            <NativeSelect id="b-tipo" name="tipo" defaultValue={tipo ?? ""}>
              <option value="">Todos</option>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
          <legend className="mb-1 text-sm font-bold">Perguntas</legend>
          {[
            ["", "Todas"],
            ["1", "Resolvidas"],
            ["0", "Sem solução"],
          ].map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="resolvido"
                value={value}
                defaultChecked={resolvido === value}
                className="size-4 accent-[var(--primary)]"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={buttonVariants({ size: "lg" })}>
            Buscar
          </button>
          {filtered && (
            <Link
              href="/forum/busca"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Limpar filtros
            </Link>
          )}
        </div>
      </form>

      {result && (
        <section aria-labelledby="h-resultados" className="grid gap-4">
          <h2 id="h-resultados" className="text-title" aria-live="polite">
            {result.total === 0
              ? "Nenhum tópico encontrado"
              : `${result.total.toLocaleString("pt-BR")} ${result.total === 1 ? "tópico encontrado" : "tópicos encontrados"}`}
          </h2>
          {result.items.length > 0 ? (
            <ul>
              {result.items.map((t) => (
                <TopicRow key={t.id} topic={t} />
              ))}
            </ul>
          ) : (
            <EmptyState title="Tente outras palavras ou menos filtros">
              Quem sabe a sua dúvida vira o próximo tópico?
            </EmptyState>
          )}
          {result.pages > 1 && (
            <Pagination page={result.page} pages={result.pages} hrefFor={hrefFor} />
          )}
        </section>
      )}
    </Wrap>
  );
}
