import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { type GlossaryRow, listGlossary } from "@/lib/admin/releases";
import { db } from "@/lib/db/client";

import { deleteTermAction, saveTermAction } from "../actions";

export const metadata: Metadata = { title: "Glossário" };

const OK: Record<string, string> = { salvo: "Termo salvo.", excluido: "Termo excluído." };
const ERRORS: Record<string, string> = {
  termo: "Escreva o termo.",
  traducao: "Escreva a tradução ou marque “Manter como está”.",
  duplicado: "Esse termo já está no glossário.",
};

export default function GlossaryPage(props: PageProps<"/admin/releases/glossario">) {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Press releases", href: "/admin/releases" }, { label: "Glossário" }]}
      />
      <AdminHeader
        title="Glossário"
        lead="Regras que a tradução dos press releases segue à risca: nomes que ficam em inglês e termos com tradução fixa."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Terms {...props} />
      </Suspense>
    </>
  );
}

function TermForm({ term }: { term?: GlossaryRow }) {
  const key = term?.id ?? "novo";
  return (
    <form
      action={saveTermAction}
      aria-label={term ? `Termo ${term.term}` : "Novo termo"}
      className="grid gap-3 border border-border p-3 md:grid-cols-[1fr_1fr_1fr] md:items-end"
    >
      {term && <input type="hidden" name="id" value={term.id} />}
      <div className="grid gap-1.5">
        <label htmlFor={`t-${key}-term`} className="text-sm font-bold">
          Termo em inglês
        </label>
        <Input id={`t-${key}-term`} name="term" defaultValue={term?.term} required maxLength={80} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`t-${key}-translation`} className="text-sm font-bold">
          Tradução
        </label>
        <Input
          id={`t-${key}-translation`}
          name="translation"
          defaultValue={term?.translation ?? ""}
          maxLength={120}
          placeholder="em branco se mantiver"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`t-${key}-note`} className="text-sm font-bold">
          Observação
        </label>
        <Input id={`t-${key}-note`} name="note" defaultValue={term?.note ?? ""} maxLength={200} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:col-span-3">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="keep"
            defaultChecked={term ? term.translation === null : false}
            className="size-5 accent-primary"
          />
          Manter como está (não traduzir)
        </label>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          aria-label={term ? `Salvar ${term.term}` : undefined}
        >
          {term ? "Salvar" : "Adicionar termo"}
        </Button>
        {term && (
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            formAction={deleteTermAction}
            formNoValidate
            aria-label={`Excluir ${term.term}`}
          >
            Excluir
          </Button>
        )}
      </div>
    </form>
  );
}

async function Terms({ searchParams }: PageProps<"/admin/releases/glossario">) {
  await requireStaff("content");
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? OK[sp.ok] : undefined;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  const terms = await listGlossary(db());
  return (
    <div className="grid max-w-4xl gap-6">
      {ok && <Callout tone="success" title={ok} />}
      {error && <Callout tone="error" title={error} />}
      <section aria-labelledby="h-novo" className="grid gap-2">
        <h2 id="h-novo" className="text-heading">
          Novo termo
        </h2>
        <TermForm />
      </section>
      <section aria-labelledby="h-termos" className="grid gap-3">
        <h2 id="h-termos" className="text-heading">
          Termos ({terms.length})
        </h2>
        <p className="text-meta text-muted-foreground">
          Valem para as próximas traduções; os rascunhos já criados não mudam.
        </p>
        {terms.map((t) => (
          <TermForm key={t.id} term={t} />
        ))}
      </section>
    </div>
  );
}
