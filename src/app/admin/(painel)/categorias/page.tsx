import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { listCatalog } from "@/lib/admin/catalog";
import { db } from "@/lib/db/client";

import {
  deleteCategoryAction,
  deleteTagAction,
  saveCategoryAction,
  saveTagAction,
} from "../catalog-actions";

export const metadata: Metadata = { title: "Categorias e tags" };

const MESSAGES: Record<string, string> = {
  categoria: "Categoria salva.",
  tag: "Tag salva.",
  excluida: "Excluída. Os posts que a usavam continuam no ar, sem ela.",
};
const ERRORS: Record<string, string> = {
  nome: "Dê um nome.",
  duplicado: "Já existe uma com esse nome ou endereço.",
};

export default function CatalogPage({ searchParams }: PageProps<"/admin/categorias">) {
  return (
    <>
      <AdminHeader
        title="Categorias e tags"
        lead="Cada post tem uma categoria e quantas tags quiser."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Catalog({
  searchParams,
}: {
  searchParams: PageProps<"/admin/categorias">["searchParams"];
}) {
  await requireStaff("catalog");
  const sp = await searchParams;
  const { categories, tags } = await listCatalog(db());
  return (
    <div className="grid gap-10">
      {typeof sp.salvo === "string" && MESSAGES[sp.salvo] && (
        <Callout tone="success" title={MESSAGES[sp.salvo]!} />
      )}
      {typeof sp.erro === "string" && ERRORS[sp.erro] && (
        <Callout tone="error" title={ERRORS[sp.erro]!} />
      )}

      <section aria-labelledby="h-categorias" className="grid gap-4">
        <h2 id="h-categorias" className="text-heading">
          Categorias
        </h2>
        <ul>
          {categories.map((c) => (
            <li
              key={c.id}
              className="grid gap-2 border-t border-border py-3 md:grid-cols-[1fr_auto] md:items-end"
            >
              <form
                action={saveCategoryAction}
                className="grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end"
              >
                <input type="hidden" name="id" value={c.id} />
                <Input
                  name="name"
                  defaultValue={c.name}
                  aria-label={`Nome da categoria ${c.name}`}
                />
                <Input
                  name="slug"
                  defaultValue={c.slug}
                  aria-label={`Endereço da categoria ${c.name}`}
                />
                <Input
                  name="description"
                  defaultValue={c.description ?? ""}
                  aria-label={`Descrição da categoria ${c.name}`}
                  placeholder="Descrição"
                />
                <Button type="submit" variant="outline" size="sm">
                  Salvar
                </Button>
              </form>
              <form action={deleteCategoryAction} className="flex items-center gap-3">
                <input type="hidden" name="id" value={c.id} />
                <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                  {c.posts} posts
                </span>
                <Button type="submit" variant="destructive" size="sm">
                  Excluir
                </Button>
              </form>
            </li>
          ))}
        </ul>
        <form
          action={saveCategoryAction}
          className="grid gap-2 border-2 border-foreground p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
        >
          <div className="grid gap-1">
            <label htmlFor="new-cat" className="text-sm font-bold">
              Nova categoria
            </label>
            <Input id="new-cat" name="name" required />
          </div>
          <div className="grid gap-1">
            <label htmlFor="new-cat-desc" className="text-sm font-bold">
              Descrição
            </label>
            <Input id="new-cat-desc" name="description" />
          </div>
          <Button type="submit">Adicionar</Button>
        </form>
      </section>

      <section aria-labelledby="h-tags" className="grid gap-4">
        <h2 id="h-tags" className="text-heading">
          Tags
        </h2>
        <ul className="grid gap-x-8 md:grid-cols-2">
          {tags.map((t) => (
            <li key={t.id} className="flex flex-wrap items-end gap-2 border-t border-border py-3">
              <form action={saveTagAction} className="flex flex-1 gap-2">
                <input type="hidden" name="id" value={t.id} />
                <Input name="name" defaultValue={t.name} aria-label={`Nome da tag ${t.name}`} />
                <Button type="submit" variant="outline" size="sm">
                  Salvar
                </Button>
              </form>
              <form action={deleteTagAction}>
                <input type="hidden" name="id" value={t.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  aria-label={`Excluir a tag ${t.name} (${t.posts} posts)`}
                >
                  Excluir
                </Button>
              </form>
            </li>
          ))}
        </ul>
        <form
          action={saveTagAction}
          className="flex max-w-xl items-end gap-2 border-2 border-foreground p-4"
        >
          <div className="grid flex-1 gap-1">
            <label htmlFor="new-tag" className="text-sm font-bold">
              Nova tag
            </label>
            <Input id="new-tag" name="name" required />
          </div>
          <Button type="submit">Adicionar</Button>
        </form>
      </section>
    </div>
  );
}
