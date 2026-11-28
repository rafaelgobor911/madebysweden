import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { listSourcesAdmin, type SourceAdminRow } from "@/lib/admin/releases";
import { db } from "@/lib/db/client";

import { saveSourceAction } from "../actions";

export const metadata: Metadata = { title: "Fontes de releases" };

const ERRORS: Record<string, string> = {
  nome: "Preencha o nome e o nome da fonte.",
  remetente: "Use um endereço (mail@exemplo.com) ou um domínio começando com @ (@exemplo.com).",
};

export default function SourcesPage(props: PageProps<"/admin/releases/fontes">) {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Press releases", href: "/admin/releases" }, { label: "Fontes" }]}
      />
      <AdminHeader
        title="Fontes de releases"
        lead="Só e-mails destes remetentes viram release. Os outros são ignorados (nada é guardado além do remetente e do assunto)."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Sources {...props} />
      </Suspense>
    </>
  );
}

function SourceForm({ source }: { source?: SourceAdminRow }) {
  const key = source?.id ?? "nova";
  const field = (name: string, label: string, value: string, hint?: string, required = true) => (
    <div className="grid gap-1.5">
      <label htmlFor={`s-${key}-${name}`} className="text-sm font-bold">
        {label}
      </label>
      <Input
        id={`s-${key}-${name}`}
        name={name}
        defaultValue={value}
        required={required}
        aria-describedby={hint ? `s-${key}-${name}-hint` : undefined}
      />
      {hint && (
        <p id={`s-${key}-${name}-hint`} className="text-meta text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
  return (
    <form
      action={saveSourceAction}
      aria-label={source ? `Fonte ${source.name}` : "Nova fonte"}
      className="grid gap-3 border border-border p-4 md:grid-cols-2"
    >
      {source && <input type="hidden" name="id" value={source.id} />}
      {field("name", "Nome (no painel)", source?.name ?? "")}
      {field(
        "fromPattern",
        "Remetente",
        source?.fromPattern ?? "",
        "Um endereço ou um domínio começando com @.",
      )}
      {field(
        "subjectContains",
        "Assunto contém (opcional)",
        source?.subjectContains ?? "",
        "Deixe em branco para aceitar qualquer assunto.",
        false,
      )}
      {field("sourceName", "Nome da fonte (no post)", source?.sourceName ?? "Volvo Cars Global")}
      {field("credit", "Crédito das imagens", source?.credit ?? "Foto: Volvo Cars / divulgação")}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:col-span-2">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="active"
            defaultChecked={source ? source.active : true}
            className="size-5 accent-primary"
          />
          Ativa
        </label>
        <Button type="submit" variant="outline" size="sm">
          {source ? "Salvar fonte" : "Adicionar fonte"}
        </Button>
        {source && (
          <span className="text-meta text-muted-foreground">
            {source.releases} release{source.releases === 1 ? "" : "s"} recebido
            {source.releases === 1 ? "" : "s"}
          </span>
        )}
      </div>
    </form>
  );
}

async function Sources({ searchParams }: PageProps<"/admin/releases/fontes">) {
  await requireStaff("settings");
  const sp = await searchParams;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  const sources = await listSourcesAdmin(db());
  return (
    <div className="grid max-w-4xl gap-6">
      {sp.ok && <Callout tone="success" title="Fonte salva." />}
      {error && <Callout tone="error" title={error} />}
      {sources.map((s) => (
        <SourceForm key={s.id} source={s} />
      ))}
      <section aria-labelledby="h-nova" className="grid gap-2">
        <h2 id="h-nova" className="text-heading">
          Nova fonte
        </h2>
        <SourceForm />
      </section>
    </div>
  );
}
