import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { getAdminModel } from "@/lib/admin/catalog";
import { db } from "@/lib/db/client";
import { FAMILY_LABEL } from "@/lib/taxonomy/extra";

import { saveModelAction } from "../../catalog-actions";

export const metadata: Metadata = { title: "Editar modelo" };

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
  const engines = [...model.engines, { name: "", fuel: "" }, { name: "", fuel: "" }];
  return (
    <>
      <Breadcrumbs items={[{ label: "Modelos", href: "/admin/modelos" }, { label: model.name }]} />
      <AdminHeader title={model.name} lead={`Hub público: /modelos/${model.id}`} />
      {sp.salvo && <Callout tone="success" title="Modelo salvo." className="mb-6" />}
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
                placeholder="T8"
              />
              <Input
                name="engineFuel"
                defaultValue={e.fuel}
                aria-label={`Combustível do motor ${i + 1}`}
                placeholder="Híbrido plug-in"
              />
            </div>
          ))}
          <p className="text-meta text-muted-foreground">Deixe em branco as linhas que não usar.</p>
        </fieldset>
        <section aria-labelledby="h-geracoes" className="grid gap-2 border-t border-border pt-4">
          <h2 id="h-geracoes" className="text-heading">
            Gerações (taxonomia do Buy My Volvo)
          </h2>
          {model.generations.length === 0 ? (
            <p className="text-muted-foreground">Sem gerações cadastradas.</p>
          ) : (
            <ul className="text-meta">
              {model.generations.map((g) => (
                <li key={g.id} className="border-t border-border py-2">
                  <strong>{g.name}</strong> ·{" "}
                  {g.yearEnd ? `${g.yearStart} a ${g.yearEnd}` : `desde ${g.yearStart}`}
                  {g.platform ? ` · ${g.platform}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
        <Button type="submit" className="justify-self-start">
          Salvar modelo
        </Button>
      </form>
    </>
  );
}
