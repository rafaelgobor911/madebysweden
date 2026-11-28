import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { type AdminModel, getAdminModel } from "@/lib/admin/catalog";
import { db } from "@/lib/db/client";
import { FAMILY_LABEL } from "@/lib/taxonomy/extra";

import {
  deleteGenerationAction,
  saveGenerationAction,
  saveModelAction,
} from "../../catalog-actions";

export const metadata: Metadata = { title: "Editar modelo" };

const SAVED: Record<string, string> = {
  "1": "Modelo salvo.",
  criado: "Modelo criado. Escreva o texto do hub e cadastre as gerações.",
  geracao: "Geração salva.",
  "geracao-excluida": "Geração excluída.",
};

const ERRORS: Record<string, string> = {
  geracao: "Confira a geração: nome e ano de início são obrigatórios, com anos entre 1927 e hoje.",
  anos: "O ano final não pode ser anterior ao inicial.",
};

export default function EditModelPage(props: PageProps<"/admin/modelos/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Edit {...props} />
    </Suspense>
  );
}

async function Edit({ params, searchParams }: PageProps<"/admin/modelos/[id]">) {
  await requireStaff("catalog");
  const model = await getAdminModel(db(), (await params).id);
  if (!model) notFound();
  const sp = await searchParams;
  const saved = typeof sp.salvo === "string" ? SAVED[sp.salvo] : undefined;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  const engines = [...model.engines, { name: "", fuel: "" }, { name: "", fuel: "" }];
  return (
    <>
      <Breadcrumbs items={[{ label: "Modelos", href: "/admin/modelos" }, { label: model.name }]} />
      <AdminHeader
        title={model.name}
        lead={`Hub público: /modelos/${model.id}${model.inBmv ? " · com link para o Buy My Volvo" : ""}`}
      />
      {saved && <Callout tone="success" title={saved} className="mb-6" />}
      {error && <Callout tone="error" title={error} className="mb-6" />}
      <form action={saveModelAction} className="grid max-w-3xl gap-6">
        <input type="hidden" name="id" value={model.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor="name" className="text-sm font-bold">
              Nome exibido
            </label>
            <Input id="name" name="name" defaultValue={model.name} />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="family" className="text-sm font-bold">
              Família em /modelos
            </label>
            <NativeSelect id="family" name="family" defaultValue={model.family}>
              {Object.entries(FAMILY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="brazil"
            defaultChecked={model.brazil}
            className="size-5 accent-primary"
          />
          Vendido no Brasil (aparece em /modelos e nos posts)
        </label>
        <div className="grid gap-1.5">
          <label htmlFor="intro" className="text-sm font-bold">
            Texto de abertura do hub
          </label>
          <Textarea id="intro" name="intro" defaultValue={model.intro ?? ""} maxLength={600} />
          <p className="text-meta text-muted-foreground">
            Se vazio, o hub usa uma frase padrão. Não invente dados sem fonte.
          </p>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-bold">Motores no Brasil (ficha do hub)</legend>
          {engines.map((e, i) => (
            <div key={i} className="grid grid-cols-[8rem_1fr] gap-2">
              <Input
                name="engineName"
                defaultValue={e.name}
                aria-label={`Motor ${i + 1}`}
                placeholder="Motor"
              />
              <Input
                name="engineFuel"
                defaultValue={e.fuel}
                aria-label={`Combustível do motor ${i + 1}`}
                placeholder="Combustível (ex.: híbrido plug-in)"
              />
            </div>
          ))}
          <p className="text-meta text-muted-foreground">Deixe em branco as linhas que não usar.</p>
        </fieldset>
        <Button type="submit" className="justify-self-start">
          Salvar modelo
        </Button>
      </form>

      <section
        id="geracoes"
        aria-labelledby="h-geracoes"
        className="mt-10 grid max-w-3xl gap-4 border-t-2 border-foreground pt-6"
      >
        <div className="grid gap-1">
          <h2 id="h-geracoes" className="text-heading">
            Gerações
          </h2>
          <p className="text-meta text-muted-foreground">
            Aparecem no hub do modelo. As que vieram do Buy My Volvo podem ser corrigidas aqui; a
            mudança vale só para o Made by Sweden.
          </p>
        </div>
        {model.generations.length === 0 && (
          <p className="text-muted-foreground">Sem gerações cadastradas.</p>
        )}
        {model.generations.map((g) => (
          <GenerationForm key={g.id} modelId={model.id} generation={g} />
        ))}
        <div className="grid gap-2 border-t border-border pt-4">
          <h3 className="font-bold">Nova geração</h3>
          <GenerationForm modelId={model.id} />
        </div>
      </section>
    </>
  );
}

function GenerationForm({
  modelId,
  generation,
}: {
  modelId: string;
  generation?: AdminModel["generations"][number];
}) {
  const key = generation?.id ?? "nova";
  const label = generation?.name ?? "";
  return (
    <form
      action={saveGenerationAction}
      aria-label={generation ? `Geração ${generation.name}` : "Nova geração"}
      className="grid gap-3 border border-border p-3 sm:grid-cols-[1fr_6rem_6rem_8rem] sm:items-end"
    >
      <input type="hidden" name="modelId" value={modelId} />
      {generation && <input type="hidden" name="id" value={generation.id} />}
      <div className="grid gap-1.5">
        <label htmlFor={`g-${key}-name`} className="text-sm font-bold">
          Nome
        </label>
        <Input
          id={`g-${key}-name`}
          name="name"
          defaultValue={generation?.name}
          placeholder="2ª geração"
          required
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`g-${key}-start`} className="text-sm font-bold">
          De
        </label>
        <Input
          id={`g-${key}-start`}
          name="yearStart"
          inputMode="numeric"
          pattern="[0-9]{4}"
          defaultValue={generation?.yearStart}
          required
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`g-${key}-end`} className="text-sm font-bold">
          Até
        </label>
        <Input
          id={`g-${key}-end`}
          name="yearEnd"
          inputMode="numeric"
          pattern="[0-9]{4}"
          defaultValue={generation?.yearEnd ?? ""}
          placeholder="atual"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`g-${key}-platform`} className="text-sm font-bold">
          Plataforma
        </label>
        <Input
          id={`g-${key}-platform`}
          name="platform"
          defaultValue={generation?.platform ?? ""}
          placeholder="SPA"
        />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-4">
        <Button
          type="submit"
          variant="outline"
          size="sm"
          aria-label={generation ? `Salvar ${label}` : undefined}
        >
          {generation ? "Salvar" : "Adicionar geração"}
        </Button>
        {generation && (
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            formAction={deleteGenerationAction}
            formNoValidate
            aria-label={`Excluir ${label}`}
          >
            Excluir
          </Button>
        )}
      </div>
    </form>
  );
}
