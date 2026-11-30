import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Callout, EmptyState } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/admin/auth";
import { formatDateTime } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { listErrors } from "@/lib/monitoring/errors";

import { clearErrorsAction } from "./actions";

export const metadata: Metadata = { title: "Erros" };

const TYPE: Record<string, string> = {
  render: "página",
  route: "rota",
  action: "formulário",
  proxy: "proxy",
};

export default function ErrorsPage({ searchParams }: PageProps<"/admin/erros">) {
  return (
    <>
      <AdminHeader
        title="Erros do servidor"
        lead="O que deu errado no site, agrupado por página e mensagem. Os administradores recebem um resumo por e-mail (no máximo um a cada 6 horas)."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Errors searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Errors({
  searchParams,
}: {
  searchParams: PageProps<"/admin/erros">["searchParams"];
}) {
  await requireStaff("settings");
  const sp = await searchParams;
  const errors = await listErrors(db());
  return (
    <div className="grid gap-6">
      {sp.ok && <Callout tone="success" title="Pronto." />}
      {errors.length === 0 ? (
        <EmptyState title="Nenhum erro registrado">
          Quando algo der errado no servidor, aparece aqui.
        </EmptyState>
      ) : (
        <>
          <form action={clearErrorsAction}>
            <input type="hidden" name="fingerprint" value="all" />
            <Button type="submit" variant="outline">
              Limpar todos
            </Button>
          </form>
          <ul className="grid gap-3">
            {errors.map((e) => (
              <li key={e.fingerprint} className="grid gap-2 border-2 border-border p-4">
                <p className="text-meta text-muted-foreground">
                  {e.routeType ? `${TYPE[e.routeType] ?? e.routeType} · ` : ""}
                  {e.count} {e.count === 1 ? "vez" : "vezes"} · última em{" "}
                  {formatDateTime(e.lastSeenAt)}
                  {e.count > 1 && ` · primeira em ${formatDateTime(e.firstSeenAt)}`}
                </p>
                <p className="font-bold break-words">{e.routePath ?? e.path ?? "servidor"}</p>
                <p className="font-mono text-meta break-words whitespace-pre-line">{e.message}</p>
                <form action={clearErrorsAction}>
                  <input type="hidden" name="fingerprint" value={e.fingerprint} />
                  <Button type="submit" variant="ghost">
                    Marcar como resolvido
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
