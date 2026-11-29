import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { listForumAdmin } from "@/lib/admin/forum";
import { db } from "@/lib/db/client";

import { deleteForumCategoryAction, saveForumCategoryAction } from "./actions";

export const metadata: Metadata = { title: "Áreas do fórum" };

const ERRORS: Record<string, string> = {
  nome: "Dê um nome à área.",
  duplicado: "Já existe uma área com esse endereço.",
};

export default function ForumAdminPage({ searchParams }: PageProps<"/admin/forum">) {
  return (
    <>
      <AdminHeader
        title="Áreas do fórum"
        lead="Seções e áreas do fórum. Áreas com tópicos não são excluídas: desative para tirar do ar."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <ForumAdmin searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function CategoryFields({
  prefix,
  sections,
  c,
}: {
  prefix: string;
  sections: { id: string; name: string }[];
  c?: {
    name: string;
    slug: string;
    description: string | null;
    sectionId: string;
    modelIds: string[];
    staffOnly: boolean;
    active: boolean;
    sortOrder: number;
  };
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <label htmlFor={`${prefix}-name`} className="text-sm font-bold">
            Nome
          </label>
          <Input id={`${prefix}-name`} name="name" required maxLength={80} defaultValue={c?.name} />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${prefix}-slug`} className="text-sm font-bold">
            Endereço (/forum/…)
          </label>
          <Input
            id={`${prefix}-slug`}
            name="slug"
            defaultValue={c?.slug}
            placeholder="gerado do nome"
          />
        </div>
        <div className="grid gap-1 sm:col-span-2">
          <label htmlFor={`${prefix}-desc`} className="text-sm font-bold">
            Descrição
          </label>
          <Input
            id={`${prefix}-desc`}
            name="description"
            maxLength={300}
            defaultValue={c?.description ?? ""}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${prefix}-section`} className="text-sm font-bold">
            Seção
          </label>
          <NativeSelect
            id={`${prefix}-section`}
            name="sectionId"
            defaultValue={c?.sectionId ?? sections[0]?.id}
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${prefix}-models`} className="text-sm font-bold">
            Modelos (ids, separados por vírgula)
          </label>
          <Input
            id={`${prefix}-models`}
            name="modelIds"
            defaultValue={c?.modelIds.join(", ")}
            placeholder="xc60, xc90"
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${prefix}-order`} className="text-sm font-bold">
            Ordem
          </label>
          <Input
            id={`${prefix}-order`}
            name="sortOrder"
            inputMode="numeric"
            defaultValue={c?.sortOrder}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="staffOnly"
            defaultChecked={c?.staffOnly}
            className="size-4"
          />
          Só a equipe abre tópicos
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="active"
            defaultChecked={c?.active ?? true}
            className="size-4"
          />
          Ativa
        </label>
      </div>
    </>
  );
}

async function ForumAdmin({
  searchParams,
}: {
  searchParams: PageProps<"/admin/forum">["searchParams"];
}) {
  await requireStaff("catalog");
  const sp = await searchParams;
  const sections = await listForumAdmin(db());
  const error = typeof sp.erro === "string" ? (ERRORS[sp.erro] ?? sp.erro) : null;
  return (
    <div className="grid gap-10">
      {sp.salvo && <Callout tone="success" title="Área salva." />}
      {sp.excluida && <Callout tone="success" title="Área excluída." />}
      {error && <Callout tone="error" title={error} />}

      {sections.map((s) => (
        <section key={s.id} aria-labelledby={`h-${s.id}`} className="grid gap-3">
          <h2 id={`h-${s.id}`} className="text-heading">
            {s.name}
          </h2>
          <ul>
            {s.categories.map((c) => (
              <li key={c.id} className="border-t border-border py-3">
                <details>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 font-bold">
                    {c.name}
                    <span className="text-meta font-normal text-muted-foreground">
                      /forum/{c.slug} · {c.topics} {c.topics === 1 ? "tópico" : "tópicos"}
                      {c.staffOnly ? " · só equipe" : ""}
                      {c.active ? "" : " · desativada"}
                    </span>
                  </summary>
                  <div className="grid gap-4 pt-3 pb-2">
                    <form action={saveForumCategoryAction} className="grid gap-3">
                      <input type="hidden" name="id" value={c.id} />
                      <CategoryFields prefix={`c-${c.id}`} sections={sections} c={c} />
                      <div className="flex flex-wrap gap-3">
                        <Button type="submit">Salvar</Button>
                        <Link
                          href={`/forum/${c.slug}`}
                          className="inline-flex min-h-11 items-center underline"
                        >
                          Ver no site
                        </Link>
                      </div>
                    </form>
                    {c.topics === 0 && (
                      <form action={deleteForumCategoryAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <Button type="submit" variant="destructive">
                          Excluir área vazia
                        </Button>
                      </form>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <form
        action={saveForumCategoryAction}
        aria-labelledby="h-nova-area"
        className="grid gap-3 border-2 border-foreground p-4"
      >
        <h2 id="h-nova-area" className="text-heading">
          Nova área
        </h2>
        <CategoryFields prefix="new" sections={sections} />
        <Button type="submit" className="justify-self-start">
          Criar área
        </Button>
      </form>
    </div>
  );
}
