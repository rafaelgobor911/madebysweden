import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import { FAMILY_LABEL, type Family } from "@/lib/taxonomy/extra";

import { createModelAction } from "../catalog-actions";

const ERRORS: Record<string, string> = {
  nome: "Dê um nome ao modelo.",
  duplicado: "Já existe um modelo com esse código. Escolha outro.",
};

export const metadata: Metadata = { title: "Modelos" };

export default function ModelsAdminPage(props: PageProps<"/admin/modelos">) {
  return (
    <>
      <AdminHeader
        title="Modelos"
        lead="Hubs de modelo: texto, ficha e gerações. Os modelos atuais vêm da taxonomia do Buy My Volvo, com os mesmos códigos, para os links entre os sites funcionarem."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <List {...props} />
      </Suspense>
    </>
  );
}

async function List({ searchParams }: PageProps<"/admin/modelos">) {
  await requireStaff("catalog");
  const sp = await searchParams;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  const models = await db()<
    {
      id: string;
      name: string;
      family: Family;
      brazil: boolean;
      has_intro: boolean;
      posts: number;
    }[]
  >`
    select m.id, m.name, m.family, m.brazil, m.intro is not null as has_intro,
      (select count(*)::int from mbs.post_models pm where pm.model_id = m.id) as posts
    from mbs.vehicle_models m where m.parent_id is null order by m.sort_order`;
  return (
    <div className="grid gap-8">
      {error && <Callout tone="error" title={error} />}
      <AdminTable label="Modelos">
        <thead>
          <tr>
            <th className={th}>Modelo</th>
            <th className={th}>Família</th>
            <th className={th}>Texto do hub</th>
            <th className={th}>Posts</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id}>
              <td className={td}>
                <Link href={`/admin/modelos/${m.id}`} className="font-bold hover:text-primary">
                  {m.name}
                </Link>
                {!m.brazil && (
                  <span className="ml-2 text-[0.8125rem] text-muted-foreground">
                    não vendido no Brasil
                  </span>
                )}
              </td>
              <td className={td}>{FAMILY_LABEL[m.family]}</td>
              <td className={td}>{m.has_intro ? "Escrito" : "Padrão"}</td>
              <td className={`${td} tabular-nums`}>{m.posts}</td>
            </tr>
          ))}
        </tbody>
      </AdminTable>
      <form
        action={createModelAction}
        aria-labelledby="h-novo-modelo"
        className="grid max-w-3xl gap-4 border-2 border-foreground p-4"
      >
        <div className="grid gap-1">
          <h2 id="h-novo-modelo" className="text-heading">
            Novo modelo
          </h2>
          <p className="text-meta text-muted-foreground">
            Para modelos que não estão no Buy My Volvo (um clássico, por exemplo). Eles não ganham
            link para lá.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <label htmlFor="new-name" className="text-sm font-bold">
              Nome
            </label>
            <Input id="new-name" name="name" placeholder="Duett" required />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="new-id" className="text-sm font-bold">
              Código no endereço
            </label>
            <Input id="new-id" name="id" placeholder="gerado do nome" />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="new-family" className="text-sm font-bold">
              Família
            </label>
            <NativeSelect id="new-family" name="family" defaultValue="classicos">
              {Object.entries(FAMILY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="brazil" defaultChecked className="size-5 accent-primary" />
          Vendido no Brasil
        </label>
        <Button type="submit" className="justify-self-start">
          Criar modelo
        </Button>
      </form>
    </div>
  );
}
