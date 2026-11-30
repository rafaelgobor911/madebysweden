import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Callout, EmptyState, Pagination } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PartCard } from "@/components/mbs/market";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { db } from "@/lib/db/client";
import { modelGroups } from "@/lib/members/garage";
import { listParts, partCategories } from "@/lib/parts/queries";
import { type Condition, CONDITIONS, parsePrice, UFS } from "@/lib/parts/rules";
import { bmvLinks } from "@/lib/site";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Peças e acessórios",
  alternates: alternatesFor("/pecas"),
  description:
    "Classificados de peças e acessórios Volvo entre membros da comunidade: busque por modelo, categoria, estado e preço.",
};

export default function PartsPage(props: PageProps<"/pecas">) {
  return (
    <>
      <PageHeader
        title="Peças e acessórios"
        lead="Classificados da comunidade. Carros ficam no Buy My Volvo."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Parts {...props} />
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

async function Parts({ searchParams }: PageProps<"/pecas">) {
  const sp = await searchParams;
  const [categories, models] = await Promise.all([partCategories(), modelGroups(db())]);
  const modelIds = models.flatMap((g) => g.items.map((m) => m.id));
  const modelo = modelIds.includes(one(sp.modelo)) ? one(sp.modelo) : "";
  const categoria = categories.some((c) => c.id === one(sp.categoria)) ? one(sp.categoria) : "";
  const uf = (UFS as readonly string[]).includes(one(sp.uf)) ? one(sp.uf) : "";
  const estado = one(sp.estado) in CONDITIONS ? (one(sp.estado) as Condition) : undefined;
  const min = parsePrice(one(sp.min));
  const max = parsePrice(one(sp.max));
  const q = one(sp.q).slice(0, 120);
  const page = Math.max(1, Number(one(sp.pagina)) || 1);
  const result = await listParts({
    modelId: modelo || undefined,
    categoryId: categoria || undefined,
    uf: uf || undefined,
    condition: estado,
    priceMin: min !== null && !Number.isNaN(min) ? min : undefined,
    priceMax: max !== null && !Number.isNaN(max) ? max : undefined,
    q: q || undefined,
    page,
  });
  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({
      q,
      modelo,
      categoria,
      uf,
      estado: estado ?? "",
      min: one(sp.min),
      max: one(sp.max),
    })) {
      if (v) params.set(k, v);
    }
    if (p > 1) params.set("pagina", String(p));
    const s = params.toString();
    return `/pecas${s ? `?${s}` : ""}`;
  };
  const filtered = Boolean(q || modelo || categoria || uf || estado || one(sp.min) || one(sp.max));

  return (
    <Wrap className="grid gap-10 pb-16 lg:grid-cols-[16rem_1fr] lg:gap-12">
      <form role="search" aria-label="Filtrar anúncios" className="grid content-start gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="p-q" className="text-sm font-bold">
            Palavras ou part number
          </label>
          <Input id="p-q" name="q" defaultValue={q} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="p-modelo" className="text-sm font-bold">
            Modelo
          </label>
          <NativeSelect id="p-modelo" name="modelo" defaultValue={modelo}>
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
          <label htmlFor="p-categoria" className="text-sm font-bold">
            Categoria
          </label>
          <NativeSelect id="p-categoria" name="categoria" defaultValue={categoria}>
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <label htmlFor="p-uf" className="text-sm font-bold">
              Estado (UF)
            </label>
            <NativeSelect id="p-uf" name="uf" defaultValue={uf}>
              <option value="">Todos</option>
              {UFS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="p-estado" className="text-sm font-bold">
              Peça
            </label>
            <NativeSelect id="p-estado" name="estado" defaultValue={estado ?? ""}>
              <option value="">Todas</option>
              {Object.entries(CONDITIONS).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-1.5 text-sm font-bold">Preço (R$)</legend>
          <div className="grid gap-1">
            <label htmlFor="p-min" className="text-meta text-muted-foreground">
              De
            </label>
            <Input id="p-min" name="min" inputMode="decimal" defaultValue={one(sp.min)} />
          </div>
          <div className="grid gap-1">
            <label htmlFor="p-max" className="text-meta text-muted-foreground">
              Até
            </label>
            <Input id="p-max" name="max" inputMode="decimal" defaultValue={one(sp.max)} />
          </div>
        </fieldset>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Filtrar
        </button>
        {filtered && (
          <Link href="/pecas" className="text-meta underline underline-offset-4">
            Limpar filtros
          </Link>
        )}
      </form>
      <div className="grid content-start gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-meta font-normal text-muted-foreground" aria-live="polite">
            {result.total.toLocaleString("pt-BR")} {result.total === 1 ? "anúncio" : "anúncios"}
            {filtered ? " com esses filtros" : " no ar"}
          </h2>
          <Link href="/pecas/anunciar" className={buttonVariants()}>
            Anunciar peça
          </Link>
        </div>
        {result.items.length ? (
          <ul>
            {result.items.map((p) => (
              <PartCard key={p.id} part={p} />
            ))}
          </ul>
        ) : (
          <EmptyState
            title={filtered ? "Nenhum anúncio com esses filtros" : "Ainda não há anúncios"}
          >
            {filtered
              ? "Tente menos filtros ou outro modelo."
              : "Que tal anunciar a primeira peça?"}
          </EmptyState>
        )}
        {result.pages > 1 && (
          <Pagination page={result.page} pages={result.pages} hrefFor={hrefFor} />
        )}
        <Callout title="Quer vender um carro?">
          Carros são anunciados no{" "}
          <a href={bmvLinks.sell} className="font-bold underline underline-offset-4">
            Buy My Volvo
          </a>
          , o site de compra e venda do ecossistema.
        </Callout>
      </div>
    </Wrap>
  );
}
