import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/admin/auth";
import { getSetting } from "@/lib/admin/catalog";
import { db } from "@/lib/db/client";

import { setAdsAction } from "../catalog-actions";

export const metadata: Metadata = { title: "Configurações" };

export default function SettingsPage({ searchParams }: PageProps<"/admin/configuracoes">) {
  return (
    <>
      <AdminHeader title="Configurações" />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Settings({
  searchParams,
}: {
  searchParams: PageProps<"/admin/configuracoes">["searchParams"];
}) {
  await requireStaff("settings");
  const sp = await searchParams;
  const ads = await getSetting(db(), "ads_enabled", false);
  return (
    <div className="grid max-w-2xl gap-6">
      {sp.salvo && <Callout tone="success" title="Configuração salva." />}
      <form action={setAdsAction} className="grid gap-3 border-2 border-foreground p-4">
        <h2 className="text-heading">Espaços de anúncio</h2>
        <p className="text-muted-foreground">
          Quando ligados, aparecem na home e ao lado das matérias, com o rótulo “Publicidade”. O
          código dos anúncios entra quando houver um anunciante ou rede escolhida. Lembrete: com
          receita, a Vercel precisa do plano Pro.
        </p>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="ads_enabled"
            defaultChecked={ads}
            className="size-5 accent-primary"
          />
          Mostrar os espaços de anúncio no site
        </label>
        <Button type="submit" className="justify-self-start">
          Salvar
        </Button>
      </form>
    </div>
  );
}
